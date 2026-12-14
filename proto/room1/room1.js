// nekoNine prototype: Another Side stage 1 as a room seen from above.
// The flat where "you" have not come home for three nights. Nine walks freely in eight directions
// from the bed by the empty bowl, through the hall, to the front door, and jumps with JUMP. The
// dangers are the things of the flat: your work binders stand up out of the floor, the desk
// calendar's pages turn over the gaps (three nights crossed out), the robot vacuum wakes on its
// timer and comes after Nine, and umbrellas spring up across the entrance. Outside the door is the
// flats' corridor in the rain. A separate page: nothing of the real game is changed or loaded
// except the three.js subset, stage 1's Ink Studio sheet and the sounds. The subset has no lights,
// so the light is worked out per corner and kept as the shapes' colours.
(function(){
'use strict';
const T3=window.THREE, INK=window.NEKO_INK_STAGE1, AU=window.NEKO_AUDIO, PRO=window.NEKO_ROOM_PROPS, P=window.NEKO_PRESENT;
// the game's recorded sounds sit two folders up from this page
if(window.NEKO_SE_BASE&&window.fetch){ const f0=window.fetch.bind(window); window.fetch=(u,o)=>f0(typeof u==='string'&&u.indexOf('./audio/se/')===0?window.NEKO_SE_BASE+u.slice(11):u,o); }
const TILE=40, COLS=46, ROWS=8, WX=COLS*TILE, WZ=ROWS*TILE, TAU=Math.PI*2;
const SPEED=190, ACC=1260, FRIC=1380, TURNK=2.2, AIRK=0.55, JUMP=470, GRAV=1500, FALLK=1.3, CUTK=0.45, COYOTE=0.09, CR=12;
const WALLH=230, CP_X=20*TILE+20;
// ---------------------------------------------------------------- the layout
// holes: whole columns with no floor (the bridges and a gap to jump)
const HOLE_COLS=new Set([14,15,16,17,18,30,31,32,33,35]);
const BRIDGES=[{c0:14,c1:18,ph:0},{c0:30,c1:33,ph:1.6}];
const BR_STAY=2.4, BR_TURN=0.5, BR_CYC=2*(BR_STAY+BR_TURN);
// gates: x is the middle of the slot, z0..z1 its length; kind: fixed rows, on the cat's rows, or the
// one that only rises under a cat on the ground
const GATES=[
  {x:10*TILE+20, z0:3*TILE, z1:5*TILE, kind:'near', trig:398},
  {x:27*TILE+20, z0:0, z1:3*TILE, kind:'row', trig:1010},
  {x:38*TILE+20, z0:0, z1:WZ, kind:'under'}
];
const GT=14, GH=84, G_RISE=0.12;
// the robot vacuum: waits on its dock, wakes when Nine passes, steers after Nine (it never backs up),
// and its battery runs out just short of the second calendar
const SAW={x0:19*TILE+30, z0:40, wake:21*TILE, stop:28*TILE, sp:150, vxMin:60, R:26, H:12};
const GENKAN_C=36;  // the entrance's stone floor starts here
const DOOR_X=43*TILE+20, DOOR_W=56, DOOR_H=112;
const LAMPS=[]; for(let x=180;x<WX;x+=360) LAMPS.push([x,150,8]);
const WIN_X=640, PHOTO_X=1000;

// ---------------------------------------------------------------- light per corner
const KEY=(()=>{ const v=[-0.35,0.85,0.55], l=Math.hypot(...v); return v.map(x=>x/l); })();
const NIGHT=[0.25,0.24,0.42], LAMP_R=400;
function shade(px,py,pz,nx,ny,nz){
  const d=nx*KEY[0]+ny*KEY[1]+nz*KEY[2], tone=d>0.55?1:d>0.15?0.8:0.6;
  let k=0;
  for(const p of LAMPS){
    const dx=p[0]-px, dy=p[1]-py, dz=p[2]-pz, dist=Math.hypot(dx,dy,dz)||1;
    if(dist>=LAMP_R) continue;
    const f=1-dist/LAMP_R, nd=(nx*dx+ny*dy+nz*dz)/dist;
    k+=1.7*f*f*Math.max(0.3,nd);
  }
  k=Math.round(k/0.1)*0.1;
  return [tone*NIGHT[0]+k,tone*NIGHT[1]+k*0.76,tone*NIGHT[2]+k*0.42];
}
function hsh(i){ const x=Math.sin(i*127.1+311.7)*43758.5453; return x-Math.floor(x); }

// ---------------------------------------------------------------- geometry builder
// quads with corners counter-clockwise seen from the front, an optional sheet rectangle for the
// picture, a colour, and the light worked out where they stand (at)
function Geo(S){ this.p=[]; this.c=[]; this.u=[]; this.e=[]; this.S=S||SHEET; }
const SHEET=[512,574];
Geo.prototype.quad=function(a,b,c,d,col,uv,lit,dark){
  const n=(()=>{ const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z)||1; return [x/l,y/l,z/l]; })();
  const P=[a,b,c,d], U=uv?[[uv[0],uv[1]+uv[3]],[uv[0]+uv[2],uv[1]+uv[3]],[uv[0]+uv[2],uv[1]],[uv[0],uv[1]]]:null;
  for(const t of [0,1,2,0,2,3]){
    const q=P[t]; this.p.push(q[0],q[1],q[2]);
    let s=lit===false?[1,1,1]:shade(q[0],q[1],q[2],n[0],n[1],n[2]);
    if(dark) s=s.map(v=>v*dark[t]);
    this.c.push(col.r*s[0],col.g*s[1],col.b*s[2]);
    if(U) this.u.push(U[t][0]/this.S[0],1-U[t][1]/this.S[1]); else this.u.push(0,0);
  }
  return this;
};
// a box from x0..x1, y0..y1, z0..z1; uv: per face [front(+z),back,right(+x),left,top,bottom] or one for all
Geo.prototype.box=function(x0,y0,z0,x1,y1,z1,col,uv,edge,skip){
  const F=[
    [[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],
    [[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],
    [[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],
    [[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],
    [[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],
    [[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]]
  ];
  F.forEach((f,i)=>{ if(skip&&skip.includes(i)) return; const u=Array.isArray(uv)&&Array.isArray(uv[0])?uv[i]:uv; this.quad(f[0],f[1],f[2],f[3],col,u); });
  if(edge){ const v=i=>[i&1?x1:x0,i&2?y1:y0,i&4?z1:z0];
    for(const [a,b] of [[0,1],[1,3],[3,2],[2,0],[4,5],[5,7],[7,6],[6,4],[0,4],[1,5],[2,6],[3,7]]) this.e.push(...v(a),...v(b)); }
  return this;
};
// a round thing standing up (bed, bowl, umbrella): bottom radius r0, top r1; shaded by its own
// roundness only, so it keeps its colour but gets a lit side and a dark side
Geo.prototype.cyl=function(cx,y0,cz,r0,r1,h,seg,col,stripe){
  const P=(r,a,y)=>[cx+Math.cos(a)*r,y,cz+Math.sin(a)*r], y1=y0+h;
  for(let i=0;i<seg;i++){ const a=i/seg*TAU, b=(i+1)/seg*TAU, m=(a+b)/2, nx=Math.cos(m), nz=Math.sin(m);
    const f=Math.max(0.45,Math.min(1.15,0.8+0.3*nz-0.18*nx))*(stripe&&i%2?0.88:1), c=col.clone().multiplyScalar(f);
    this.quad(P(r0,b,y0),P(r0,a,y0),P(r1,a,y1),P(r1,b,y1),c,null,false);
    this.quad([cx,y1,cz],P(r1,b,y1),P(r1,a,y1),P(r1,a,y1),col.clone().multiplyScalar(1.08),null,false);
  }
  return this;
};
Geo.prototype.make=function(){
  const g=new T3.BufferGeometry();
  g.setAttribute('position',new T3.BufferAttribute(new Float32Array(this.p),3));
  g.setAttribute('color',new T3.BufferAttribute(new Float32Array(this.c),3));
  g.setAttribute('uv',new T3.BufferAttribute(new Float32Array(this.u),2));
  return g;
};

// ---------------------------------------------------------------- the game
// zoom 1.12 and a little of Nine's depth (zf) were picked from pictures of a phone held sideways: she
// is bigger on the screen, and the whole depth of the room still shows wherever she is
const R={ ready:false, t:0, lives:9, cp:{x:2*TILE+20,z:4*TILE+20}, msg:'title', input:{x:0,z:0,jump:false,hold:false}, jumpBuf:0, coyote:0, camLead:0, zoom:1.12, zf:0.18 };
window.NEKO_ROOM=R;
let auxTex=null, doorPiv, cushion, renderer, scene, cam, blit=null, sheetTex, texMat, colMat, edgeMat, propTex, propMat, propMat2, floorMesh, floorMesh2, cutSet=new Set(), floorDirty=true;
// things that stand in Nine's way (x0,x1,z0,z1); low things on the floor are walked over
const SOLIDS=[];
const PS=PRO?PRO.size:[512,512], PR=PRO?PRO.rects:{};
const C=h=>new T3.Color(h);

// ---------------------------------------------------------------- soft light, made once
// One small picture holds a soft round glow, a plain square and a fade from top to bottom.
// Shadows, lamp light, the eyes, dust and sparks are all quads of it, drawn in a few batches
// (one draw call each, however many quads there are).
const FXS=[192,64], FX_SOFT=[0,0,64,64], FX_SQ=[72,8,48,48], FX_FADE=[128,0,64,64];
let fxTex=null, fxDyn=null, fxAdd=null, fxStat=null, fxStatAdd=null;
function makeFxTex(){
  const c=document.createElement('canvas'); c.width=FXS[0]; c.height=FXS[1]; const x=c.getContext('2d'); if(!x) return null;
  const g=x.createRadialGradient(32,32,0,32,32,32);
  for(const [s,a] of [[0,1],[0.18,0.78],[0.4,0.38],[0.62,0.14],[0.82,0.035],[1,0]]) g.addColorStop(s,'rgba(255,255,255,'+a+')');
  x.fillStyle=g; x.fillRect(0,0,64,64);
  x.fillStyle='#fff'; x.fillRect(64,0,64,64);
  const l=x.createLinearGradient(0,0,0,64);
  for(const [s,a] of [[0,0.9],[0.3,0.45],[0.65,0.12],[1,0]]) l.addColorStop(s,'rgba(255,255,255,'+a+')');
  x.fillStyle=l; x.fillRect(128,0,64,64);
  const t=new T3.CanvasTexture(c); t.generateMipmaps=false; t.minFilter=T3.LinearFilter; t.magFilter=T3.LinearFilter; return t;
}
// a batch of quads: rebuilt every frame (or filled once and kept, for the light that never moves)
function Dyn(max,add,order){
  this.max=max; this.n=0;
  this.pos=new Float32Array(max*12); this.col=new Float32Array(max*16); this.uv=new Float32Array(max*8);
  const idx=new Uint16Array(max*6); for(let i=0;i<max;i++){ const a=i*4, o=i*6; idx[o]=a; idx[o+1]=a+1; idx[o+2]=a+2; idx[o+3]=a; idx[o+4]=a+2; idx[o+5]=a+3; }
  const g=new T3.BufferGeometry(); g.setIndex(new T3.BufferAttribute(idx,1));
  const at=(arr,k)=>{ const a=new T3.BufferAttribute(arr,k); a.setUsage(35048); return a; }; // dynamic draw
  g.setAttribute('position',this.pa=at(this.pos,3)); g.setAttribute('color',this.ca=at(this.col,4)); g.setAttribute('uv',this.ua=at(this.uv,2));
  this.m=new T3.Mesh(g,new T3.MeshBasicMaterial({map:fxTex,vertexColors:true,transparent:true,depthWrite:false,blending:add?T3.AdditiveBlending:1}));
  this.m.frustumCulled=false; this.m.renderOrder=order||0; this.g=g; scene.add(this.m);
}
// a quad round (x,y,z): (rx,ry,rz) is half its width, (ux,uy,uz) half its height; colour and alpha; a cell of the picture
Dyn.prototype.q=function(x,y,z,rx,ry,rz,ux,uy,uz,r,g,b,a,cell){
  if(this.n>=this.max||a<=0.003) return;
  const i=this.n++, p=this.pos, o=i*12;
  p[o]=x-rx-ux; p[o+1]=y-ry-uy; p[o+2]=z-rz-uz;   p[o+3]=x+rx-ux; p[o+4]=y+ry-uy; p[o+5]=z+rz-uz;
  p[o+6]=x+rx+ux; p[o+7]=y+ry+uy; p[o+8]=z+rz+uz; p[o+9]=x-rx+ux; p[o+10]=y-ry+uy; p[o+11]=z-rz+uz;
  const c=this.col; for(let j=i*16,e=j+16;j<e;j+=4){ c[j]=r; c[j+1]=g; c[j+2]=b; c[j+3]=a; }
  const cl=cell||FX_SOFT, u=this.uv, m=i*8, u0=cl[0]/FXS[0], u1=(cl[0]+cl[2])/FXS[0], v0=1-(cl[1]+cl[3])/FXS[1], v1=1-cl[1]/FXS[1];
  u[m]=u0; u[m+1]=v0; u[m+2]=u1; u[m+3]=v0; u[m+4]=u1; u[m+5]=v1; u[m+6]=u0; u[m+7]=v1;
};
// a quad facing the camera (it only slides along the hall, so "facing" is the same everywhere)
let BB_UY=1, BB_UZ=0, BB_NY=0, BB_NZ=1;
Dyn.prototype.bb=function(x,y,z,s,r,g,b,a,cell,sy){ const h=s*(sy||1); this.q(x,y,z,s,0,0,0,BB_UY*h,BB_UZ*h,r,g,b,a,cell); };
// a quad lying on the floor, w across, d deep; turned by ang (0: its "up" points away from the camera)
Dyn.prototype.fl=function(x,y,z,w,d,r,g,b,a,cell,ang){
  if(!ang){ this.q(x,y,z,w,0,0,0,0,-d,r,g,b,a,cell); return; }
  const cs=Math.cos(ang), sn=Math.sin(ang); this.q(x,y,z,w*cs,0,-w*sn,-d*sn,0,-d*cs,r,g,b,a,cell);
};
Dyn.prototype.end=function(keep){
  const n=this.n; this.g.setDrawRange(0,n*6); this.m.visible=n>0;
  if(n) for(const [a,k] of [[this.pa,12],[this.ca,16],[this.ua,8]]){ if(a.clearUpdateRanges){ a.clearUpdateRanges(); a.addUpdateRange(0,n*k); } a.needsUpdate=true; }
  if(!keep) this.n=0;
};
// where Nine's eyes are in each frame of the sheet (her light blue pixels), so they can glow
const EYES={};
function findEyes(ctx){
  let all; try{ all=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height); }catch(_){ return; } // read once
  for(const k in INK.rects){ if(k[0]!=='n'||k[2]!=='_') continue; const r=INK.rects[k], d=new Uint8ClampedArray(r[2]*r[3]*4);
    for(let y=0;y<r[3];y++) d.set(all.data.subarray(((r[1]+y)*all.width+r[0])*4,((r[1]+y)*all.width+r[0]+r[2])*4),y*r[2]*4);
    // the scarf has the same light blue here and there: an eye is a small patch of it with the
    // white catchlight just above
    const eyes=[], at=(x,y)=>(y*r[2]+x)*4, white=(x,y)=>{ if(x<0||y<0||x>=r[2]||y>=r[3]) return false; const o=at(x,y); return d[o+3]>128&&d[o]>245&&d[o+1]>245&&d[o+2]>245; };
    for(let y=0;y<r[3];y++) for(let x=0;x<r[2];x++){ const o=at(x,y);
      if(d[o+3]<128||Math.abs(d[o]-0x9a)>16||Math.abs(d[o+1]-0xd6)>16||Math.abs(d[o+2]-0xff)>16) continue;
      let e=null; for(const q of eyes) if(Math.abs(q.x/q.n-x)<3&&Math.abs(q.y/q.n-y)<3){ e=q; break; }
      if(!e) eyes.push(e={x:0,y:0,n:0,lit:false}); e.x+=x; e.y+=y; e.n++;
      for(let dy=1;dy<=3&&!e.lit;dy++) for(let dx=-2;dx<=2;dx++) if(white(x+dx,y-dy)){ e.lit=true; break; } }
    EYES[k]=eyes.filter(e=>e.lit&&e.n<=4).map(e=>[e.x/e.n+0.5,e.y/e.n+0.5]);
  }
}

// A second picture laid out like the sheet, made once from it: in red, a one-pixel rim round the
// edge of Nine's dark fur on her top and sides (the light from behind her that keeps a black cat
// readable on a dark floor; none under her feet), in green her whole shape (shown through things
// that stand in front of her). The scarf ends: per frame, the back of her scarf (where its loose end
// is tied), for the ribbon that flies behind her when she runs.
const SCARF={};
function makeAux(src){
  let all; try{ all=src.getImageData(0,0,src.canvas.width,src.canvas.height); }catch(_){ return null; }
  const W=all.width, H=all.height, d=all.data, c=document.createElement('canvas'); c.width=W; c.height=H;
  const x2=c.getContext('2d'); if(!x2) return null; const out=x2.createImageData(W,H), o=out.data;
  const op=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&d[(y*W+x)*4+3]>128;
  const fur=(x,y)=>{ if(!op(x,y)) return false; const i=(y*W+x)*4; return d[i]+d[i+1]+d[i+2]<3*92; };
  for(const k in INK.rects){ if(k[0]!=='n'||k[2]!=='_') continue; const r=INK.rects[k], feet=r[3]-INK.foot-2;
    let sx=0, sy=0, sn=0, top=99;
    for(let y=r[1];y<r[1]+r[3];y++) for(let x=r[0];x<r[0]+r[2];x++){
      const i=(y*W+x)*4, ly=y-r[1];
      if(op(x,y)){ o[i+1]=255; o[i+3]=255;
        // the scarf's blue (not the eyes' lighter blue)
        if(d[i+2]>200&&d[i]<110&&d[i+1]>95&&d[i+1]<175){ sx+=x-r[0]; sy+=ly; sn++; if(ly<top) top=ly; } continue; }
      if(ly>=feet) continue;
      if(fur(x,y+1)||fur(x-1,y)||fur(x+1,y)){ o[i]=255; o[i+3]=255; }
    }
    if(sn) SCARF[k]=[sx/sn,Math.min(top+1.5,sy/sn)];
  }
  x2.putImageData(out,0,0);
  const t=new T3.CanvasTexture(c); t.magFilter=T3.NearestFilter; t.minFilter=T3.LinearFilter; t.generateMipmaps=false; return t;
}
// a material that shows one channel of the aux picture as a flat colour (0: the rim, 1: the shape)
function auxMat(ch,col,op,extra){
  const m=new T3.MeshBasicMaterial(Object.assign({map:auxTex,color:col,transparent:true,opacity:op,depthWrite:false},extra||{}));
  const sw=ch?'g':'r';
  m.onBeforeCompile=sh=>{ sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',
    '#ifdef USE_MAP\n vec4 auxT=texture2D(map,vMapUv); if(auxT.'+sw+'<0.5) discard;\n#endif'); };
  m.customProgramCacheKey=()=>'aux'+ch;
  return m;
}
function floorAt(x,z){
  if(x<0||x>=WX||z<0||z>=WZ) return false;
  const c=Math.floor(x/TILE), r=Math.floor(z/TILE);
  if(cutSet.has(c+','+r)) return false;
  if(!HOLE_COLS.has(c)) return true;
  for(const b of BRIDGES) if(c>=b.c0&&c<=b.c1){ const s=bridgeSide(b); return s===0?z>=WZ/2:s===1?z<WZ/2:false; }
  return false;
}
function solid(c,r){ return c>=0&&c<COLS&&r>=0&&r<ROWS&&!HOLE_COLS.has(c)&&!cutSet.has(c+','+r); }
// 0: the near half is covered, 1: the far half, -1: turning
function bridgeSide(b){ const t=((R.t+b.ph)%BR_CYC+BR_CYC)%BR_CYC;
  if(t<BR_STAY) return 0; if(t<BR_STAY+BR_TURN) return -1; if(t<2*BR_STAY+BR_TURN) return 1; return -1; }
// how close a page is to turning: 0, rising to 1 in the last moment before it goes (the tremble and the rustle)
function bridgeWarn(b){ const t=((R.t+b.ph)%BR_CYC+BR_CYC)%BR_CYC, W=0.45;
  const left=t<BR_STAY?BR_STAY-t:(t>=BR_STAY+BR_TURN&&t<2*BR_STAY+BR_TURN)?2*BR_STAY+BR_TURN-t:99;
  return left<W?1-left/W:0; }
// where a page is in its cycle: resting (u -1) on the near half (side 0) or the far one (1), and how
// long since it landed; or turning, how far through (u 0..1), over to the far half (fwd 1) or back
const BPH={u:-1,since:0,side:0,fwd:1};
function bridgePhase(b){ const t=((R.t+b.ph)%BR_CYC+BR_CYC)%BR_CYC, p=BPH;
  if(t<BR_STAY){ p.u=-1; p.since=t; p.side=0; }
  else if(t<BR_STAY+BR_TURN){ p.u=(t-BR_STAY)/BR_TURN; p.fwd=1; }
  else if(t<2*BR_STAY+BR_TURN){ p.u=-1; p.since=t-BR_STAY-BR_TURN; p.side=1; }
  else { p.u=(t-2*BR_STAY-BR_TURN)/BR_TURN; p.fwd=-1; }
  return p; }
// the page's turn (look only): over the rings to the far half, and later back over them the same way
// it came (a page turned and turned back, always in sight above the floor)
function bridgeAngle(b){ const t=((R.t+b.ph)%BR_CYC+BR_CYC)%BR_CYC, e=k=>k<0.5?2*k*k:1-2*(1-k)*(1-k);
  if(t<BR_STAY) return 0; if(t<BR_STAY+BR_TURN) return Math.PI*e((t-BR_STAY)/BR_TURN);
  if(t<2*BR_STAY+BR_TURN) return Math.PI; return Math.PI*(1-e((t-2*BR_STAY-BR_TURN)/BR_TURN)); }

// ---------------------------------------------------------------- scene
function sheetUV(name){ return INK.rects[name]; }
// a wall rectangle at depth z, with the front door's hole cut out of it (textured pieces keep their
// part of the picture)
const DH=[DOOR_X-DOOR_W/2,DOOR_X+DOOR_W/2,DOOR_H];
function wallRect(geo,x0,y0,x1,y1,z,col,uv){
  const pcs=[];
  if(x1<=DH[0]||x0>=DH[1]||y0>=DH[2]) pcs.push([x0,y0,x1,y1]);
  else {
    if(x0<DH[0]) pcs.push([x0,y0,DH[0],y1]);
    if(x1>DH[1]) pcs.push([DH[1],y0,x1,y1]);
    if(y1>DH[2]) pcs.push([Math.max(x0,DH[0]),DH[2],Math.min(x1,DH[1]),y1]);
  }
  for(const [a,b,c,d] of pcs){
    let u=null;
    if(uv){ const fx=v=>(v-x0)/(x1-x0), fy=v=>(v-y0)/(y1-y0);
      u=[uv[0]+fx(a)*uv[2], uv[1]+(1-fy(d))*uv[3], (fx(c)-fx(a))*uv[2], (fy(d)-fy(b))*uv[3]]; }
    geo.quad([a,b,z],[c,b,z],[c,d,z],[a,d,z],col,u);
  }
}
const inDoor=(x0,x1)=>x1>DH[0]-2&&x0<DH[1]+2;
function buildRoom(){
  const g=new Geo(), p=new Geo(), I=INK.rects;
  // back wall: a base strip, wood panels, plaster with the window's hole, a rail, the cornice
  const baseC=C('#4a2e1a'), panC=C('#8a5a36'), railC=C('#6a4429');
  for(let x=-80;x<WX+80;x+=64) wallRect(g,x,0,x+64,12,0.5,C('#ffffff'),I.base);
  for(let x=-80;x<WX+80;x+=40) wallRect(p,x,12,x+40,70,0.4,C(hsh(x)>0.5?'#7d5434':'#76502f'));
  for(let x=-80;x<WX+80;x+=88) if(!inDoor(x-5,x+5)) p.box(x-5,12,0,x+5,70,4,C('#5e3b22'),null,true);
  p.box(-80,68,0,DH[0]-8,76,7,railC,null,true); p.box(DH[1]+8,68,0,WX+80,76,7,railC,null,true);
  const hx0=WIN_X-28, hx1=WIN_X+28, hy0=120, hy1=173;
  for(let x=-96;x<WX+96;x+=96) for(let y=76;y<WALLH;y+=80){
    const ya=y, yb=Math.min(WALLH,y+80);
    // the window's hole: plaster round it in plain pieces
    if(x+96>hx0&&x<hx1&&yb>hy0&&ya<hy1){
      const k=(y0,y1,x0,x1)=>{ if(x1>x0&&y1>y0) p.quad([x0,y0,0],[x1,y0,0],[x1,y1,0],[x0,y1,0],C('#a3968f').lerp(C('#3a3450'),(y0-76)/(WALLH-76)*0.7)); };
      k(ya,hy0,x,x+96); k(hy1,yb,x,x+96); k(Math.max(ya,hy0),Math.min(yb,hy1),x,hx0); k(Math.max(ya,hy0),Math.min(yb,hy1),hx1,x+96);
      continue;
    }
    const u=[I.plaster[0],I.plaster[1],96,yb-ya];
    wallRect(g,x,ya,x+96,yb,0,C('#ffffff').lerp(C('#5a5070'),(ya-76)/(WALLH-76)*0.65),u);
  }
  p.box(-80,WALLH-6,0,WX+80,WALLH+6,14,C('#3c2616'),null,true);
  // side walls at both ends, low so the floor stays in view
  p.box(-24,-160,-10,0,34,WZ+10,C('#5e3b22'),null,true);
  p.box(WX,-160,-10,WX+24,34,WZ+10,C('#5e3b22'),null,true);
  // the pit below the gaps
  p.quad([-60,-200,WZ+40],[WX+60,-200,WZ+40],[WX+60,-200,-20],[-60,-200,-20],C('#0b0912'),null,false);
  // lamps: brass cups with a warm glow, a photo frame, the window
  for(const l of LAMPS){
    g.quad([l[0]-9,l[1]-14,1.2],[l[0]+9,l[1]-14,1.2],[l[0]+9,l[1]+10,1.2],[l[0]-9,l[1]+10,1.2],C('#ffffff'),I.lamp,false);
    p.box(l[0]-4,l[1]-18,0,l[0]+4,l[1]-12,9,C('#c79a3e'),null,true);
  }
  g.quad([PHOTO_X-15,128,1.5],[PHOTO_X+15,128,1.5],[PHOTO_X+15,150,1.5],[PHOTO_X-15,150,1.5],C('#ffffff'),I.photo,false);
  p.box(PHOTO_X-19,124,0,PHOTO_X+19,128,4,C('#5e3b22'),null,true); p.box(PHOTO_X-19,150,0,PHOTO_X+19,154,4,C('#5e3b22'),null,true);
  p.box(PHOTO_X-19,128,0,PHOTO_X-15,150,4,C('#5e3b22'),null,true); p.box(PHOTO_X+15,128,0,PHOTO_X+19,150,4,C('#5e3b22'),null,true);
  // the window: night sky behind, a deep frame and bars
  p.quad([hx0,hy0,-20],[hx1,hy0,-20],[hx1,hy1,-20],[hx0,hy1,-20],C('#1c2a52'),null,false);
  p.box(hx0-6,hy0-6,-20,hx0,hy1+6,6,C('#5e3b22'),null,true); p.box(hx1,hy0-6,-20,hx1+6,hy1+6,6,C('#5e3b22'),null,true);
  p.box(hx0,hy0-6,-20,hx1,hy0,8,C('#6a4429'),null,true); p.box(hx0,hy1,-20,hx1,hy1+6,6,C('#5e3b22'),null,true);
  p.box(WIN_X-1.5,hy0,-12,WIN_X+1.5,hy1,-8,C('#4a2e1a'),null,true); p.box(hx0,(hy0+hy1)/2-1.5,-12,hx1,(hy0+hy1)/2+1.5,-8,C('#4a2e1a'),null,true);
  // the front door at the far end; behind it, the flats' open corridor in the rain
  const dx=DOOR_X, q=new Geo(PS), O=PR.outside, RD=26;
  if(O) q.quad([dx-DOOR_W/2,0,-RD],[dx+DOOR_W/2,0,-RD],[dx+DOOR_W/2,DOOR_H,-RD],[dx-DOOR_W/2,DOOR_H,-RD],C('#ffffff'),[O[0]+28,O[1],56,112],false);
  p.quad([dx-DOOR_W/2,0.2,0],[dx+DOOR_W/2,0.2,0],[dx+DOOR_W/2,0.2,-RD],[dx-DOOR_W/2,0.2,-RD],C('#4a4c55'),null,false);
  p.quad([dx-DOOR_W/2,0,-RD],[dx-DOOR_W/2,0,0],[dx-DOOR_W/2,DOOR_H,0],[dx-DOOR_W/2,DOOR_H,-RD],C('#2c2e3a'),null,false);
  p.quad([dx+DOOR_W/2,0,0],[dx+DOOR_W/2,0,-RD],[dx+DOOR_W/2,DOOR_H,-RD],[dx+DOOR_W/2,DOOR_H,0],C('#2c2e3a'),null,false);
  p.quad([dx-DOOR_W/2,DOOR_H,0],[dx+DOOR_W/2,DOOR_H,0],[dx+DOOR_W/2,DOOR_H,-RD],[dx-DOOR_W/2,DOOR_H,-RD],C('#1c1e28'),null,false);
  p.box(dx-DOOR_W/2-8,0,0,dx-DOOR_W/2,DOOR_H+6,8,C('#4a2e1a'),null,true); p.box(dx+DOOR_W/2,0,0,dx+DOOR_W/2+8,DOOR_H+6,8,C('#4a2e1a'),null,true);
  p.box(dx-DOOR_W/2-8,DOOR_H,0,dx+DOOR_W/2+8,DOOR_H+8,8,C('#4a2e1a'),null,true);
  addGeo(g,texMat); addGeo(p,colMat); addGeo(q,propMat);
  const d=new Geo(PS), W2=DOOR_W, DU=PR.door, steel=C('#ffffff');
  const DE=DU?[DU[0]+1,DU[1]+50,2,2]:null;
  d.box(0,0,0,W2,DOOR_H,4,steel,DU?[DU,DU,DE,DE,DE,DE]:null,true);
  doorPiv=new T3.Mesh(); doorPiv.position.set(dx-DOOR_W/2,0,0.5); scene.add(doorPiv); addGeo(d,propMat,doorPiv);
  // the floor cushion where Nine starts again after the vacuum's run
  cushion=new T3.Mesh(new T3.CylinderGeometry(17,19,7,22),new T3.MeshBasicMaterial({color:C('#3b5486')}));
  cushion.position.set(CP_X+10,3.5,286); scene.add(cushion);
  const ring=new T3.Mesh(new T3.CylinderGeometry(9,9,7.6,18),new T3.MeshBasicMaterial({color:C('#2a3a5e')})); cushion.add(ring);
  // (the glow round each lamp is soft light now: buildLight)
  // the moon, behind the bars
  const moon=new T3.Mesh(new T3.CylinderGeometry(7,7,1,16),new T3.MeshBasicMaterial({color:C('#f3ead8')}));
  moon.rotation.x=Math.PI/2; moon.position.set(WIN_X+12,hy1-14,-18); scene.add(moon);
}
function addGeo(g,mat,parent){ const m=new T3.Mesh(g.make(),mat); if(g.e.length) m.add(lines(g.e)); (parent||scene).add(m); return m; }
// the light that never moves: soft glows round the lamps and the pools they make on the floor,
// shade where the floor meets the walls and under the things that stand on it. Two batches, filled once.
function buildLight(){
  if(!fxTex) return;
  const s=fxStat=new Dyn(160,false,1), a=fxStatAdd=new Dyn(64,true,3), F=FX_FADE;
  // where the floor meets the back wall and the two ends: a little darker, so the room has corners
  s.fl(WX/2,0.32,14,WX/2+40,14,0.03,0.02,0.05,0.55,F);
  s.q(14,0.32,WZ/2,0,0,-WZ/2,-14,0,0,0.03,0.02,0.05,0.5,F); s.q(WX-14,0.32,WZ/2,0,0,WZ/2,14,0,0,0.03,0.02,0.05,0.5,F);
  // under the things that stand on the floor (soft, darkest where they touch)
  const blob=(x,z,w,d,k)=>s.fl(x,0.34,z,w,d,0.02,0.015,0.04,k);
  blob(70,80,44,30,0.55); blob(150,46,14,9,0.5); blob(178,46,14,9,0.5);
  blob(290,22,98,24,0.5); blob(955,30,92,34,0.42); blob(1475,22,24,16,0.5); blob(1640,24,62,22,0.5);
  for(const lx of [887,1023]) for(const lz of [6,42]) blob(lx,lz,9,6,0.4);
  s.end(true);
  // lamps: a warm glow on the wall round each one, and a faint pool of light on the floor below
  for(const l of LAMPS){
    a.q(l[0],l[1]-2,2.5,40,0,0,0,40,0,1,0.64,0.32,0.55);
    a.q(l[0],l[1]-14,2,118,0,0,0,96,0,0.6,0.36,0.16,0.24);
    a.q(l[0],l[1]-70,1.8,46,0,0,0,80,0,0.5,0.3,0.13,0.14);   // the light running down the wall
    a.fl(l[0],0.42,52,150,58,0.62,0.4,0.18,0.3);
  }
  // moonlight on the floor under the window, and the shaft of it falling from the window
  a.fl(WIN_X+10,0.43,40,46,32,0.32,0.4,0.7,0.12);
  a.q(WIN_X+8,103,23,27,0,0,1.7,-40,19.6,0.42,0.52,0.9,0.085); a.q(WIN_X+10,45,51,30,0,0,1.7,-40,19.6,0.42,0.52,0.9,0.055);
  // the corridor's light under the front door: a thin cool line, and a little spread on the floor
  a.fl(DOOR_X,0.46,3,DOOR_W/2-3,2.6,0.62,0.72,1,0.5); a.fl(DOOR_X,0.45,9,DOOR_W/2+14,13,0.42,0.52,0.9,0.16);
  a.end(true);
}
function lines(arr){ const g=new T3.BufferGeometry(); g.setAttribute('position',new T3.BufferAttribute(new Float32Array(arr),3)); return new T3.LineSegments(g,edgeMat); }

// the floor: boards on top, the edge of the boards and a dark drop where there is no floor next to it
function buildFloor(){
  for(const m of [floorMesh,floorMesh2]) if(m){ scene.remove(m); m.geometry.dispose(); m.children.forEach(c=>c.geometry.dispose()); }
  const g=new Geo(), g2=new Geo(PS), gs=new Geo(), I=INK.rects, white=C('#ffffff'), drop=C('#3a2616'), FD=24, DD=150;
  for(let c=0;c<COLS;c++) for(let r=0;r<ROWS;r++){
    if(!solid(c,r)) continue;
    const x0=c*TILE, x1=x0+TILE, z0=r*TILE, z1=z0+TILE;
    const bu=[I.boards[0]+(c%4)*40,I.boards[1],40,40];
    if(c>=GENKAN_C&&PR.genkan) g2.quad([x0,0,z1],[x1,0,z1],[x1,0,z0],[x0,0,z0],white.clone().multiplyScalar(0.9+hsh(c*9+r)*0.1),PR.genkan);
    else g.quad([x0,0,z1],[x1,0,z1],[x1,0,z0],[x0,0,z0],white.clone().multiplyScalar(0.92+hsh(c*9+r)*0.12),bu);
    const fu=[I.front[0]+(c%2)*24,I.front[1],40,24];
    const side=(a,b)=>{ // a..b along the top edge, seen from outside
      g.quad([a[0],-FD,a[1]],[b[0],-FD,b[1]],[b[0],0,b[1]],[a[0],0,a[1]],white,fu);
      g.quad([a[0],-FD-DD,a[1]],[b[0],-FD-DD,b[1]],[b[0],-FD,b[1]],[a[0],-FD,a[1]],drop,null,true,[0.05,0.05,0.7,0.7]);
    };
    if(r===ROWS-1||!solid(c,r+1)) side([x0,z1],[x1,z1]);
    if(c===COLS-1||!solid(c+1,r)) side([x1,z1],[x1,z0]);
    if(c===0||!solid(c-1,r)) side([x0,z0],[x0,z1]);
    if(r>0&&!solid(c,r-1)) side([x1,z0],[x0,z0]);
    // the gates' slots
    for(const gt of GATES) if(gt.x>x0&&gt.x<x1){
      const za=Math.max(z0,gt.kind==='row'?0:gt.z0), zb=Math.min(z1,gt.kind==='row'?WZ:gt.z1);
      if(zb>za&&gt.kind==='under'){ // in the entrance the umbrellas sleep in a low metal rail, not a dark hole
        gs.box(gt.x-GT/2-2,0,za,gt.x+GT/2+2,2.5,zb,C('#7d808c'),null,false);
        gs.quad([gt.x-3,2.6,zb],[gt.x+3,2.6,zb],[gt.x+3,2.6,za],[gt.x-3,2.6,za],C('#3a3c46'),null,false);
      } else if(zb>za) gs.quad([gt.x-GT/2-1,0.3,zb],[gt.x+GT/2+1,0.3,zb],[gt.x+GT/2+1,0.3,za],[gt.x-GT/2-1,0.3,za],C('#1a110a'),null,false);
    }
  }
  floorMesh=addGeo(g,texMat); floorMesh2=addGeo(g2,propMat); floorMesh.add(new T3.Mesh(gs.make(),colMat)); floorDirty=false;
}

// gates: your work binders, standing up out of the floor's slot, their spines toward the front of
// the room (one binder per 40 of the slot; never lower than the hit box); in the entrance, the
// umbrellas, shooting up tip first out of their rail and springing open at the top. They rise out of
// the floor (moved up, not stretched): the floor hides what is still below it.
const BINDER_COLS=['#2c4a86','#22252c','#8a2e2c'];
function buildGate(gt){
  const len=gt.kind==='row'?3*TILE:gt.z1-gt.z0, um=gt.kind==='under';
  gt.len=len; gt.open=0;
  const m=new T3.Mesh(); m.position.set(gt.x,0,gt.z0); scene.add(m); gt.mesh=m;
  if(!um){
    const sp=new Geo(PS), cv=new Geo(), tx=PR.binder; let tallest=0;
    for(let z=0,i=0;z<len;z+=TILE,i++){
      const za=z+0.8, zb=Math.min(len,z+TILE)-0.8, v=(Math.round(gt.x/TILE)+i)%3, h=GH+[3,0,5][(i+v)%3], cc=C(BINDER_COLS[v]);
      tallest=Math.max(tallest,h);
      // the cover (two boards and the spine's back), the pages' edge on top between the boards
      cv.box(-GT/2,0,za,GT/2,h,zb,cc,null,false,[5]);
      cv.quad([-GT/2+1.6,h+0.15,zb-0.6],[GT/2-1.6,h+0.15,zb-0.6],[GT/2-1.6,h+0.15,za+0.6],[-GT/2+1.6,h+0.15,za+0.6],C('#e9e1cf'));
      // the spine: label and finger hole (front, and the back for a camera on the other side)
      const s=[tx[0]+v*13,tx[1],12,64];
      sp.quad([-GT/2,0,zb+0.15],[GT/2,0,zb+0.15],[GT/2,h,zb+0.15],[-GT/2,h,zb+0.15],C('#ffffff'),s);
      sp.quad([GT/2,0,za-0.15],[-GT/2,0,za-0.15],[-GT/2,h,za-0.15],[GT/2,h,za-0.15],C('#ffffff'),s);
    }
    addGeo(cv,colMat,m); addGeo(sp,propMat,m); gt.sink=tallest+4;
    return;
  }
  // the umbrellas: a low rack, and folded umbrellas standing in it handle down, their metal tips up
  // (look only, the hit box is the rack's). Waiting, they sit just below the floor; as Nine comes near,
  // the tips come up out of the rail and rattle (gt.peek)
  const g=new Geo(PS), tx=PR.umbrella, edge=[tx[0]+1,tx[1]+60,2,2];
  for(let z=0;z<len;z+=TILE){ const za=z, zb=Math.min(len,z+TILE), side=[tx[0],tx[1],tx[2]*(zb-za)/TILE,tx[3]];
    g.box(-GT/2,0,za,GT/2,8,zb,C('#ffffff'),[edge,edge,side,side,[tx[0]+6,tx[1]+2,2,2],edge]); }
  addGeo(g,propMat,m);
  const cols=['#3a4f8f','#b8434a','#d9d2c0','#6b4fa0','#2f6d5a'], u=new Geo(), cl=new Geo(), cn=new Geo(), piv=[], fold=[];
  const wood=C('#a8784a'), steel=C('#c9ccd6'), strap=C('#e8e2d4');
  let i=0; for(let z=13;z<len-6;z+=26,i++){
    const c=C(cols[i%cols.length]), hgt=GH-10-(i%3)*2.5, rt=i%2?8.5:9.5;
    u.box(-1.5,1,z-1.5,1.5,15,z+1.5,wood,null,false); u.box(-1.5,1,z+1.5,1.5,4,z+6.5,wood,null,false); u.box(-1.5,1,z+4,1.5,8,z+6.5,wood,null,false); // the handle's crook
    u.box(-0.8,15,z-0.8,0.8,hgt,z+0.8,C('#55585f'),null,false);              // the shaft
    u.box(-0.9,hgt,z-0.9,0.9,hgt+7,z+0.9,steel,null,false);                  // the tip
    // the folded cloth (a long cone from above the handle to the tip) and its strap: thinner as it opens
    const f0=cl.p.length/3; cl.cyl(0,17,z,rt,1.4,hgt-16,8,c,true);
    cl.box(-rt*0.55,hgt*0.5,z-rt*0.55,rt*0.55,hgt*0.5+2.2,z+rt*0.55,strap,null,false); fold.push([f0,cl.p.length/3,z]);
    // its canopy, sprung open at the top (no wider than the hit box with a cat in it): eight panels round the tip
    const n0=cn.p.length/3; cn.cyl(0,hgt-4,z,12.5,1.2,7,8,c.clone().multiplyScalar(1.12),true); piv.push([n0,cn.p.length/3,hgt+3,z]);
  }
  addGeo(u,colMat,m);
  const fm=addGeo(cl,colMat,m), cm=addGeo(cn,colMat,m); cm.visible=false;
  gt.canopy={m:cm,base:cm.geometry.attributes.position.array.slice(),piv,fm,fbase:fm.geometry.attributes.position.array.slice(),fold};
  gt.sink=GH;   // the tips then come up with the hit box's top
}
// the canopies open (0..1, with a little overshoot): each scaled round its own tip; the folded cloth
// thins to the shaft as it goes into the canopy
function setCanopy(gt,o){
  const c=gt.canopy; if(!c||c.o===o) return; c.o=o; c.m.visible=o>0.02;
  if(c.m.visible){ const pos=c.m.geometry.attributes.position, a=pos.array, b=c.base, w=Math.max(0.05,o), hgt=Math.max(0.3,Math.min(1.15,o));
    for(const [i0,i1,ty,tz] of c.piv) for(let i=i0;i<i1;i++){ const k=i*3; a[k]=b[k]*w; a[k+1]=ty+(b[k+1]-ty)*hgt; a[k+2]=tz+(b[k+2]-tz)*w; }
    pos.needsUpdate=true; }
  const fp=c.fm.geometry.attributes.position, fa=fp.array, fb=c.fbase, r=1-0.85*Math.min(1,Math.max(0,o));
  for(const [i0,i1,tz] of c.fold) for(let i=i0;i<i1;i++){ const k=i*3; fa[k]=fb[k]*r; fa[k+2]=tz+(fb[k+2]-tz)*r; }
  fp.needsUpdate=true; c.fm.visible=r>0.2;
}
// bridges: a page of the desk calendar, as big as the gap, turning over on its rings; the three
// nights you did not come home are crossed out. In three parts from the rings to the free edge, each
// hanging on the one before, so the page bends as it goes (the free edge lags, then settles), and
// lifts a little at its edge just before it turns. Its back is the lined back of the page.
const PAGE_CUT=[0,0.36,0.7,1], PAGE_T=4;
function buildBridge(b){
  const x0=b.c0*TILE, x1=(b.c1+1)*TILE, hw=(x1-x0)/2, L=WZ/2;
  const top=hw*2>=190?PR.cal1:PR.cal2, back=PR.calback, ed=[back[0]+20,back[1]+20,4,4];
  const mat=propMat2.clone(); b.mat=mat;
  const piv=new T3.Mesh(); piv.position.set((x0+x1)/2,-PAGE_T/2,WZ/2); scene.add(piv); const h=PAGE_T/2;
  let parent=piv; b.parts=[];
  for(let i=0;i<3;i++){
    const za=PAGE_CUT[i]*L, zb=PAGE_CUT[i+1]*L, d=zb-za, g=new Geo(PS);
    const tu=[top[0],top[1]+top[3]*PAGE_CUT[i],top[2],top[3]*(PAGE_CUT[i+1]-PAGE_CUT[i])];
    const bu=[back[0],back[1]+back[3]*(1-PAGE_CUT[i+1]),back[2],back[3]*(PAGE_CUT[i+1]-PAGE_CUT[i])];
    g.quad([-hw,h,d],[hw,h,d],[hw,h,0],[-hw,h,0],C('#ffffff'),tu,false);
    g.quad([-hw,-h,0],[hw,-h,0],[hw,-h,d],[-hw,-h,d],C('#e4ddd0'),bu,false);
    g.box(-hw-1,-h,0,-hw,h,d,C('#cfc6b6'),ed,false,[0,1,4,5]); g.box(hw,-h,0,hw+1,h,d,C('#cfc6b6'),ed,false,[0,1,4,5]);
    if(i===2) g.box(-hw,-h,d-1,hw,h,d,C('#d8d0c0'),ed,false,[1,4,5]);
    const part=new T3.Mesh(); part.position.z=i?PAGE_CUT[i]*L-PAGE_CUT[i-1]*L:0; parent.add(part);
    part.add(new T3.Mesh(g.make(),mat)); b.parts.push(part); parent=part;
  }
  // the wire rings along the turning line
  const hg=new Geo(); for(let x=-hw+8;x<hw-4;x+=14) hg.box(x,-h-3,-4,x+5,h+3,4,C('#c3c8d2'),null,true);
  addGeo(hg,colMat,piv);
  b.piv=piv; b.hw=hw;
}
// the robot vacuum: a low round body, its top from the props sheet, a light that says what it is
// doing and a side brush that spins; its dock stands against the wall
function buildSaw(){
  const RR=SAW.R, holder=new T3.Mesh(); scene.add(holder);
  const body=new T3.Mesh(new T3.CylinderGeometry(RR,RR,SAW.H-2,28),new T3.MeshBasicMaterial({color:C('#2c2e36')}));
  body.position.y=(SAW.H-2)/2+1; holder.add(body);
  const band=new T3.Mesh(new T3.CylinderGeometry(RR+0.6,RR+0.6,3,28),new T3.MeshBasicMaterial({color:C('#4a4e5c')})); band.position.y=4; holder.add(band);
  const tg=new Geo(PS), V=PR.vac; tg.quad([-RR,SAW.H,-RR],[-RR,SAW.H,RR],[RR,SAW.H,RR],[RR,SAW.H,-RR],C('#ffffff'),[V[0]+1,V[1]+1,V[2]-2,V[3]-2],false);
  addGeo(tg,propMat,holder);
  const led=new T3.Mesh(new T3.BoxGeometry(6,2,3),new T3.MeshBasicMaterial({color:C('#3a3c44')})); led.position.set(RR-8,SAW.H+0.6,0); holder.add(led);
  const brush=new T3.Mesh(); brush.position.set(RR-6,1.5,RR-8); holder.add(brush);
  for(let k=0;k<3;k++){ const b=new T3.Mesh(new T3.BoxGeometry(16,1,1.4),new T3.MeshBasicMaterial({color:C('#c9b46a')})); b.rotation.y=k*Math.PI/3; brush.add(b); }
  SAW.holder=holder; SAW.led=led; SAW.blade=brush;
  const dk=new Geo(); dk.box(SAW.x0-20,0,0,SAW.x0+20,22,12,C('#d8dadf'),null,true); dk.box(SAW.x0-3,16,12,SAW.x0+3,19,12.6,C('#5fd38a'),null,false); addGeo(dk,colMat);
  SAW.dockLed=null;
}

// ---------------------------------------------------------------- the flat's things
// Each is built of boxes (and a few pictures from the props sheet). Tall ones go in SOLIDS.
function buildProps(){
  const p=new Geo(), q=new Geo(PS), wood=C('#6b4528'), dark=C('#3e2716'), paper=C('#efe8da');
  const solid=(x0,x1,z0,z1)=>SOLIDS.push({x0,x1,z0,z1});
  const pic=(name,x0,y0,x1,y1,z)=>{ const r=PR[name]; if(r) q.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],C('#ffffff'),r,false); };
  const flat=(name,x0,z0,x1,z1,y)=>{ const r=PR[name]; if(r) q.quad([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],C('#ffffff'),r); };
  // Nine's corner: a rug, the bed, the empty bowl and the water bowl
  flat('rug',30,150,290,300,0.3);
  // (round things go into one shape with the rest: one draw call instead of one each)
  p.cyl(70,0,78,32,30,9,24,C('#5a4a78')); p.cyl(70,0.2,78,21,21,9.6,20,C('#7a6aa0'));
  for(const [bx,col] of [[150,'#c75a4a'],[178,'#4a7ac7']]){
    p.cyl(bx,0,44,8,10,6,16,C(col)); p.cyl(bx,0,44,7,7,6.4,14,C(bx===150?'#e8e2d6':'#9cc4e8'));
  }
  // a low shelf with books, the photo of the two of you and a plant that needs water
  p.box(210,0,0,370,34,30,wood,null,true); p.box(214,4,30,366,6,30.5,dark,null,false);
  for(let x=216;x<364;x+=48) pic('books',x,6,Math.min(364,x+46),30,30.4);
  pic('photo2',236,34,260,64,14); p.box(234,34,10,262,36,16,dark,null,true);
  p.box(330,34,8,350,48,26,C('#a0623c'),null,true); p.box(332,48,10,348,50,24,C('#4a3020'),null,false);
  for(const [a,h] of [[-0.5,16],[0.3,12],[0.9,18]]) p.box(339+Math.sin(a)*6-2,50,16,339+Math.sin(a)*6+2,50+h*0.6,20,C('#7a7a3a'),null,false);
  solid(210,370,0,30);
  // on the wall: a clock at two, and a calendar with the same three nights crossed out
  pic('clock',286,112,314,140,1.2); pic('wallcal',454,104,486,146,1.2);
  // the vacuum's corner and the desk where you worked late: laptop left open, binders, a mug
  p.box(880,46,0,1030,52,48,wood,null,true);
  for(const lx of [884,1020]) for(const lz of [4,40]) p.box(lx,0,lz,lx+6,46,lz+5,dark,null,true);
  p.box(930,52,12,976,54,40,C('#3a3c44'),null,true); p.box(930,54,10,976,82,12,C('#3a3c44'),null,true);
  pic('screen',933,56,973,80,12.2);
  for(let k=0;k<3;k++){ const r=PR.binder; q.box(990+k*11,52,6,1000+k*11,84,40,C('#ffffff'),[[r[0]+k*13,r[1],12,64],[r[0]+k*13,r[1],12,64],[r[0]+1,r[1]+60,2,2],[r[0]+1,r[1]+60,2,2],[r[0]+1,r[1]+60,2,2],[r[0]+1,r[1]+60,2,2]]); }
  p.box(900,52,30,912,64,42,C('#e8e2d6'),null,true);
  p.box(1012,52,8,1016,78,12,C('#c79a3e'),null,true); p.box(1004,76,6,1024,82,18,C('#e8c47a'),null,true);
  solid(880,1030,0,48);
  // the entrance: a step down to the stone, the umbrella stand, the shoe cupboard, your slippers
  p.box(GENKAN_C*TILE-6,-3,0,GENKAN_C*TILE,1.5,WZ,C('#8a5a36'),null,true);
  p.box(1460,0,4,1490,34,30,C('#3a4048'),null,true); p.box(1462,34,6,1488,36,28,C('#22262c'),null,false);
  p.box(1466,34,14,1469,58,17,C('#2c3a66'),null,true); p.box(1478,34,12,1481,52,15,C('#1c1c22'),null,true);
  solid(1460,1490,0,30);
  p.box(1590,0,0,1690,62,34,C('#c7b08a'),null,true); p.box(1590,30,34,1690,31,34.5,dark,null,false); p.box(1639,4,34,1641,60,34.5,dark,null,false);
  for(const kx of [1630,1650]) p.box(kx,40,34,kx+3,46,36,C('#c79a3e'),null,true);
  p.box(1600,62,8,1626,64,26,C('#d8d2c4'),null,true); // the key tray, empty
  solid(1590,1690,0,34);
  for(const [sx,sz] of [[1610,96],[1626,100]]) p.box(sx,0,sz,sx+12,4,sz+26,C('#9a7ac0'),null,true);
  // three days of letters under the door's mail slot
  for(let i=0;i<9;i++){ const mx=DOOR_X-26+hsh(i*7)*46, mz=12+hsh(i*13+1)*44; flat('mail'+(i%3),mx,mz,mx+20,mz+13,0.4+i*0.15); }
  // a hook by the door, and nothing on it
  p.box(1800,118,0,1830,122,4,dark,null,true); p.box(1812,108,2,1815,120,10,C('#c79a3e'),null,true);
  addGeo(p,colMat); addGeo(q,propMat);
}
function hitsProp(x,z){
  for(const b of SOLIDS) if(x+CR>b.x0&&x-CR<b.x1&&z+CR>b.z0&&z-CR<b.z1) return true;
  if(SAW.st==='stop'&&Math.hypot(x-SAW.x,z-SAW.z)<SAW.R+CR-2) return true;
  return false;
}

// Nine: the eight-way sprite from the stage 1 sheet, standing up toward the camera, with a shadow
// She stands upright (not leaning back toward the camera): leaning, her head went into the wall
// and the furniture behind her and her ears were cut off. Stretched by 1/cos(tilt), so she looks
// as tall as before.
let cat, catGeo, shadow;
function buildCat(){
  const k=1.3, w=52*k, h=40*k, f=INK.foot*k;
  catGeo=new T3.PlaneGeometry(w,h); catGeo.translate(0,h/2-f,0);
  const mat=new T3.MeshBasicMaterial({map:sheetTex,transparent:true,alphaTest:0.5,depthWrite:true});
  const root=new T3.Mesh(); scene.add(root);
  const spr=new T3.Mesh(catGeo,mat); root.add(spr);
  cat={root,spr,k,w,h,f};
  if(auxTex){
    // the rim: drawn after the soft light, just behind her plane
    cat.rim=new T3.Mesh(catGeo,auxMat(0,C('#aabfff'),0.7)); cat.rim.position.z=-0.05; cat.rim.renderOrder=5; spr.add(cat.rim);
    // her shape where something stands in front of her: only where the depth there is nearer
    cat.sil=new T3.Mesh(catGeo,auxMat(1,C('#7f9fe8'),0.42,{depthFunc:6})); cat.sil.position.z=2.5; cat.sil.renderOrder=9; spr.add(cat.sil);
  }
  // her shadow is a soft one now, drawn with the other soft things (drawFx)
}
function setFrame(name){
  const r=INK.rects[name]||INK.rects.n2_idle; if(cat.frame===name) return; cat.frame=name;
  const u0=r[0]/SHEET[0], u1=(r[0]+r[2])/SHEET[0], v0=1-(r[1]+r[3])/SHEET[1], v1=1-r[1]/SHEET[1];
  const uv=catGeo.attributes.uv; uv.setXY(0,u0,v1); uv.setXY(1,u1,v1); uv.setXY(2,u0,v0); uv.setXY(3,u1,v0); uv.needsUpdate=true;
}

// ---------------------------------------------------------------- little things flying about
// Each kind: colour, gravity, drag, size, how it is drawn (add: glowing; sq: a hard little square), how long it lasts
const PARTS=[], PKIND={
  dust:{c:[0.89,0.83,0.72],a:0.7,g:-60,drag:3,s:6,life:0.6},  chip:{c:[0.63,0.42,0.24],a:1,g:-900,drag:0.5,s:3.4,sq:1,life:0.7},
  spark:{c:[1,0.78,0.42],a:1,g:-700,drag:0.8,s:2.6,add:1,life:0.5}, glow:{c:[1,0.86,0.55],a:0.9,g:40,drag:2,s:4.2,add:1,life:0.8},
  puff:{c:[0.85,0.82,0.92],a:0.55,g:30,drag:4,s:9,life:0.7}, blue:{c:[0.5,0.78,1],a:0.95,g:50,drag:2.2,s:4.4,add:1,life:0.9},
  paper:{c:[0.93,0.9,0.84],a:1,g:-500,drag:1.6,s:3,sq:1,life:0.9},
  step:{c:[0.8,0.74,0.66],a:0.38,g:20,drag:5,s:5,life:0.45},
  drop:{c:[0.62,0.78,1],a:0.85,g:-800,drag:0.6,s:2.2,sq:1,add:1,life:0.6},
  air:{c:[0.82,0.8,0.9],a:0.26,g:12,drag:5,s:12,life:0.5}
};
for(let i=0;i<160;i++) PARTS.push({life:0});
let pNext=0;
function emit(kind,x,y,z,n,sp,up,ring){
  const K=PKIND[kind];
  for(let i=0;i<n;i++){
    const p=PARTS[pNext=(pNext+1)%PARTS.length], a=ring?(i/n)*TAU+Math.random()*0.3:Math.random()*TAU, v=(ring?0.8+Math.random()*0.3:0.4+Math.random()*0.6)*(sp||80);
    p.k=K; p.x=x; p.y=y; p.z=z; p.vx=Math.cos(a)*v; p.vz=Math.sin(a)*v*0.7; p.vy=(up||60)*(0.5+Math.random());
    p.life=p.max=K.life*(0.55+Math.random()*0.6); p.s=K.s*(0.6+Math.random()*0.8); p.rot=Math.random()*TAU;
  }
}
function stepParts(dt){
  for(const p of PARTS){ if(p.life<=0) continue; p.life-=dt;
    const dr=Math.exp(-p.k.drag*dt); p.vx*=dr; p.vz*=dr; p.vy=p.vy*dr+p.k.g*dt;
    p.x+=p.vx*dt; p.y+=p.vy*dt; p.z+=p.vz*dt; p.rot+=dt*(p.vx*0.05);
    if(!p.k.add&&p.k!==PKIND.puff&&p.k!==PKIND.air&&p.y<0.5&&floorAt(p.x,p.z)){ p.y=0.5; p.vy*=-0.3; p.vx*=0.6; p.vz*=0.6; }
  }
}
function drawParts(){
  for(const p of PARTS){ if(p.life<=0) continue;
    const K=p.k, f=Math.min(1,p.life/(p.max*0.45)), s=p.s*(K.sq?1:0.55+0.45*f)*(K===PKIND.puff||K===PKIND.air?1.6-0.6*f:1);
    const b=K.add?fxAdd:fxDyn, a=K.a*f;
    if(K.sq){ const cs=Math.cos(p.rot)*s*0.5, sn=Math.sin(p.rot)*s*0.5; b.q(p.x,p.y,p.z,cs,sn*BB_UY,sn*BB_UZ,-sn,cs*BB_UY,cs*BB_UZ,K.c[0],K.c[1],K.c[2],a,FX_SQ); }
    else b.bb(p.x,p.y,p.z,s,K.c[0],K.c[1],K.c[2],a);
  }
}
// dust in the lamp light: a few motes that drift where the camera is looking and show only near a lamp
const MOTES=[]; for(let i=0;i<34;i++) MOTES.push({x:Math.random()*700,y:20+Math.random()*130,z:6+Math.random()*130,ph:Math.random()*TAU,sp:0.5+Math.random()});
function drawMotes(dt){
  const x0=R.camX-480;
  for(const m of MOTES){
    m.ph+=dt*m.sp; m.y+=dt*(3+2*Math.sin(m.ph*0.7)); m.x+=dt*4*Math.sin(m.ph*0.43); m.z+=dt*2*Math.cos(m.ph*0.31);
    if(m.y>160){ m.y=18; }
    let lx=((m.x-x0)%960+960)%960+x0; m.x=lx;
    let near=0; for(const l of LAMPS){ const d=Math.abs(l[0]-lx); if(d<150) near=Math.max(near,1-d/150); }
    const a=near*near*(0.35+0.3*Math.sin(m.ph*3.1))*(1-Math.max(0,(m.z-60)/80));
    if(a>0.02) fxAdd.bb(lx,m.y,m.z,1.6,1,0.85,0.6,a);
  }
}
// the camera shakes smoothly (two slow waves per side, not a new random place each frame)
// calm (R.calm: the settings, or the phone asking for less motion): no shaking, a softer flash
function shake(a){ if(R.calm) return; R.shake=Math.max(R.shake||0,a); }
function flash(col,ms){ const el=document.getElementById('flash'); if(!el) return; el.style.background=col; el.style.transition='none'; el.style.opacity=R.calm?'0.16':'0.55';
  requestAnimationFrame(()=>{ el.style.transition='opacity '+(ms||250)+'ms ease-out'; el.style.opacity='0'; }); }
// a sound, quieter the further it is from Nine, and from her left or right (sound.js pans it)
function snd(name,vol,x){ if(!AU||!AU.ready) return; let v=vol||1; if(x!==undefined){ v*=Math.max(0,1-Math.abs(x-N.x)/700); if(v<0.05) return; }
  const S=window.NEKO_ROOM_SOUND; if(S&&S.play) S.play(name,v,x===undefined?null:x-R.camX); else AU.play(name,v); }
// the room's own sounds (sound.js, recorded with Lumina SFX): quieter the further they are from
// Nine, and from her left or right; the menus' sounds
function rsnd(name,vol,x){ const S=window.NEKO_ROOM_SOUND; if(!S||!S.sfx) return; let v=vol===undefined?1:vol;
  if(x!==undefined){ v*=Math.max(0,1-Math.abs(x-N.x)/700); if(v<0.05) return; } S.sfx(name,v,x===undefined?null:x-R.camX); }
function ui(name){ const S=window.NEKO_ROOM_SOUND; if(S&&S.ui) S.ui(name); }
// what is under Nine's paws: a calendar page over a gap, the entrance's stone, or the wood floor
function surfaceAt(x){ return HOLE_COLS.has(Math.floor(x/TILE))?'paper':x>=GENKAN_C*TILE?'stone':'wood'; }
// a short buzz in the hand (Android; ui.js decides whether it is on)
function buzz(p){ const U=window.NEKO_ROOM_UI; if(U&&U.buzz) U.buzz(p); }
// walking into something at speed (a binder, the furniture, the back wall): a soft knock, a little
// puff where she touched it, a squash; not again for a moment
function bump(x,y,z,sp){
  if(sp<110||N.bumpT>0||N.dead) return; N.bumpT=0.4;
  emit('dust',x,y+6,z,3,36,30); N.sqv-=5; buzz(6);
  const S=window.NEKO_ROOM_SOUND; if(S&&S.bump) S.bump(surfaceAt(N.x)); }

// ---------------------------------------------------------------- state
const N={};
// the things of the flat that say where you went: Nine says a word about each the first time she
// stands still by it (once a game; walking past says nothing)
const LOOKS=[{x:164,w:46,t:'ごはんのお皿　三日前のまま'},{x:248,w:44,t:'写真の君は　笑ってる'},{x:955,w:78,t:'パソコン　つけっぱなしだよ'},
  {x:1613,w:46,t:'鍵のお皿も　からっぽ'},{x:1740,w:56,t:'手紙が　三日ぶん'}];
function reset(full){
  if(full){ R.lives=P.LIVES; R.cp={x:2*TILE+20,z:4*TILE+20}; R.t=0; R.playT=0; R.miss=0; for(const l of LOOKS) l.seen=false; }
  Object.assign(N,{x:R.cp.x,z:R.cp.z,y:0,vx:0,vz:0,vy:0,ground:true,dir:0,walk:0,land:0,dead:0,blink:2,clear:false,idle:0,fade:0,sq:0,sqv:0,spawn:0,step:0,fallV:0});
  R.clearT=0; R.shake=0; R.hitStop=0;
  for(const b of BRIDGES) b.last=bridgeSide(b);
  // the floor is only built again if something was cut out of it
  if(cutSet.size){ cutSet.clear(); floorDirty=true; }
  for(const gt of GATES){ gt.st='down'; gt.k=0; gt.zr=gt.z0; }
  Object.assign(SAW,{x:SAW.x0,z:SAW.z0,st:'idle',sink:0,up:0,spin:0,lastCut:'',head:Math.PI/2,stopT:0});
  for(const p of VTRACK) p.t=-99;
  for(const gt of GATES) gt.peek=0;
  R.camX=camClampX(N.x+20); R.camLead=0; R.coyote=0; R.camZ=lookZ(N.z);
}
function toast(s){ P.toast(s); }
function hud(lost){ P.updateLifeUI(R.lives,lost); }
// a miss costs a life at once, as in the flat game: the cat at the end of the row goes, and Nine
// says one line over the darkened screen (none when it was the last one: the game over says it)
function die(why){
  if(N.dead) return; N.dead=0.0001; N.why=why;
  R.lives=Math.max(0,R.lives-1); R.miss=(R.miss||0)+1; hud(true);
  const atPage=why==='fall'&&BRIDGES.some(b=>{ const c=Math.floor(N.x/TILE); return c>=b.c0&&c<=b.c1; });
  if(R.lives>0) P.showQuote(P.deathQuote(R.lives,why==='saw'?'robo':why==='fall'?(atPage?'page':'pit'):why));
  const S=window.NEKO_ROOM_SOUND; if(S&&S.duck) S.duck();
  if(why==='fall'){ snd('death',0.8); buzz([18,40,18]); return; }
  // a hit: everything stops for a blink (hit stop), then the bump and the flash
  R.hitStop=0.075; buzz([32,30,22]);
  snd('death'); shake(7); flash('#fff4e0',200); emit('puff',N.x,N.y+18,N.z,10,90,70);
  if(why==='saw') emit('spark',N.x,N.y+10,N.z,10,140,160); else if(why==='umbrella') emit('drop',N.x,N.y+24,N.z,10,120,160); else emit('paper',N.x,N.y+20,N.z,8,110,150);
}
const RESPAWN_WAIT=1.05;
function gameOver(){
  R.msg='over';
  if(AU&&AU.ready){ AU.play('gameover'); if(AU.stopMusic) AU.stopMusic(2.5); }
  P.showGameOver('STAGE 1'+(R.cp.x>=CP_X?' の道しるべから':' から'),()=>{
    R.lives=P.LIVES; reset(false); hud();
    R.msg='story'; P.showStory([],P.STAGE1,startPlay);
  },name=>name==='retry'?ui('ui-start'):snd(name));
}
function gateBox(gt){ return {x0:gt.x-GT/2, x1:gt.x+GT/2, z0:gt.zr, z1:gt.zr+gt.len, h:GH*gt.k}; }
function hitsGate(x,z,y){
  for(const gt of GATES){ if(gt.k<=0.02) continue; const b=gateBox(gt);
    if(x+CR>b.x0&&x-CR<b.x1&&z+CR>b.z0&&z-CR<b.z1&&y<b.h) return gt; }
  return null;
}

function sim(dt){
  R.t+=dt;
  stepParts(dt);
  // the squash and stretch of Nine's body: a small spring, kicked by jumps and landings
  N.sqv+=(-210*N.sq-17*N.sqv)*dt; N.sq+=N.sqv*dt; N.spawn=Math.max(0,N.spawn-dt*2.6);
  if(R.msg) return;
  if(N.clear){
    // through the door: it swings open, Nine walks into the light
    const t0=R.clearT; R.clearT+=dt; const t=R.clearT;
    if(t0<1.0&&t>=1.0){ snd('meow',0.7); flash('#bccbe8',600); }
    if(t>0.35){ N.dir=6; N.vz=-60; N.z+=N.vz*dt; N.walk+=60*dt; N.fade=Math.min(1,(t-0.35)/0.8); }
    // as in the flat game the door leads straight on to the next stage's story; the prototype ends
    // there. On the way: how long it took and how many lives it cost (ui.js keeps the best)
    if(t0<1.7&&t>=1.7){ R.msg='story'; P.setHud(false);
      const U=window.NEKO_ROOM_UI, go=()=>P.showStory(P.STAGE2.story,P.STAGE2,toTitle);
      if(U&&U.result) U.result({time:R.playT||0,miss:R.miss||0},go); else go(); }
    return;
  }
  R.playT=(R.playT||0)+dt;
  if(N.dead){
    N.dead+=dt;
    if(N.why==='fall'){ N.vy-=GRAV*dt; N.y+=N.vy*dt; }
    if(R.lives<=0){ if(N.dead>0.9&&R.msg!=='over') gameOver(); return; }
    if(N.dead-dt<RESPAWN_WAIT-0.5&&N.dead>=RESPAWN_WAIT-0.5) rsnd('respawn',0.9);
    // back on the cushion (or the bed): the eyes first, then the rest of her
    if(N.dead>RESPAWN_WAIT){ P.hideQuote(); reset(false); N.spawn=1; N.sq=-0.5; snd('meow',0.32); emit('blue',N.x,14,N.z,12,70,50,true); emit('glow',N.x,8,N.z,6,40,40); }
    return;
  }
  // input
  let ix=R.input.x, iz=R.input.z; const il=Math.hypot(ix,iz); if(il>1){ ix/=il; iz/=il; }
  const tx=ix*SPEED, tz=iz*SPEED, ak=(N.ground?1:AIRK)*dt;
  // turning back bites harder than speeding up, so a change of mind is quick
  const app=(v,t)=>{ const a=(t===0?FRIC:(v*t<0?ACC*TURNK:ACC))*ak; return v<t?Math.min(t,v+a):Math.max(t,v-a); };
  N.vx=app(N.vx,tx); N.vz=app(N.vz,tz);
  // facing: eight ways, but only turn once the stick is clearly past the middle between two of them
  if(il>0.2){ const a=Math.atan2(iz,ix), cur=N.dir*Math.PI/4; let d=a-cur; d=Math.atan2(Math.sin(d),Math.cos(d));
    if(Math.abs(d)>Math.PI/8+0.1) N.dir=((Math.round(a/(Math.PI/4))%8)+8)%8; }
  if(R.input.jump){ R.jumpBuf=0.12; R.input.jump=false; }
  R.jumpBuf=Math.max(0,R.jumpBuf-dt);
  R.coyote=N.ground?COYOTE:Math.max(0,R.coyote-dt);
  if(R.jumpBuf>0&&(N.ground||(R.coyote>0&&N.vy<=0&&N.y>-6))){ N.vy=JUMP; N.y=Math.max(N.y,0); N.ground=false; R.jumpBuf=0; R.coyote=0; N.cut=false; snd('jump'); emit('dust',N.x,1,N.z,4,46,20,true); N.sqv=-11; }
  // letting go of JUMP early makes a lower hop
  if(!N.ground&&!N.cut&&N.vy>0&&!R.input.hold){ N.vy*=CUTK; N.cut=true; }
  // move, x then z, stopped by walls and upright gates; once below the floor the cat stays in its hole
  const below=N.y<-4;
  // (at the room's ends, the back wall and the open front edge she stops; no walking on the spot)
  let nx=N.x+N.vx*dt; if(nx<CR+2||nx>WX-CR-2){ bump(nx<CR+2?N.x-CR:N.x+CR,N.y,N.z,Math.abs(N.vx)); nx=Math.max(CR+2,Math.min(WX-CR-2,nx)); N.vx=0; }
  if(hitsGate(nx,N.z,N.y)||hitsProp(nx,N.z)) { bump(N.x+Math.sign(N.vx)*CR,N.y,N.z,Math.abs(N.vx)); nx=N.x; N.vx=0; }
  if(below&&Math.floor(nx/TILE)!==Math.floor(N.x/TILE)&&floorAt(nx,N.z)) nx=N.x;
  N.x=nx;
  let nz=N.z+N.vz*dt; if(nz<CR+2||nz>WZ-CR-2){ if(nz<CR+2) bump(N.x,N.y,N.z-CR,-N.vz); nz=Math.max(CR+2,Math.min(WZ-CR-2,nz)); N.vz=0; }
  if(hitsGate(N.x,nz,N.y)||hitsProp(N.x,nz)) { bump(N.x,N.y,N.z+Math.sign(N.vz)*CR,Math.abs(N.vz)); nz=N.z; N.vz=0; }
  if(below&&Math.floor(nz/TILE)!==Math.floor(N.z/TILE)&&floorAt(N.x,nz)) nz=N.z;
  N.z=nz;
  // up and down
  const onFloor=floorAt(N.x,N.z);
  if(N.ground&&!onFloor){ N.ground=false; N.vy=0; }
  if(!N.ground){
    N.vy-=GRAV*(N.vy<0?FALLK:1)*dt; const py=N.y; N.y+=N.vy*dt;
    if(N.vy<=0&&py>=0&&N.y<=0&&onFloor){
      // the harder the landing, the bigger the squash, the puff and the sound
      const hit=Math.min(1,-N.vy/520);
      N.y=0; N.vy=0; N.ground=true; N.land=0.1; { const S=window.NEKO_ROOM_SOUND; if(S&&S.land) S.land(surfaceAt(N.x),hit); } emit('dust',N.x,1,N.z,4+Math.round(hit*4),40+40*hit,22,true);
      N.sqv=6+12*hit; if(hit>0.6) buzz(8); }
    if(N.y<-30){ die('fall'); }
  }
  N.land=Math.max(0,N.land-dt); N.bumpT=Math.max(0,(N.bumpT||0)-dt);
  // paws: a soft step on each footfall of the walk (wood, stone in the entrance, paper on a calendar page)
  const sp=Math.hypot(N.vx,N.vz), st=Math.floor(N.walk/14)%4;
  if(N.ground&&sp>30&&st!==N.step&&(st===0||st===2)){ const S=window.NEKO_ROOM_SOUND; if(S&&S.paw) S.paw(surfaceAt(N.x),Math.min(1,sp/SPEED));
    // running, a little dust kicked up behind each step (not off paper)
    if(sp>150&&surfaceAt(N.x)!=='paper') emit('step',N.x-N.vx*0.05,1.5,N.z+1,1,18,12); }
  N.step=st;
  // the camera looks a little ahead of where Nine is walking
  R.camLead+=(Math.max(-70,Math.min(70,N.vx*0.4))-R.camLead)*(1-Math.exp(-2.5*dt));
  R.camX+=(camClampX(N.x+20+R.camLead)-R.camX)*(1-Math.exp(-7*dt));
  R.camZ+=(lookZ(N.z)-R.camZ)*(1-Math.exp(-3*dt));
  N.walk+=Math.hypot(N.vx,N.vz)*dt;
  N.idle=(N.ground&&Math.hypot(N.vx,N.vz)<10&&!R.input.x&&!R.input.z)?N.idle+dt:0;
  if(N.idle>0.7&&N.z<140) for(const l of LOOKS) if(!l.seen&&Math.abs(N.x-l.x)<l.w){ l.seen=true; toast(l.t); break; }
  // the bridges: a rustle just before a page turns (a warning you can hear), the page as it turns
  for(const b of BRIDGES){ const s=bridgeSide(b), bx=(b.c0+b.c1+1)*TILE/2, S=window.NEKO_ROOM_SOUND, w=bridgeWarn(b);
    if(w>0&&!b.warned){ b.warned=true; if(S&&S.rustle&&Math.abs(bx-N.x)<520) S.rustle(bx-R.camX,1-Math.abs(bx-N.x)/600); }
    if(s===-1&&b.last!==-1){ b.warned=false; if(S&&S.flip) S.flip(bx-R.camX,Math.max(0.15,1-Math.abs(bx-N.x)/650)); else snd('slide',0.55,bx); }
    if(s!==-1&&b.last===-1&&Math.abs(bx-N.x)<700){ const ze=s===0?WZ-8:8;
      for(let x=b.c0*TILE+14;x<(b.c1+1)*TILE-8;x+=26) emit('air',x,2,ze,1,50,14); }
    b.last=s; }
  // checkpoint
  if(N.x>CP_X&&R.cp.x<CP_X){ R.cp={x:CP_X,z:N.z}; toast('ここからまた歩ける'); rsnd('cushion',1,CP_X+10); buzz(14); R.cpT=1;
    emit('glow',CP_X+10,10,286,14,70,60); emit('blue',CP_X+10,8,286,14,90,40,true); }
  // gates
  for(const gt of GATES){
    if(gt.st==='down'){
      let go=false;
      if(gt.kind==='near'&&N.x>gt.trig) go=true;
      if(gt.kind==='row'&&N.x>gt.trig){ go=true; const rc=Math.floor(N.z/TILE); gt.zr=Math.max(0,Math.min(WZ-gt.len,(rc-1)*TILE)); }
      if(gt.kind==='under'&&((N.ground&&Math.abs(N.x-gt.x)<GT/2+CR)||N.x>gt.x+60)) go=true;
      if(go){ gt.st='up'; rsnd(gt.kind==='under'?'umbrella-pop':'binder-up',1,gt.x); shake(gt.kind==='under'?5:2.5); if(Math.abs(gt.x-N.x)<220) buzz(gt.kind==='under'?16:10);
        if(Math.abs(gt.x-N.x)<80) R.hitStop=Math.max(R.hitStop||0,0.04);
        for(let z=gt.zr+10;z<gt.zr+gt.len;z+=24){ emit('dust',gt.x-GT/2-4,2,z,2,110,80); emit('dust',gt.x+GT/2+4,2,z,2,110,80); } }
    }
    if(gt.st==='up'&&gt.k<1){
      gt.k=Math.min(1,gt.k+dt/G_RISE);
      const b=gateBox(gt);
      if(N.x+CR>b.x0&&N.x-CR<b.x1&&N.z+CR>b.z0&&N.z-CR<b.z1&&N.y<b.h){ die(gt.kind==='under'?'umbrella':'binder'); N.vy=260; }
    }
  }
  // the robot vacuum: its timer wakes it as Nine goes by; it backs off the dock and comes after Nine
  if(SAW.st==='idle'&&N.x>SAW.wake){ SAW.st='rise'; shake(3); emit('glow',SAW.x,14,SAW.z,8,50,40); emit('blue',SAW.x,3,SAW.z,16,140,6,true); }
  if(SAW.st==='rise'){ SAW.up=Math.min(1,SAW.up+dt/0.35); SAW.z+=60*dt; if(SAW.up>=1) SAW.st='run'; }
  if(SAW.st==='run'){
    const ox=SAW.x, oz=SAW.z;
    const ax=N.x-SAW.x, az=N.z-SAW.z, al=Math.hypot(ax,az)||1;
    SAW.x+=Math.max(SAW.vxMin,ax/al*SAW.sp)*dt; SAW.z+=Math.sign(az)*Math.min(Math.abs(az),Math.abs(az/al*SAW.sp)*dt);
    SAW.head=Math.atan2(SAW.x-ox,SAW.z-oz);
    if(Math.random()<dt*14) emit('dust',SAW.x-SAW.R*0.8,2,SAW.z,1,30,20);
    // its battery runs out here, and it blinks red where it stands
    if(SAW.x>=SAW.stop){ SAW.st='stop'; SAW.stopT=0; emit('puff',SAW.x,10,SAW.z,6,40,30); }
  }
  if(SAW.st==='stop') SAW.stopT+=dt;
  if(SAW.st==='run'||SAW.st==='rise') SAW.spin+=dt*18;
  if(SAW.st==='run'&&Math.hypot(N.x-SAW.x,N.z-SAW.z)<SAW.R+CR-3&&N.y<SAW.H+2){ die('saw'); N.vy=300; }
  // door
  if(Math.abs(N.x-DOOR_X)<DOOR_W/2-6&&N.z<CR+14&&N.ground){ N.clear=true; R.clearT=0; N.vx=N.vz=0; rsnd('door-open'); if(AU&&AU.stopMusic) AU.stopMusic(1.8); }
}

// ---------------------------------------------------------------- drawing
// how much lamp light falls where Nine stands: 0 in the dark between the lamps, about 1 in a pool
function lampLight(x,z){ let k=0; for(const l of LAMPS){ const d=Math.hypot((x-l[0])/170,(z-52)/120); if(d<1) k+=(1-d)*1.4; } return k; }
// the loose end of her scarf: a short ribbon tied at the back of the scarf. The wind of her running
// and falling blows it back (with a wave running down it); standing, it hangs straight down out of
// sight behind her. Drawn just behind her (in front when she faces away), so her body hides the
// part that crosses it.
let ribA=0; const ribD=[0,-1,0];
function drawScarf(D,dt,sx,sy,ct,st,dead){
  const sc=SCARF[cat.frame], show=!dead&&cat.root.visible&&N.fade<0.5&&!(N.spawn>0.3);
  ribA+=((show?1:0)-ribA)*Math.min(1,dt*8);
  if(!sc||ribA<0.03) return;
  const away=N.dir>=5&&N.dir<=7, ax=N.x+(sc[0]-26)*cat.k*sx, ay=N.y+((40-sc[1])*cat.k-cat.f)*sy/ct, az=N.z+(away?0.8:-0.6);
  let wx=-N.vx, wy=-N.vy*0.4-45, wz=-N.vz; const wl=Math.hypot(wx,wy,wz)||1, kk=Math.min(1,dt*10);
  ribD[0]+=(wx/wl-ribD[0])*kk; ribD[1]+=(wy/wl-ribD[1])*kk; ribD[2]+=(wz/wl-ribD[2])*kk;
  const fl=Math.min(1,Math.hypot(N.vx,N.vz,N.vy*0.5)/180);
  let px=ax, py=ay, pz=az;
  for(let i=0;i<3;i++){
    const wave=Math.sin(R.t*17-i*1.25)*0.55*fl*(0.45+0.3*i), dy=ribD[1]+wave, n=Math.hypot(ribD[0],dy,ribD[2])||1;
    const L=4.6-i*0.4, qx=px+ribD[0]/n*L, qy=Math.max(N.y+1,py+dy/n*L), qz=pz+ribD[2]/n*L;
    const ux=(qx-px)/2, uy=(qy-py)/2, uz=(qz-pz)/2;
    let rx=uy*ct-uz*st, ry=-ux*ct, rz=ux*st; const rl=Math.hypot(rx,ry,rz)||1, w=(2.3-i*0.5)/rl; rx*=w; ry*=w; rz*=w;
    const sh=i%2?0.8:1;
    D.q((px+qx)/2,(py+qy)/2,(pz+qz)/2,rx,ry,rz,ux*1.2,uy*1.2,uz*1.2,0.24*sh,0.52*sh,0.94*sh,ribA,FX_SQ);
    px=qx; py=qy; pz=qz;
  }
}
const LED_IDLE=C('#2f5a3c'), LED_RUN=C('#5ab4ff'), LED_RED=C('#ff4a3a'), LED_DIM=C('#5a1a14'), CUSH_OFF=C('#3b5486'), CUSH_A=C('#6f93d8'), CUSH_B=C('#7fa3e8');
const TRAIL=[]; for(let i=0;i<10;i++) TRAIL.push({x:0,y:0,z:0,a:0}); let trailI=0, trailT=0;
const VTRACK=[]; for(let i=0;i<44;i++) VTRACK.push({x:0,z:0,a:0,t:-99}); let vtI=0;
const EYE_IDLE=[0.3,0.75,0.45], EYE_RUN=[0.45,0.85,1], EYE_RED=[1,0.3,0.2], EYE_DIM=[0.4,0.08,0.06];
function draw(dt){
  dt=dt||1/60;
  if(floorDirty) buildFloor();
  const now=performance.now()/1000;
  // the pages: turning, the free edge trails behind (as much as the page's speed, never past the
  // floor) and bounces a little once down; just before a turn its edge lifts and shivers (a warning
  // you can see). ls: the way of turning that lifts the page off the half it lies on (or is leaving)
  for(const b of BRIDGES){
    const w=bridgeWarn(b), th=bridgeAngle(b), ph=bridgePhase(b), ls=ph.u>=0?-ph.fwd:(ph.side?1:-1);
    b.piv.rotation.x=-th+(w>0?ls*Math.abs(Math.sin(now*47))*0.012*w:0);
    let off=0, w1=0, w2=0;
    if(ph.u>=0){ const v=ph.u<0.5?2*ph.u:2*(1-ph.u); off=-ls*Math.min(0.85*v,0.9*th,0.9*(Math.PI-th)); }
    else { if(ph.since<0.4) off=ls*0.2*Math.sin(ph.since*26)*Math.exp(-ph.since*9);
      if(w>0){ w1=ls*0.06*w; w2=ls*0.3*w*(0.8+0.2*Math.sin(now*33)); } }
    b.parts[1].rotation.x=0.4*off+w1; b.parts[2].rotation.x=0.6*off+w2;
    // lit from the lamps behind: darker standing up (its face is toward us, away from the light)
    b.mat.color.setScalar(0.72+0.28*Math.abs(Math.cos(th)));
  }
  // the binders and umbrellas come up out of the floor; the umbrellas then spring open
  for(const gt of GATES){ const k=gt.k, pk=gt.peek||0;
    gt.mesh.position.z=gt.zr; gt.mesh.position.y=(pk*(12+1.5*Math.sin(now*37)+1.1*Math.sin(now*23.3))-gt.sink)*(1-k); gt.mesh.visible=k>0.01||pk>0.02;
    if(gt.canopy){ if(gt.st==='down') gt.open=0; else if(k>=1) gt.open=Math.min(1,gt.open+dt/0.17);
      const o=gt.open, e=o<=0?0:1+2.70158*Math.pow(o-1,3)+1.70158*Math.pow(o-1,2); setCanopy(gt,e);
      if(o>=1&&!gt.popped){ gt.popped=true; for(let z=gt.zr+13;z<gt.zr+gt.len-6;z+=26) emit('drop',gt.x,GH-6,z,3,80,90); } if(o<=0) gt.popped=false; }
    else if(k>=1&&!gt.burst){ gt.burst=true; for(let z=gt.zr+8;z<gt.zr+gt.len;z+=16) emit('paper',gt.x,GH,z,2,60,150); }
    if(gt.st==='down') gt.burst=false; }
  // what is about to happen, for a cat who looks: the umbrellas' handles come up out of their rail
  // and rattle as she comes near it (gt.peek), paper stirs in a binder's slot (below, drawFx)
  for(const gt of GATES){ if(gt.kind!=='under') continue; const d=gt.x-GT/2-2-(N.x+CR);
    const want=gt.st==='down'&&!N.dead&&!R.msg&&d>-30&&d<130?Math.min(1,1.5*(1-d/130)):0; gt.peek=(gt.peek||0)+(want-(gt.peek||0))*Math.min(1,dt*7); }
  // the vacuum: facing the way it runs, its brush spinning, its light saying what it is doing
  const s=SAW; s.holder.position.set(s.x,0,s.z); s.holder.rotation.y=s.head-Math.PI/2; s.blade.rotation.y=-s.spin;
  const redOn=Math.floor(s.stopT*3)%2;
  s.led.material.color.copy(s.st==='idle'?LED_IDLE:s.st==='stop'?(redOn?LED_RED:LED_DIM):LED_RUN);
  // cat
  const dead=N.dead>0;
  let pose='idle';
  if(!N.ground&&!dead) pose=N.vy>120?'rise':N.vy<-120?'fall':'apex';
  else if(N.land>0) pose='land';
  else if(Math.hypot(N.vx,N.vz)>30) pose='walk'+(Math.floor(N.walk/14)%4);
  else if(N.idle>2.5) pose=(R.t%4.1)<0.14?'sitBlink':'sit';
  else pose=(R.t%3.2)<0.12?'idleBlink':'idle';
  if(dead) pose=N.why==='fall'?'fall':'rise';
  setFrame('n'+N.dir+'_'+pose);
  cat.root.position.set(N.x,N.y,N.z);
  cat.spr.rotation.x=0;
  cat.spr.rotation.z=dead&&N.why!=='fall'?Math.min(1,N.dead*4)*1.2:0;
  cat.root.visible=!(dead&&N.why!=='fall'&&N.dead>0.75&&Math.floor(N.dead*12)%2)&&N.fade<0.98;
  // squash and stretch (a spring in sim), and a small pop when she comes back
  const sq=Math.max(-0.9,Math.min(0.9,N.sq||0)), sp=N.spawn||0, fk=(1-N.fade*0.5)*(1-0.35*sp*sp), sx=fk*(1+0.14*sq), sy=fk*(1-0.14*sq);
  const ct0=Math.cos(R.camTilt); cat.spr.scale.set(sx,sy/ct0,fk);
  // her rim: strongest in the dark between the lamps, faint in their light; brighter as she comes back
  const lit=lampLight(N.x,N.z);
  if(cat.rim) cat.rim.material.opacity=Math.min(1,(0.8-0.5*Math.min(1,lit)+0.5*sp)*(1-N.fade)*(dead?0.5:1));
  doorPiv.rotation.y=-Math.min(1,R.clearT/0.45)*1.5;
  cushion.material.color.copy(R.cp.x>=CP_X?(Math.floor(R.t*2)%2?CUSH_A:CUSH_B):CUSH_OFF);
  if(fxDyn){
    const D=fxDyn, A=fxAdd, ct=Math.cos(R.camTilt), st=Math.sin(R.camTilt);
    // shadows: Nine's (smaller and lighter as she rises), the vacuum's
    if(floorAt(N.x,N.z)&&N.y>=-2&&cat.root.visible){ const k=Math.max(0.4,1-Math.max(0,N.y)/120); D.fl(N.x,0.6,N.z+2,16*k*(1+0.12*sq),8.5*k,0.02,0.015,0.05,0.62*k);
      // a lamp near her throws her shadow long across the floor, away from it
      let bf=0, bx=0, bz=0;
      for(const l of LAMPS){ const dx=N.x-l[0], dz=N.z-8, f=Math.max(0,1-Math.abs(dx)/250)*Math.max(0,1-dz/330); if(f>bf){ bf=f; bx=dx; bz=dz; } }
      if(bf>0.04){ const d=Math.hypot(bx,bz)||1, ux=bx/d, uz=bz/d, L=Math.min(70,12+0.34*d)+N.y*0.3;
        D.fl(N.x+ux*L*0.5,0.59,N.z+uz*L*0.5,6.5*k,L*0.55,0.02,0.015,0.05,0.34*bf*bf*k,FX_SOFT,Math.atan2(-ux,-uz)); }
      // in the dark, a little of her eyes' blue on the floor round her paws
      const dk=1-Math.min(1,lit); if(dk>0.05) A.fl(N.x,0.47,N.z+3,25*k,13*k,0.16,0.28,0.62,0.2*dk*k*(1-N.fade)); }
    D.fl(s.x,0.55,s.z+3,s.R+8,(s.R+8)*0.6,0.02,0.015,0.05,0.5);
    // the vacuum's light: a blue beam on the floor ahead while it runs; its little lamp glowing
    const hx=Math.sin(s.head), hz=Math.cos(s.head), lx=s.x+hx*(s.R-8), lz=s.z+hz*(s.R-8);
    if(s.st==='run'||s.st==='rise'){ A.fl(s.x+hx*(s.R+30),0.5,s.z+hz*(s.R+30),22,40,0.42,0.6,1,0.34*s.up,FX_SOFT,Math.atan2(-hx,-hz)); A.bb(lx,s.H+2,lz,7,0.4,0.75,1,0.8); }
    else if(s.st==='stop'){ if(redOn){ A.bb(lx,s.H+2,lz,8,1,0.3,0.2,0.9); A.fl(s.x,0.5,s.z,40,26,1,0.2,0.12,0.12); } }
    else A.bb(lx,s.H+2,lz,4,0.3,0.7,0.4,0.5);
    // its eyes on its front edge: slits while it sleeps on the dock, opening as it wakes; a blink now
    // and then; red and blinking when its battery is out
    { const ec=s.st==='idle'?EYE_IDLE:s.st==='stop'?(redOn?EYE_RED:EYE_DIM):EYE_RUN, bl=(R.t%2.9)<0.09;
      const op=s.st==='idle'?0.28:s.st==='rise'?0.28+0.72*s.up:bl?0.2:1, ea=s.st==='idle'?0.55:1;
      for(const sg of [-1,1]){ const a=s.head+sg*0.4, ex=s.x+Math.sin(a)*(s.R+0.9), ez=s.z+Math.cos(a)*(s.R+0.9);
        A.bb(ex,s.H-4,ez,2.3,ec[0],ec[1],ec[2],ea,FX_SOFT,op); A.bb(ex,s.H-4,ez,6.5,ec[0],ec[1],ec[2],0.22*ea); } }
    // its track: the floor it has just cleaned is a little brighter for a few seconds
    if((s.st==='run'||s.st==='rise')&&!R.paused){ const l=VTRACK[vtI]; if(Math.hypot(s.x-l.x,s.z-l.z)>9){ const p=VTRACK[vtI=(vtI+1)%VTRACK.length]; p.x=s.x; p.z=s.z; p.t=R.t; p.a=Math.atan2(-hx,-hz); } }
    for(const p of VTRACK){ const age=R.t-p.t; if(age<0||age>5) continue; const f=1-age/5;
      A.fl(p.x,0.44,p.z,s.R*0.78,8,0.3,0.36,0.52,0.1*f*f,FX_SOFT,p.a); }
    // paper stirring in a binder's slot as Nine comes near it (and a little light from under the floor)
    for(const gt of GATES){ if(gt.kind==='under'||gt.st!=='down'||N.dead||R.msg) continue; const d=gt.trig-N.x;
      if(d<=0||d>=150) continue; const k=1-d/150;
      let za=gt.z0, zb=gt.z1; if(gt.kind==='row'){ const rc=Math.floor(N.z/TILE); za=Math.max(0,Math.min(WZ-gt.len,(rc-1)*TILE)); zb=za+gt.len; }
      A.fl(gt.x,0.45,(za+zb)/2,GT/2+3,(zb-za)/2+2,1,0.72,0.42,0.42*k*(0.75+0.25*Math.sin(now*11)));
      if(Math.random()<dt*16*k) emit('paper',gt.x+(Math.random()-0.5)*GT,1,za+Math.random()*(zb-za),1,24,60+70*k); }
    // rain beyond the window, and in the doorway once the door is open
    for(let i=0;i<7;i++){ const y=173-((now*210+i*23.7)%60); if(y<121||y>171) continue;
      A.q(WIN_X-24+i*8+2.5*Math.sin(i*7.1),y,-19,0.45,0,0,-0.8,4.5,0,0.55,0.66,0.95,0.42); }
    if(N.clear){ const o=Math.min(1,R.clearT/0.45);
      for(let i=0;i<9;i++){ const y=DOOR_H-((now*260+i*31.3)%(DOOR_H+12)); if(y<4) continue;
        A.q(DOOR_X-24+i*6+3*Math.sin(i*5.3),y,-22,0.35,0,0,-1,6,0,0.6,0.72,1,0.35*o); } }
    // Nine's eyes glow blue in the dark (the sheet's eye pixels), brightest as she comes back;
    // when she moves fast or jumps they leave a short trail
    const ey=EYES[cat.frame];
    if(ey&&ey.length&&cat.root.visible&&!dead&&N.fade<0.9){
      const pulse=0.84+0.16*Math.sin(now*2.3), boost=1+1.6*sp; let cx=0, cy=0, cz=0;
      for(const e of ey){
        const ex=(e[0]-26)*cat.k*sx, ely=((40-e[1])*cat.k-cat.f)*sy;
        const wx=N.x+ex, wy=N.y+ely/ct+st*1.6, wz=N.z+ct*1.6;
        A.bb(wx,wy,wz,3.4,0.55,0.86,1,0.95*pulse*boost); A.bb(wx,wy,wz,9,0.28,0.55,1,0.2*pulse*boost);
        cx+=wx; cy+=wy; cz+=wz;
      }
      cx/=ey.length; cy/=ey.length; cz/=ey.length;
      trailT+=dt; const fast=!N.ground||Math.hypot(N.vx,N.vz)>150;
      if(fast&&trailT>1/40){ trailT=0; const t=TRAIL[trailI=(trailI+1)%TRAIL.length]; t.x=cx; t.y=cy; t.z=cz; t.a=0.5; }
    }
    drawScarf(D,dt,sx,sy,ct,st,dead);
    for(const t of TRAIL){ if(t.a<=0) continue; t.a-=dt*2.4; A.bb(t.x,t.y,t.z,2.6+3*(0.5-t.a),0.45,0.75,1,Math.max(0,t.a)*0.7); }
    // the checkpoint cushion, once reached: a cool glow round it, and a burst when it lights
    if(R.cp.x>=CP_X){ const b=R.cpT||0; A.fl(CP_X+10,0.5,286,38+60*b,24+30*b,0.3,0.5,1,0.13+0.05*Math.sin(now*3)+0.3*b); }
    // the open door: light from the corridor spills across the floor
    if(N.clear){ const o=Math.min(1,R.clearT/0.45); A.fl(DOOR_X,0.5,56,34+22*o,62*o,0.72,0.82,1,0.5*o); A.q(DOOR_X,DOOR_H*0.5,-6,DOOR_W*0.62,0,0,0,DOOR_H*0.6,0,0.7,0.8,1,0.35*o); }
    drawParts(); drawMotes(dt);
    D.end(); A.end();
    fxStatAdd.m.material.opacity=0.93+0.05*Math.sin(now*1.7)+0.02*Math.sin(now*13.1);
  }
  // camera: follows along the hall, the whole depth of the room in view; it shakes in smooth waves
  const sh=R.shake||0, w1=now*41, w2=now*67;
  const ox=sh*0.5*(0.62*Math.sin(w1)+0.38*Math.sin(w2*1.37+1.1)), oy=sh*0.5*(0.62*Math.sin(w1*1.13+2.3)+0.38*Math.sin(w2+0.4));
  const lz=R.camZ===undefined?WZ*0.46:R.camZ;
  cam.position.set(R.camX+ox,R.camH+oy,lz+R.camD); cam.lookAt(R.camX+ox,26+oy,lz);
  renderer.render(scene,cam);
  if(blit){ const cv=document.getElementById('view'); const c2=cv.getContext&&cv.getContext('2d'); if(c2) blit(c2,cv.width,cv.height); }
}

// how far along the hall the camera may go (closer to the ends when it is closer in), and the depth
// it looks at: the middle of the room, moved a little toward Nine's row (zf)
function camClampX(x){ const m=330/(R.zoom||1); return Math.max(m,Math.min(WX-m,x)); }
function lookZ(z){ return WZ*0.46+(R.zf||0)*(z-WZ*0.46); }
// the picture's sharpness: up to 2 pixels per screen point, less if the phone cannot keep up (PACE),
// and a step back up once it has kept up easily for a while
const DPR_STEPS=[2,1.75,1.5,1.25,1];
function size(){
  const W=window.innerWidth||844, H=window.innerHeight||390;
  if(!blit) renderer.setPixelRatio(Math.min(PACE.dpr,window.devicePixelRatio||1));
  renderer.setSize(W,H,false);
  cam.aspect=W/H;
  // keep the whole floor in view: narrower screens step back
  const back=Math.max(1,1.9/cam.aspect);
  // the camera stands back along a fixed slant from the point it looks at (zoom: how close)
  const zm=R.zoom||1; R.camH=26+444*back/zm; R.camD=603*back/zm; R.camTilt=Math.atan2(444,603);
  BB_UY=Math.cos(R.camTilt); BB_UZ=-Math.sin(R.camTilt);
  cam.updateProjectionMatrix();
}

// the title: the flat at night behind the lettering. Nine sits by the front door, facing it,
// and the camera drifts a little; play starts from the bed as before
function titleScene(){
  Object.assign(N,{x:DOOR_X-70,z:96,y:0,vx:0,vz:0,dir:6,idle:9,ground:true,dead:0,fade:0,clear:false,spawn:0,sq:0,sqv:0});
  R.titleT=0;
}
function toTitle(){
  R.msg='title'; P.setHud(false); reset(true); hud(); titleScene();
  const el=document.getElementById('titleScreen'); if(el){ el.classList.remove('hide'); }
  const U=window.NEKO_ROOM_UI; if(U&&U.onTitle) U.onTitle();
}
function startPlay(){
  R.msg=null; P.setHud(true); hud();
  if(AU&&AU.ready) AU.music('hall');
  const U=window.NEKO_ROOM_UI; if(U&&U.onPlay) U.onPlay();
  if(!R.hinted){ R.hinted=true; setTimeout(()=>toast(document.body.classList.contains('touch')?(R.swap?'右側で歩く　左側で跳ぶ':'左側で歩く　右側で跳ぶ'):'矢印で歩く　スペースで跳ぶ'),600); }
}
// from the title: the prologue, then the stage's own story and its card, then play (js/main.js)
R.start=function(){
  if(R.msg!=='title') return;
  if(AU){ if(!AU.ctx) AU.init(); AU.unlock(); }
  const S=window.NEKO_ROOM_SOUND, U=window.NEKO_ROOM_UI; if(S&&S.init) S.init(); ui('ui-start'); if(U&&U.onStart) U.onStart();
  const el=document.getElementById('titleScreen'); if(el) el.classList.add('hide');
  reset(true); hud(); R.msg='story';
  P.instant=true;
  P.showStory(P.PROLOGUE,null,()=>P.showStory(P.STAGE1.story,P.STAGE1,startPlay));
};
// where a point of the room is on the screen, in CSS pixels (tests and screenshots)
R.project=(x,y,z)=>{ cam.updateMatrixWorld(); const m=cam.matrixWorldInverse.elements, p=cam.projectionMatrix.elements;
  const vx=m[0]*x+m[4]*y+m[8]*z+m[12], vy=m[1]*x+m[5]*y+m[9]*z+m[13], vz=m[2]*x+m[6]*y+m[10]*z+m[14], vw=m[3]*x+m[7]*y+m[11]*z+m[15];
  const cx=p[0]*vx+p[4]*vy+p[8]*vz+p[12]*vw, cy=p[1]*vx+p[5]*vy+p[9]*vz+p[13]*vw, cw=p[3]*vx+p[7]*vy+p[11]*vz+p[15]*vw;
  return [(cx/cw*0.5+0.5)*(window.innerWidth||844),(0.5-cy/cw*0.5)*(window.innerHeight||390)]; };
R.size=()=>size(); R.parts=PARTS; R.sim=sim; R.draw=()=>draw(); R.info=()=>({r:renderer.info, scene}); R.rebuild=()=>{ floorDirty=true; const t0=performance.now(); buildFloor(); return t0; }; R.N=N; R.SAW=SAW; R.GATES=GATES; R.BRIDGES=BRIDGES; R.floorAt=floorAt; R.reset=reset; R.eyes=EYES;

// ---------------------------------------------------------------- controls
function controls(){
  const keys={};
  const upd=()=>{ R.input.x=(keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyA?1:0); R.input.z=(keys.ArrowDown||keys.KeyS?1:0)-(keys.ArrowUp||keys.KeyW?1:0); };
  window.addEventListener('keydown',e=>{ if(e.repeat) return; keys[e.code]=true;
    if(e.code==='Space'||e.code==='KeyZ'||e.code==='KeyJ'||e.code==='Enter'){ e.preventDefault();
      if(R.msg==='title') R.start(); else if(R.msg==='story'){ ui('ui-page'); P.skipStory(); } else if(!R.msg&&e.code!=='Enter'){ R.input.jump=true; R.input.hold=true; } }
    upd(); });
  window.addEventListener('keyup',e=>{ keys[e.code]=false; if(e.code==='Space'||e.code==='KeyZ'||e.code==='KeyJ') R.input.hold=!!(keys.Space||keys.KeyZ||keys.KeyJ); upd(); });
  const ts=document.getElementById('titleScreen'); if(ts) ts.addEventListener('click',()=>R.start());
  P.wire(n=>n==='page'?ui('ui-page'):n==='retry'?ui('ui-start'):snd(n));
  // touch: a stick wherever one side is pressed, JUMP anywhere on the other (left-handed: swapped,
  // R.swap from the settings). Buttons (pause and the sheets) are left to their own handlers.
  const base=document.getElementById('stickBase'), knob=document.getElementById('stickKnob'), jb=document.getElementById('jump');
  let sid=null, sx=0, sy=0; const jids=new Set();
  // the stick's ring is drawn inside the screen's safe area (clear of the notch and the home bar) even
  // when the thumb lands right at the edge; what it reads is still measured from where the thumb landed.
  // Moved with transforms (no layout while the thumb moves).
  const safe={l:0,r:0,t:0,b:0}, probe=document.createElement('div');
  probe.style.cssText='position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);
  const readSafe=()=>{ const c=getComputedStyle(probe); safe.t=parseFloat(c.paddingTop)||0; safe.r=parseFloat(c.paddingRight)||0; safe.b=parseFloat(c.paddingBottom)||0; safe.l=parseFloat(c.paddingLeft)||0; };
  readSafe(); window.addEventListener('resize',readSafe);
  const show=(on,x,y)=>{ base.style.display=knob.style.display=on?'block':'none'; if(!on) return;
    const W=window.innerWidth, H=window.innerHeight, m=58, bx=Math.max(safe.l+m,Math.min(W-safe.r-m,sx)), by=Math.max(safe.t+m,Math.min(H-safe.b-m,sy));
    base.style.transform='translate3d('+bx+'px,'+by+'px,0)'; knob.style.transform='translate3d('+(bx+x-sx)+'px,'+(by+y-sy)+'px,0)'; };
  const jumpSide=x=>R.swap?x<=window.innerWidth*0.4:x>=window.innerWidth*0.6;
  // once the right side has been used for a few jumps the button only shows its ring, so the floor
  // under the thumb stays visible
  R.jumps=0; try{ if(localStorage.getItem('nekonine.room1.learned')) document.body.classList.add('learned'); }catch(_){}
  const release=()=>{ sid=null; jids.clear(); R.input.x=R.input.z=0; R.input.hold=false; show(false); jb.classList.remove('on'); };
  R.releaseTouch=release;
  window.addEventListener('touchstart',e=>{ document.body.classList.add('touch');
    for(const t of e.changedTouches){
      if(R.msg||R.paused) continue;
      if(t.target&&t.target.closest&&t.target.closest('button,.sheet')) continue;
      // anywhere on the jump side reads as JUMP, not only the button
      if(t.target===jb||jumpSide(t.clientX)){ jids.add(t.identifier); R.input.jump=true; R.input.hold=true; jb.classList.add('on');
        if(++R.jumps===6){ document.body.classList.add('learned'); try{ localStorage.setItem('nekonine.room1.learned','1'); }catch(_){} } continue; }
      if(sid===null){ sid=t.identifier; sx=t.clientX; sy=t.clientY; show(true,sx,sy); R.moved=true; document.body.classList.add('moved'); }
    }
    if(!R.msg&&!R.paused&&e.cancelable&&!(e.target&&e.target.closest&&e.target.closest('button,.sheet'))) e.preventDefault();
  },{passive:false});
  window.addEventListener('touchmove',e=>{ for(const t of e.changedTouches) if(t.identifier===sid){
      let dx=t.clientX-sx, dy=t.clientY-sy; let l=Math.hypot(dx,dy); const M=44, DZ=7;
      // past the rim the stick's middle follows the finger, so turning back needs no long slide
      if(l>M*1.35){ const k=(l-M*1.35)/l; sx+=dx*k; sy+=dy*k; dx=t.clientX-sx; dy=t.clientY-sy; l=Math.hypot(dx,dy); }
      if(l>M){ dx*=M/l; dy*=M/l; l=M; }
      // a round dead zone, then full speed a little before the rim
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
// Each screen refresh the game steps in 1/120 s slices, then the picture is drawn. On screens faster
// than 60 Hz only every other refresh is drawn (the game still steps each time), the title is drawn
// at half that, and if the phone cannot keep up the picture gets fewer pixels (DPR_STEPS; back up a step
// after about 8 easy seconds, not to a step that was too slow twice, at most three times a visit).
// PACE.base: the quickest steady refresh seen (a median of 31 frames).
const PACE={dpr:2,base:0,buf:[],skip:false,n:0,lastDraw:0,acc:0,cnt:0,winT:0,cool:2,pend:0,good:0,fails:{},ups:0};
// the story and game-over screens are black: the room is not drawn under them (the battery's sake)
let elStory=null, elOver=null;
function covered(){ if(!elStory){ elStory=document.getElementById('story'); elOver=document.getElementById('gameOverScreen'); }
  return !!((elStory&&elStory.classList.contains('show'))||(elOver&&elOver.classList.contains('show'))); }
R.pace=PACE;
function paceFrame(ms){
  if(ms>0&&ms<80){ const b=PACE.buf; b.push(ms); if(b.length>=31){ b.sort((x,y)=>x-y); const m=b[15]; b.length=0; PACE.base=PACE.base?Math.min(PACE.base,m):m; PACE.skip=PACE.base<11; } }
  PACE.n++;
  return PACE.n%((PACE.skip?2:1)*(R.msg==='title'?2:1))===0;
}
function paceDrawn(now){
  const d=now-PACE.lastDraw; PACE.lastDraw=now;
  if(R.msg||R.paused||document.hidden||d>200||!PACE.base||blit){ PACE.acc=PACE.cnt=PACE.winT=0; return; }
  if(PACE.cool>0){ PACE.cool-=d/1000; return; }
  PACE.acc+=d; PACE.cnt++; PACE.winT+=d;
  if(PACE.winT<2000) return;
  const avg=PACE.acc/PACE.cnt, target=PACE.base*(PACE.skip?2:1);
  PACE.acc=PACE.cnt=PACE.winT=0; PACE.avg=avg;
  const i=DPR_STEPS.indexOf(PACE.dpr);
  if(avg>target*1.3&&Math.min(PACE.dpr,window.devicePixelRatio||1)>1){ PACE.good=0; if(i>=0&&i<DPR_STEPS.length-1){ PACE.fails[PACE.dpr]=(PACE.fails[PACE.dpr]||0)+1; PACE.dpr=DPR_STEPS[i+1]; size(); PACE.cool=3; } return; }
  PACE.good=avg<target*1.06?PACE.good+1:0;
  const up=i>0?DPR_STEPS[i-1]:0;
  if(PACE.good>=4&&up&&(PACE.fails[up]||0)<2&&PACE.ups<3&&up<=Math.max(1,window.devicePixelRatio||1)){ PACE.dpr=up; PACE.ups++; PACE.good=0; size(); PACE.cool=3; }
}
// what moves with real time even while the game stands still for a hit: the shake, the glow of the
// cushion, the title's camera, the room's sounds
function vis(dt){
  R.shake=(R.shake||0)*Math.pow(0.004,dt);
  R.cpT=Math.max(0,(R.cpT||0)-dt*1.4);
  if(R.msg==='title'){ R.titleT=(R.titleT||0)+dt; R.camX=camClampX(WX)-80*(0.5-0.5*Math.cos(R.titleT*0.15)); R.camZ=lookZ(N.z); }
  const S=window.NEKO_ROOM_SOUND; if(S&&S.frame) S.frame(R,N,SAW,dt);
}
R.paused=false;
R.setPaused=function(on){
  on=!!on; if(on===R.paused) return;
  R.paused=on; R.pauseDrawn=false; if(R.releaseTouch) R.releaseTouch(); R.input.jump=false;
  const S=window.NEKO_ROOM_SOUND; if(S&&S.pause) S.pause(on);
};
R.toTitle=()=>{ R.setPaused(false); P.hideQuote(); if(AU&&AU.stopMusic) AU.stopMusic(1.2); toTitle(); };

// ---------------------------------------------------------------- start
function init(img,pimg){
  const hook=window.__ROOM_GL&&window.__ROOM_GL();
  const opts={antialias:(window.devicePixelRatio||1)<2,powerPreference:'low-power',stencil:false};
  if(hook){ opts.canvas=hook.canvas; opts.context=hook.gl; blit=hook.blit; } else opts.canvas=document.getElementById('view');
  renderer=new T3.WebGLRenderer(opts);
  renderer.setClearColor(C('#07060c'));
  if(hook){ const v=document.getElementById('view'); v.width=window.innerWidth; v.height=window.innerHeight; }
  scene=new T3.Scene();
  cam=new T3.PerspectiveCamera(30,16/9,20,6000);
  const cv=document.createElement('canvas'); cv.width=img.width; cv.height=img.height; cv.getContext('2d').drawImage(img,0,0);
  sheetTex=new T3.CanvasTexture(cv); sheetTex.colorSpace=T3.SRGBColorSpace; sheetTex.magFilter=T3.NearestFilter; sheetTex.minFilter=T3.LinearFilter; sheetTex.generateMipmaps=false;
  texMat=new T3.MeshBasicMaterial({map:sheetTex,vertexColors:true,alphaTest:0.5});
  colMat=new T3.MeshBasicMaterial({vertexColors:true,side:2});
  const pc=document.createElement('canvas'); pc.width=pimg.width; pc.height=pimg.height; pc.getContext('2d').drawImage(pimg,0,0);
  propTex=new T3.CanvasTexture(pc); propTex.colorSpace=T3.SRGBColorSpace; propTex.magFilter=T3.NearestFilter; propTex.minFilter=T3.LinearFilter; propTex.generateMipmaps=false;
  propMat=new T3.MeshBasicMaterial({map:propTex,vertexColors:true,alphaTest:0.5,side:2});
  propMat2=new T3.MeshBasicMaterial({map:propTex,vertexColors:true,side:2});
  edgeMat=new T3.LineBasicMaterial({color:C('#1a110a')});
  try{ findEyes(cv.getContext('2d')); }catch(_){}
  try{ auxTex=makeAux(cv.getContext('2d')); }catch(_){ auxTex=null; }
  try{ fxTex=makeFxTex(); }catch(_){ fxTex=null; }
  buildRoom(); buildProps(); for(const gt of GATES) buildGate(gt); for(const b of BRIDGES) buildBridge(b); buildSaw(); buildCat();
  if(fxTex){ buildLight(); fxDyn=new Dyn(240,false,2); fxAdd=new Dyn(320,true,4); }
  reset(true); size(); hud(); R.msg='title'; titleScene();
  window.addEventListener('resize',size);
  controls();
  R.ready=true;
  let last=null;
  const loop=now=>{ requestAnimationFrame(loop); if(last===null) last=now; const ms=now-last; last=now;
    const vdt=Math.min(0.05,ms/1000), drawNow=paceFrame(ms);
    if(R.paused){ if(!R.pauseDrawn){ R.pauseDrawn=true; draw(0.0001); } return; }
    let dt=vdt; if(R.hitStop>0){ const h=Math.min(R.hitStop,dt); R.hitStop-=h; dt-=h; }
    while(dt>0){ const s=Math.min(dt,1/120); sim(s); dt-=s; }
    vis(vdt); PACE.pend+=vdt;
    if(drawNow&&!covered()){ draw(Math.min(0.1,PACE.pend)); PACE.pend=0; paceDrawn(now); } };
  requestAnimationFrame(loop);
}
const img=new Image(), pimg=new Image(); let n=0; const go=()=>{ if(++n===2) init(img,pimg); };
img.onload=go; pimg.onload=go; img.src=INK.png; pimg.src=PRO.png;
})();
