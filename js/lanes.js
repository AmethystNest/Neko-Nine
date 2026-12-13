// nekoNine - the main stages in two lanes (preview build with ?lanes only).
// Each place gets a front lane and a back lane along the wall. The physics is the usual engine (a
// solid or a hazard with a lane only touches the cat in that lane); this file only draws it. Nine, the
// box, the robot vacuum and the hallway door are pixel sprites (tools/ink, js/ink-hall.js); everything
// else is drawn by the stage's own 2D code, moved to its lane.
// With three.js the lanes are real depth: each stretch of floor is a block, and the things in a lane
// stand at that lane's depth. Without it (?2d, or no WebGL) the back lane is drawn a little higher.
(function(){
'use strict';
const E=window.NEKO_ENGINE, G=E.G, WH=E.WH, clamp=E.clamp;
const ART=window.NEKO_INK_HALL;
const TAU=Math.PI*2;
// 3D: the wall, the line between the lanes, the front edge; the two lanes' centres
const ZW=-130, ZM=-45, ZF=40, LZ=[(ZM+ZF)/2,(ZW+ZM)/2];
const PADW=260, FOV=30, TAN=Math.tan(FOV*Math.PI/360);
// the camera: how much closer than the flat view, how far it looks down, at what height and depth
const CAM={near:0.84,tilt:0.56,aim:80,z:-45};
const WALL_DROP=44;
// 2D: where each lane's floor is drawn (the cat's feet), and the top of the floor
const Y2=[G-10,G-38], TOP2=G-50, MID2=G-24;
const laneZ=t=>LZ[0]+(LZ[1]-LZ[0])*t;
const dy2=t=>Y2[0]-G+(Y2[1]-Y2[0])*t;
// solids that are something to stand on: they get a block of floor in the 3D view
const PLATFORM={floor:1,lift:1,mover:1,lightfloor:1,banner:1};
// the floor of the lane Nine is in is lit a little (lit), the other lane's floor and things sit in a
// little shade (1 = as drawn)
const LANE_SHADE={lit:1.2,floor:0.62,back:0.55,front:0.7};
// things this file draws itself (sprites, or as plain floor)
const OWN=e=>e.kind==='robo'||e.kind==='lanepit'||e.kind==='trapdoor'||(e.kind==='block'&&e.style==='box');

// Another Side is a paper diorama: every sprite is a printed card with a white cut edge round it (not
// under the feet, so it still stands where it did), and the sheets of paper have a little grain.
const PAPER='#f3ecdc', CARD_EDGE='#a99c80';
function stick(src){
  const c=mkcv(src.width+2,src.height+1), g=c.getContext('2d');
  for(const [dx,dy] of [[0,1],[2,1],[1,0],[0,0],[2,0]]) g.drawImage(src,dx,dy);
  g.globalCompositeOperation='source-in'; g.fillStyle=PAPER; g.fillRect(0,0,c.width,c.height);
  g.globalCompositeOperation='source-over'; g.drawImage(src,1,1);
  return c;
}
function grainCv(){ const c=mkcv(96,96), g=c.getContext('2d'); for(let i=0;i<96*96;i+=3){ const r=hsh(i*1.7+3); g.fillStyle=r<0.5?'rgba(0,0,0,'+(0.05+r*0.06)+')':'rgba(255,248,230,'+(0.03+(r-0.5)*0.05)+')'; g.fillRect(i%96,(i/96)|0,1,1); } return c; }
function mkcv(w,h){ const c=document.createElement('canvas'); c.width=Math.max(1,Math.ceil(w)); c.height=Math.max(1,Math.ceil(h)); return c; }
function hsh(i){ const x=Math.sin(i*127.1+311.7)*43758.5453; return x-Math.floor(x); }
const IS_TOUCH=()=>document.body.classList.contains('touch');
// the hallway and the flat are wooden floors; every other place takes its colours from its own floor
const WOOD=t=>t==='hall'||t==='home';
function hex(c){ const m=/^#?([0-9a-f]{6})$/i.exec(c||''); if(!m) return [90,90,96]; const n=parseInt(m[1],16); return [n>>16&255,n>>8&255,n&255]; }
function mixc(a,b,k){ const A=hex(a),B=hex(b); return 'rgb('+A.map((v,i)=>Math.round(v+(B[i]-v)*k)).join(',')+')'; }

// Light on phones: a sheet is a canvas as big as the view, but most of it is empty. The sheet's context
// keeps the box that everything drawn this frame covers (in canvas pixels), so only that part is sent
// to the GPU each frame. It is generous on purpose: a stroke counts its widest corner, a curve its control
// points, text a box well past its letters, a shadow its blur, and anything it can't measure counts as
// the whole sheet. Drawing itself is unchanged.
function bbTrack(g){
  if(g.__bb) return g;
  const B={x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity}, Pb={x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity};
  let m=null;
  const M=()=>m||(m=g.getTransform());
  const pt=(x,y)=>{ const t=M(), X=t.a*x+t.c*y+t.e, Y=t.b*x+t.d*y+t.f;
    if(X<Pb.x0) Pb.x0=X; if(X>Pb.x1) Pb.x1=X; if(Y<Pb.y0) Pb.y0=Y; if(Y>Pb.y1) Pb.y1=Y; };
  const box=(x,y,w,h)=>{ pt(x,y); pt(x+w,y); pt(x,y+h); pt(x+w,y+h); };
  const sc=()=>{ const t=M(); return Math.max(Math.abs(t.a)+Math.abs(t.c),Math.abs(t.b)+Math.abs(t.d)); };
  const add=pad=>{ if(!(Pb.x1>=Pb.x0)) return;
    let p=pad+2; if(g.shadowColor&&g.shadowBlur>0||g.shadowOffsetX||g.shadowOffsetY) p+=g.shadowBlur*2+Math.abs(g.shadowOffsetX)+Math.abs(g.shadowOffsetY);
    if(g.filter&&g.filter!=='none') p+=1e5;
    if(Pb.x0-p<B.x0) B.x0=Pb.x0-p; if(Pb.y0-p<B.y0) B.y0=Pb.y0-p; if(Pb.x1+p>B.x1) B.x1=Pb.x1+p; if(Pb.y1+p>B.y1) B.y1=Pb.y1+p; };
  const reset=()=>{ Pb.x0=Pb.y0=Infinity; Pb.x1=Pb.y1=-Infinity; };
  const strokePad=()=>{ const lw=(g.lineWidth||1)*sc(); return g.lineJoin==='miter'||g.lineJoin===undefined?lw*Math.max(1,g.miterLimit||10)/2:lw/2; };
  const wrap=(name,fn)=>{ const o=g[name]; if(typeof o!=='function') return; const f=o.bind(g); g[name]=function(...a){ return fn(f,a); }; };
  for(const n of ['save','restore','translate','scale','rotate','transform','setTransform','resetTransform']) wrap(n,(f,a)=>{ m=null; return f(...a); });
  wrap('beginPath',(f,a)=>{ reset(); return f(...a); });
  wrap('moveTo',(f,a)=>{ pt(a[0],a[1]); return f(...a); });
  wrap('lineTo',(f,a)=>{ pt(a[0],a[1]); return f(...a); });
  wrap('quadraticCurveTo',(f,a)=>{ pt(a[0],a[1]); pt(a[2],a[3]); return f(...a); });
  wrap('bezierCurveTo',(f,a)=>{ pt(a[0],a[1]); pt(a[2],a[3]); pt(a[4],a[5]); return f(...a); });
  wrap('arcTo',(f,a)=>{ pt(a[0],a[1]); pt(a[2],a[3]); return f(...a); });
  wrap('arc',(f,a)=>{ const r=Math.abs(a[2]); box(a[0]-r,a[1]-r,2*r,2*r); return f(...a); });
  wrap('ellipse',(f,a)=>{ const r=Math.max(Math.abs(a[2]),Math.abs(a[3])); box(a[0]-r,a[1]-r,2*r,2*r); return f(...a); });
  wrap('rect',(f,a)=>{ box(a[0],a[1],a[2],a[3]); return f(...a); });
  wrap('roundRect',(f,a)=>{ box(a[0],a[1],a[2],a[3]); return f(...a); });
  wrap('fill',(f,a)=>{ if(a.length&&typeof a[0]==='object') B.x0=B.y0=-1e9,B.x1=B.y1=1e9; else add(0); return f(...a); });
  wrap('stroke',(f,a)=>{ if(a.length) B.x0=B.y0=-1e9,B.x1=B.y1=1e9; else add(strokePad()); return f(...a); });
  // the box helpers keep the current path aside (they don't touch it on the canvas either)
  const solo=(fn)=>{ const k={...Pb}; reset(); fn(); Object.assign(Pb,k); };
  wrap('fillRect',(f,a)=>{ solo(()=>{ box(a[0],a[1],a[2],a[3]); add(0); }); return f(...a); });
  wrap('strokeRect',(f,a)=>{ solo(()=>{ box(a[0],a[1],a[2],a[3]); add(strokePad()); }); return f(...a); });
  wrap('drawImage',(f,a)=>{ solo(()=>{ const im=a[0], n=a.length;
    if(n>=9) box(a[5],a[6],a[7],a[8]); else if(n>=5) box(a[1],a[2],a[3],a[4]); else box(a[1],a[2],im.width||0,im.height||0); add(1); }); return f(...a); });
  const text=(f,a,stroke)=>{ solo(()=>{ const px=+((/(\d+(?:\.\d+)?)px/.exec(g.font)||[])[1]||16), w=Math.max(px,(a[3]||1e9)<1e9?a[3]:g.measureText(String(a[0])).width);
    box(a[1]-w-px,a[2]-px*1.6,2*w+2*px,px*3.2); add(stroke?strokePad():0); }); return f(...a); };
  wrap('fillText',(f,a)=>text(f,a,false));
  wrap('strokeText',(f,a)=>text(f,a,true));
  wrap('putImageData',(f,a)=>{ B.x0=B.y0=-1e9; B.x1=B.y1=1e9; return f(...a); });
  g.__bb={get(){ return B; },clear(){ B.x0=B.y0=Infinity; B.x1=B.y1=-Infinity; reset(); m=null; }};
  return g;
}

const L={
  ready:false,
  load(){
    if(this.loading) return this.loading;
    return this.loading=new Promise((ok,no)=>{
      if(!ART) return no(new Error('no hallway art'));
      const im=new Image();
      im.onload=()=>{ try{
        this.sheet=im;
        const c=n=>stick(this.cut('cat_'+n));
        const f={idle:c('idle'),idleBlink:c('idleBlink'),walk:[c('walk0'),c('walk1'),c('walk2'),c('walk3')],
          jump:{rise:c('rise'),apex:c('apex'),fall:c('fall'),land:c('land')},sit:c('sit'),sitBlink:c('sitBlink')};
        f.icon=f.idle.toDataURL(); f.design='maru'; f.ink=true;
        this.cat=f;
        this.spr={box:stick(this.cut('box')),robo:stick(this.cut('robo')),roboLit:stick(this.cut('robo_lit')),door:stick(this.cut('door'))};
        this.ready=true; ok(this);
        this.loadKitten();
        this.loadInk1();
      }catch(e){ no(e); } };
      im.onerror=()=>no(new Error('hallway art did not decode'));
      im.src=ART.png;
    });
  },
  cut(name,art,sheet){
    const r=(art||ART).rects[name], cv=mkcv(r[2],r[3]);
    const g=cv.getContext('2d'); g.imageSmoothingEnabled=false; g.drawImage(sheet||this.sheet,r[0],r[1],r[2],r[3],0,0,r[2],r[3]);
    return cv;
  },
  // the extra's kitten (js/ink-kitten.js): the same hand-drawn recipe, smaller, nothing round its neck
  loadKitten(){
    const KA=window.NEKO_INK_KITTEN; if(!KA||this.kitten) return;
    const im=new Image();
    im.onload=()=>{ try{
      const c=n=>stick(this.cut('cat_'+n,KA,im));
      const f={idle:c('idle'),idleBlink:c('idleBlink'),walk:[c('walk0'),c('walk1'),c('walk2'),c('walk3')],
        jump:{rise:c('rise'),apex:c('apex'),fall:c('fall'),land:c('land')},sit:c('sit'),sitBlink:c('sitBlink')};
      f.icon=f.idle.toDataURL(); f.design='stray'; f.ink=true;
      this.kitten=f;
    }catch(_){ } };
    im.src=KA.png;
  },
  // Another Side stage 1 rebuilt in Ink Studio (js/ink-stage1.js): Nine from 8 sides at every pose, and
  // the stage's things and surfaces. Each side gets a mirrored copy, since the game mirrors the sprite
  // whenever Nine faces left: drawn from the copy, the mirror shows the side as it was rendered.
  // This stage is not paper: its sprites have no white cut edge, and nothing in it is a card.
  loadInk1(){
    const A=window.NEKO_INK_STAGE1; if(!A||this.ink1) return;
    const im=new Image();
    im.onload=()=>{ try{
      const cut=n=>this.cut(n,A,im);
      const flip=c=>{ const f=mkcv(c.width,c.height), g=f.getContext('2d'); g.translate(c.width,0); g.scale(-1,1); g.drawImage(c,0,0); return f; };
      const set=(k,fl)=>{ const c=n=>{ const v=cut('n'+k+'_'+n); return fl?flip(v):v; };
        return {idle:c('idle'),idleBlink:c('idleBlink'),walk:[c('walk0'),c('walk1'),c('walk2'),c('walk3')],
          jump:{rise:c('rise'),apex:c('apex'),fall:c('fall'),land:c('land')},sit:c('sit'),sitBlink:c('sitBlink'),
          icon:this.cat.icon,design:'maru',ink:true}; };
      const dirs=[], mirrored=[]; for(let k=0;k<8;k++){ dirs.push(set(k,false)); mirrored.push(set(k,true)); }
      this.ink1={dirs,mirrored,foot:A.foot,
        saw:[0,1,2].map(i=>cut('saw'+i)),gate:cut('gate'),lamp:cut('lamp'),photo:cut('photo'),win:cut('win'),
        boards:cut('boards'),plank:cut('plank'),front:cut('front'),plaster:cut('plaster'),base:cut('base')};
      this.d8={a:1,t:0};
    }catch(e){ console.warn('stage 1 ink art',e); } };
    im.src=A.png;
  },
  // which side of Nine shows: walking or in the air, the side it walks to; changing lanes, its back (going
  // to the far lane) or its front, turned toward where it walks; standing, three quarters to the front.
  // It turns a step of 45 degrees at a time, the short way round, by the front when both ways are as long.
  inkCat(w,dt){
    const I=this.ink1, P=w.P, d8=this.d8;
    const dl=P.lane-P.laneT, lc=Math.abs(dl)>0.04, back=dl>0, side=Math.abs(P.vx)>8||!P.ground;
    let t=lc?(side?(back?7:1):(back?6:2)):(side?0:1);
    if(P.facing<0) t=(12-t)%8;
    if(!P.dead){
      d8.t+=dt;
      while(d8.a!==t&&d8.t>=0.045){ d8.t-=0.045;
        const fw=(t-d8.a+8)%8; let st=fw<4?1:fw>4?-1:0;
        if(!st){ const dist=a=>Math.min((a-2+8)%8,(2-a+8)%8); st=dist((d8.a+1)%8)<=dist((d8.a+7)%8)?1:-1; }
        d8.a=(d8.a+st+8)%8; }
      if(d8.a===t) d8.t=0;
    }
    return (P.facing<0?I.mirrored:I.dirs)[d8.a];
  },
  inkOn(w){ return !!(w.def.ink1&&this.ink1); },
  // a sprite at two game pixels per sprite pixel, bottom centre at (x, y)
  put(g,cv,x,y,flip){
    const w=cv.width*2, h=cv.height*2;
    g.save(); g.imageSmoothingEnabled=false; g.translate(Math.round(x),Math.round(y)); if(flip) g.scale(-1,1);
    g.drawImage(cv,-Math.round(w/2),-h,w,h); g.restore();
  },
  // a line of help at the top of the screen, only while it is needed
  help(w){
    const P=w.P, pit=this.things(w).pit;
    // a fall into the gap that runs from you: from then on a line tells how to beat it
    if(P.dead&&pit&&this.fellIn!==w&&P.x>pit.x-30&&P.x<pit.x+pit.w+30){ this.fellIn=w; this.pitFalls=(this.pitFalls||0)+1; }
    if(P.dead||w.cleared) return '';
    if(this.pitFalls&&pit&&P.x>pit.x-420&&P.x<pit.x) return '橋は逃げる　穴のすぐ手前か空中で乗り換えよう';
    if(P.lane||P.laneT>0.01) this.used=true;
    if(!this.used) return IS_TOUCH()?'「奥へ」を1回タップで　奥と手前が入れ替わる':'S か ↓ キーで　奥と手前が入れ替わる';
    if(w.goal&&w.goal.lane===1&&P.lane===0&&P.x>w.goal.x-90) return 'ドアは奥の壁ぎわ';
    if(w.goal&&w.goal.lane===0&&P.lane===1&&P.x>w.goal.x-90) return 'ドアは手前の道';
    return '';
  },
  drawHelp(R,w){
    const t=this.help(w); if(!t) return;
    const g=R.g;
    g.save(); g.setTransform(R.dpr,0,0,R.dpr,0,0);
    const face="'Zen Maru Gothic','Hiragino Maru Gothic ProN',sans-serif";
    g.font='700 15px '+face; g.textAlign='center'; g.textBaseline='middle';
    // a narrow phone: shrink the line so it never runs off the screen
    const fit=Math.min(1,(R.W-24)/(g.measureText(t).width+28));
    if(fit<1) g.font='700 '+Math.max(11,Math.floor(15*fit))+'px '+face;
    const tw=Math.min(R.W-12,g.measureText(t).width+28), x=R.W/2, y=Math.max(40,R.H*0.13);
    g.fillStyle='rgba(12,12,20,.55)'; g.beginPath(); if(g.roundRect) g.roundRect(x-tw/2,y-16,tw,32,16); else g.rect(x-tw/2,y-16,tw,32); g.fill();
    g.fillStyle='rgba(245,240,230,.95)'; g.fillText(t,x,y+1);
    g.restore();
  },
  // the things in the lanes, for both views
  things(w){
    const out={box:[],robo:null,pit:null,trap:[],shift:[]};
    for(const e of w.ents){
      if(e.kind==='block'&&e.style==='box') out.box.push(e);
      else if(e.kind==='robo') out.robo=e;
      else if(e.kind==='lanepit') out.pit=e;
      else if(e.kind==='trapdoor') out.trap.push(e);
      else if(e.kind==='pit') out.shift.push(e);
    }
    return out;
  },
  // which lane a thing is drawn in (between 0 and 1 while it moves; things in both lanes are in front)
  laneOf(e){
    if(e.kind==='robo') return e.laneT();
    if(e.laneT!==undefined&&e.follow!==undefined) return e.laneT;
    if(e.lane!==undefined) return e.lane;
    return 0;
  },
  // the solids drawn as plain floor: the stage's floors, and the trapdoor's stretch until it opens
  floorSolids(w,lane){
    const pit=this.things(w).pit;
    return w.S.filter(s=>s.kind==='floor'&&(s.lane||0)===lane&&s.on!==false&&s.w>0.5&&!(pit&&s.owner===pit)&&(!s.owner||s.owner.kind==='trapdoor'||s.owner.kind==='pit'||s.owner.kind==='scissors'||s.owner.kind==='eraser'));
  },
  camera(R,w,ui,dt){
    const v=R.view(w), P=w.P;
    const maxCam=Math.max(0,w.W-v.viewW);
    const camT=w.W<=v.viewW?-(v.viewW-w.W)/2:clamp(P.x-v.viewW*0.42,0,maxCam);
    if(ui.snapCam){ R.cam=camT; ui.snapCam=false; }
    else R.cam+=(camT-R.cam)*Math.min(1,dt*6);
    R.shakeA=Math.max(0,R.shakeA-dt*30);
    const sx=(Math.random()-0.5)*R.shakeA, sy=(Math.random()-0.5)*R.shakeA;
    R.xf={v,cam:R.cam,sx,sy};
    return R.xf;
  },
  // the doors: the hallway's own sprite on the wall, or the place's door in its lane
  drawGoal(R,g,w,T,homeT,dt){
    if(!w.goal) return;
    const gs=w.def.goalStyle, x=w.goal.x, y=w.goal.y||G;
    if(gs==='shelter') R.drawShelter(g,x,y,w.t);
    else if(gs==='owner') R.drawOwner(g,x,y,w.t,w.cleared?Math.min(1,(w.clearT||0)/0.6):0,false);
    else R.drawDoor(g,x,y,T.door,w.t,{glow:w.def.final||T.dark,leak:w.def.final});
    if(homeT>=0&&gs!=='owner') R.drawHomeLight(g,w,homeT,dt);
  },
  homeT(w){ return (w.def.final&&w.cleared)?w.clearT:-1; },
  // the whole picture's effects (darkness, rain flashes, the vignette...), then the help line
  finish(R,w,ui,dt,homeT,flat){
    const {v,cam,sx,sy}=R.xf;
    R.g.setTransform(R.dpr,0,0,R.dpr,0,0);
    R.postFx(w,ui,dt,v,cam,sx,sy,homeT,flat?{dy:e=>dy2(this.laneOf(e)),catDy:dy2(w.P.laneT)}:null);
    this.drawHelp(R,w);
  },
  // wooden floorboards seen from above, x0..x0+w, depth d (rows run along the hall)
  boards(g,x0,w,d,seed){
    g.fillStyle='#7e5f42'; g.fillRect(0,0,w,d);
    const rowH=d/4;
    for(let r=0;r<4;r++){
      const y=r*rowH, off=hsh(r+seed)*120;
      g.fillStyle=r%2?'#866548':'#7a5b3e'; g.fillRect(0,y,w,rowH-1);
      g.fillStyle='rgba(40,26,16,.35)'; g.fillRect(0,y+rowH-1,w,1);
      for(let x=-((x0+off)%140);x<w;x+=140){ g.fillRect(x,y,1,rowH-1); }
      g.fillStyle='rgba(255,230,190,.06)'; g.fillRect(0,y,w,1);
    }
  },

  // the top of a floor in any other place: its own colours, seams running along the lane
  tiles2(g,x0,w,d,T,back){
    const o=(T.floor&&T.floor.o)||{body:'#555'}, top=o.top?o.top[0]:o.body;
    g.fillStyle=mixc(top,o.body,back?0.55:0.3); g.fillRect(0,0,w,d);
    const step=o.step||100;
    g.fillStyle=o.seam||'rgba(0,0,0,.2)';
    g.fillRect(0,Math.round(d/2),w,1);
    for(let x=-((x0+(back?step/2:0))%step);x<w;x+=step) g.fillRect(x,0,1,d);
    g.fillStyle='rgba(255,255,255,.07)'; g.fillRect(0,0,w,1);
  },
  top2(g,x0,w,d,T,theme,back){
    if(WOOD(theme)) this.boards2(g,x0,w,d,back?3:7);
    else this.tiles2(g,x0,w,d,T,back);
  },
  // the stage's own drawing of a thing, moved down by dy (the back lane is drawn higher)
  drawEnt(g,e,w,T,dy){
    if(e.split&&e.only===undefined){ e.only=dy===dy2(1)?1:0; try{ this.drawEnt(g,e,w,T,dy); }finally{ e.only=undefined; } return; }
    // something as deep as the alley (in both lanes): its top runs back from the front lane to the back one
    if(e.wide){
      const top=dy2(1)-dy2(0);
      g.save(); g.translate(0,dy);
      for(const s of e.solids){ if(s.on===false) continue; g.fillStyle=e.roof||'#c4c8cf'; g.fillRect(s.x,s.y+top,s.w,-top); g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(s.x,s.y+top,s.w,2); }
      g.restore();
    }
    // floors that move or fall: their top in the lane, as the floors around them
    const lane=e.split?e.only:dy===dy2(1)?1:0;
    for(const s of e.solids){
      if(!PLATFORM[s.kind]||s.on===false||s.w<0.5||s.hidden) continue;
      // a thing in parts (notifications, a crowd): each part in its own lane, or in both
      if(e.split&&(s.lane===undefined?0:s.lane)!==lane) continue;
      for(const l of (e.both||(e.split&&s.lane===undefined))&&!lane?[1,0]:[lane]){
        const d=l?MID2-TOP2:G-MID2;
        g.save(); g.translate(s.x,(l?TOP2:MID2)+s.y-G); this.top2(g,s.x,s.w,d,T,w.def.theme,!!l); g.restore();
      }
    }
    if(e.kind==='wind'&&e.lane!==undefined&&e.level>0.02) this.gust2(g,e,w,dy);
    if(dy){ g.save(); g.translate(0,dy); e.draw(g,w,T); g.restore(); }
    else e.draw(g,w,T);
  },
  // where the lightning will strike, seen in depth: the stage's faint glow is lost there, so a brighter column
  aim3(g,e,w){
    const locked=e.tm>=e.lock, a=locked?0.7+0.3*Math.sin(w.t*50):0.45, fy=e.floorY(w), x=e.target, hw=e.width/2;
    const gr=g.createLinearGradient(0,0,0,fy); gr.addColorStop(0,'rgba(190,215,255,0)'); gr.addColorStop(1,`rgba(190,215,255,${0.42*a})`);
    g.fillStyle=gr; g.fillRect(x-hw,0,hw*2,fy);
    g.fillStyle=`rgba(225,238,255,${0.75*a})`; g.fillRect(x-1.5,fy-160,3,160);
  },
  // a gust in the two lanes: streaks of rain blown sideways along its lane, so you can see which lane it is in
  gust2(g,e,w,dy){
    const dir=Math.sign(e.v)||-1, span=e.x1-e.x0+160, sp=Math.abs(e.v)*4;
    g.save(); g.translate(0,dy); g.lineCap='round';
    for(let i=0;i<22;i++){
      const r1=hsh(i*7.3+1), r2=hsh(i*3.1+5), len=26+r2*34;
      const x=e.x0-80+((r1*span+dir*w.t*sp*(0.7+0.6*r2))%span+span)%span;
      const y=G-150+r2*125+Math.sin(w.t*3+i)*3;
      g.strokeStyle=`rgba(205,220,250,${(0.22+0.3*r1)*e.level})`; g.lineWidth=1.2+r1;
      g.beginPath(); g.moveTo(x,y); g.lineTo(x-dir*len,y+2); g.stroke();
    }
    g.restore();
  },

  // -------------------------------------------------------------------------------- the 2D view
  frame2d(R,w,ui,dt){
    const g=R.g, theme=w.def.theme, T=R.TH[theme], P=w.P, th=this.things(w), hall=theme==='hall';
    const {v,cam,sx,sy}=this.camera(R,w,ui,dt);
    // the wall, drawn once
    const key=w.def.name+'|'+w.W+'|'+R.W+'x'+R.H+'|'+R.dpr;
    if(this.wallKey!==key){
      this.wallKey=key;
      const s=v.scale*R.dpr, c=this.wall2||(this.wall2=mkcv(1,1));
      c.width=Math.ceil(w.W*s); c.height=Math.ceil(WH*s);
      const wg=c.getContext('2d'); wg.setTransform(s,0,0,s,0,0);
      wg.fillStyle=T.pit; wg.fillRect(0,0,w.W,WH);
      wg.save(); wg.translate(0,TOP2-G); T.bg(wg,w.W); wg.restore();
      const pg=wg.createLinearGradient(0,TOP2,0,WH); pg.addColorStop(0,'#000'); pg.addColorStop(1,T.pit);
      wg.fillStyle=pg; wg.fillRect(0,TOP2,w.W,WH-TOP2);
    }
    g.setTransform(R.dpr,0,0,R.dpr,0,0);
    g.fillStyle=T.edge; g.fillRect(0,0,R.W,R.H);
    g.save(); g.setTransform(R.dpr,0,0,R.dpr,0,0); g.translate(sx,v.oy+sy);
    g.drawImage(this.wall2,Math.round(-cam*v.scale*R.dpr)/R.dpr,0,this.wall2.width/R.dpr,this.wall2.height/R.dpr);
    g.restore();
    g.save(); g.translate(sx,v.oy+sy); g.scale(v.scale,v.scale); g.translate(-cam,0);
    g.beginPath(); g.rect(0,-200,w.W,WH+400); g.clip();
    g.imageSmoothingEnabled=false;
    if(R.dynBack) R.dynBack(g,w,T);
    const pit=th.pit, pk=pit?pit.plank():null, homeT=this.homeT(w);
    const ents=w.ents.filter(e=>e.draw&&!OWN(e)&&e.kind!=='fakedoor');
    const inLane=(e,l)=>e.split?true:e.mid?l===1:(e.both&&l===1&&!e.solids.some(s=>PLATFORM[s.kind]))||(this.laneOf(e)>=0.5?1:0)===l;
    // the back half of the floor
    for(const s of this.floorSolids(w,1)){ g.save(); g.translate(s.x,TOP2+s.y-G); this.top2(g,s.x,s.w,MID2-TOP2,T,theme,true); g.restore(); }
    this.flatPaper(g,w,1);
    const plank=()=>{ const sh=pk.shake?Math.sin(w.t*60)*2:0, y=TOP2+(MID2-TOP2)*(1-pk.laneT);
      g.save(); g.translate(pit.x+sh,y); g.fillStyle='#a07a52'; g.fillRect(0,0,pit.w,MID2-TOP2); g.fillStyle='rgba(60,40,24,.5)'; for(let x=40;x<pit.w;x+=80) g.fillRect(x,0,1,MID2-TOP2);
      g.fillStyle='#5a4028'; g.fillRect(0,MID2-TOP2,pit.w,4); g.restore(); };
    if(pk&&pk.laneT>=0.5) plank();
    // the door: the hallway's sits on the wall; elsewhere it stands in its lane
    if(w.goal&&hall) this.put(g,this.spr.door,w.goal.x,TOP2+2);
    for(const e of w.ents) if(e.kind==='fakedoor'){ g.save(); g.translate(0,dy2(this.laneOf(e))); e.draw(g,w,T); g.restore(); }
    if(w.goal&&!hall&&(w.goal.lane||0)===1){ g.save(); g.translate(0,dy2(1)); this.drawGoal(R,g,w,T,homeT,dt); g.restore(); }
    for(const e of th.box){ if((e.lane||0)!==1) continue; const s=e.solids[0]; this.put(g,this.spr.box,s.x+s.w/2,s.y+s.h+dy2(1)); }
    // whatever stands in the back lane
    for(const e of ents) if(inLane(e,1)&&!e.front&&!e.mid) this.drawEnt(g,e,w,T,dy2(1));
    const robo=th.robo, rt=robo?robo.laneT():0;
    const drawRobo=()=>{ if(robo) this.put(g,(w.t%0.8)<0.4?this.spr.roboLit:this.spr.robo,robo.x,G+dy2(rt),robo.dir<0); };
    const catLane=P.laneT;
    const drawCat=()=>{ g.save(); g.translate(0,dy2(catLane)); R.drawCat(g,w,ui); g.restore(); };
    if(robo&&rt>=0.5) drawRobo();
    if(catLane>=0.5) drawCat();
    for(const e of ents) if(inLane(e,1)&&e.front&&!e.mid) this.drawEnt(g,e,w,T,dy2(1));
    // things that hang between the lanes (and reach both), drawn once between them
    for(const e of ents) if(e.mid) this.drawEnt(g,e,w,T,dy2(0.5));
    // the front half of the floor, and its edge going down
    for(const s of this.floorSolids(w,0)){
      const oy=s.y-G;
      g.save(); g.translate(s.x,MID2+oy); this.top2(g,s.x,s.w,G-MID2,T,theme,false); g.restore();
      g.fillStyle='rgba(30,18,10,.45)'; g.fillRect(s.x,MID2+oy,s.w,2);
      T.floor(g,s.x,s.y,s.w,WH+60-s.y);
    }
    if(pk&&pk.laneT<0.5) plank();
    this.flatPaper(g,w,0);
    if(w.goal&&!hall&&(w.goal.lane||0)===0){ g.save(); g.translate(0,dy2(0)); this.drawGoal(R,g,w,T,homeT,dt); g.restore(); }
    for(const e of th.box){ if((e.lane||0)!==0) continue; const s=e.solids[0]; this.put(g,this.spr.box,s.x+s.w/2,s.y+s.h+dy2(0)); }
    for(const e of ents) if(inLane(e,0)&&!e.front) this.drawEnt(g,e,w,T,dy2(0));
    if(robo&&rt<0.5) drawRobo();
    if(ui.cp) R.drawCheckpoint(g,{x:ui.cp.x,y:Y2[0],reached:ui.cp.reached},w.t,R.whiteOf(R.imgs.sit));
    this.hints(R,g,w,ui,th,true);
    if(catLane<0.5) drawCat();
    for(const e of ents) if(inLane(e,0)&&e.front) this.drawEnt(g,e,w,T,dy2(0));
    g.save(); g.translate(0,dy2(catLane)); R.drawGhosts(g,w,dt); g.restore();
    g.save(); g.translate(0,dy2(0)); if(R.ambient) R.ambient(g,w,T); R.drawParts(g,dt); g.restore();
    if(T.rain&&R.drawRain) R.drawRain(g,w,v,cam,dt);
    g.restore();
    this.finish(R,w,ui,dt,homeT,true);
    return true;
  },
  boards2(g,x0,w,d,seed){
    g.fillStyle=seed===3?'#6c5038':'#866548'; g.fillRect(0,0,w,d);
    g.fillStyle='rgba(40,26,16,.3)'; g.fillRect(0,Math.round(d/2),w,1);
    for(let x=-((x0+seed*37)%140);x<w;x+=140) g.fillRect(x,0,1,d);
    g.fillStyle='rgba(255,230,190,.08)'; g.fillRect(0,0,w,1);
  },
  hints(R,g,w,ui,th,flat){
    if(!(ui.known&&ui.known.size)) return;
    for(const e of w.ents){
      if(!ui.known.has(e.idx)||!e.hintRect) continue;
      const r=e.hintRect(w); if(!r) continue;
      let lt=0;
      if(e.kind==='robo') lt=e.laneT(); else if(e.kind==='lanepit') lt=e.gl; else if(e.lane!==undefined) lt=e.lane;
      R.drawHint(g,flat?{x:r.x,y:r.y+dy2(lt),w:r.w,h:r.h}:r,w.t);
    }
  },

  // -------------------------------------------------------------------------------- the 3D view
  init3d(R){
    try{
      const T3=this.T3=window.THREE;
      if(!T3||!T3.WebGLRenderer) return false;
      this.R=R;
      const hook=window.__NEKO_GL&&window.__NEKO_GL();
      const opts={antialias:false,alpha:false,powerPreference:'low-power',stencil:false};
      if(hook){ opts.canvas=hook.canvas; opts.context=hook.gl; } else opts.canvas=document.createElement('canvas');
      this.r=new T3.WebGLRenderer(opts); this.r.setPixelRatio(1);
      this.blit=hook&&hook.blit?hook.blit:null;
      const cv=this.r.domElement;
      if(cv&&cv.addEventListener) cv.addEventListener('webglcontextlost',e=>{ e.preventDefault&&e.preventDefault(); this.failed=true; });
      this.cam=new this.T3.PerspectiveCamera(FOV,16/9,40,6000);
      this.size=[0,0];
      this.ok3d=true;
      return true;
    }catch(err){ console.warn('3D view unavailable',err); this.failed=true; return false; }
  },
  tex(c,near){
    const T3=this.T3, t=new T3.CanvasTexture(c);
    t.colorSpace=T3.SRGBColorSpace; t.generateMipmaps=false;
    t.magFilter=near===false?T3.LinearFilter:T3.NearestFilter; t.minFilter=T3.LinearFilter;
    t.wrapS=t.wrapT=T3.ClampToEdgeWrapping;
    return this.keep(t);
  },
  keep(x){ this.disp.push(x); return x; },
  mat(o){ return this.keep(new this.T3.MeshBasicMaterial(o)); },
  col(c){ return this.mat({color:new this.T3.Color(c)}); },
  // the top of a block of floor in the 3D view
  topCanvas(x,w,d,lane,T,theme){
    const top=mkcv(w,d), tg=top.getContext('2d'), I=this.inkS;
    if(I&&WOOD(theme)) this.inkTile(tg,I.boards,x+lane*157,w,d);
    else if(WOOD(theme)) this.boardsPaper(tg,x,w,d,lane*5+3);
    else{
      const o=(T.floor&&T.floor.o)||{body:'#555'}, base=o.top?o.top[0]:o.body, step=o.step||100;
      tg.fillStyle=mixc(base,o.body,lane?0.5:0.25); tg.fillRect(0,0,w,d);
      tg.fillStyle=o.seam||'rgba(0,0,0,.2)';
      for(let r=1;r<4;r++) tg.fillRect(0,Math.round(r*d/4),w,1);
      for(let xx=-((x+lane*step/2)%step);xx<w;xx+=step) tg.fillRect(xx,0,1,d);
      tg.fillStyle='rgba(255,255,255,.06)'; tg.fillRect(0,0,w,1);
    }
    const sh=tg.createLinearGradient(0,0,0,22); sh.addColorStop(0,'rgba(0,0,0,'+(lane?0.4:0.18)+')'); sh.addColorStop(1,'rgba(0,0,0,0)'); tg.fillStyle=sh; tg.fillRect(0,0,w,22);
    // the line where the two lanes meet: a groove along the front lane's back edge, lit on its near side
    if(!lane){ tg.fillStyle='rgba(0,0,0,.6)'; tg.fillRect(0,0,w,4); tg.fillStyle='rgba(255,255,255,.2)'; tg.fillRect(0,4,w,1); }
    else { tg.fillStyle='rgba(0,0,0,.3)'; tg.fillRect(0,d-2,w,2); }
    // paper: grain, and the white edge where the printed sheet was cut, along the front
    if(!I){ tg.fillStyle=tg.createPattern(this.grain,'repeat'); tg.fillRect(0,0,w,d); }
    if(!lane&&!I){ tg.fillStyle='rgba(243,236,220,.75)'; tg.fillRect(0,d-2,w,2); }
    return top;
  },
  // the front of a block of floor: a sheet of cardboard, its printed top edge, the wave of the
  // corrugation in the cut, and below that it goes dark, so a gap still reads as deep
  kraft(g,x,w,h){
    const I=this.inkS;
    // (stage 1 from Ink Studio: the front of a wooden floor instead, its nosing and boards)
    if(I){ g.fillStyle='#4e2e1a'; g.fillRect(0,0,w,h); this.inkTile(g,I.front,x,w,I.front.height*2);
      const gr=g.createLinearGradient(0,40,0,220); gr.addColorStop(0,'rgba(5,4,8,0)'); gr.addColorStop(0.3,'rgba(5,4,8,.55)'); gr.addColorStop(1,'rgba(5,4,8,1)');
      g.fillStyle=gr; g.fillRect(0,40,w,h-40); return; }
    g.fillStyle='#ad885e'; g.fillRect(0,0,w,h);
    g.fillStyle='#ece2cb'; g.fillRect(0,0,w,3);
    g.fillStyle='#8a6844'; for(let xx=-((x%7)+7)%7;xx<w;xx+=7){ g.beginPath(); g.ellipse(xx,10,2.6,4.6,0,0,Math.PI*2); g.fill(); }
    g.fillStyle='#c8a679'; g.fillRect(0,16,w,2);
    g.fillStyle=g.createPattern(this.grain,'repeat'); g.fillRect(0,0,w,Math.min(h,140));
    const gr=g.createLinearGradient(0,22,0,200); gr.addColorStop(0,'rgba(5,4,8,0)'); gr.addColorStop(0.35,'rgba(5,4,8,.55)'); gr.addColorStop(1,'rgba(5,4,8,1)');
    g.fillStyle=gr; g.fillRect(0,22,w,h-22);
  },
  // an Ink Studio tile, two game pixels to its pixel, repeated sideways from world x (so neighbours join)
  inkTile(g,t,x,w,h){
    const tw=t.width*2, th=h||t.height*2; g.imageSmoothingEnabled=false;
    for(let xx=-(((x%tw)+tw)%tw);xx<w;xx+=tw) g.drawImage(t,xx,0,tw,th);
  },
  // a block of floor: its top, and a cardboard front
  block(x,w,lane,T,thin,y,theme){
    const T3=this.T3, top0=y===undefined?G:y, h=thin||WH+420-top0, d=ZF-ZM;
    const top=this.topCanvas(x,w,d,lane,T,theme||'hall');
    const fr=mkcv(w,h), fg=fr.getContext('2d');
    if(thin){ fg.fillStyle='#6a4a30'; fg.fillRect(0,0,w,h); fg.fillStyle='rgba(255,230,190,.18)'; fg.fillRect(0,0,w,2); fg.fillStyle='rgba(0,0,0,.35)'; fg.fillRect(0,h-3,w,3); }
    else this.kraft(fg,x,w,h);
    if(lane){ fg.setTransform(1,0,0,1,0,0); fg.fillStyle='rgba(0,0,0,.25)'; fg.fillRect(0,0,w,h); }
    const side=this.endMat;
    const tm=this.mat({map:this.tex(top)}); if(this.laneTops) this.laneTops[lane?1:0].push(tm);
    const m=new T3.Mesh(this.keep(new T3.BoxGeometry(w,h,d)),[side,side,tm,side,this.mat({map:this.tex(fr)}),this.darkMat]);
    m.position.set(x+w/2,-(top0+h/2),lane?(ZW+ZM)/2:(ZM+ZF)/2);
    return m;
  },
  // a flat sprite standing at a depth: pixel art with a hard edge, so it can write depth
  bill(cv,o={}){
    const T3=this.T3, map=this.tex(cv);
    const m=new T3.Mesh(this.unitPlane,this.mat({map,transparent:true,alphaTest:o.soft?0.01:0.5,depthWrite:!o.soft}));
    m.scale.set(cv.width*2,cv.height*2,1);
    m.renderOrder=o.order||8;
    // the card's thickness: the same cut-out a little behind and above, in the colour of its edge
    // (not on stage 1 from Ink Studio, where nothing is a card)
    if(!this.inkS){ const e=new T3.Mesh(this.unitPlane,this.mat({map,color:new T3.Color(CARD_EDGE),transparent:true,alphaTest:0.5}));
    e.position.set(0,1.6/(cv.height*2),-2.4/1); e.renderOrder=m.renderOrder-1; m.add(e); }
    // and its shadow on the floor
    if(o.shadow!==false){ const sh=new T3.Mesh(this.unitPlane,this.blobMat); sh.rotation.x=-Math.PI/2; sh.renderOrder=6; this.scene.add(sh); m.userData.sh=sh; }
    this.scene.add(m);
    return m;
  },
  at(m,x,y,z,flip){ const w=Math.abs(m.scale.x); m.scale.x=flip?-w:w; m.position.set(x,-(y-m.scale.y/2),z);
    const sh=m.userData.sh; if(sh){ sh.visible=m.visible; sh.scale.set(w*1.15,Math.max(14,w*0.32),1); sh.position.set(x+w*0.14,-y+0.7,z-3); } },
  // ---- the hallway as a paper diorama (Another Side): the wall is a sheet with a hole cut for the
  // window and the night behind it; the lamp, the photo and the moon are cards on it
  hallWall(g,W){
    if(this.inkS) return this.hallWallInk(g,W,this.inkS);
    g.fillStyle='#d6c7a4'; g.fillRect(-PADW,0,W+PADW*2,G);
    g.strokeStyle='rgba(150,128,92,.16)'; g.lineWidth=2;
    for(let x=-PADW+12;x<W+PADW;x+=23){ g.beginPath(); g.moveTo(x+hsh(x)*2,0); g.lineTo(x+hsh(x+1)*2,G); g.stroke(); }
    g.fillStyle='rgba(120,96,60,.07)';
    g.beginPath(); g.ellipse(205,300,64,22,-.15,0,TAU); g.fill(); g.beginPath(); g.ellipse(820,280,80,26,.1,0,TAU); g.fill();
    g.strokeStyle='rgba(72,62,49,.16)'; g.lineWidth=2; g.beginPath(); g.moveTo(145,168); g.lineTo(157,180); g.lineTo(150,195); g.lineTo(165,207); g.stroke();
    // the night: darker up by the ceiling, the lamps' light on the paper
    g.save(); g.globalCompositeOperation='multiply';
    const n=g.createLinearGradient(0,0,0,G); n.addColorStop(0,'#55507a'); n.addColorStop(0.55,'#a59fbe'); n.addColorStop(1,'#d2cbe0'); g.fillStyle=n; g.fillRect(-PADW,0,W+PADW*2,G);
    g.restore();
    for(const lx of this.hallLamps(W)){ const gr=g.createRadialGradient(lx,215,8,lx,215,220); gr.addColorStop(0,'rgba(255,214,140,.42)'); gr.addColorStop(1,'rgba(255,214,140,0)'); g.save(); g.globalCompositeOperation='lighter'; g.fillStyle=gr; g.fillRect(lx-230,-60,460,G+60); g.restore(); }
    // baseboard
    g.fillStyle='#5c3d27'; g.fillRect(-PADW,G-16,W+PADW*2,16); g.fillStyle='#734d33'; g.fillRect(-PADW,G-16,W+PADW*2,3);
    // the window: a hole, with its frame drawn round it
    g.clearRect(634,162,100,92);
    g.fillStyle='#3a2a1e'; g.fillRect(628,156,112,6); g.fillRect(628,254,112,6); g.fillRect(628,156,6,104); g.fillRect(734,156,6,104);
    g.fillRect(682,162,4,92); g.fillRect(634,206,100,4);
  },
  // the same wall from Ink Studio: its plaster, the baseboard and the window frame are rendered pictures;
  // the night and the lamps' light go over them as on the drawn wall
  hallWallInk(g,W,I){
    g.imageSmoothingEnabled=false;
    const tw=I.plaster.width*2, th=I.plaster.height*2;
    for(let y=G-th*Math.ceil(G/th);y<G;y+=th) for(let x=-PADW-((PADW%tw)+tw)%tw;x<W+PADW;x+=tw) g.drawImage(I.plaster,x,y,tw,th);
    g.save(); g.globalCompositeOperation='multiply';
    const n=g.createLinearGradient(0,0,0,G); n.addColorStop(0,'#55507a'); n.addColorStop(0.55,'#a59fbe'); n.addColorStop(1,'#d2cbe0'); g.fillStyle=n; g.fillRect(-PADW,0,W+PADW*2,G);
    g.restore();
    for(const lx of this.hallLamps(W)){ const gr=g.createRadialGradient(lx,215,8,lx,215,220); gr.addColorStop(0,'rgba(255,214,140,.42)'); gr.addColorStop(1,'rgba(255,214,140,0)'); g.save(); g.globalCompositeOperation='lighter'; g.fillStyle=gr; g.fillRect(lx-230,-60,460,G+60); g.restore(); }
    const bh=I.base.height*2, bw=I.base.width*2;
    for(let x=-PADW;x<W+PADW;x+=bw) g.drawImage(I.base,x,G-bh,bw,bh);
    g.clearRect(634,162,100,92);
    const h=window.NEKO_INK_STAGE1.winHole;
    if(!this.sol) g.drawImage(I.win,634-h[0]*2,162-h[1]*2,I.win.width*2,I.win.height*2);
  },
  hallLamps(W){ const out=[]; for(let x=455;x<W+PADW;x+=640) out.push(x); return out; },
  // a card on the wall: drawn at twice the size, with its cut edge, its thickness and its shadow on the wall
  wallCard(draw,w,h,x,y,z,o={}){
    const T3=this.T3, S=this.scene, k=o.k||(w*h>12000?1:2), src=mkcv(w*k,h*k), sg=src.getContext('2d'); sg.scale(k,k); draw(sg);
    const c=mkcv(w*k+4,h*k+4), g=c.getContext('2d');
    // o.plain: a thing hung on the wall, not a card (no white cut edge, no thickness)
    if(!o.plain){ for(const [dx,dy] of [[0,0],[2,0],[4,0],[0,2],[4,2],[0,4],[2,4],[4,4]]) g.drawImage(src,dx,dy);
      g.globalCompositeOperation='source-in'; g.fillStyle=o.edge||PAPER; g.fillRect(0,0,c.width,c.height); g.globalCompositeOperation='source-over'; }
    g.drawImage(src,2,2);
    const map=this.tex(c,false), cw=c.width/k, ch=c.height/k;
    const m=new T3.Mesh(this.unitPlane,this.mat({map,transparent:true,alphaTest:0.5})); m.scale.set(cw,ch,1); m.position.set(x+cw/2,-(y+ch/2),z); m.renderOrder=3; S.add(m);
    if(!o.plain){ const e=new T3.Mesh(this.unitPlane,this.mat({map,color:new T3.Color(CARD_EDGE),transparent:true,alphaTest:0.5})); e.scale.copy(m.scale); e.position.set(m.position.x,m.position.y+1.2,z-1.8); e.renderOrder=2; S.add(e); }
    if(o.shadow!==false){
      const b=6, sc=mkcv(c.width+b*4,c.height+b*4), shg=sc.getContext('2d'), sil=mkcv(c.width,c.height), sl=sil.getContext('2d');
      sl.drawImage(c,0,0); sl.globalCompositeOperation='source-in'; sl.fillStyle='#0c0818'; sl.fillRect(0,0,c.width,c.height);
      shg.globalAlpha=0.05; for(let i=-b;i<=b;i+=2) for(let j=-b;j<=b;j+=2) shg.drawImage(sil,b*2+i,b*2+j);
      const sm=new T3.Mesh(this.unitPlane,this.mat({map:this.tex(sc,false),transparent:true,depthWrite:false})); sm.scale.set(sc.width/k,sc.height/k,1);
      sm.position.set(m.position.x+(o.dx===undefined?5:o.dx),m.position.y-6,ZW+0.6); sm.renderOrder=1; S.add(sm);
    }
    return m;
  },
  hallCards(W){
    const S=this.scene, T3=this.T3, ZB=ZW-34, I=this.inkS;
    if(this.sol){ this.blkFixtures(W); return; }
    // the night behind the window, and the moon a little in front of it
    const sky=mkcv(240,200), kg=sky.getContext('2d'), gr=kg.createLinearGradient(0,0,0,200); gr.addColorStop(0,'#141634'); gr.addColorStop(1,'#33305e'); kg.fillStyle=gr; kg.fillRect(0,0,240,200);
    for(let i=0;i<70;i++){ kg.fillStyle='rgba(255,248,220,'+(0.35+hsh(i)*0.6)+')'; kg.fillRect(hsh(i*3.1)*240|0,hsh(i*7.7)*200|0,hsh(i*5.3)<0.2?2:1,hsh(i*5.3)<0.2?2:1); }
    if(!I){ kg.fillStyle=kg.createPattern(this.grain,'repeat'); kg.fillRect(0,0,240,200); }
    const sm=new T3.Mesh(this.unitPlane,this.mat({map:this.tex(sky,false)})); sm.scale.set(240,200,1); sm.position.set(684,-208,ZB); S.add(sm);
    this.wallCard(g=>{ g.fillStyle='#fff1c0'; g.beginPath(); g.arc(13,13,12,0,TAU); g.fill(); g.globalCompositeOperation='destination-out'; g.beginPath(); g.arc(19,9,11,0,TAU); g.fill(); },26,26,690,172,ZB+12,{edge:'#e9dca6',shadow:false,plain:!!I});
    if(I){
      const pic=(cv,cx,y)=>{ const w=cv.width*2, h=cv.height*2; this.wallCard(g=>{ g.imageSmoothingEnabled=false; g.drawImage(cv,0,0,w,h); },w,h,cx-w/2,y,ZW+2.5,{plain:true}); };
      pic(I.photo,199,205);
      for(const lx of this.hallLamps(W)) pic(I.lamp,lx,166);
      return;
    }
    // the photo: a person and a cat
    this.wallCard(g=>{ g.fillStyle='#5a4632'; g.fillRect(0,0,58,44); g.fillStyle='#efe4cc'; g.fillRect(5,5,48,34); g.fillStyle='#8a7760'; g.beginPath(); g.arc(22,16,5,0,TAU); g.fill(); g.fillRect(16,21,12,14); g.fillStyle='#222'; g.fillRect(35,28,12,7); g.beginPath(); g.arc(45,26,4,0,TAU); g.fill(); },58,44,170,205,ZW+2.5);
    // the lamps
    for(const lx of this.hallLamps(W)) this.wallCard(g=>{ g.fillStyle='#3a2a1e'; g.fillRect(9,0,13,4); g.fillRect(13,3,5,20); g.fillStyle='#f0d68a'; g.beginPath(); g.moveTo(7,22); g.lineTo(24,22); g.lineTo(30,42); g.lineTo(1,42); g.closePath(); g.fill(); g.strokeStyle='#3a2a1e'; g.lineWidth=2; g.stroke(); },31,44,lx-15,168,ZW+2.5);
  },
  // the window holes of 'ただいま': the night behind each and its moon a little in front of it
  skyHole(cx,cy,mx,my,warm){
    const S=this.scene, T3=this.T3, ZB=ZW-34;
    const sky=mkcv(240,200), kg=sky.getContext('2d'), gr=kg.createLinearGradient(0,0,0,200); gr.addColorStop(0,'#141634'); gr.addColorStop(1,warm?'#3b3466':'#33305e'); kg.fillStyle=gr; kg.fillRect(0,0,240,200);
    for(let i=0;i<70;i++){ const s=hsh(i*5.3+cx)<0.2?2:1; kg.fillStyle='rgba(255,248,220,'+(0.35+hsh(i+cx)*0.6)+')'; kg.fillRect(hsh(i*3.1+cx)*240|0,hsh(i*7.7+cx)*200|0,s,s); }
    kg.fillStyle=kg.createPattern(this.grain,'repeat'); kg.fillRect(0,0,240,200);
    const sm=new T3.Mesh(this.unitPlane,this.mat({map:this.tex(sky,false)})); sm.scale.set(240,200,1); sm.position.set(cx,-cy,ZB); S.add(sm);
    this.wallCard(g=>{ g.fillStyle='#fff1c0'; g.beginPath(); g.arc(11,11,10,0,TAU); g.fill(); g.globalCompositeOperation='destination-out'; g.beginPath(); g.arc(16,7,9,0,TAU); g.fill(); },22,22,mx,my,ZB+12,{edge:'#e9dca6',shadow:false});
  },
  // what stands against the wall of each stage, cut from card: a few kinds per place, spaced along
  // the stage and kept away from the door, so the back of every stage is a diorama like the hallway
  themeCards(w,theme,W){
    const out=[], gx=w.goal?w.goal.x:-1e9, Z=ZW+2.5;
    const free=(x,wd)=>x+wd<gx-70||x>gx+70;
    const put=(draw,wd,h,x,y,o)=>{ if(free(x,wd)) out.push(this.wallCard(draw,wd,h,x,y,(o&&o.z)||Z,o)); };
    const rows=(g,x,y,cw,ch,n,m,lit,dark,seed)=>{ for(let i=0;i<n;i++) for(let j=0;j<m;j++){ g.fillStyle=hsh(seed+i*7+j*13)<0.3?lit:dark; g.fillRect(x+j*(cw+5),y+i*(ch+6),cw,ch); } };
    const gear=(g,cx,cy,r,n,col,hole)=>{ g.fillStyle=col; g.beginPath();
      for(let i=0;i<n*2;i++){ const a=i/(n*2)*TAU, rr=i%2?r:r*1.18, a2=(i+1)/(n*2)*TAU; g.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr); g.lineTo(cx+Math.cos(a2)*rr,cy+Math.sin(a2)*rr); }
      g.closePath(); g.fill(); g.globalCompositeOperation='destination-out'; g.beginPath(); g.arc(cx,cy,r*0.28,0,TAU); g.fill();
      for(let i=0;i<5;i++){ const a=i/5*TAU; g.beginPath(); g.arc(cx+Math.cos(a)*r*0.6,cy+Math.sin(a)*r*0.6,r*0.16,0,TAU); g.fill(); }
      g.globalCompositeOperation='source-over'; if(hole){ g.fillStyle=hole; g.beginPath(); g.arc(cx,cy,r*0.12,0,TAU); g.fill(); } };
    const span=(x0,step,f)=>{ let i=0; for(let x=x0;x<W-60;x+=step+hsh(i*3.3+x0)*step*0.5,i++) f(x,i); };
    if(theme==='home'){
      for(let wx=230;wx<W-300;wx+=545) this.skyHole(wx+56,192+WALL_DROP-44,wx+66,152+WALL_DROP-44,true);
      put(g=>{ g.fillStyle='#4a3a2a'; g.fillRect(0,0,58,44); g.fillStyle='#e9dcc0'; g.fillRect(5,5,48,34); g.fillStyle='#7a6850'; g.beginPath(); g.arc(22,16,5,0,TAU); g.fill(); g.fillRect(16,21,12,14); g.fillStyle='#222'; g.fillRect(35,28,12,7); g.beginPath(); g.arc(45,26,4,0,TAU); g.fill(); },58,44,W-300,225);
      span(560,545,x=>put(g=>{ g.fillStyle='#2a2018'; g.fillRect(9,0,13,4); g.fillRect(13,3,5,20); g.fillStyle='#e9c97e'; g.beginPath(); g.moveTo(7,22); g.lineTo(24,22); g.lineTo(30,42); g.lineTo(1,42); g.closePath(); g.fill(); g.strokeStyle='#2a2018'; g.lineWidth=2; g.stroke(); },31,44,x,150));
    }else if(theme==='alley'){
      span(140,330,(x,i)=>{ const k=i%3;
        if(k===0) put(g=>{ g.fillStyle='#5d6470'; g.fillRect(4,0,10,260); for(let y=30;y<260;y+=70){ g.fillStyle='#454b55'; g.fillRect(0,y,18,8); } },18,262,x,G-262);
        else if(k===1) put(g=>{ g.fillStyle='#8a8f96'; g.fillRect(0,0,70,46); g.fillStyle='#5c6168'; g.beginPath(); g.arc(24,23,16,0,TAU); g.fill(); g.strokeStyle='#8a8f96'; g.lineWidth=3; for(let a=0;a<4;a++){ g.beginPath(); g.moveTo(24,23); g.lineTo(24+Math.cos(a*1.57+0.4)*15,23+Math.sin(a*1.57+0.4)*15); g.stroke(); } g.fillStyle='#6f747b'; for(let y=8;y<40;y+=7) g.fillRect(46,y,18,3); },70,46,x,G-230);
        else put(g=>{ g.fillStyle='#d8c9a8'; g.fillRect(0,0,52,70); g.fillStyle='#b5463c'; g.fillRect(5,6,42,26); g.fillStyle='#2b2b33'; g.fillRect(8,38,36,4); g.fillRect(8,46,28,4); g.fillRect(8,54,32,4); },52,70,x,G-190);
      });
      span(380,520,x=>put(g=>{ g.fillStyle='#3d4450'; g.fillRect(0,8,40,50); g.fillStyle='#4f5764'; g.fillRect(-0,0,44,10); g.fillStyle='#2d333c'; for(let y=18;y<56;y+=10) g.fillRect(4,y,32,2); },44,58,x,G-58));
    }else if(theme==='factory'){
      span(120,300,(x,i)=>{ const k=i%3;
        if(k===0){ const r=34+hsh(i)*22; put(g=>gear(g,r*1.2,r*1.2,r,10,'#7a5a3e','#3a2a1e'),r*2.4,r*2.4,x,G-200-r); }
        else if(k===1) put(g=>{ g.fillStyle='#8b6a4a'; g.fillRect(0,20,120,16); g.fillRect(100,20,16,120); g.fillStyle='#6d5038'; g.fillRect(30,14,10,28); g.fillRect(96,60,24,10); g.fillStyle='#b04a32'; g.beginPath(); g.arc(35,10,9,0,TAU); g.fill(); },122,142,x,G-200);
        else put(g=>{ g.fillStyle='#e0b23a'; g.beginPath(); g.moveTo(26,0); g.lineTo(52,46); g.lineTo(0,46); g.closePath(); g.fill(); g.fillStyle='#2a2018'; g.fillRect(24,14,5,18); g.fillRect(24,36,5,5); },52,46,x,G-150);
      });
      span(360,470,x=>put(g=>{ g.fillStyle='#9a7650'; g.fillRect(0,0,56,48); g.strokeStyle='#6b4f34'; g.lineWidth=3; g.strokeRect(2,2,52,44); g.beginPath(); g.moveTo(2,2); g.lineTo(54,46); g.moveTo(54,2); g.lineTo(2,46); g.stroke(); },56,48,x,G-48));
    }else if(theme==='sewer'){
      span(100,280,(x,i)=>{ const k=i%3;
        if(k===0) put(g=>{ g.fillStyle='#4a4458'; g.fillRect(0,0,64,40); g.fillStyle='#1c1826'; g.beginPath(); g.arc(32,40,24,Math.PI,0); g.fill(); g.fillStyle='#5a6e72'; g.fillRect(26,40,12,30); },64,72,x,G-200);
        else if(k===1) put(g=>{ g.fillStyle='#6a6070'; g.fillRect(0,0,6,150); g.fillRect(30,0,6,150); for(let y=10;y<150;y+=22) g.fillRect(0,y,36,5); },36,150,x,G-152);
        else put(g=>{ g.fillStyle='#3e3a48'; g.fillRect(0,0,70,48); g.fillStyle='#25212e'; for(let xx=6;xx<66;xx+=9) g.fillRect(xx,6,4,36); },70,48,x,G-230);
      });
    }else if(theme==='lab'){
      span(160,320,(x,i)=>{ const k=i%3;
        if(k===0) put(g=>{ g.fillStyle='#c9ced3'; g.fillRect(0,0,80,130); g.fillStyle='#9aa3ab'; g.fillRect(0,40,80,4); g.fillRect(0,86,80,4); const c=['#5fb3a8','#e07a5f','#8fb36a']; for(let s=0;s<2;s++) for(let j=0;j<3;j++){ g.fillStyle=c[(j+s)%3]; g.fillRect(10+j*24,20+s*46,10,20); g.beginPath(); g.arc(15+j*24,40+s*46,8,0,Math.PI); g.fill(); } },80,130,x,G-130);
        else if(k===1) put(g=>{ g.fillStyle='#3c4248'; g.fillRect(0,0,74,52); g.fillStyle='#7fe0c0'; g.fillRect(5,5,64,38); g.fillStyle='#3c4248'; g.beginPath(); g.moveTo(5,30); for(let xx=5;xx<70;xx+=8) g.lineTo(xx,24+Math.sin(xx*0.4)*8); g.lineTo(69,43); g.lineTo(5,43); g.fill(); g.fillRect(30,52,14,10); },74,62,x,G-260);
        else put(g=>{ g.fillStyle='#f2d14a'; g.fillRect(0,0,40,40); g.fillStyle='#2a2e33'; g.beginPath(); g.arc(20,20,6,0,TAU); g.fill(); for(let a=0;a<3;a++){ g.beginPath(); g.moveTo(20,20); g.arc(20,20,15,a*2.09-0.5,a*2.09+0.5); g.fill(); } },40,40,x,G-220);
      });
    }else if(theme==='roof'){
      span(-120,190,(x,i)=>{ const bw=90+hsh(i*1.9)*80, bh=120+hsh(i*2.7)*150;
        put(g=>{ g.fillStyle='#141a2c'; g.fillRect(0,0,bw,bh); rows(g,10,14,8,10,Math.floor((bh-20)/16),Math.floor((bw-14)/13),'#ffd28a','#222a40',i*17); },bw,bh,x,G-bh,{z:ZW+2.5,dx:8}); });
      span(300,600,x=>put(g=>{ g.fillStyle='#2a3046'; g.fillRect(6,0,44,38); g.fillRect(4,36,6,26); g.fillRect(46,36,6,26); g.fillStyle='#3a4260'; g.fillRect(6,8,44,4); },56,62,x,G-62,{z:ZW+8}));
    }else if(theme==='station'){
      span(200,420,(x,i)=>{ const k=i%3;
        if(k===0) put(g=>{ g.fillStyle='#2d5a8a'; g.fillRect(0,0,110,40); g.fillStyle='#fff'; g.fillRect(8,10,94,4); g.fillRect(8,20,70,4); g.fillRect(8,30,82,4); },110,40,x,G-230);
        else if(k===1) put(g=>{ g.fillStyle='#e9e4d6'; g.beginPath(); g.arc(24,24,22,0,TAU); g.fill(); g.strokeStyle='#2a2a2e'; g.lineWidth=3; g.stroke(); g.beginPath(); g.moveTo(24,24); g.lineTo(24,9); g.moveTo(24,24); g.lineTo(35,28); g.stroke(); },48,48,x,G-250);
        else put(g=>{ g.fillStyle='#c84e3c'; g.fillRect(0,0,56,74); g.fillStyle='#f3ecdc'; g.fillRect(6,8,44,30); g.fillStyle='#2a2a2e'; g.fillRect(8,46,40,4); g.fillRect(8,56,30,4); },56,74,x,G-190);
      });
      span(320,560,x=>put(g=>{ g.fillStyle='#6b5a46'; g.fillRect(0,0,96,8); g.fillRect(6,8,6,22); g.fillRect(84,8,6,22); g.fillStyle='#8a7458'; g.fillRect(0,-0,96,4); },96,30,x,G-30,{z:ZW+8}));
    }else if(theme==='clock'){
      span(60,250,(x,i)=>{ const r=28+hsh(i*2.3)*46, col=i%2?'#8a6a3a':'#a07c44';
        put(g=>gear(g,r*1.2,r*1.2,r,8+((r/8)|0),col,'#3e2a18'),r*2.4,r*2.4,x,40+hsh(i*5.1)*(G-150-r*2)); });
    }
    return out;
  },
  // ---- Another Side's paper things in 3D: pop-up cards that come up through a slit in the floor, pages
  // that turn over between the lanes, and the scissors with the paper floor they cut
  paperBuild(w,theme,T){
    const T3=this.T3, S=this.scene;
    // the pop-up card: a striped barrier printed on card, with a white cut edge all round
    if(!this.popCv){
      const k=2, cw=64, ch=180, src=mkcv(cw*k,ch*k), g=src.getContext('2d'); g.scale(k,k);
      g.fillStyle='#f3ecdc'; g.fillRect(0,0,cw,ch);
      g.save(); g.beginPath(); g.rect(4,4,cw-8,ch-8); g.clip();
      for(let i=-ch;i<ch*2;i+=22){ g.fillStyle='#c8403a'; g.beginPath(); g.moveTo(0,i); g.lineTo(cw,i-cw*0.7); g.lineTo(cw,i-cw*0.7+11); g.lineTo(0,i+11); g.fill(); }
      g.restore();
      g.strokeStyle='#2a1c14'; g.lineWidth=2.5; g.strokeRect(4,4,cw-8,ch-8);
      g.fillStyle='rgba(0,0,0,.06)'; g.fillRect(4,ch*0.5,cw-8,ch*0.5-4);
      this.popCv=stick(src);
    }
    // the slit a card comes up through, printed on the floor with two little arrows
    if(!this.slitCv){
      const c=mkcv(128,64), g=c.getContext('2d');
      g.strokeStyle='rgba(42,28,20,.85)'; g.lineWidth=4; g.setLineDash([10,6]); g.beginPath(); g.moveTo(8,32); g.lineTo(120,32); g.stroke(); g.setLineDash([]);
      g.fillStyle='rgba(200,64,58,.85)'; for(const x of [34,94]){ g.beginPath(); g.moveTo(x,6); g.lineTo(x+10,20); g.lineTo(x-10,20); g.closePath(); g.fill(); }
      this.slitCv=c;
    }
    const I=this.inkS;
    // (stage 1 from Ink Studio: a wooden board swings up, a plank turns over the gap, a saw blade runs in
    // the floor, and none of them is a card)
    const popMat=this.mat({map:I?this.tex(I.gate):this.tex(this.popCv,false),transparent:true,alphaTest:0.5});
    const popEdge=this.mat({map:popMat.map,color:new T3.Color(CARD_EDGE),transparent:true,alphaTest:0.5});
    const gateMats=this.sol?(()=>{ const sd=this.col('#4a2c18'), tp=this.col('#7a4c2b'); return [sd,sd,tp,sd,popMat,popMat]; })():null;
    const slitMat=this.mat({map:this.tex(this.slitCv,false),transparent:true,depthWrite:false});
    // a page: ruled paper on both faces, white along its cut sides
    if(!this.pageCv){
      const c=mkcv(256,128), g=c.getContext('2d');
      g.fillStyle='#f6f1e4'; g.fillRect(0,0,256,128);
      g.strokeStyle='rgba(90,120,170,.45)'; g.lineWidth=2; for(let y=18;y<128;y+=16){ g.beginPath(); g.moveTo(0,y); g.lineTo(256,y); g.stroke(); }
      g.strokeStyle='rgba(200,80,80,.55)'; g.beginPath(); g.moveTo(26,0); g.lineTo(26,128); g.stroke();
      g.fillStyle=g.createPattern(this.grain,'repeat'); g.fillRect(0,0,256,128);
      g.strokeStyle='rgba(60,40,24,.6)'; g.lineWidth=3; g.strokeRect(1.5,1.5,253,125);
      this.pageCv=c;
    }
    const pageTop=this.mat({map:I?this.tex(I.plank):this.tex(this.pageCv,false)}), pageSide=this.col(I?'#553522':'#e9e1cc');
    // the scissors, open, half open and shut
    if(!this.cutCv){
      this.cutCv=[0,0.5,1].map(o=>{
        const k=2, cw=96, ch=56, src=mkcv(cw*k,ch*k), g=src.getContext('2d'); g.scale(k,k);
        const a=0.38*(1-o)+0.02, px=40, py=28;
        const blade=s=>{ g.save(); g.translate(px,py); g.rotate(s*a);
          g.fillStyle='#d9dde3'; g.beginPath(); g.moveTo(0,-3); g.lineTo(54,-1*s-1); g.lineTo(54,1*s-1+2); g.lineTo(0,4); g.closePath(); g.fill();
          g.strokeStyle='#2a2a30'; g.lineWidth=2; g.stroke();
          g.fillStyle='#c8403a'; g.beginPath(); g.ellipse(-20,s*5,13,8,0,0,TAU); g.fill(); g.stroke();
          g.fillStyle='#f3ecdc'; g.beginPath(); g.ellipse(-20,s*5,7,3.5,0,0,TAU); g.fill();
          g.restore(); };
        blade(-1); blade(1);
        g.fillStyle='#2a2a30'; g.beginPath(); g.arc(px,py,3,0,TAU); g.fill();
        return stick(src);
      });
    }
    // a paper plane, a rubber stamp (and the paw it prints), an eraser, a paper boat and paper water
    if(!this.planeCv){
      const k=2, cw=64, ch=30, src=mkcv(cw*k,ch*k), g=src.getContext('2d'); g.scale(k,k);
      g.lineJoin='round'; g.strokeStyle='#2a1c14'; g.lineWidth=1.8;
      g.fillStyle='#fbf7ec'; g.beginPath(); g.moveTo(2,10); g.lineTo(62,15); g.lineTo(10,22); g.closePath(); g.fill(); g.stroke();
      g.fillStyle='#e4dccb'; g.beginPath(); g.moveTo(10,22); g.lineTo(62,15); g.lineTo(18,28); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle='rgba(42,28,20,.5)'; g.beginPath(); g.moveTo(4,12); g.lineTo(60,15); g.stroke();
      g.fillStyle='#c8403a'; g.fillRect(14,15,8,2);
      this.planeCv=stick(src);
    }
    if(!this.trainCv){
      const k=2, cw=150, ch=80, src=mkcv(cw*k,ch*k), g=src.getContext('2d'); g.scale(k,k);
      g.lineJoin='round'; g.strokeStyle='#2a1c14'; g.lineWidth=2;
      g.fillStyle='#f1ead8'; g.beginPath(); g.moveTo(14,6); g.lineTo(146,6); g.lineTo(146,68); g.lineTo(4,68); g.lineTo(4,22); g.quadraticCurveTo(4,6,14,6); g.closePath(); g.fill(); g.stroke();
      g.fillStyle='#4f9a6a'; g.fillRect(5,46,140,8);
      g.fillStyle='#3d4a5c'; g.beginPath(); g.moveTo(8,14); g.lineTo(26,14); g.lineTo(26,36); g.lineTo(6,36); g.lineTo(6,22); g.closePath(); g.fill(); g.stroke();
      for(let x=36;x<140;x+=26){ g.fillStyle='#3d4a5c'; g.fillRect(x,14,18,22); g.strokeRect(x,14,18,22); g.fillStyle='rgba(255,236,170,.55)'; g.fillRect(x+2,16,14,6); }
      g.fillStyle='#ffd86a'; g.beginPath(); g.arc(10,58,4,0,TAU); g.fill(); g.stroke();
      g.fillStyle='#2a1c14'; for(const x of [30,58,104,132]){ g.beginPath(); g.arc(x,70,7,0,TAU); g.fill(); }
      this.trainCv=stick(src);
    }
    if(!this.stampCv){
      const k=2, cw=60, ch=86, src=mkcv(cw*k,ch*k), g=src.getContext('2d'); g.scale(k,k);
      g.strokeStyle='#2a1c14'; g.lineWidth=2;
      g.fillStyle='#b5824f'; g.beginPath(); g.ellipse(30,12,12,10,0,0,TAU); g.fill(); g.stroke();
      g.fillStyle='#a5733f'; g.fillRect(24,20,12,30); g.strokeRect(24,20,12,30);
      g.fillStyle='#8b5a2b'; g.fillRect(4,50,52,16); g.strokeRect(4,50,52,16);
      g.fillStyle='#c8403a'; g.fillRect(6,66,48,16); g.strokeRect(6,66,48,16);
      g.fillStyle='rgba(255,255,255,.25)'; g.fillRect(8,52,46,3);
      this.stampCv=stick(src);
    }
    if(!this.pawCv){
      const c=mkcv(96,96), g=c.getContext('2d'); g.fillStyle='rgba(200,40,40,.72)';
      g.beginPath(); g.ellipse(48,60,20,16,0,0,TAU); g.fill();
      for(const [x,y] of [[22,36],[38,24],[58,24],[74,36]]){ g.beginPath(); g.ellipse(x,y,8,10,0,0,TAU); g.fill(); }
      this.pawCv=c;
    }
    if(!this.eraserCv){
      const k=2, cw=58, ch=32, src=mkcv(cw*k,ch*k), g=src.getContext('2d'); g.scale(k,k);
      g.strokeStyle='#2a1c14'; g.lineWidth=2;
      g.fillStyle='#fbfbf6'; g.beginPath(); g.roundRect?g.roundRect(2,4,54,26,4):g.rect(2,4,54,26); g.fill(); g.stroke();
      g.fillStyle='#3a6fb5'; g.fillRect(18,4,30,26); g.strokeRect(18,4,30,26);
      g.fillStyle='#fbfbf6'; g.fillRect(22,13,22,4);
      g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(3,24,52,5);
      this.eraserCv=stick(src);
    }
    if(!this.boatCv){
      const k=2, cw=96, ch=46, src=mkcv(cw*k,ch*k), g=src.getContext('2d'); g.scale(k,k);
      g.lineJoin='round'; g.strokeStyle='#2a1c14'; g.lineWidth=2;
      g.fillStyle='#f4efe2'; g.beginPath(); g.moveTo(48,2); g.lineTo(70,26); g.lineTo(26,26); g.closePath(); g.fill(); g.stroke();
      g.fillStyle='#e8dfca'; g.beginPath(); g.moveTo(2,26); g.lineTo(94,26); g.lineTo(78,44); g.lineTo(18,44); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle='rgba(42,28,20,.45)'; g.beginPath(); g.moveTo(48,26); g.lineTo(48,44); g.stroke();
      this.boatCv=stick(src);
    }
    if(!this.waterCv){
      const c=mkcv(128,64), g=c.getContext('2d');
      g.fillStyle='#5f8fb8'; g.fillRect(0,0,128,64);
      g.strokeStyle='rgba(240,246,252,.75)'; g.lineWidth=3;
      for(let y=10;y<64;y+=18){ g.beginPath(); for(let x=0;x<=128;x+=4) g.lineTo(x,y+Math.sin((x/128)*TAU*2+y)*4); g.stroke(); }
      this.waterCv=c;
    }
    // a cut-out card stood up to a given width in the world
    const card=(cv,wd)=>{ const m=this.bill(cv); m.scale.set(wd,wd*cv.height/cv.width,1); m.children[0].position.y=1.6/m.scale.y; return m; };
    const waterMat=this.mat({map:this.tex(this.waterCv,true)}); if(waterMat.map){ waterMat.map.wrapS=waterMat.map.wrapT=this.T3.RepeatWrapping; }
    const pawMat=this.mat({map:this.tex(this.pawCv,false),transparent:true,depthWrite:false});
    for(const e of w.ents){
      const i=w.ents.indexOf(e);
      if(this.blk&&this.blkEnt(e,i,w)) continue;
      if(e.kind==='popup'){
        for(const c of e.C){
          const l=c.lane, z=laneZ(l), d=l?ZM-ZW:ZF-ZM;
          const sl=new T3.Mesh(this.unitPlane,slitMat); sl.rotation.x=-Math.PI/2; sl.scale.set(e.w+16,d*0.55,1); sl.position.set(e.x+e.w/2,-G+0.8,z); sl.renderOrder=5; S.add(sl);
          // (version A made solid: the board has its thickness, its picture on both faces)
          const m=this.sol?new T3.Mesh(this.unitBox,gateMats):new T3.Mesh(this.unitPlane,popMat), ed=new T3.Mesh(this.unitPlane,popEdge);
          m.scale.set(e.w+2,e.h,this.sol?12:1); ed.scale.copy(m.scale); m.renderOrder=8; ed.renderOrder=7; S.add(m); if(!I) S.add(ed);
          this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; const p=e.pose(l), r=e.h*Math.sin(p.a*Math.PI/2), sh=p.shake?Math.sin(w.t*70)*2:0;
            sl.position.x=e.x+e.w/2+sh; m.visible=ed.visible=r>0.5; if(!m.visible) return;
            const y=-G+r-e.h/2; m.position.set(e.x+e.w/2,y,z); ed.position.set(e.x+e.w/2,y+1.6,z-2.4); });
        }
      }else if(e.kind==='flippage'){
        const pv=new T3.Mesh(); S.add(pv);
        const d=ZF-ZM, m=new T3.Mesh(this.unitBox,[pageSide,pageSide,pageTop,pageTop,pageSide,pageSide]);
        m.scale.set(e.w,14,d-2); m.renderOrder=3; pv.add(m);
        this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; const t=e.turn(), th=t.from===0?-Math.PI*t.a:-Math.PI*(1-t.a);
          pv.position.set(e.x+e.w/2,-G,ZM); pv.rotation.x=th; m.position.set(0,-7,d/2); });
      }else if(e.kind==='scissors'){
        const blocks=e.F.map(f=>{ const m=this.block(f.a,f.b-f.a,f.lane,T,0,undefined,theme); S.add(m); return m; });
        e.F.forEach((f,k)=>{ const m=blocks[k], z=m.position.z, base=m.position.y, full=f.b-f.a;
          this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; const s=e.F[k]; m.visible=s.on!==false&&s.w>0.5; if(!m.visible) return; m.scale.x=s.w/full; m.position.set(s.x+s.w/2,base,z); }); });
        if(this.sol) this.blkSaw(e,i);
        else if(I){
          // the saw blade: its centre over the cut, turning as it runs; it stops where the floor ends
          const fr=I.saw.map(cv=>this.bill(cv,{shadow:false}));
          this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; const k=e.st==='go'?Math.floor(e.snip*14)%3:0, z=laneZ(e.laneT());
            fr.forEach((m,j)=>{ m.visible=e.st!=='idle'&&j===k; this.at(m,e.x-14,G+1,z); }); });
        }else{
        const fr=this.cutCv.map(cv=>{ const m=this.bill(cv); m.scale.set(cv.width*0.66,cv.height*0.66,1); m.children[0].position.y=1.6/(cv.height*0.66); return m; });
        this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; const k=e.st==='go'?Math.round(e.open()*2):0, z=laneZ(e.laneT());
          fr.forEach((m,j)=>{ m.visible=e.st!=='idle'&&(j===k&&e.st!=='done'||(e.st==='done'&&j===2)); this.at(m,e.x+6-Math.abs(m.scale.x)*0.46,G+4,z); }); });
        }
      }else if(e.kind==='paperplane'){
        const m=e.style==='train'?card(this.trainCv,e.w+16):card(this.planeCv,e.w+30);
        this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; m.visible=e.st==='fly'; if(!m.visible){ if(m.userData.sh) m.userData.sh.visible=false; return; }
          this.at(m,e.x,e.cy()+e.h/2+(e.style==='train'?4:2),laneZ(e.laneT)); m.rotation.z=e.style==='train'?0:Math.sin(e.ft*5)*0.06; if(m.userData.sh) m.userData.sh.position.y=-G+0.7; });
      }else if(e.kind==='stamp'){
        const m=card(this.stampCv,e.w+6);
        const marks=[0,1,2,3,4,5].map(()=>{ const p=new T3.Mesh(this.unitPlane,pawMat); p.rotation.x=-Math.PI/2; p.renderOrder=5; p.visible=false; S.add(p); return p; });
        this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; m.visible=e.st!=='idle'&&e.st!=='done';
          (e.marks||[]).forEach((k,j)=>{ const p=marks[j]; p.visible=true; p.scale.set(e.w*0.8,(k.lane?ZM-ZW:ZF-ZM)*0.5,1); p.position.set(k.x,-G+0.9,laneZ(k.lane)); });
          if(!m.visible){ if(m.userData.sh) m.userData.sh.visible=false; return; }
          this.at(m,e.x+e.shake(),e.y+e.h+2,laneZ(e.laneT));
          const sh=m.userData.sh; if(sh){ const hgt=Math.max(0,G-e.y-e.h); sh.position.y=-G+0.7; const f=1-Math.min(1,hgt/240); sh.scale.set(e.w*(0.8+0.5*f),Math.max(10,e.w*0.3*(0.6+0.6*f)),1); } });
      }else if(e.kind==='eraser'){
        const blocks=e.F.map(f=>{ const m=this.block(f.a,f.b-f.a,f.lane,T,0,undefined,theme); S.add(m); return m; });
        e.F.forEach((f,k)=>{ const m=blocks[k], z=m.position.z, base=m.position.y, full=f.b-f.a;
          this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; const s=e.F[k]; m.visible=s.on!==false&&s.w>0.5; if(!m.visible) return; m.scale.x=s.w/full; m.position.set(s.x+s.w/2,base,laneZ(s.lane)); }); });
        const m=card(this.eraserCv,e.w+8);
        this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; m.visible=e.st==='go'; if(!m.visible){ if(m.userData.sh) m.userData.sh.visible=false; return; }
          this.at(m,e.x+Math.sin(e.rub*40)*2,G+2,laneZ(e.lane)); m.rotation.z=Math.sin(e.rub*40)*0.04; });
      }else if(e.kind==='boat'){
        const l=e.s.lane, z=laneZ(l), d=l?ZM-ZW:ZF-ZM;
        const wt=new T3.Mesh(this.unitPlane,waterMat); wt.rotation.x=-Math.PI/2; wt.scale.set(e.xb-e.xa,d*0.92,1); wt.position.set((e.xa+e.xb)/2,-G-10,z); wt.renderOrder=2; S.add(wt);
        const m=card(this.boatCv,e.w+18), dry=new T3.Color('#ffffff'), wet=new T3.Color('#9fb3c4');
        this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; const s=e.s; m.visible=e.st!=='gone'; if(!m.visible){ if(m.userData.sh) m.userData.sh.visible=false; return; }
          const k=e.soaked(); m.material.color.copy(dry).lerp(wet,k*0.8);
          this.at(m,s.x+s.w/2,G+14+(s.y-G-4)+Math.sin(w.t*3+i)*1.2,z); m.rotation.z=(e.st==='sink'?0.25:Math.sin(w.t*2+i)*0.03)*(e.dir||1);
          if(m.userData.sh) m.userData.sh.visible=false; });
      }
    }
  },
  // where Nine is while riding a turning page: lifted and between the lanes, as the page's face is
  ride(w){
    const P=w.P; if(P.dead||!P.ground) return null;
    for(const e of w.ents){
      if(e.kind!=='flippage'||e.st!=='turn'||P.ref!==e.s) continue;
      const t=e.turn(), th=Math.PI*(t.from===0?t.a:1-t.a), r=(ZF-ZM)/2;
      return {lift:r*Math.sin(th), z:ZM+r*Math.cos(th)};
    }
    return null;
  },
  // the same things, flat, for when there is no 3D
  flatPaper(g,w,lane){
    for(const e of w.ents){
      if(e.kind==='popup') for(const c of e.C){ if(c.lane!==lane) continue; const y=dy2(lane); g.fillStyle='#2a1c14'; g.fillRect(e.x-4,G+y-2,e.w+8,3); if(c.on){ g.fillStyle='#f3ecdc'; g.fillRect(c.x,c.y+y,c.w,c.h); g.fillStyle='#c8403a'; for(let yy=c.y+6;yy<G-4;yy+=22) g.fillRect(c.x+4,yy+y,c.w-8,10); } }
      else if(e.kind==='flippage'){ const t=e.turn(), lt=t.from+(1-2*t.from)*t.a; if((lt>=0.5?1:0)!==lane) continue; g.fillStyle='#f6f1e4'; g.fillRect(e.x,G+dy2(lt)-6,e.w,10); g.fillStyle='#5a78aa'; g.fillRect(e.x,G+dy2(lt)+4,e.w,2); }
      else if(e.kind==='paperplane'&&e.st==='fly'&&(e.laneT>=0.5?1:0)===lane&&this.planeCv){ const cv=e.style==='train'?this.trainCv:this.planeCv, wd=e.w+(e.style==='train'?16:30), h=wd*cv.height/cv.width; g.drawImage(cv,e.x-wd/2,e.cy()+dy2(e.laneT)-h/2,wd,h); }
      else if(e.kind==='stamp'){ for(const k of e.marks||[]) if(k.lane===lane&&this.pawCv) g.drawImage(this.pawCv,k.x-12,G+dy2(lane)-6,24,8);
        if(e.st!=='idle'&&e.st!=='done'&&(e.laneT>=0.5?1:0)===lane&&this.stampCv){ const cv=this.stampCv, wd=e.w+6, h=wd*cv.height/cv.width; g.drawImage(cv,e.x-wd/2+e.shake(),e.y+e.h-h+dy2(e.laneT),wd,h); } }
      else if(e.kind==='eraser'){
        if(e.st==='go'&&e.lane===lane&&this.eraserCv){ const cv=this.eraserCv, wd=e.w+8, h=wd*cv.height/cv.width; g.drawImage(cv,e.x-wd/2,G+dy2(lane)-h,wd,h); } }
      else if(e.kind==='boat'&&e.s.lane===lane){ g.fillStyle='#5f8fb8'; g.fillRect(e.xa,G+dy2(lane)+8,e.xb-e.xa,12);
        if(e.st!=='gone'&&this.boatCv){ const cv=this.boatCv, wd=e.w+18, h=wd*cv.height/cv.width; g.drawImage(cv,e.s.x+e.s.w/2-wd/2,e.s.y+dy2(lane)+10-h,wd,h); } }
      else if(e.kind==='scissors'&&e.st!=='idle'&&(e.laneT()>=0.5?1:0)===lane&&this.cutCv){ const cv=this.cutCv[e.st==='go'?Math.round(e.open()*2):2]; g.drawImage(cv,e.x+6-cv.width*0.66*0.96,G+dy2(e.laneT())-cv.height*0.66+4,cv.width*0.66,cv.height*0.66); }
    }
  },
  // wooden floorboards printed on paper: each board outlined in ink, with a little grain drawn along it
  boardsPaper(g,x0,w,d,seed){
    g.fillStyle='#a8774c'; g.fillRect(0,0,w,d);
    const rows=5, rh=d/rows, cols=['#b17f52','#a3734a','#b98a5c','#9c6d45'];
    for(let r=0;r<rows;r++){
      let x=-((x0+hsh(r+seed)*150)%150)-150;
      for(let i=0;x<w;i++){ const pw=95+hsh(r*31+i+seed)*90; g.fillStyle=cols[(hsh(r*7+i*13+seed)*4)|0]; g.fillRect(x,r*rh,pw,rh);
        g.strokeStyle='rgba(60,35,20,.55)'; g.lineWidth=1; g.strokeRect(x+0.5,r*rh+0.5,pw-1,rh-1);
        g.strokeStyle='rgba(80,50,30,.22)'; g.beginPath(); g.moveTo(x+4,r*rh+rh*0.5); g.bezierCurveTo(x+pw*0.3,r*rh+rh*0.35,x+pw*0.6,r*rh+rh*0.65,x+pw-4,r*rh+rh*0.5); g.stroke();
        x+=pw; }
    }
  },
  build(w){
    const key=w.def.name+'|'+w.W+'|'+(this.inkOn(w)?'ink':'');
    if(key===this.key) return;
    this.dispose();
    this.key=key;
    this.inkS=this.inkOn(w)?this.ink1:null;
    // the block version of stage 1 (js/lanes-blocks.js): the room and its things as lit 3D shapes
    this.blk=!!(this.inkS&&this.blkWall);
    // or the drawn hallway (version A) with what stands in it made solid: the gates, the saw blade, the door
    // and what hangs on the wall
    this.sol=!!(this.inkS&&!this.blk&&this.blkSolid); this.lamps3=null;
    const T3=this.T3, R=this.R, theme=w.def.theme, T=R.TH[theme], W=w.W, hall=theme==='hall', home=theme==='home';
    const S=this.scene=new T3.Scene();
    this.laneTops=[[],[]]; this.laneLit=-1;
    this.r.setClearColor(new T3.Color('#050407'),1);
    this.unitPlane=this.keep(new T3.PlaneGeometry(1,1));
    this.unitBox=this.keep(new T3.BoxGeometry(1,1,1));
    {
      const c=mkcv(64,64), g=c.getContext('2d'), rg=g.createRadialGradient(32,32,0,32,32,32);
      rg.addColorStop(0,'rgba(8,5,16,.75)'); rg.addColorStop(0.55,'rgba(8,5,16,.35)'); rg.addColorStop(1,'rgba(8,5,16,0)'); g.fillStyle=rg; g.fillRect(0,0,64,64);
      this.blobMat=this.mat({map:this.tex(c,false),transparent:true,depthWrite:false});
    }
    this.grain=this.grain||grainCv();
    // the wall, with the ceiling above it
    if(this.blk){ this.blkHall(w,W); const ww=W+PADW*2, pit=new T3.Mesh(this.unitPlane,this.col(T.pit||'#020103')); pit.rotation.x=-Math.PI/2; pit.scale.set(ww,ZF-ZW-2,1); pit.position.set(-PADW+ww/2,-(WH+60),(ZW+ZF)/2); S.add(pit); }
    else{
      const ww=W+PADW*2, y0=-360, y1=G;
      const c=mkcv(ww,y1-y0), g=c.getContext('2d');
      g.translate(PADW,-y0);
      g.fillStyle=T.edge||'#bfae8a'; g.fillRect(-PADW,y0,ww,-y0);
      if(hall){ g.fillStyle='#2a2638'; g.fillRect(-PADW,y0,ww,-y0); this.hallWall(g,W); }
      else{
        // the view looks down onto the diorama, so the picture on the wall is let down a little to stay in
        // sight; the skirting along the floor is kept where it was
        T.bg(g,W+PADW);
        if(!T.dark){ g.save(); g.beginPath(); g.rect(-PADW,y0,ww,G-26-y0); g.clip(); g.translate(0,WALL_DROP); T.bg(g,W+PADW); g.restore(); }
        if(home) for(let wx=230;wx<W-300;wx+=545) g.clearRect(wx+6,102+WALL_DROP,100,92);
        g.save(); g.setTransform(-1,0,0,1,PADW,0); g.drawImage(c,PADW,0,PADW,y1-y0,0,0,PADW,y1-y0); g.restore();
      }
      // paper: grain over the whole sheet, the room a little darker up by the ceiling, and a soft shadow
      // where the wall stands on the floor
      g.save(); g.setTransform(1,0,0,1,0,0);
      g.globalCompositeOperation='source-atop';
      if(!this.inkS){ g.fillStyle=g.createPattern(this.grain,'repeat'); g.fillRect(0,0,ww,y1-y0); }
      const top=g.createLinearGradient(0,0,0,y1-y0); top.addColorStop(0,'rgba(10,8,30,.5)'); top.addColorStop(0.55,'rgba(10,8,30,.12)'); top.addColorStop(0.9,'rgba(10,8,30,0)'); top.addColorStop(1,'rgba(10,8,30,.45)');
      g.fillStyle=top; g.fillRect(0,0,ww,y1-y0); g.globalCompositeOperation='source-over'; g.restore();
      const m=new T3.Mesh(this.keep(new T3.PlaneGeometry(ww,y1-y0)),this.mat({map:this.tex(c),transparent:hall||home,alphaTest:hall||home?0.5:0}));
      m.position.set(-PADW+ww/2,-(y0+y1)/2,ZW);
      S.add(m);
      if(hall) this.hallCards(W); else this.themeCards(w,theme,W);
      // a dark floor far below, so a gap reads as deep
      const pit=new T3.Mesh(this.unitPlane,this.col(T.pit||'#020103')); pit.rotation.x=-Math.PI/2; pit.scale.set(ww,ZF-ZW-2,1); pit.position.set(-PADW+ww/2,-(WH+60),(ZW+ZF)/2); S.add(pit);
    }
    // the cut ends of the cardboard: kraft at the top, going dark further down
    // (stage 1 from Ink Studio: the end of a wooden floor, its nosing lit along the top)
    const endC=mkcv(8,256), eg=endC.getContext('2d'); eg.fillStyle=this.inkS?'#bc8656':'#e6dac0'; eg.fillRect(0,0,8,1); const gr=eg.createLinearGradient(0,1,0,256); gr.addColorStop(0,this.inkS?'#6c4428':'#8a6a48'); gr.addColorStop(0.07,'#5c4530'); gr.addColorStop(0.25,'#1a130d'); gr.addColorStop(1,'#050403'); eg.fillStyle=gr; eg.fillRect(0,1,8,255);
    this.endMat=this.mat({map:this.tex(endC,false)}); this.darkMat=this.col('#070508');
    // the floors that never move
    for(const f of w.statics){
      if(f.kind!=='floor') continue;
      const x=f.x<=0?f.x-PADW:f.x, x1=f.x+f.w>=W?f.x+f.w+PADW:f.x+f.w;
      S.add(this.blk?this.blkFloor(x,x1-x,f.lane||0,f.y):this.block(x,x1-x,f.lane||0,T,0,f.y,theme));
    }
    // the floors that do: each trapdoor's stretch, the plank over the gap
    this.dyn=[];
    const th=this.things(w);
    th.trap.forEach((e,i)=>{
      const m=this.block(e.x,e.w,e.lane||0,T,0,e.y,theme); S.add(m);
      const z=m.position.z;
      this.dyn.push((w,th)=>{ const e=th.trap[i]; if(!e){ m.visible=false; return; } const s=e.s; m.visible=s.on!==false&&s.w>0.5; if(!m.visible) return; m.scale.x=s.w/e.w; m.position.set(s.x+s.w/2,m.position.y,z); });
    });
    // the floor either side of a gap that moves to where you land
    th.shift.forEach((e,i)=>{
      for(const k of ['L','R']){
        const span=e.x1-e.x0, m=this.block(e.x0,span,e.lane||0,T,0,G,theme); S.add(m);
        const z=m.position.z;
        this.dyn.push((w,th)=>{ const p=th.shift[i]; if(!p){ m.visible=false; return; } const s=p[k]; m.visible=s.w>0.5; if(!m.visible) return; m.scale.x=s.w/span; m.position.set(s.x+s.w/2,m.position.y,z); });
      }
    });
    if(th.pit){
      const e=th.pit, m=this.block(e.x,e.w,0,T,16,undefined,theme);
      // the plank is lighter than the floor around it, so it reads as a loose board
      m.material[2]=this.mat({map:this.tex((()=>{ const c=mkcv(e.w,ZF-ZM), g=c.getContext('2d'); g.fillStyle='#a5805a'; g.fillRect(0,0,e.w,ZF-ZM); g.fillStyle='rgba(60,40,24,.45)'; for(let y=0;y<ZF-ZM;y+=ZF-ZM>>2) g.fillRect(0,y,e.w,1); for(let x=60;x<e.w;x+=100) g.fillRect(x,0,1,ZF-ZM); return c; })())});
      S.add(m);
      this.dyn.push((w,th)=>{ const e=th.pit; if(!e) return; const p=e.plank(), sh=p.shake?Math.sin(w.t*60)*2.5:0; m.position.set(e.x+e.w/2+sh,m.position.y,laneZ(p.laneT)); });
    }
    // floors that move or fall (lifts, drop floors...): plain blocks that follow them, the thing's
    // own drawing stands on the lane's front edge
    {
      const o=(T.floor&&T.floor.o)||{body:'#555'};
      const topM=[0,1].map(l=>this.col(mixc(o.top?o.top[0]:o.body,o.body,l?0.5:0.25)));
      // their tops keep their own colour, so lighting them multiplies it
      topM.forEach((m,l)=>{ m.userData.base=m.color.clone(); this.laneTops[l].push(m); });
      // a floor across both lanes is in the lane you are in, whichever that is
      this.topBoth=this.col(mixc(o.top?o.top[0]:o.body,o.body,0.25)); this.topLane=topM;
      const frontM=this.col(o.body||'#333');
      this.movers=[[],[]];
      this.wides=[];
      this.wideMesh=c=>{ const top=this.col(c), side=this.col(mixc(c,'#000000',0.25)); const m=new T3.Mesh(this.unitBox,[side,side,top,this.darkMat,this.darkMat,this.darkMat]); m.renderOrder=2; S.add(m); return m; };
      this.moverMesh=lane=>{ const m=new T3.Mesh(this.unitBox,[this.endMat,this.endMat,topM[lane],this.endMat,frontM,this.darkMat]); m.renderOrder=2; S.add(m); return m; };
    }
    // belts lie flat on their lane's floor: a strip whose grooves run the way it moves
    for(const e of w.ents){
      if(e.kind!=='conveyor') continue;
      const lane=e.lane||0, d=lane?ZM-ZW:ZF-ZM, c=mkcv(64,32), g=c.getContext('2d');
      const stream=e.style==='stream';
      g.fillStyle=stream?'rgba(120,160,210,.45)':'#2d3136'; g.fillRect(0,0,64,32);
      g.fillStyle=stream?'rgba(230,240,255,.6)':'#e8c040';
      for(let y=6;y<32;y+=10){ g.beginPath(); g.moveTo(40,y-4); g.lineTo(28,y); g.lineTo(40,y+4); g.lineTo(44,y+4); g.lineTo(32,y); g.lineTo(44,y-4); g.fill(); }
      if(!stream){ g.fillStyle='#8a9098'; g.fillRect(0,0,64,2); g.fillRect(0,30,64,2); }
      const t=this.tex(c); t.wrapS=this.T3.RepeatWrapping; t.repeat.set(e.w/64,1);
      const bm=this.mat({map:t,transparent:stream}); this.laneTops[lane?1:0].push(bm);
      const m=new T3.Mesh(this.unitPlane,bm);
      m.rotation.x=-Math.PI/2; m.scale.set(e.w,d-6,1); m.position.set(e.x+e.w/2,-(e.y===undefined?G:e.y)+0.6,lane?(ZW+ZM)/2:(ZM+ZF)/2); S.add(m);
      const i=w.ents.indexOf(e);
      // the chevrons point left; mirrored while the belt runs right
      this.dyn.push(w=>{ const e=w.ents[i]; if(!e) return; const r=e.cur>0?-1:1; t.repeat.x=r*e.w/64; t.offset.x=-r*e.off/64; });
    }
    // sprites at their depth
    this.sprites=[];
    if(w.goal&&hall){ if(this.blk||this.sol) this.blkDoor(w); else { const m=this.bill(this.spr.door,{shadow:false}); this.at(m,w.goal.x,G,ZW+4); } }
    for(const e of th.box){ const s=e.solids[0], m=this.bill(this.spr.box); this.at(m,s.x+s.w/2,s.y+s.h+2,laneZ(e.lane||0)); }
    if(th.robo){
      const e=th.robo, a=this.bill(this.spr.robo), b=this.bill(this.spr.roboLit);
      this.dyn.push((w,th)=>{ const e=th.robo; if(!e) return; const lit=(w.t%0.8)<0.4; a.visible=!lit; b.visible=lit; const z=laneZ(e.laneT()); this.at(a,e.x,G+1,z,e.dir<0); this.at(b,e.x,G+1,z,e.dir<0); });
    }
    this.paperBuild(w,theme,T);
    // a soft shadow under Nine
    const sc=mkcv(64,64), sg=sc.getContext('2d'), rg=sg.createRadialGradient(32,32,0,32,32,32); rg.addColorStop(0,'rgba(0,0,0,1)'); rg.addColorStop(0.5,'rgba(0,0,0,.45)'); rg.addColorStop(1,'rgba(0,0,0,0)'); sg.fillStyle=rg; sg.fillRect(0,0,64,64);
    this.shadow=new T3.Mesh(this.unitPlane,this.mat({map:this.tex(sc,false),transparent:true,opacity:0.5,depthWrite:false}));
    this.shadow.rotation.x=-Math.PI/2; this.shadow.renderOrder=6; S.add(this.shadow);
    // Nine, drawn by the usual 2D code into a small canvas that stands at Nine's depth
    // the stage's things, drawn by its own 2D code onto sheets: one in each lane (just behind the cat's
    // line, so the cat walks in front of what stands in its lane) and one on each lane's front edge for
    // the moving floors, so their drawing is the front of their block
    this.sheets={};
    // Each is drawn on a canvas the size of the view (c); only the part with something on it is copied
    // to a smaller canvas (u), and that is what goes to the GPU.
    const mk=(z,order,alpha)=>{ const c=mkcv(4,4), u=mkcv(4,4), s={c,g:bbTrack(c.getContext('2d')),u,ug:u.getContext('2d'),z,used:false,dirty:null,big:0};
      s.t=this.tex(u); s.m=new T3.Mesh(this.unitPlane,this.mat({map:s.t,transparent:true,depthWrite:false,alphaTest:alpha})); s.m.renderOrder=order; s.m.visible=false; S.add(s.m); return s; };
    const sheet=(name,z,order)=>{ this.sheets[name]=mk(z,order,0.01); };
    sheet('back',LZ[1]-6,9); sheet('front',LZ[0]-6,10);
    if(!this.inkS) for(const n of ['back','front']){ const s=this.sheets[n]; s.edge=new T3.Mesh(this.unitPlane,this.mat({map:s.t,color:new T3.Color(CARD_EDGE),transparent:true,depthWrite:false,alphaTest:0.5})); s.edge.renderOrder=s.m.renderOrder-0.5; s.edge.visible=false; S.add(s.edge); } sheet('backEdge',ZM+0.8,11); sheet('frontEdge',ZF+0.8,13);
    // sparks, hints and the checkpoint lantern, on a sheet in the front lane
    this.fx=mk(LZ[0]+2,14,0.004);
    // Nine, at its lane's depth, a card like the rest: its edge a little behind and above
    this.catS=mk(0,12,0.01);
    if(!this.inkS){ const s=this.catS; s.edge=new T3.Mesh(this.unitPlane,this.mat({map:s.t,color:new T3.Color(CARD_EDGE),transparent:true,depthWrite:false,alphaTest:0.5})); s.edge.renderOrder=11; s.edge.visible=false; S.add(s.edge); }
  },
  // the lane Nine is in stays as drawn; the other one is a little in shade, its floor and its things,
  // so what you can run into reads first. Only changes the colour the textures are multiplied by.
  lightLanes(t){
    const q=Math.round(clamp(t,0,1)*20)/20;
    if(q===this.laneLit) return;
    this.laneLit=q;
    const L=LANE_SHADE, mix=(a,b,k)=>a+(b-a)*k;
    const shade=[mix(L.lit,L.floor,q),mix(L.floor,L.lit,q)], thing=[mix(1,L.front,q),mix(L.back,1,q)];
    for(let l=0;l<2;l++) for(const m of this.laneTops[l]){ if(m.userData.base) m.color.copy(m.userData.base).multiplyScalar(shade[l]); else m.color.setScalar(shade[l]); }
    const SH=this.sheets; if(!SH) return;
    // the moving floors' own drawing (on the edge sheets) is shaded like the floor
    const edge=[mix(1,L.floor,q),mix(L.floor,1,q)];
    SH.front.m.material.color.setScalar(thing[0]); SH.frontEdge.m.material.color.setScalar(edge[0]);
    SH.back.m.material.color.setScalar(thing[1]); SH.backEdge.m.material.color.setScalar(edge[1]);
  },
  dispose(){
    if(this.disp) for(const d of this.disp){ try{ d.dispose&&d.dispose(); }catch(_){} }
    this.disp=[]; this.scene=null; this.key='';
  },
  canvasFor(cv,g,tx,w,h){
    if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; return true; }
    return false;
  },
  // start a sheet for this frame: the visible stretch of the stage, k canvas pixels per game pixel
  sheetBegin(s,x0,y0,pw,ph,k){
    const g=s.g;
    if(this.canvasFor(s.c,null,null,Math.ceil(pw*k),Math.ceil(ph*k))) s.dirty=null; // a new size starts empty
    g.setTransform(1,0,0,1,0,0);
    // only what was drawn last time needs clearing
    if(s.dirty) g.clearRect(s.dirty[0],s.dirty[1],s.dirty[2],s.dirty[3]);
    g.__bb.clear();
    g.setTransform(k,0,0,k,-x0*k,-y0*k); g.imageSmoothingEnabled=false;
    s.box=[x0,y0,pw,ph]; s.used=false;
    return g;
  },
  sheetEnd(s){
    const W=s.c.width, H=s.c.height, b=s.g.__bb.get();
    const rx0=Math.max(0,Math.floor(b.x0)), ry0=Math.max(0,Math.floor(b.y0)), rx1=Math.min(W,Math.ceil(b.x1)), ry1=Math.min(H,Math.ceil(b.y1));
    if(!(rx1>rx0&&ry1>ry0)){ s.dirty=null; s.m.visible=false; if(s.edge) s.edge.visible=false; return; }
    s.dirty=[rx0,ry0,rx1-rx0,ry1-ry0];
    s.m.visible=s.used; if(s.edge) s.edge.visible=s.used;
    if(!s.used) return;
    // the canvas that goes to the GPU: in steps of 64 pixels, grown at once, shrunk after a while of
    // being more than twice too big, so it isn't made anew every frame
    const nw=Math.min(W,Math.ceil((rx1-rx0)/64)*64), nh=Math.min(H,Math.ceil((ry1-ry0)/64)*64), u=s.u;
    s.big=u.width*u.height>2*nw*nh?s.big+1:0;
    if(u.width<nw||u.height<nh||u.width>W||u.height>H||s.big>45){
      const fresh=s.big>45||u.width>W||u.height>H;
      u.width=fresh?nw:Math.max(nw,u.width); u.height=fresh?nh:Math.max(nh,u.height); s.big=0;
      s.t.dispose(); s.t=this.tex(u); s.m.material.map=s.t; s.m.material.needsUpdate=true;
    }
    const uw=u.width, uh=u.height, ox=Math.max(0,Math.min(rx0,W-uw)), oy=Math.max(0,Math.min(ry0,H-uh));
    const ug=s.ug; ug.globalCompositeOperation='copy'; ug.imageSmoothingEnabled=false;
    ug.drawImage(s.c,ox,oy,uw,uh,0,0,uw,uh);
    s.t.needsUpdate=true;
    // the same texels per game pixel as the whole sheet had (its size was rounded up to whole pixels)
    const [x0,y0,pw,ph]=s.box, fx=pw/W, fy=ph/H;
    s.m.scale.set(uw*fx,uh*fy,1); s.m.position.set(x0+(ox+uw/2)*fx,-(y0+(oy+uh/2)*fy),s.z);
    if(s.edge){ const e=s.edge; if(e.material.map!==s.t){ e.material.map=s.t; e.material.needsUpdate=true; } e.scale.copy(s.m.scale); e.position.set(s.m.position.x,s.m.position.y+1.6,s.z-2.4); }
  },
  frame3d(R,w,ui,dt){
    if(this.failed) return false;
    try{ this.draw3d(R,w,ui,dt); return true; }
    catch(err){ console.warn('3D view stopped',err); this.failed=true; return false; }
  },
  draw3d(R,w,ui,dt){
    const T3=this.T3, P=w.P, theme=w.def.theme, T=R.TH[theme], hall=theme==='hall';
    this.build(w);
    const {v,cam,sx,sy}=this.camera(R,w,ui,dt);
    const Wi=Math.max(2,Math.round(R.W)), Hi=Math.max(2,Math.round(R.H));
    if(this.size[0]!==Wi||this.size[1]!==Hi){ this.size=[Wi,Hi]; this.r.setSize(Wi,Hi,false); }
    const C=this.cam, hv=R.H/v.scale, D=hv/2/TAN, cx=cam+v.viewW/2, yc=WH/2;
    C.aspect=Wi/Hi; C.fov=FOV;
    // a little above the diorama, looking down onto it, and closer than a flat view would be
    const d=D*CAM.near, a=CAM.tilt, ty=-(G-CAM.aim);
    C.position.set(cx+sx/v.scale,ty+d*Math.sin(a)+sy/v.scale,CAM.z+d*Math.cos(a));
    C.lookAt(cx,ty,CAM.z);
    C.updateProjectionMatrix();
    // the scene is built once per stage, but every death brings a new world (traps back in place),
    // so the moving parts always follow the entities of the world being drawn now
    const th=this.things(w);
    for(const f of this.dyn) f(w,th);
    // blocks under the floors that move
    {
      // one pool of boxes per lane, so a box whose lane changes (a floor that opened shifts the
      // order) is reused instead of a new one piling up hidden in the scene
      const n=[0,0];
      for(const e of w.ents){
        if(OWN(e)||e.paper||e.kind==='scissors') continue;
        const el=this.laneOf(e)>=0.5?1:0;
        for(const s of e.solids){
          if(!PLATFORM[s.kind]||s.on===false||s.w<0.5) continue;
          const h=Math.min(s.h||12,WH+420-s.y);
          const lane=e.split&&s.lane!==undefined?s.lane:el;
          const pool=this.movers[lane]; let m=pool[n[lane]]; if(!m) m=pool[n[lane]]=this.moverMesh(lane);
          m.visible=true;
          const across=e.both||(e.split&&s.lane===undefined);
          m.material[2]=across?this.topBoth:this.topLane[lane];
          if(across){ m.scale.set(s.w,Math.max(2,h),ZF-ZW-2); m.position.set(s.x+s.w/2,-(s.y+Math.max(2,h)/2),(ZW+ZF)/2); }
          else { m.scale.set(s.w,Math.max(2,h),ZF-ZM-2); m.position.set(s.x+s.w/2,-(s.y+Math.max(2,h)/2),lane?(ZW+ZM)/2:(ZM+ZF)/2); }
          n[lane]++;
        }
      }
      for(let l=0;l<2;l++) for(let i=n[l];i<this.movers[l].length;i++) this.movers[l][i].visible=false;
      // things as deep as the place (in both lanes), like the alley's truck: a box from the wall to the front
      let k=0;
      for(const e of w.ents){
        if(!e.wide) continue;
        for(const s of e.solids){
          if(s.on===false||s.w<0.5) continue;
          const h=Math.min(s.h||12,WH+420-s.y);
          let m=this.wides[k]; if(!m) m=this.wides[k]=this.wideMesh(e.roof||'#c4c8cf');
          m.visible=true; m.scale.set(s.w,h,ZF-ZW-8); m.position.set(s.x+s.w/2,-(s.y+h/2),(ZW+ZF)/2+2);
          k++;
        }
      }
      for(let i=k;i<this.wides.length;i++) this.wides[i].visible=false;
    }
    this.lightLanes(P.laneT);
    // Nine
    {
      const k=2, bw=170, bh=260, x0=Math.round(P.x-bw/2), y0=Math.round(Math.min(P.y,WH+20)+50-bh);
      const s=this.catS, g=this.sheetBegin(s,x0,y0,bw,bh,k); s.used=true; s.z=laneZ(P.laneT);
      if(this.inkOn(w)){ R.imgs=this.inkCat(w,dt); g.save(); g.translate(0,(this.ink1.foot-3)*window.NEKO_SPRITES.SCALE); R.drawCat(g,w,ui); g.restore(); }
      else R.drawCat(g,w,ui);
      this.sheetEnd(s);
      // riding a page as it turns over: up over the top with it
      const rd=this.ride(w);
      if(rd){ s.m.position.y+=rd.lift; s.m.position.z=rd.z; if(s.edge){ s.edge.position.y+=rd.lift; s.edge.position.z=rd.z-2.4; } }
      this.riding=!!rd;
    }
    // its shadow on the floor under it
    {
      let fy=null;
      if(P.ground) fy=P.y;
      else for(const s of w.SP) if(PLATFORM[s.kind]&&s.on!==false&&P.x>=s.x&&P.x<=s.x+s.w&&s.y>=P.y-2) fy=fy===null?s.y:Math.min(fy,s.y);
      const show=!P.dead&&fy!==null&&fy-P.y<220&&!this.riding;
      this.shadow.visible=show;
      if(show){ const a=1-clamp((fy-P.y)/220,0,1); this.shadow.scale.set(34*(0.6+0.4*a),22*(0.6+0.4*a),1); this.shadow.position.set(P.x,-fy+0.8,laneZ(P.laneT)); this.shadow.material.opacity=0.45*a; }
    }
    const x0=Math.floor(cam-160), y0=-120, pw=Math.ceil(v.viewW+320), ph=WH+40-y0;
    // the stage's things, each on its lane's sheet
    {
      const k=clamp(Math.ceil(v.scale*2)/2,1,1.5), homeT=this.homeT(w), SH=this.sheets;
      const gs={};
      for(const n in SH) gs[n]=this.sheetBegin(SH[n],x0,y0,pw,ph,k);
      const vis=e=>{ const r=e.x!==undefined?e.x:0; return r>x0-400&&r<x0+pw+400; };
      if(R.dynBack){ R.dynBack(gs.back,w,T); }
      if(w.goal&&!hall){ const n=(w.goal.lane||0)===1?'back':'front'; this.drawGoal(R,gs[n],w,T,homeT,dt); SH[n].used=true; }
      for(const pass of [0,1]) for(const e of w.ents){
        if(!e.draw||OWN(e)||!!e.front!==!!pass) continue;
        if(e.x!==undefined&&!vis(e)&&e.kind!=='wind'&&e.kind!=='lightning'&&e.kind!=='dark'&&e.kind!=='shadow') continue;
        if(e.split){
          const edge=e.solids.some(s=>PLATFORM[s.kind]);
          for(const l of [1,0]){ const n=(l?'back':'front')+(edge?'Edge':''); e.only=l; try{ e.draw(gs[n],w,T); }finally{ e.only=undefined; } SH[n].used=true; }
          continue;
        }
        const lane=this.laneOf(e)>=0.5?1:0, edge=e.wide||e.solids.some(s=>PLATFORM[s.kind]);
        const n=e.mid?'backEdge':(lane?'back':'front')+(edge?'Edge':'');
        if(e.both&&!edge&&!lane){ e.draw(gs.back,w,T); SH.back.used=true; }
        if(e.kind==='wind'&&e.lane!==undefined&&e.level>0.02) this.gust2(gs[n],e,w,0);
        if(e.kind==='lightning'&&e.st==='aim'&&e.target!==undefined){ for(const m of e.both?['back','front']:[n]){ this.aim3(gs[m],e,w); SH[m].used=true; } }
        e.draw(gs[n],w,T); SH[n].used=true;
      }
      for(const n in SH) this.sheetEnd(SH[n]);
    }
    // sparks, hints, the checkpoint, the weather
    {
      const k=clamp(Math.ceil(v.scale*4)/4,1,2), g=this.sheetBegin(this.fx,x0,y0,pw,ph,k); this.fx.used=true;
      if(ui.cp) R.drawCheckpoint(g,ui.cp,w.t,R.whiteOf(R.imgs.sit));
      this.hints(R,g,w,ui,null,false);
      R.drawGhosts(g,w,dt);
      if(R.ambient) R.ambient(g,w,T);
      R.drawParts(g,dt);
      if(T.rain&&R.drawRain) R.drawRain(g,w,v,cam,dt);
      this.sheetEnd(this.fx);
    }
    this.r.render(this.scene,C);
    const out=R.g;
    out.setTransform(1,0,0,1,0,0); out.imageSmoothingEnabled=false;
    if(this.blit) this.blit(out,R.cv.width,R.cv.height);
    else out.drawImage(this.r.domElement,0,0,R.cv.width,R.cv.height);
    this.finish(R,w,ui,dt,this.homeT(w),false);
  }
};
window.NEKO_LANES=L;
})();
