// nekoNine EXTRA: the game. Nine walks the ten nights of the first telling again, seen from above:
// each stage is a strip of floor from left to right, eight tiles deep, with walls, furniture, holes
// and the night's traps (gimmicks.js), built from its description (stages.js). Nine walks in eight
// directions and jumps; she can stand on low things and jump onto higher ones. Nine lives, as ever.
(function(){
'use strict';
const T=window.THREE, GX=window.NX_GFX, AU=window.NEKO_AUDIO, INK=window.NEKO_INK_STAGE1, TAU=Math.PI*2;
// the game's recorded sounds sit two folders up from this page
if(window.NEKO_SE_BASE&&window.fetch){ const f0=window.fetch.bind(window); window.fetch=(u,o)=>f0(typeof u==='string'&&u.indexOf('./audio/se/')===0?window.NEKO_SE_BASE+u.slice(11):u,o); }
const NX=window.NX=window.NX||{}; NX.G=NX.G||{}; NX.STAGES=NX.STAGES||[];
const P=()=>window.NX_PRESENT;
const TILE=40;
const SPEED=190, ACC=1260, FRIC=1380, TURNK=2.2, AIRK=0.55, JUMP=470, GRAV=1500, FALLK=1.3, CUTK=0.45, COYOTE=0.09, CR=12, STEP=9, BODY=30, EDGE=3;
const RESPAWN_WAIT=1.05, LIP=4; // below this point she has committed to the drop
NX.K={TILE,CR,STEP,BODY,SPEED,JUMP,GRAV};
const R=NX.R={ready:false,t:0,lives:9,msg:'boot',input:{x:0,z:0,jump:false,hold:false},jumpBuf:0,coyote:0,camLead:0,camX:0,camZ:0,camY:0,zoom:1.12,zf:0.18,shake:0,
  run:{stage:0,lives:9,deaths:0,time:0,mode:'story'}, cp:null, stageT:0, miss:0, hitStop:0, flash:[0,0,0], fade:0, paused:false};
const N=NX.N={x:0,y:0,z:0,vx:0,vy:0,vz:0,dir:0,ground:true,walk:0,land:0,dead:0,clear:false,idle:0,fade:0,sq:0,sqv:0,spawn:0,step:0,on:null,cut:false};
const W=NX.W={def:null,idx:0,cols:0,rows:8,WX:0,WZ:320,cell:null,kind:null,own:null,cut:new Set(),solids:[],dyn:[],gims:[],root:null,glows:[],looks:[],mem:[],cps:[],goal:null,cpObj:[],extra:[],motes:[]};
let renderer=null, scene=null, cam=null, post=null, D=null, A=null, AT=null;
const C=h=>new T.Color(h);

// ---------------------------------------------------------------- the floor
// cell: 0 nothing (a drop), 1 floor, 2 water; kind: the map's letter (which floor it is)
const cellAt=(c,r)=>(c<0||r<0||c>=W.cols||r>=W.rows)?0:W.cell[r*W.cols+c];
const key=(c,r)=>r*W.cols+c;
function baseFloor(x,z){ const c=Math.floor(x/TILE), r=Math.floor(z/TILE), v=cellAt(c,r);
  if(v===1&&W.cut.has(key(c,r))) return 0; return v; }
NX.baseFloor=baseFloor;
// Normally paws leave a ledge before the body. Beside the map boundary,
// there may be no legal body position between a crate and the wall. Keep
// the paw support over that sliver instead of falling into a sealed gap.
function onTop(s,x,z){
  if(!overlaps(s,x,z)) return false;
  const b=W.def.bounds;
  return (x>=s.x0-EDGE||s.x0-CR<(b?b[0]:0)+CR+2) &&
         (x<=s.x1+EDGE||s.x1+CR>(b?b[1]:W.WX)-CR-2) &&
         (z>=s.z0-EDGE||s.z0-CR<(b?b[2]:0)+CR+2) &&
         (z<=s.z1+EDGE||s.z1+CR>(b?b[3]:W.WZ)-CR-2);
}
// the highest thing Nine can stand on at (x,z), no higher than a step above y; -1e9 over nothing.
// (W.on: the moving thing it is, if any, so she rides it)
let groundOn=null;
function groundAt(x,z,y){
  let g=-1e9; groundOn=null;
  if(y < -LIP) return g; // Don't catch a passing board or a cut cell from below.
  if(baseFloor(x,z)===1) g=0;
  const lim=y+STEP;
  for(const s of W.solids){ if(s.top===false||s.y1>lim||s.y1<=g) continue; if(onTop(s,x,z)){ g=s.y1; } }
  for(const s of W.dyn){ if(s.top===false||s.y1>lim||s.y1<=g) continue; if(onTop(s,x,z)){ g=s.y1; groundOn=s; } }
  return g;
}
NX.groundAt=groundAt;
GX.groundAt=(x,z)=>{ const g=groundAt(x,z,400); return g<-1e8?-200:g; };
// Minkowski-expanded side faces. Use exactly the same comparisons here and when
// clamping motion, so touching a face is legal even at fractional coordinates.
function blocks(s,y){ return !s.pass && s.y1>y+STEP && s.y0<y+BODY; }
function overlaps(s,x,z){ return x>s.x0-CR&&x<s.x1+CR&&z>s.z0-CR&&z<s.z1+CR; }
function blockAt(x,z,y){
  for(const list of [W.solids,W.dyn]) for(const s of list) if(blocks(s,y)&&overlaps(s,x,z)) return s;
  return null;
}
NX.blockAt=blockAt;

// A moving wall, a newly settled obstacle, or descending just outside a
// tabletop (paw support EDGE < body CR) can create overlap without an XZ
// move. Rejecting *both* moves then traps Nine forever. Only on overlap,
// project onto the nearest free face or face intersection of the whole union.
// Trying both axes together handles L corners and gaps narrower than 2*CR.
function separate(b){
  const {x,z,y}=N;
  if(!blockAt(x,z,y)) return false;
  // A real edge correction is normally <= CR. Never escape through a wide
  // wall or skip a tile-sized pit: a fully enclosing crush costs a life.
  const xs=[x], zs=[z];
  for(const list of [W.solids,W.dyn]) for(const s of list) if(blocks(s,y)){
    if(s.kill&&overlaps(s,x,z)){ NX.die(s.kill,s.how); return false; }
    for(const px of [s.x0-CR,s.x1+CR]) if(Math.abs(px-x)<=TILE) xs.push(px);
    for(const pz of [s.z0-CR,s.z1+CR]) if(Math.abs(pz-z)<=TILE) zs.push(pz);
  }
  const supported=N.ground && groundAt(x,z,y)>=y-STEP;
  let best=Infinity, bx, bz;
  for(const px of xs){
    if(px<b[0]+CR+2||px>b[1]-CR-2||(px-x)**2>=best) continue;
    for(const pz of zs){
      if(pz<b[2]+CR+2||pz>b[3]-CR-2) continue;
      let cost=(px-x)**2+(pz-z)**2;
      if(cost>TILE*TILE||cost>=best||blockAt(px,pz,y)) continue;
      if(N.ground){
        const floor=groundAt(px,pz,y);
        // A step could lift us straight into a different low ceiling.
        if(floor>=y-STEP&&blockAt(px,pz,floor)) continue;
        if(supported&&floor<y-STEP) cost+=CR*CR;
      }
      if(cost<best){ best=cost; bx=px; bz=pz; }
    }
  }
  if(best===Infinity){ NX.die('crush',{vy:0}); return false; }
  if((bx-x)*N.vx<0) N.vx=0;
  if((bz-z)*N.vz<0) N.vz=0;
  N.x=bx; N.z=bz;
  return true;
}

// Sweep to the first face, rather than discarding a whole tick. Tangential
// motion survives, including the carried part of a diagonal movement.
function moveAxis(alongX,delta,min,max){
  const from=alongX?N.x:N.z, side=alongX?N.z:N.x;
  let to=Math.max(min+CR+2,Math.min(max-CR-2,from+delta)), hit=null;
  if(to!==from) for(const list of [W.solids,W.dyn]) for(const s of list){
    if(!blocks(s,N.y)||side<=(alongX?s.z0:s.x0)-CR||side>=(alongX?s.z1:s.x1)+CR) continue;
    const lo=(alongX?s.x0:s.z0)-CR, hi=(alongX?s.x1:s.z1)+CR;
    // A lethal face wins a tie but never reaches through a nearer wall.
    if(from<=lo&&(to>lo||(hit&&s.kill&&to===lo))){ to=lo; hit=s; }
    if(from>=hi&&(to<hi||(hit&&s.kill&&to===hi))){ to=hi; hit=s; }
  }
  if(to!==from+delta){
    const offset=Math.sign(delta)*CR;
    bump(N.x+(alongX?offset:0),N.y,N.z+(alongX?0:offset),Math.abs(alongX?N.vx:N.vz));
    if(alongX) N.vx=0; else N.vz=0;
    if(hit&&hit.kill) NX.die(hit.kill,hit.how);
  }
  if(N.y < -LIP && Math.floor(to/TILE)!==Math.floor(from/TILE) &&
     baseFloor(alongX?to:N.x,alongX?N.z:to)!==0) return;
  if(alongX) N.x=to; else N.z=to;
}

// a thing just over her head (a jump stops against it)
function ceilAt(x,z,y0,y1){
  let hit=null;
  for(const L of [W.solids,W.dyn]) for(const s of L){ if(s.pass||s.y0<y0+BODY-1||s.y0>y1+BODY) continue; if(overlaps(s,x,z)&&(!hit||s.y0<hit.y0)) hit=s; }
  return hit;
}
// what is under her paws, for the sound: the map's floor, or the thing she stands on
function surfaceAt(x,z){
  if(N.on&&N.on.sfc) return N.on.sfc;
  if(N.y>2){ for(const s of W.solids) if(s.sfc&&onTop(s,x,z)&&Math.abs(s.y1-N.y)<3) return s.sfc; }
  const c=Math.floor(x/TILE), r=Math.floor(z/TILE), k=W.kind&&W.kind[key(Math.max(0,Math.min(W.cols-1,c)),Math.max(0,Math.min(W.rows-1,r)))];
  const t=W.def&&W.def.tiles&&W.def.tiles[k]; return (t&&t.sfc)||(W.def&&W.def.sfc)||'wood';
}
NX.surfaceAt=surfaceAt;

// ---------------------------------------------------------------- building a stage
// K: what a stage's build() and the gimmicks use to put things in the world
const K=NX.Kit={TILE,
  get W(){ return W; }, get N(){ return N; }, get R(){ return R; }, GX,
  mat:GX.mat, plain:GX.plain, decal:GX.decal, decalMat:GX.decalMat,
  // a thing Nine bumps into and can stand on: x0..x1, z0..z1, top y1 (from y0, default the floor)
  solid(x0,z0,x1,z1,y1,o){ const s=Object.assign({x0,z0,x1,z1,y0:0,y1},o||{}); W.solids.push(s); return s; },
  // a box that is drawn (and, with o.solid, stood on and bumped into)
  box(m,x0,y0,z0,x1,y1,z1,o){ o=o||{}; (o.shell?K.S:K.B).box(m,x0,y0,z0,x1,y1,z1,o); if(o.solid) K.solid(x0,z0,x1,z1,y1,{y0,sfc:o.sfc,top:o.top}); },
  light(x,y,z,col,i,range,o){ return GX.addLight(x,y,z,col,i,range,o); },
  // a glow that stays (a lamp's bulb, a window's light): drawn every frame, one quad
  glow(x,y,z,s,col,a,o){ const c=GX.lin(col); const g=Object.assign({x,y,z,s,c,a,cell:null,flat:false,flick:0,ph:Math.random()*9},o||{}); W.glows.push(g); return g; },
  look(x,z,w,t){ W.looks.push({x,z,w,t,seen:false}); },
  // dust hanging in a light: a box of air with n motes drifting in it
  motes(x0,x1,y0,y1,z0,z1,n,col){ const c=GX.lin(col||'#c8d4ff'); for(let i=0;i<n;i++) W.motes.push({x0,x1,y0,y1,z0,z1,c,u:Math.random(),v:Math.random(),w:Math.random(),ph:Math.random()*TAU,sp:0.4+Math.random()*0.8}); },
  memory(x,t){ W.mem.push({x,t,seen:false}); },
  add(obj){ W.root.add(obj); return obj; },
  // Only private per-stage clones/textures. Never dispose GX's shared materials or cat sheet.
  disposable(resource){ W.disposables.push(resource); return resource; },
  own(c,r){ W.own[key(c,r)]=1; },
  cutCell(c,r,on){ if(on) W.cut.add(key(c,r)); else W.cut.delete(key(c,r)); },
  cellAt, key, groundAt, blockAt
};
function disposeStage(){
  if(!W.root) return;
  scene.remove(W.root);
  W.root.traverse(o=>{ if(o.geometry&&!o.userData.keepGeo) o.geometry.dispose(); });
  for(const resource of W.disposables) resource.dispose();
  W.disposables.length=0;
  W.root=null;
}
function buildStage(idx){
  disposeStage();
  clearTransientFX();
  // a stage by its number, or a scene of its own (the ending's room), built the same way
  const def=typeof idx==='object'?idx:NX.STAGES[idx]; W.def=def; W.idx=typeof idx==='object'?NX.STAGES.length:idx;
  W.cols=def.map[0].length; W.rows=def.map.length; W.WX=W.cols*TILE; W.WZ=W.rows*TILE;
  W.cell=new Uint8Array(W.cols*W.rows); W.kind=new Array(W.cols*W.rows); W.own=new Uint8Array(W.cols*W.rows);
  W.cut.clear(); W.solids.length=0; W.dyn.length=0; W.gims.length=0; W.glows.length=0; W.motes.length=0; W.looks.length=0; W.mem.length=0; W.cpObj.length=0; W.extra.length=0;
  for(let r=0;r<W.rows;r++) for(let c=0;c<W.cols;c++){ const ch=def.map[r][c], t=def.tiles[ch]; W.kind[key(c,r)]=ch;
    W.cell[key(c,r)]=t?(t.water?2:t.void?0:1):(ch==='~'?2:(ch===' '||ch==='#')?0:1); }
  W.root=new T.Group(); scene.add(W.root); W.disposables=[];
  GX.resetDecals();
  GX.setLook(def.look);
  scene.fog=def.look.fog?new T.Fog(C(def.look.fog.color),def.look.fog.near,def.look.fog.far):null;
  renderer.setClearColor(C(def.look.clear||'#06050a'),1);
  K.B=new GX.Builder(); K.S=new GX.Builder();
  // the stage's own walls, furniture, lamps and the like
  def.build(K);
  // its traps
  for(const gd of def.gims||[]){ const Ty=NX.G[gd.type]; if(!Ty){ console.warn('no gimmick',gd.type); continue; }
    const g=Ty.make(Object.assign({},gd),K); g.type=gd.type; g.def=gd; W.gims.push(g); }
  buildFloor(def);
  K.B.build(W.root,{cast:true}); K.S.build(W.root,{cast:false});
  GX.decalsDone();
  W.cps=(def.cps||[]).map(c=>{
    const surface=W.cpObj.find(p=>p.x===c.x&&p.z===c.z);
    return Object.assign({markY:surface?surface.y:0.8},c);
  });
  W.goal=def.goal; W.start=def.start;
  for(const l of W.looks) l.seen=false;
  for(const m of W.mem) m.seen=false;
  GX.rain(def.look.rain||0,def.look.wind||0);
  const sh=def.look.halfW||520; GX.L.halfW=sh; GX.L.halfH=def.look.halfH||430;
  if(def.onBuilt) def.onBuilt(K);
}
// the floor: one quad a cell, its corners darker where walls and things stand round it; the sides
// of every hole going down into the dark; the front edge of the floor as a slab; water a little below
function buildFloor(def){
  const B=K.S, occ=new Uint8Array((W.cols+1)*(W.rows+1));
  // darker at a corner the more cells round it have something standing on them (or a wall)
  const tall=new Uint8Array(W.cols*W.rows);
  for(const s of W.solids){ if(s.y1<14||s.noAO) continue; for(let r=Math.max(0,Math.floor(s.z0/TILE));r<=Math.min(W.rows-1,Math.floor((s.z1-1)/TILE));r++) for(let c=Math.max(0,Math.floor(s.x0/TILE));c<=Math.min(W.cols-1,Math.floor((s.x1-1)/TILE));c++) tall[key(c,r)]=1; }
  const occAt=(c,r)=>{ let n=0; for(const [dc,dr] of [[-1,-1],[0,-1],[-1,0],[0,0]]){ const cc=c+dc, rr=r+dr; if(rr<0) n+=1.3; else if(cc>=0&&cc<W.cols&&rr<W.rows&&tall[key(cc,rr)]) n++; } return n; };
  for(let r=0;r<=W.rows;r++) for(let c=0;c<=W.cols;c++) occ[r*(W.cols+1)+c]=occAt(c,r);
  const ao=(c,r)=>1-0.16*Math.min(2.4,occ[r*(W.cols+1)+c]);
  const F=v=>typeof v==='function'?v():v;
  const tileMat=ch=>{ const t=def.tiles[ch]||def.tiles['.']; if(typeof t.mat==='function') t.mat=t.mat(); return t.mat; };
  const sideMat=F(def.pitMat)||GX.plain('pitside','#2a2530');
  const deep=def.pitDepth||170;
  for(let r=0;r<W.rows;r++) for(let c=0;c<W.cols;c++){
    const v=W.cell[key(c,r)]; if(v!==1) continue;
    const x0=c*TILE, x1=x0+TILE, z0=r*TILE, z1=z0+TILE, ch=W.kind[key(c,r)], m=tileMat(ch);
    if(!W.own[key(c,r)]) B.quad(m,[x0,0,z1],[x1,0,z1],[x1,0,z0],[x0,0,z0],{ao:[ao(c,r+1),ao(c+1,r+1),ao(c+1,r),ao(c,r)]});
    // sides of holes and water next to this cell
    const side=(nc,nr)=>cellAt(nc,nr)!==1;
    const dw=[0.55,0.55,0.25,0.25];
    if(side(c,r+1)&&r+1<W.rows){ const w=cellAt(c,r+1)===2, d=w?-14:-deep; B.quad(sideMat,[x0,d,z1],[x1,d,z1],[x1,0,z1],[x0,0,z1],{ao:w?dw:[0.04,0.04,0.62,0.62]}); }
    if(side(c,r-1)&&r>0){ const w=cellAt(c,r-1)===2, d=w?-14:-deep; B.quad(sideMat,[x1,d,z0],[x0,d,z0],[x0,0,z0],[x1,0,z0],{ao:w?dw:[0.04,0.04,0.62,0.62]}); }
    if(side(c+1,r)&&c+1<W.cols){ const w=cellAt(c+1,r)===2, d=w?-14:-deep; B.quad(sideMat,[x1,d,z1],[x1,d,z0],[x1,0,z0],[x1,0,z1],{ao:w?dw:[0.04,0.04,0.62,0.62]}); }
    if(side(c-1,r)&&c>0){ const w=cellAt(c-1,r)===2, d=w?-14:-deep; B.quad(sideMat,[x0,d,z0],[x0,d,z1],[x0,0,z1],[x0,0,z0],{ao:w?dw:[0.04,0.04,0.62,0.62]}); }
  }
  // the front edge of the world: a slab under the front row
  const slab=F(def.slabMat)||sideMat;
  for(let c=0;c<W.cols;c++){ const v=W.cell[key(c,W.rows-1)]; if(v!==1) continue; const x0=c*TILE, x1=x0+TILE;
    B.quad(slab,[x0,-46,W.WZ],[x1,-46,W.WZ],[x1,0,W.WZ],[x0,0,W.WZ],{ao:[0.15,0.15,0.75,0.75]}); }
  // water: a sheet a little below the floor, moving slowly
  let any=false; const wm=F(def.waterMat);
  if(wm) for(let r=0;r<W.rows;r++) for(let c=0;c<W.cols;c++) if(W.cell[key(c,r)]===2){ any=true; const x0=c*TILE, x1=x0+TILE, z0=r*TILE, z1=z0+TILE;
    B.quad(wm,[x0,-14,z1],[x1,-14,z1],[x1,-14,z0],[x0,-14,z0]); }
  W.water=any?wm:null;
}

// ---------------------------------------------------------------- Nine
const EYES={}, SCARF={};
let cat=null, catGeo=null, sheetTex=null, auxTex=null;
function findEyes(ctx){
  let all; try{ all=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height); }catch(_){ return; }
  for(const k in INK.rects){ if(k[0]!=='n'||k[2]!=='_') continue; const r=INK.rects[k], d=new Uint8ClampedArray(r[2]*r[3]*4);
    for(let y=0;y<r[3];y++) d.set(all.data.subarray(((r[1]+y)*all.width+r[0])*4,((r[1]+y)*all.width+r[0]+r[2])*4),y*r[2]*4);
    const eyes=[], at=(x,y)=>(y*r[2]+x)*4, white=(x,y)=>{ if(x<0||y<0||x>=r[2]||y>=r[3]) return false; const o=at(x,y); return d[o+3]>128&&d[o]>245&&d[o+1]>245&&d[o+2]>245; };
    for(let y=0;y<r[3];y++) for(let x=0;x<r[2];x++){ const o=at(x,y);
      if(d[o+3]<128||Math.abs(d[o]-0x9a)>16||Math.abs(d[o+1]-0xd6)>16||Math.abs(d[o+2]-0xff)>16) continue;
      let e=null; for(const q of eyes) if(Math.abs(q.x/q.n-x)<3&&Math.abs(q.y/q.n-y)<3){ e=q; break; }
      if(!e) eyes.push(e={x:0,y:0,n:0,lit:false}); e.x+=x; e.y+=y; e.n++;
      for(let dy=1;dy<=3&&!e.lit;dy++) for(let dx=-2;dx<=2;dx++) if(white(x+dx,y-dy)){ e.lit=true; break; } }
    EYES[k]=eyes.filter(e=>e.lit&&e.n<=4).map(e=>[e.x/e.n+0.5,e.y/e.n+0.5]);
  }
}
// a second sheet laid out like Nine's: red, a one-pixel rim round her dark fur (top and sides);
// green, her whole shape (shown through things in front of her). The scarf's knot, per frame.
function makeAux(src){
  let all; try{ all=src.getImageData(0,0,src.canvas.width,src.canvas.height); }catch(_){ return null; }
  const Wd=all.width, H=all.height, d=all.data, c=document.createElement('canvas'); c.width=Wd; c.height=H;
  const x2=c.getContext('2d'); if(!x2) return null; const out=x2.createImageData(Wd,H), o=out.data;
  const op=(x,y)=>x>=0&&y>=0&&x<Wd&&y<H&&d[(y*Wd+x)*4+3]>128;
  const fur=(x,y)=>{ if(!op(x,y)) return false; const i=(y*Wd+x)*4; return d[i]+d[i+1]+d[i+2]<3*92; };
  for(const k in INK.rects){ if(k[0]!=='n'||k[2]!=='_') continue; const r=INK.rects[k], feet=r[3]-INK.foot-2;
    let sx=0, sy=0, sn=0, top=99;
    for(let y=r[1];y<r[1]+r[3];y++) for(let x=r[0];x<r[0]+r[2];x++){
      const i=(y*Wd+x)*4, ly=y-r[1];
      if(op(x,y)){ o[i+1]=ly<feet?255:0; o[i+3]=255;
        // An inner contour for the x-ray pass: no solid white blob when a
        // truck or press travels in front of Nine.
        if(!op(x-1,y)||!op(x+1,y)||!op(x,y-1)||!op(x,y+1)) o[i+2]=255;
        if(d[i+2]>200&&d[i]<110&&d[i+1]>95&&d[i+1]<175){ sx+=x-r[0]; sy+=ly; sn++; if(ly<top) top=ly; } continue; }
      if(ly>=feet) continue;
      if(fur(x,y+1)||fur(x-1,y)||fur(x+1,y)){ o[i]=255; o[i+3]=255; }
    }
    if(sn) SCARF[k]=[sx/sn,Math.min(top+1.5,sy/sn)];
  }
  x2.putImageData(out,0,0);
  const t=new T.CanvasTexture(c); t.magFilter=T.NearestFilter; t.minFilter=T.NearestFilter; t.generateMipmaps=false; return t;
}
function auxMat(ch,col,op,extra){
  const m=new T.MeshBasicMaterial(Object.assign({map:auxTex,color:col,transparent:true,opacity:op,depthWrite:false,fog:false},extra||{}));
  const sw=ch?'g':'r';
  m.onBeforeCompile=sh=>{
    const hidden=ch?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.28,0.74,1.12),auxT.b);':'';
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
      vec4 auxT=texture2D(map,vMapUv);
      if(auxT.${sw}<0.5) discard;
      ${hidden}`);
  };
  m.customProgramCacheKey=()=>'aux'+ch; return GX.spriteInk(m);
}
const SHEET=[0,0];
function buildCat(){
  const k=1.3, w=52*k, h=40*k, f=INK.foot*k;
  catGeo=new T.PlaneGeometry(w,h); catGeo.translate(0,h/2-f,0);
  const mat=new T.MeshBasicMaterial({map:sheetTex,transparent:true,alphaTest:0.5,depthWrite:true});
  // Black fur should stay black even on white tile. Give just the original
  // blue eyes and scarf their own minimum, independent of the room's lamps.
  mat.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
      vec4 coat=texture2D(map,vMapUv);
      float blue=smoothstep(0.24,0.60,coat.b);
      diffuseColor.rgb=coat.rgb*mix(min(diffuseColor.rgb,vec3(0.55)),
        max(diffuseColor.rgb,vec3(0.36,0.86,1.60)),blue);
      diffuseColor.a*=coat.a;`);
  };
  GX.spriteInk(mat);
  const root=new T.Group(); scene.add(root);
  const spr=new T.Mesh(catGeo,mat); root.add(spr);
  // her shape throws a shadow from the key light (the sheet's alpha cut out of it)
  spr.castShadow=true;
  spr.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:3201,map:sheetTex,alphaTest:0.5});
  cat={root,spr,k,w,h,f,mat,frame:''};
  if(auxTex){
    cat.rim=new T.Mesh(catGeo,auxMat(0,C('#aabfff'),0.7)); cat.rim.renderOrder=5; spr.add(cat.rim);
    cat.sil=new T.Mesh(catGeo,auxMat(1,C('#203784'),0.87,{depthFunc:T.GreaterDepth,polygonOffset:true,polygonOffsetUnits:-2})); cat.sil.renderOrder=9; spr.add(cat.sil);
  }
}
function setFrame(name){
  const r=INK.rects[name]||INK.rects.n2_idle; if(cat.frame===name) return; cat.frame=name;
  const u0=r[0]/SHEET[0], u1=(r[0]+r[2])/SHEET[0], v0=1-(r[1]+r[3])/SHEET[1], v1=1-r[1]/SHEET[1];
  const uv=catGeo.attributes.uv; uv.setXY(0,u0,v1); uv.setXY(1,u1,v1); uv.setXY(2,u0,v0); uv.setXY(3,u1,v0); uv.needsUpdate=true;
}

// another Nine-shaped sprite (the shadow that follows her): its own frames, its own colour
NX.catClone=function(col,parent){
  const geo=catGeo.clone(), m=new T.MeshBasicMaterial({map:sheetTex,transparent:true,alphaTest:0.5,color:new T.Color(col===undefined?0x050308:col),fog:false});
  K.disposable(m);
  GX.spriteInk(m);
  const mesh=new T.Mesh(geo,m); (parent||scene).add(mesh); let cur='';
  return {mesh,geo,mat:m,k:cat.k,f:cat.f,set(name){ const r=INK.rects[name]||INK.rects.n2_idle; if(cur===name) return; cur=name;
    const u0=r[0]/SHEET[0], u1=(r[0]+r[2])/SHEET[0], v0=1-(r[1]+r[3])/SHEET[1], v1=1-r[1]/SHEET[1], uv=geo.attributes.uv;
    uv.setXY(0,u0,v1); uv.setXY(1,u1,v1); uv.setXY(2,u0,v0); uv.setXY(3,u1,v0); uv.needsUpdate=true; },
    eyes(name){ return EYES[name]; }, tilt:()=>R.camTilt};
};
// ---------------------------------------------------------------- small helpers the traps use too
function shake(a){ if(R.calm) return; R.shake=Math.max(R.shake||0,a); }
function flash(col,a){ const c=GX.lin(col), k=R.calm?0.3:(a||1); R.flash=[c[0]*k*0.6,c[1]*k*0.6,c[2]*k*0.6]; }
function snd(name,vol,x){ if(!AU||!AU.ready) return; let v=vol===undefined?1:vol; if(x!==undefined){ v*=Math.max(0,1-Math.abs(x-N.x)/760); if(v<0.04) return; }
  const S=window.NX_SOUND; if(S&&S.play) S.play(name,v); else AU.play(name,v); }
function rsnd(name,vol,x){ const S=window.NX_SOUND; if(!S||!S.sfx) return; let v=vol===undefined?1:vol;
  if(x!==undefined){ v*=Math.max(0,1-Math.abs(x-N.x)/760); if(v<0.04) return; } S.sfx(name,v,x===undefined?null:x-R.camX); }
function ui(name){ const S=window.NX_SOUND; if(S&&S.ui) S.ui(name); }
function buzz(p){ const U=window.NX_UI; if(U&&U.buzz) U.buzz(p); }
function toast(s,you){ const p=P(); if(p) p.toast(s,you); }
NX.fx={shake,flash,snd,rsnd,ui,buzz,toast,emit:GX.emit};
// Eight world-space stamps, paced by the walk cels, not by the browser's refresh.
// The atlas points up (-z). Align the toes with the movement, alternating left/right.
const prints=Array.from({length:8},()=>({born:-Infinity}));
let nextPrint=0;
function clearTransientFX(){
  GX.clearParts();
  for(const p of prints) p.born=-Infinity;
  for(const t of TRAIL) t.a=0;
  trailT=ribA=R.cpT=0;
}
function onBoard(x,z,w=7,d=10){
  return baseFloor(x,z)===1&&baseFloor(x-w,z-d)===1&&baseFloor(x+w,z-d)===1&&
    baseFloor(x-w,z+d)===1&&baseFloor(x+w,z+d)===1;
}
GX.rainFloor=(x,z)=>onBoard(x,z,12,12);
function pawPrint(surface,st){
  if(N.on||!N.ground||N.y!==0||N.dead) return;
  const speed=Math.hypot(N.vx,N.vz); if(speed<30) return;
  const dx=N.vx/speed, dz=N.vz/speed, side=st===0?4:-4;
  const x=N.x-dx*6-dz*side, z=N.z-dz*6+dx*side;
  if(!onBoard(x,z)) return;
  const p=prints[nextPrint]; nextPrint=(nextPrint+1)%prints.length;
  p.x=x; p.z=z; p.dx=dx; p.dz=dz; p.born=R.t;
  p.wet=surface==='wet'||surface==='puddle'; p.dark=surface==='tile';
}
NX.fx.pawPrint=pawPrint;
function drawPrints(){
  for(const p of prints){
    const age=R.t-p.born, life=p.wet?1.04:0.72;
    if(age>=life) continue;
    if(!onBoard(p.x,p.z)){ p.born=-Infinity; continue; } // a hatch opened
    const a=1-Math.floor(5*age/life)/5;
    const ink=p.dark?D:A;
    ink.q(p.x,0.85,p.z,-p.dz*7,0,p.dx*10,p.dx*7,0,p.dz*10,
      p.dark?0.025:0.33,p.dark?0.02:0.53,p.dark?0.07:0.87,a*(p.dark?0.47:p.wet?0.33:0.14),GX.FX.PAW);
    if(p.wet&&age<0.24){ const r=6+Math.floor(age/0.06)*3; A.fl(p.x,0.9,p.z,r,r,0.4,0.65,1,0.22*(1-age/0.24),GX.FX.RING); }
  }
}
function bump(x,y,z,sp){
  if(sp<110||N.bumpT>0||N.dead) return; N.bumpT=0.4;
  GX.emit('dust',x,y+6,z,3,36,30); N.sqv-=5; buzz(6);
  const S=window.NX_SOUND; if(S&&S.bump) S.bump(surfaceAt(N.x,N.z)); }

// ---------------------------------------------------------------- life and death
function hud(lost){ const p=P(); if(p) p.updateLifeUI(R.lives,lost); }
// kind: the TRAP_QUOTES key (present.js) for the line; o.fall: she drops instead of being knocked
NX.die=function(kind,o){
  if(N.dead||N.clear||R.msg) return; o=o||{};
  N.dead=0.0001; N.why=kind; N.fallDeath=!!o.fall;
  R.lives=Math.max(0,R.lives-1); R.miss++; R.run.deaths++; hud(true);
  const p=P(); if(R.lives>0&&p) p.showQuote(p.deathQuote(R.lives,kind));
  const S=window.NX_SOUND; if(S&&S.duck) S.duck();
  if(o.fall){ snd('death',0.8); buzz([18,40,18]); return; }
  R.hitStop=0.075; buzz([32,30,22]);
  snd('death'); shake(o.shake||7); flash(o.flash||'#fff4e0',0.8); GX.emit('puff',N.x,N.y+18,N.z,10,90,70);
  if(o.parts) GX.emit(o.parts,N.x,N.y+14,N.z,12,140,160);
  N.vy=o.vy===undefined?280:o.vy; N.vx=o.vx||0; N.vz=o.vz||0;
};
function gameOver(){
  R.msg='over';
  if(AU&&AU.ready){ AU.play('gameover'); if(AU.stopMusic) AU.stopMusic(2.5); }
  const p=P(), cpn=R.cp&&R.cp.i>=0;
  p.showGameOver('STAGE '+(W.idx+1)+(cpn?' の道しるべから':' から'),()=>{
    R.lives=9; saveRun(); respawn(); hud();
    R.msg='story'; p.showStory([],stageCard(W.idx),startPlay);
  },name=>name==='retry'?ui('ui-start'):snd(name));
}
// put everything back as it was when she last passed a checkpoint, and Nine on it
function respawn(){
  clearTransientFX();
  const at=R.cp||{x:W.start.x,z:W.start.z};
  Object.assign(N,{x:at.x,z:at.z,y:at.y||0,vx:0,vz:0,vy:0,ground:true,dir:at.dir===undefined?0:at.dir,walk:0,land:0,dead:0,clear:false,idle:0,fade:0,sq:0,sqv:0,spawn:0,step:0,on:null,cut:false,why:null,pitKind:null,push:null,slip:false,jumpK:1});
  R.shake=0; R.hitStop=0; R.jumpBuf=0; R.coyote=0;
  W.cut.clear();
  for(const g of W.gims){ const Ty=NX.G[g.type]; if(Ty.reset&&!(g.persist&&g.done)) Ty.reset(g,false); }
  W.dyn.length=0;
  R.camX=camClampX(N.x+20); R.camLead=0; R.camZ=lookZ(N.z); R.camY=0;
}

// ---------------------------------------------------------------- one step of the game (1/120 s)
function sim(dt){
  R.t+=dt; GX.stepParts(dt);
  N.sqv+=(-210*N.sq-17*N.sqv)*dt; N.sq+=N.sqv*dt; N.spawn=Math.max(0,N.spawn-dt*2.6);
  if(R.msg==='title'){ titleSim(dt); return; }
  if(R.msg==='ending'){ if(NX.endingSim) NX.endingSim(dt); return; }
  if(R.msg) return;
  // the traps move first (so what Nine stands on is where it is now)
  W.dyn.length=0;
  for(const g of W.gims){ const Ty=NX.G[g.type]; if(Ty.sim) Ty.sim(g,dt); if(g.boxes) for(const b of g.boxes) if(b.on!==false) W.dyn.push(b); }
  if(N.clear){ clearSim(dt); return; }
  R.stageT+=dt; R.run.time+=dt;
  if(N.dead){
    N.dead+=dt;
    if(N.fallDeath){ N.vy-=GRAV*dt; N.y+=N.vy*dt; }
    else { N.vy-=GRAV*0.8*dt; N.y=Math.max(N.y+N.vy*dt,N.deadFloor===undefined?0:N.deadFloor); }
    if(R.lives<=0){ if(N.dead>0.9&&R.msg!=='over') gameOver(); return; }
    if(N.dead-dt<RESPAWN_WAIT-0.5&&N.dead>=RESPAWN_WAIT-0.5) rsnd('respawn',0.9);
    if(N.dead>RESPAWN_WAIT){ P().hideQuote(); respawn(); N.spawn=1; N.sq=-0.5; snd('meow',0.32); GX.emit('blue',N.x,14,N.z,12,70,50,true); GX.emit('glow',N.x,8,N.z,6,40,40); saveRun(); }
    return;
  }
  // input
  let ix=R.input.x, iz=R.input.z; const il=Math.hypot(ix,iz); if(il>1){ ix/=il; iz/=il; }
  const tx=ix*SPEED, tz=iz*SPEED, ak=(N.ground?1:AIRK)*dt*(N.slip?0.35:1);
  const app=(v,t)=>{ const a=(t===0?FRIC:(v*t<0?ACC*TURNK:ACC))*ak; return v<t?Math.min(t,v+a):Math.max(t,v-a); };
  N.vx=app(N.vx,tx); N.vz=app(N.vz,tz);
  if(il>0.2){ const a=Math.atan2(iz,ix), cur=N.dir*Math.PI/4; let d=a-cur; d=Math.atan2(Math.sin(d),Math.cos(d));
    if(Math.abs(d)>Math.PI/8+0.1) N.dir=((Math.round(a/(Math.PI/4))%8)+8)%8; }
  if(R.input.jump){ R.jumpBuf=0.12; R.input.jump=false; }
  R.jumpBuf=Math.max(0,R.jumpBuf-dt);
  R.coyote=N.ground?COYOTE:Math.max(0,R.coyote-dt);
  if(R.jumpBuf>0&&(N.ground||(R.coyote>0&&N.vy<=0))){ N.vy=JUMP*(N.jumpK||1); N.ground=false; N.on=null; R.jumpBuf=0; R.coyote=0; N.cut=false; N.jumpT=R.t; N.jumpX=N.x; N.jumpZ=N.z;
    snd('jump'); GX.emit('dust',N.x,N.y+1,N.z,4,46,20,true); N.sqv=-11; for(const g of W.gims){ const Ty=NX.G[g.type]; if(Ty.onJump) Ty.onJump(g); } }
  if(!N.ground&&!N.cut&&N.vy>0&&!R.input.hold){ N.vy*=CUTK; N.cut=true; }
  // carried: a thing she stands on that moves takes her with it; a belt or a wind pushes
  let px=(N.push?N.push[0]:0)*dt, pz=(N.push?N.push[1]:0)*dt; N.push=null;
  if(N.ground&&N.on&&(N.on.vx||N.on.vz)&&W.dyn.includes(N.on)){ px+=N.on.vx*dt; pz+=N.on.vz*dt; }
  const b=W.def.bounds||[0,W.WX,0,W.WZ];
  separate(b); // this tick's moving obstacles are now in W.dyn
  if(N.dead) return;
  moveAxis(true,N.vx*dt+px,b[0],b[1]);
  if(N.dead) return;
  moveAxis(false,N.vz*dt+pz,b[2],b[3]);
  if(N.dead) return;
  // up and down
  let gy=groundAt(N.x,N.z,N.y), gon=groundOn;
  if(N.ground){
    if(gy<N.y-0.5){
      // a small step down: she walks down it; more: she falls
      if(gy>=N.y-STEP&&gy>-1e8){ N.y=gy; N.on=gon; }
      else { N.ground=false; N.vy=Math.min(N.vy,0); N.on=null; }
    } else { if(gy>N.y) N.y=gy; N.on=gon; }
    // riding something that moves up or down
    if(N.on&&N.on.vy) N.y=N.on.y1;
  }
  if(!N.ground){
    N.vy-=GRAV*(N.vy<0?FALLK:1)*dt; const py=N.y; N.y+=N.vy*dt;
    if(N.vy>0){ const c=ceilAt(N.x,N.z,py,N.y); if(c){ N.y=c.y0-BODY; N.vy=0; N.cut=true; if(c.onHead) c.onHead(c); } }
    gy=groundAt(N.x,N.z,py); gon=groundOn;
    // A low step or a lip can come under the paws horizontally between
    // ticks. groundAt already limits the catch to STEP and the drop to LIP.
    if(N.vy<=0&&N.y<=gy&&gy>-1e8){
      const hard=Math.min(1,-N.vy/520);
      N.y=gy; N.vy=0; N.ground=true; N.on=gon; N.land=0.1;
      const S=window.NX_SOUND; if(S&&S.land) S.land(surfaceAt(N.x,N.z),hard);
      GX.emit('dust',N.x,N.y+1,N.z,4+Math.round(hard*4),40+40*hard,22,true); N.sqv=6+12*hard; if(hard>0.6) buzz(8);
      for(const g of W.gims){ const Ty=NX.G[g.type]; if(Ty.onLand) Ty.onLand(g,gon); }
    }
    // water, then the drop
    if(!N.ground){
      if(baseFloor(N.x,N.z)===2&&N.y<-6&&gy<-1e8){ GX.emit('splash',N.x,-12,N.z,16,120,170); GX.emit('drop',N.x,-12,N.z,10,90,140); snd('splash',0.8); NX.die('water',{fall:true}); N.vy=-60; return; }
      if(N.y<-34) NX.die(N.pitKind||'pit',{fall:true});
    }
  }
  if(N.dead) return;
  // A change in height can invalidate a previously legal XZ position too.
  if(separate(b)&&N.ground){
    const floor=groundAt(N.x,N.z,N.y);
    if(floor<N.y-STEP){ N.ground=false; N.on=null; }
    else { N.y=floor; N.on=groundOn; }
  }
  if(N.dead) return;
  N.land=Math.max(0,N.land-dt); N.bumpT=Math.max(0,(N.bumpT||0)-dt);
  // paws
  const sp=Math.hypot(N.vx,N.vz), st=Math.floor(N.walk/14)%4;
  if(N.ground&&sp>30&&st!==N.step&&(st===0||st===2)){ const S=window.NX_SOUND, sf=surfaceAt(N.x,N.z); if(S&&S.paw) S.paw(sf,Math.min(1,sp/SPEED));
    pawPrint(sf,st);
    if(sf==='wet'||sf==='puddle') GX.emit('splash',N.x,N.y+1,N.z,3,40,60);
    else if(sp>150&&sf!=='paper'&&sf!=='water') GX.emit('step',N.x-N.vx*0.05,N.y+1.5,N.z-N.vz*0.05,1,18,12); }
  N.step=st;
  // the camera leads a little where she walks
  R.camLead+=(Math.max(-70,Math.min(70,N.vx*0.4))-R.camLead)*(1-Math.exp(-2.5*dt));
  R.camX+=(camClampX(N.x+20+R.camLead)-R.camX)*(1-Math.exp(-7*dt));
  R.camZ+=(lookZ(N.z)-R.camZ)*(1-Math.exp(-3*dt));
  R.camY+=((N.ground?Math.max(0,N.y)*0.6:R.camY)-R.camY)*(1-Math.exp(-3*dt));
  N.walk+=Math.hypot(N.vx,N.vz)*dt;
  N.idle=(N.ground&&sp<10&&!R.input.x&&!R.input.z)?N.idle+dt:0;
  // the things of the night: a word when she stands by them
  if(N.idle>0.7) for(const l of W.looks) if(!l.seen&&Math.abs(N.x-l.x)<l.w&&(l.z===undefined||l.z===null||Math.abs(N.z-l.z)<90)){ l.seen=true; toast(l.t); break; }
  // your voice, remembered, as she passes (the last night)
  for(const m of W.mem) if(!m.seen&&N.x>m.x){ m.seen=true; toast(m.t,true); }
  // checkpoints
  for(let i=0;i<W.cps.length;i++){ const c=W.cps[i]; if(N.x>c.x&&(!R.cp||R.cp.i<i)&&N.ground){
    R.cp={x:c.x+(c.dx||10),z:c.z,y:c.y||0,i,dir:0}; toast(c.t||'ここからまた歩ける'); rsnd('cushion',1,c.x); buzz(14); R.cpT=1; c.lit=true;
    GX.emit('glow',c.x,10,c.z,8,92,86); GX.emit('blue',c.x,8,c.z,8,115,50,true); saveRun(); } }
  // the way out
  const gl=W.goal; if(gl&&!N.clear&&N.ground&&Math.abs(N.x-gl.x)<(gl.w||28)&&Math.abs(N.z-gl.z)<(gl.d||22)&&(!gl.open||gl.open())){
    N.clear=true; R.clearT=0; N.vx=N.vz=0; if(gl.sound!==false) rsnd('door-open'); if(AU&&AU.stopMusic) AU.stopMusic(1.8); if(gl.onReach) gl.onReach(); }
}
// through the door: it opens, Nine walks into the light; then the card, your side of the night, the next
function clearSim(dt){
  const t0=R.clearT; R.clearT+=dt; const t=R.clearT, gl=W.goal;
  if(t0<1.0&&t>=1.0){ snd('meow',0.7); flash('#bccbe8',0.7); }
  if(t>0.35){ const dir=gl.exit||[0,-1]; N.dir=dir[1]<0?6:dir[0]>0?0:2; N.vx=dir[0]*60; N.vz=dir[1]*60; N.x+=N.vx*dt; N.z+=N.vz*dt; N.walk+=60*dt; N.fade=Math.min(1,(t-0.35)/0.8); }
  if(t0<1.7&&t>=1.7){ R.msg='clear'; P().setHud(false); stageCleared(); }
}

// ---------------------------------------------------------------- the camera
function camClampX(x){ const m=Math.max(330/(R.zoom||1),(R.viewW||0)*0.43); return Math.max(m,Math.min(W.WX-m,x)); }
function lookZ(z){ return W.WZ*0.46+(R.zf||0)*(z-W.WZ*0.46); }
NX.camClampX=camClampX;
const Q=NX.Q={level:2,shadow:1024};
const touch=('ontouchstart' in window)||navigator.maxTouchPoints>0;
function setTier(tier){
  Q.level=tier; Q.shadow=[512,1024,1536][tier];
  if(GX.L.key) GX.setShadowSize(Q.shadow);
}
NX.setQuality=function(value){
  NX.fixedQ=value===0||value===1||value===2;
  setTier(NX.fixedQ?value:touch?1:2);
  if(R.ready){
    PACE.good=PACE.ups=PACE.cnt=PACE.winT=PACE.acc=0;
    PACE.cool=3;
    size();
  }
};
function size(){
  const Wd=window.innerWidth||844, H=window.innerHeight||390, dpr=window.devicePixelRatio||1;
  const grid=GX.grid(Wd,H,dpr,Q.level);
  // Screen-sized CSS and a small backing store. The browser presents each
  // texel as an integer block of physical pixels; HTML stays native resolution.
  renderer.setSize(grid.w,grid.h,false);
  const style=renderer.domElement.style;
  style.width=(grid.w*grid.scale/dpr)+'px'; style.height=(grid.h*grid.scale/dpr)+'px';
  cam.aspect=Wd/H;
  const back=Math.max(1,1.9/cam.aspect), zm=R.zoom||1;
  R.camH=26+444*back/zm; R.camD=603*back/zm; R.camTilt=GX.tilt;
  R.viewW=2*Math.tan(Math.PI/12)*Math.hypot(R.camH-26,R.camD)*grid.w/grid.h;
  GX.billboardUp(Math.cos(R.camTilt),-Math.sin(R.camTilt));
  post.setSize(grid,Q.level);
  R.pauseDrawn=false;
}
NX.size=size;
NX.project=(x,y,z)=>{
  const v=new T.Vector3(x,y,z).project(cam), p=post.info, k=p.scale/(window.devicePixelRatio||1);
  return [(v.x*0.5+0.5)*p.w*k,(0.5-v.y*0.5)*p.h*k,v.z];
};

// ---------------------------------------------------------------- drawing
let ribA=0; const ribD=[0,-1,0];
const TRAIL=[]; for(let i=0;i<10;i++) TRAIL.push({x:0,y:0,z:0,a:0}); let trailI=0, trailT=0;
const LIT=[0,0,0];
function drawScarf(dt,sx,sy,ct,st,dead){
  const sc=SCARF[cat.frame], show=!dead&&cat.root.visible&&N.fade<0.5&&!(N.spawn>0.3);
  ribA+=((show?1:0)-ribA)*Math.min(1,dt*8);
  if(!sc||ribA<0.03) return;
  const away=N.dir>=5&&N.dir<=7, ax=N.x+(sc[0]-26)*cat.k*sx, ay=N.y+((40-sc[1])*cat.k-cat.f)*sy/ct, az=N.z+(away?0.8:-0.6);
  const wx=-N.vx, wy=-N.vy*0.4-45, wz=-N.vz, wl=Math.hypot(wx,wy,wz)||1, kk=Math.min(1,dt*10);
  ribD[0]+=(wx/wl-ribD[0])*kk; ribD[1]+=(wy/wl-ribD[1])*kk; ribD[2]+=(wz/wl-ribD[2])*kk;
  const fl=Math.min(1,Math.hypot(N.vx,N.vz,N.vy*0.5)/180);
  let px=ax, py=ay, pz=az;
  const L0=LIT[0]*1.4+0.05, L1=LIT[1]*1.4+0.05, L2=LIT[2]*1.4+0.08;
  for(let i=0;i<3;i++){
    const wave=Math.sin(R.t*17-i*1.25)*0.55*fl*(0.45+0.3*i), dy=ribD[1]+wave, n=Math.hypot(ribD[0],dy,ribD[2])||1;
    const L=4.6-i*0.4, qx=px+ribD[0]/n*L, qy=Math.max(N.y+1,py+dy/n*L), qz=pz+ribD[2]/n*L;
    const ux=(qx-px)/2, uy=(qy-py)/2, uz=(qz-pz)/2;
    let rx=uy*ct-uz*st, ry=-ux*ct, rz=ux*st; const rl=Math.hypot(rx,ry,rz)||1, w=(2.3-i*0.5)/rl; rx*=w; ry*=w; rz*=w;
    const sh=i%2?0.8:1;
    D.q((px+qx)/2,(py+qy)/2,(pz+qz)/2,rx,ry,rz,ux*1.2,uy*1.2,uz*1.2,0.24*sh*L0*3,0.52*sh*L1*2,0.94*sh*L2*1.6,ribA,GX.FX.SQ);
    px=qx; py=qy; pz=qz;
  }
}
function drawNine(dt,now){
  const dead=N.dead>0;
  let pose='idle';
  if(!N.ground&&!dead) pose=N.vy>120?'rise':N.vy<-120?'fall':'apex';
  else if(N.land>0) pose='land';
  else if(Math.hypot(N.vx,N.vz)>30) pose='walk'+(Math.floor(N.walk/14)%4);
  else if(N.idle>2.5) pose=(R.t%4.1)<0.14?'sitBlink':'sit';
  else pose=(R.t%3.2)<0.12?'idleBlink':'idle';
  if(dead) pose=N.fallDeath?'fall':'rise';
  setFrame('n'+N.dir+'_'+pose);
  cat.root.position.set(N.x,N.y,N.z);
  cat.spr.rotation.z=dead&&!N.fallDeath?Math.min(1,N.dead*4)*1.2:0;
  cat.root.visible=!(dead&&!N.fallDeath&&N.dead>0.75&&Math.floor(N.dead*12)%2)&&N.fade<0.98&&(R.msg!=='ending'||R.endCat);
  const sq=Math.max(-0.9,Math.min(0.9,N.sq||0)), sp=N.spawn||0, fk=(1-N.fade*0.5)*(1-0.35*sp*sp), sx=fk*(1+0.14*sq), sy=fk*(1-0.14*sq);
  const ct=Math.cos(R.camTilt), st=Math.sin(R.camTilt); cat.spr.scale.set(sx,sy/ct,fk);
  // her light: what falls where she stands, never quite black (she is a black cat on a dark floor)
  GX.lightAt(N.x,N.y+18,N.z,LIT);
  const lum=Math.max(LIT[0],LIT[1],LIT[2]), lo=0.16, gain=1.25, k=lum<lo?lo/Math.max(lum,1e-4):1;
  cat.mat.color.setRGB(Math.min(2.2,LIT[0]*k*gain+0.02),Math.min(2.2,LIT[1]*k*gain+0.02),Math.min(2.2,LIT[2]*k*gain+0.04));
  if(cat.rim) cat.rim.material.opacity=Math.min(1,(0.85-0.45*Math.min(1,lum*1.4)+0.5*sp)*(1-N.fade)*(dead?0.5:1));
  // shadows: a soft one under her (smaller as she rises); her eyes' blue on the floor in the dark
  const gy=groundAt(N.x,N.z,N.y+1);
  if(gy>-1e8&&cat.root.visible){ const h=Math.max(0,N.y-gy), kk=Math.max(0.35,1-h/120);
    D.fl(N.x,gy+0.6,N.z+2,15*kk*(1+0.12*sq),8*kk,0.02,0.015,0.05,0.55*kk);
    const dk=1-Math.min(1,lum*2.2); if(dk>0.05) A.fl(N.x,gy+0.5,N.z+3,24*kk,12*kk,0.16,0.3,0.7,0.24*dk*kk*(1-N.fade)); }
  // her eyes glow; fast, they leave a short trail
  const ey=EYES[cat.frame];
  if(ey&&ey.length&&cat.root.visible&&!dead&&N.fade<0.9){
    const pulse=0.84+0.16*Math.sin(now*2.3), boost=(1+1.6*sp)*(0.8+0.8*(1-Math.min(1,lum*1.5)));
    let cx=0, cy=0, cz=0;
    for(const e of ey){ const ex=(e[0]-26)*cat.k*sx, ely=((40-e[1])*cat.k-cat.f)*sy, wx=N.x+ex, wy=N.y+ely/ct+st*1.6, wz=N.z+ct*1.6;
      A.bb(wx,wy,wz,3.2,0.7,1.15,1.6,0.95*pulse*boost); A.bb(wx,wy,wz,9,0.3,0.6,1.3,0.22*pulse*boost); cx+=wx; cy+=wy; cz+=wz; }
    cx/=ey.length; cy/=ey.length; cz/=ey.length;
    trailT+=dt; const fast=!N.ground||Math.hypot(N.vx,N.vz)>150;
    if(fast&&trailT>1/40){ trailT=0; const t=TRAIL[trailI=(trailI+1)%TRAIL.length]; t.x=cx; t.y=cy; t.z=cz; t.a=0.5; }
  }
  drawScarf(dt,sx,sy,ct,st,dead);
  for(const t of TRAIL){ if(t.a<=0) continue; t.a-=dt*2.4; A.bb(t.x,t.y,t.z,2.6+3*(0.5-t.a),0.5,0.9,1.5,Math.max(0,t.a)*0.7); }
}
let lastNow=0;
function draw(dt){
  dt=dt||1/60; const now=performance.now()/1000; lastNow=now;
  // the traps and the stage's own moving things
  for(const g of W.gims){ const Ty=NX.G[g.type]; if(Ty.draw) Ty.draw(g,dt,D,A,now); }
  if(W.def&&W.def.draw) W.def.draw(K,dt,D,A,now);
  if(W.water&&W.water.map){ W.water.map.offset.x=(now*0.012)%1; W.water.map.offset.y=(now*0.02)%1; }
  // the camera: along the strip, the whole depth in view, shaking in smooth waves
  const sh=R.shake||0, w1=now*41, w2=now*67;
  const ox=sh*0.5*(0.62*Math.sin(w1)+0.38*Math.sin(w2*1.37+1.1)), oy=sh*0.5*(0.62*Math.sin(w1*1.13+2.3)+0.38*Math.sin(w2+0.4));
  // More headroom for the tall back wall while keeping the front edge on
  // screen. The ending retains its authored tracking shot and dolly.
  const ly=(R.msg==='ending'?26:48)+R.camY;
  const aim=GX.frameCamera(cam,R.camX+ox,ly+oy,R.camZ,Math.hypot(R.camH-26,R.camD));
  GX.updateLights(aim.x,aim.y,aim.z,dt,now);
  // the glows that stay (bulbs, windows, signs)
  for(const g of W.glows){ if(g.on&&!g.on()) continue; const f=g.flick?1-g.flick*(0.5+0.5*Math.sin(now*13+g.ph*7))*(0.6+0.4*Math.sin(now*37.7+g.ph)):1, a=g.a*f*(g.pulse?g.pulse(now):1);
    if(g.quad){ const q=g.quad; A.q(g.x,g.y,g.z,q[0],q[1],q[2],q[3],q[4],q[5],g.c[0],g.c[1],g.c[2],a,g.cell||GX.FX.SOFT); }
    else if(g.flat) A.fl(g.x,g.y,g.z,g.s,g.d||g.s,g.c[0],g.c[1],g.c[2],a,g.cell||GX.FX.SOFT,g.ang); else if(g.up) A.up(g.x,g.y,g.z,g.s,g.h||g.s,g.c[0],g.c[1],g.c[2],a,g.cell||GX.FX.CONE); else A.bb(g.x,g.y,g.z,g.s,g.c[0],g.c[1],g.c[2],a,g.cell||GX.FX.SOFT,g.sy); }
  // dust in the light: slow drifting, twinkling as it turns
  for(const m of W.motes){ const t=now*0.05*m.sp;
    const u=(m.u+t+0.04*Math.sin(now*0.3+m.ph))%1, v=(m.v+0.5+0.5*Math.sin(now*0.11*m.sp+m.ph))*0.5, w=(m.w+0.03*Math.sin(now*0.17+m.ph*2))%1;
    const tw=0.5+0.5*Math.sin(now*(1.3+m.sp)+m.ph*3), edge=Math.min(1,u*6,(1-u)*6);
    const x=m.x0+(m.x1-m.x0)*u;
    if(Math.abs(x-R.camX)>900||tw<0.23) continue;
    const star=tw>0.96&&m.w<0.25;
    A.bb(x,m.y0+(m.y1-m.y0)*v,m.z0+(m.z1-m.z0)*w,star?4:1,m.c[0],m.c[1],m.c[2],
      (star?0.67:0.27)*Math.ceil(tw*tw*5)*0.2*edge,star?GX.FX.STAR:GX.FX.SQ); }
  // checkpoints: unlit, a dim mark; lit, a cool glow (and a burst as it lights)
  for(let i=0;i<W.cps.length;i++){
    const c=W.cps[i], b=c.lit&&R.cp&&R.cp.i===i?(R.cpT||0):0;
    D.fl(c.x,c.markY,c.z,17,17,0.035,0.025,0.08,0.61,GX.FX.DISC);
    if(c.lit){
      A.fl(c.x,c.markY,c.z,10,12,0.35,1.2,1.6,0.86,GX.FX.PAW);
      A.fl(c.x,0.6,c.z,36+60*b,22+30*b,0.35,0.6,1.3,0.16+0.06*Math.sin(now*3)+0.4*b);
      if(b>0){ const r=18+40*(1-b); A.fl(c.x,c.markY,c.z,r,r,0.34,0.88,1.55,b*0.6,GX.FX.RING); }
    } else A.fl(c.x,c.markY,c.z,10,12,1,0.85,0.63,0.3+0.08*Math.sin(now*2),GX.FX.PAW);
  }
  drawPrints();
  if(R.msg!=='ending'||R.endCat) drawNine(dt,now);
  GX.drawParts(D,A);
  GX.drawRain(A,dt,R.camX,R.camZ,W.def&&W.def.look.rainTint,Q.level);
  D.end(); A.end();
  post.render(scene,cam,W.def?W.def.look:{},R.flash,R.fade);
}

// ---------------------------------------------------------------- the flow of a game
// title → (prologue) → a stage's story and card → play → the card with the time → your side of
// that night → the next stage … → the last door → the ending (ending.js) → the credits → title
function stageCard(i){ const d=NX.STAGES[i]; return {no:'STAGE '+(i+1),name:d.name}; }
NX.stageCard=stageCard;
function startPlay(){
  R.msg=null; P().setHud(true); hud();
  const lk=W.def.look; if(AU&&AU.ready){ AU.music(W.def.music||W.def.theme); if(AU.setRain) AU.setRain(0); }
  const U=window.NX_UI; if(U&&U.onPlay) U.onPlay();
  const p=P(); p.setStageLabel('STAGE '+(W.idx+1));
  if(!R.hinted){ R.hinted=true; setTimeout(()=>toast(document.body.classList.contains('touch')?(R.swap?'右側で歩く　左側で跳ぶ':'左側で歩く　右側で跳ぶ'):'矢印で歩く　スペースで跳ぶ'),700); }
  void lk;
}
NX.startPlay=startPlay;
// a stage from its start (cp: a checkpoint to stand at, from a saved game)
function enterStage(i,o){
  o=o||{};
  buildStage(i);
  R.cp=null; R.stageT=0; R.miss=0;
  if(o.cp!==undefined&&o.cp>=0&&W.cps[o.cp]){ const c=W.cps[o.cp]; R.cp={x:c.x+(c.dx||10),z:c.z,y:c.y||0,i:o.cp,dir:0}; for(let k=0;k<=o.cp;k++) W.cps[k].lit=true; }
  for(const g of W.gims){ g.done=false; }
  respawn(); hud();
  R.run.stage=i; if(!o.title) saveRun();
  const S=window.NX_SOUND; if(S&&S.stage) S.stage(W.def);
}
NX.enterStage=enterStage;
function playStage(i,o){
  o=o||{}; enterStage(i,o);
  R.msg='story'; const p=P();
  const story=o.noStory?[]:W.def.story;
  const go=()=>p.showStory(story,stageCard(i),startPlay);
  if(o.prologue) p.showStory(p.PROLOGUE,null,go); else go();
}
NX.playStage=playStage;
function stageCleared(){
  const U=window.NX_UI, i=W.idx, d=W.def, p=P();
  R.run.stage=i+1; saveRun({clearedStage:i});
  const next=()=>{
    // your side of the same night, then the next night (or home)
    const after=()=>{ if(i+1<NX.STAGES.length) playStage(i+1); else NX.startEnding(); };
    if(d.storyYou&&d.storyYou.length) p.showStory(d.storyYou,null,after,true); else after();
  };
  if(U&&U.result) U.result({stage:i,name:d.name,time:R.stageT,miss:R.miss},next); else next();
}
// the title: the first stage's room at night, Nine by the door, the camera drifting
function titleSim(dt){
  R.titleT=(R.titleT||0)+dt; N.idle=9;
  for(const g of W.gims){ const Ty=NX.G[g.type]; if(Ty.title) Ty.title(g,dt); }
  R.camX=N.x-R.viewW*0.275+10*Math.sin(R.titleT*0.22); R.camZ=lookZ(N.z); R.camY=0;
}
function toTitle(){
  R.msg='title'; P().setHud(false); R.fade=0; R.endCat=false; if(renderer) size();
  enterStage(0,{title:true}); const t=W.def.titleSpot||{x:W.goal.x-70,z:96,dir:6};
  Object.assign(N,{x:t.x,z:t.z,y:0,dir:t.dir,idle:9,ground:true,dead:0,fade:0,clear:false});
  R.titleT=0; R.camX=N.x-R.viewW*0.275; R.camZ=lookZ(N.z);
  const el=document.getElementById('titleScreen'); if(el){ el.classList.remove('hide'); el.style.display=''; }
  const U=window.NX_UI; if(U&&U.onTitle) U.onTitle();
  if(AU&&AU.ready) AU.music('title');
}
NX.toTitle=toTitle;
// from the title's menu
function audioOn(){ if(AU){ if(!AU.ctx) AU.init(); AU.unlock(); } const S=window.NX_SOUND, U=window.NX_UI; if(S&&S.init) S.init(); if(U&&U.onStart) U.onStart(); }
function hideTitle(){ const el=document.getElementById('titleScreen'); if(el) el.classList.add('hide'); }
NX.newGame=function(){ if(R.msg!=='title') return; audioOn(); ui('ui-start'); hideTitle();
  R.lives=9; R.run={stage:0,lives:9,deaths:0,time:0}; P().instant=true; playStage(0,{prologue:true}); };
NX.continueGame=function(){ if(R.msg!=='title') return; const s=loadRun(); if(!s){ NX.newGame(); return; } audioOn(); ui('ui-start'); hideTitle();
  R.run={stage:s.stage,lives:s.lives||9,deaths:s.deaths||0,time:s.time||0}; R.lives=R.run.lives; P().instant=true;
  if(s.stage>=NX.STAGES.length){ NX.startEnding(); return; }
  playStage(s.stage,{cp:s.cp}); };
NX.selectStage=function(i){ if(R.msg!=='title') return; audioOn(); ui('ui-start'); hideTitle();
  R.lives=9; R.run={stage:i,lives:9,deaths:0,time:0,practice:true}; P().instant=true; playStage(i); };

// ---------------------------------------------------------------- saving (on this device)
const SKEY='nekonine.extra.run', PKEY='nekonine.extra.progress';
function saveRun(o){
  R.run.lives=R.lives; if(NX.noSave||R.msg==='title') return;
  const s={stage:R.run.stage,lives:R.lives,deaths:R.run.deaths,time:R.run.time,cp:R.cp?R.cp.i:-1,v:1};
  try{ localStorage.setItem(SKEY,JSON.stringify(s)); }catch(_){}
  if(o&&o.clearedStage!==undefined){ const p=loadProgress(); p.reached=Math.max(p.reached||0,o.clearedStage+1); try{ localStorage.setItem(PKEY,JSON.stringify(p)); }catch(_){} }
}
function loadRun(){ try{ const s=JSON.parse(localStorage.getItem(SKEY)||'null'); return s&&typeof s.stage==='number'?s:null; }catch(_){ return null; } }
function loadProgress(){ try{ return JSON.parse(localStorage.getItem(PKEY)||'{}')||{}; }catch(_){ return {}; } }
function clearRun(){ try{ localStorage.removeItem(SKEY); }catch(_){} }
NX.loadRun=loadRun; NX.loadProgress=loadProgress; NX.clearRun=clearRun;
NX.markCleared=function(){ const p=loadProgress(); p.reached=NX.STAGES.length; p.cleared=(p.cleared||0)+1; try{ localStorage.setItem(PKEY,JSON.stringify(p)); }catch(_){} clearRun(); };

// ---------------------------------------------------------------- controls
function controls(){
  const keys={};
  const upd=()=>{ R.input.x=(keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyA?1:0); R.input.z=(keys.ArrowDown||keys.KeyS?1:0)-(keys.ArrowUp||keys.KeyW?1:0); };
  window.addEventListener('keydown',e=>{
    // Range keys, checkboxes and native Enter/Space clicks belong to menus.
    if(e.repeat||e.defaultPrevented||R.paused||R.msg==='title'||e.target.closest?.('button,input,.sheet')) return;
    keys[e.code]=true;
    if(e.code==='Space'||e.code==='KeyZ'||e.code==='KeyJ'||e.code==='Enter'){ e.preventDefault();
      if(R.msg==='story'){ ui('ui-page'); P().skipStory(); } else if(R.msg==='ending'){ if(NX.endingTap) NX.endingTap(); } else if(!R.msg&&e.code!=='Enter'){ R.input.jump=true; R.input.hold=true; } }
    upd(); });
  window.addEventListener('keyup',e=>{ if(!keys[e.code]) return; keys[e.code]=false; if(e.code==='Space'||e.code==='KeyZ'||e.code==='KeyJ') R.input.hold=!!(keys.Space||keys.KeyZ||keys.KeyJ); upd(); });
  P().wire(n=>n==='page'?ui('ui-page'):n==='retry'?ui('ui-start'):snd(n));
  const base=document.getElementById('stickBase'), knob=document.getElementById('stickKnob'), jb=document.getElementById('jump');
  let sid=null, sx=0, sy=0; const jids=new Set();
  const safe={l:0,r:0,t:0,b:0}, probe=document.createElement('div');
  probe.style.cssText='position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);
  const readSafe=()=>{ const c=getComputedStyle(probe); safe.t=parseFloat(c.paddingTop)||0; safe.r=parseFloat(c.paddingRight)||0; safe.b=parseFloat(c.paddingBottom)||0; safe.l=parseFloat(c.paddingLeft)||0; };
  readSafe(); window.addEventListener('resize',readSafe);
  const show=(on,x,y)=>{ base.style.display=knob.style.display=on?'block':'none'; if(!on) return;
    const Wd=window.innerWidth, H=window.innerHeight, m=58, bx=Math.max(safe.l+m,Math.min(Wd-safe.r-m,sx)), by=Math.max(safe.t+m,Math.min(H-safe.b-m,sy));
    base.style.transform='translate3d('+bx+'px,'+by+'px,0)'; knob.style.transform='translate3d('+(bx+x-sx)+'px,'+(by+y-sy)+'px,0)'; };
  const jumpSide=x=>R.swap?x<=window.innerWidth*0.4:x>=window.innerWidth*0.6;
  R.jumps=0; try{ if(localStorage.getItem('nekonine.extra.learned')) document.body.classList.add('learned'); }catch(_){}
  const release=()=>{
    sid=null; jids.clear();
    for(const code in keys) keys[code]=false;
    R.input.x=R.input.z=R.jumpBuf=0; R.input.hold=R.input.jump=false;
    show(false); jb.classList.remove('on');
  };
  window.addEventListener('blur',release);
  R.releaseTouch=release;
  window.addEventListener('touchstart',e=>{ document.body.classList.add('touch');
    for(const t of e.changedTouches){
      if(R.msg||R.paused) continue;
      if(t.target&&t.target.closest&&t.target.closest('button,.sheet')) continue;
      if(t.target===jb||jumpSide(t.clientX)){ jids.add(t.identifier); R.input.jump=true; R.input.hold=true; jb.classList.add('on');
        if(++R.jumps===6){ document.body.classList.add('learned'); try{ localStorage.setItem('nekonine.extra.learned','1'); }catch(_){} } continue; }
      if(sid===null){ sid=t.identifier; sx=t.clientX; sy=t.clientY; show(true,sx,sy); document.body.classList.add('moved'); }
    }
    if(!R.msg&&!R.paused&&e.cancelable&&!(e.target&&e.target.closest&&e.target.closest('button,.sheet'))) e.preventDefault();
  },{passive:false});
  window.addEventListener('touchmove',e=>{ for(const t of e.changedTouches) if(t.identifier===sid){
      let dx=t.clientX-sx, dy=t.clientY-sy; let l=Math.hypot(dx,dy); const M=44, DZ=7;
      if(l>M*1.35){ const k=(l-M*1.35)/l; sx+=dx*k; sy+=dy*k; dx=t.clientX-sx; dy=t.clientY-sy; l=Math.hypot(dx,dy); }
      if(l>M){ dx*=M/l; dy*=M/l; l=M; }
      const m=l<DZ?0:Math.min(1,(l-DZ)/(M*0.8-DZ));
      R.input.x=l>0?dx/l*m:0; R.input.z=l>0?dy/l*m:0; show(true,sx+dx,sy+dy); }
    if(e.cancelable&&!(e.target&&e.target.closest&&e.target.closest('.sheet'))) e.preventDefault(); },{passive:false});
  const end=e=>{ for(const t of e.changedTouches){ if(t.identifier===sid){ sid=null; R.input.x=R.input.z=0; show(false); }
      if(jids.delete(t.identifier)&&!jids.size){ R.input.hold=false; jb.classList.remove('on'); } } };
  window.addEventListener('touchend',end); window.addEventListener('touchcancel',end);
  document.addEventListener('gesturestart',e=>e.preventDefault());
  document.addEventListener('contextmenu',e=>e.preventDefault());
}

// ---------------------------------------------------------------- the frame
// The game steps in 1/120 s slices; the picture is drawn once a refresh (every other on 120 Hz
// screens). Under load step down grid, glow and shadow budgets together.
// Palette, depth strokes, cutouts and the game's timing never switch off.
const PACE={base:0,buf:[],skip:false,n:0,lastDraw:0,acc:0,cnt:0,winT:0,cool:2.5,pend:0,good:0,ups:0};
R.pace=PACE;
function paceFrame(ms){
  if(ms>0&&ms<80){ const b=PACE.buf; b.push(ms); if(b.length>=31){ b.sort((x,y)=>x-y); const m=b[15]; b.length=0; PACE.base=PACE.base?Math.min(PACE.base,m):m; PACE.skip=PACE.base<11; } }
  PACE.n++; return PACE.n%((PACE.skip?2:1)*(R.msg==='title'?2:1))===0;
}
function paceDrawn(now){
  const d=now-PACE.lastDraw; PACE.lastDraw=now;
  if(R.msg||R.paused||document.hidden||d>200||!PACE.base||NX.fixedQ){ PACE.acc=PACE.cnt=PACE.winT=0; return; }
  if(PACE.cool>0){ PACE.cool-=d/1000; return; }
  PACE.acc+=d; PACE.cnt++; PACE.winT+=d;
  if(PACE.winT<2000) return;
  const avg=PACE.acc/PACE.cnt, target=PACE.base*(PACE.skip?2:1);
  PACE.acc=PACE.cnt=PACE.winT=0; PACE.avg=avg;
  if(avg>target*1.3){
    PACE.good=0;
    if(Q.level>0){ setTier(Q.level-1); size(); PACE.cool=3; }
    return;
  }
  PACE.good=avg<target*1.06?PACE.good+1:0;
  if(PACE.good>=4&&Q.level<2&&PACE.ups<3){
    setTier(Q.level+1); PACE.ups++; PACE.good=0; size(); PACE.cool=3;
  }
}
let elStory=null, elOver=null;
function covered(){ if(!elStory){ elStory=document.getElementById('story'); elOver=document.getElementById('gameOverScreen'); }
  return !!((elStory&&elStory.classList.contains('show')&&!elStory.classList.contains('see'))||(elOver&&elOver.classList.contains('show'))); }
function vis(dt){
  R.shake=(R.shake||0)*Math.pow(0.004,dt);
  R.cpT=Math.max(0,(R.cpT||0)-dt*1.4);
  const f=R.flash; const k=Math.pow(0.02,dt); f[0]*=k; f[1]*=k; f[2]*=k;
  const S=window.NX_SOUND; if(S&&S.frame) S.frame(R,N,W,dt);
  if(R.msg==='ending'&&NX.endingFrame) NX.endingFrame(dt);
}
R.setPaused=function(on){ on=!!on; if(on===R.paused) return; R.paused=on; R.pauseDrawn=false; if(R.releaseTouch) R.releaseTouch(); R.input.jump=false;
  const S=window.NX_SOUND; if(S&&S.pause) S.pause(on); };
R.toTitle=()=>{ R.setPaused(false); P().hideQuote(); if(AU&&AU.stopMusic) AU.stopMusic(1.2); toTitle(); };
NX.sim=sim; NX.draw=d=>draw(d); NX.info=()=>({r:renderer.info,scene,cam,pixel:post.info}); NX.respawn=respawn; NX.buildStage=buildStage;
NX.scene=()=>scene; NX.cam=()=>cam; NX.renderer=()=>renderer; NX.drawFx=()=>({D,A});

// ---------------------------------------------------------------- start
function init(img){
  const q=new URLSearchParams(location.search);
  renderer=GX.init(document.getElementById('view'));
  if(window.NX_UI&&window.NX_UI.applyQuality) window.NX_UI.applyQuality();
  if(q.has('q')) NX.setQuality(Number(q.get('q')));
  scene=new T.Scene();
  cam=new T.OrthographicCamera(-1,1,1,-1,1,4097);
  GX.lights(scene,{pool:touch?5:6,shadowSize:Q.shadow});
  post=new GX.Post(renderer);
  const cv=document.createElement('canvas'); cv.width=img.width; cv.height=img.height; cv.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0);
  SHEET[0]=img.width; SHEET[1]=img.height;
  sheetTex=new T.CanvasTexture(cv); sheetTex.colorSpace=T.SRGBColorSpace; sheetTex.magFilter=T.NearestFilter; sheetTex.minFilter=T.NearestFilter; sheetTex.generateMipmaps=false;
  try{ findEyes(cv.getContext('2d')); }catch(_){}
  try{ auxTex=makeAux(cv.getContext('2d')); }catch(_){ auxTex=null; }
  D=new GX.Dyn(scene,420,false,2); A=new GX.Dyn(scene,900,true,4);
  buildCat();
  size(); window.addEventListener('resize',size);
  controls();
  R.ready=true;
  // ?stage=N starts a stage at once (tests and looking); ?ending=N the ending
  if(q.has('stage')){ const i=Math.max(1,Math.min(NX.STAGES.length,+q.get('stage')||1))-1; NX.noSave=true; R.lives=9; R.run={stage:i,lives:9,deaths:0,time:0};
    const el=document.getElementById('titleScreen'); if(el){ el.classList.add('hide'); }
    enterStage(i,{cp:q.has('cp')?+q.get('cp'):undefined}); startPlay(); }
  else if(q.has('ending')&&NX.startEnding){ NX.noSave=true; const lv=Math.max(1,Math.min(9,+(q.get('lives')||9))); R.run={stage:10,lives:lv,deaths:+q.get('ending')||0,time:+(q.get('time')||1260)}; R.lives=lv; const el=document.getElementById('titleScreen'); if(el) el.classList.add('hide'); NX.startEnding(); }
  else toTitle();
  let last=null;
  const loop=now=>{ requestAnimationFrame(loop); if(last===null) last=now; const ms=now-last; last=now;
    const vdt=Math.min(0.05,ms/1000), drawNow=paceFrame(ms);
    if(R.paused){ if(!R.pauseDrawn){ R.pauseDrawn=true; draw(0.0001); } return; }
    let dt=vdt; if(R.hitStop>0){ const h=Math.min(R.hitStop,dt); R.hitStop-=h; dt-=h; }
    while(dt>0){ const s=Math.min(dt,1/120); sim(s); dt-=s; }
    vis(vdt); PACE.pend+=vdt;
    if(drawNow&&!covered()){ draw(Math.min(0.1,PACE.pend)); PACE.pend=0; paceDrawn(now); } };
  if(!NX.manual) requestAnimationFrame(loop);
}
NX.boot=function(){ const img=new Image(); img.onload=()=>{ try{ init(img); }catch(e){ console.error(e); const f=document.getElementById('fail'); if(f){ f.style.display='flex'; } } }; img.src=INK.png; };
})();
