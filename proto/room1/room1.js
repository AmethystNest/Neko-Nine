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
Geo.prototype.make=function(){
  const g=new T3.BufferGeometry();
  g.setAttribute('position',new T3.BufferAttribute(new Float32Array(this.p),3));
  g.setAttribute('color',new T3.BufferAttribute(new Float32Array(this.c),3));
  g.setAttribute('uv',new T3.BufferAttribute(new Float32Array(this.u),2));
  return g;
};

// ---------------------------------------------------------------- the game
const R={ ready:false, t:0, lives:9, cp:{x:2*TILE+20,z:4*TILE+20}, msg:'title', input:{x:0,z:0,jump:false,hold:false}, jumpBuf:0, coyote:0, camLead:0 };
window.NEKO_ROOM=R;
let doorPiv, cushion, renderer, scene, cam, blit=null, sheetTex, texMat, colMat, edgeMat, propTex, propMat, propMat2, floorMesh, floorMesh2, cutSet=new Set(), floorDirty=true;
// things that stand in Nine's way (x0,x1,z0,z1); low things on the floor are walked over
const SOLIDS=[];
const PS=PRO?PRO.size:[512,512], PR=PRO?PRO.rects:{};
const C=h=>new T3.Color(h);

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
function bridgeAngle(b){ const t=((R.t+b.ph)%BR_CYC+BR_CYC)%BR_CYC, e=k=>k<0.5?2*k*k:1-2*(1-k)*(1-k);
  if(t<BR_STAY) return 0; if(t<BR_STAY+BR_TURN) return Math.PI*e((t-BR_STAY)/BR_TURN);
  if(t<2*BR_STAY+BR_TURN) return Math.PI; return Math.PI+Math.PI*e((t-2*BR_STAY-BR_TURN)/BR_TURN); }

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
  // the glow round each lamp
  const glow=new T3.MeshBasicMaterial({color:C('#ffb25a'),transparent:true,opacity:0.22,blending:T3.AdditiveBlending,depthWrite:false});
  for(const l of LAMPS){ const m=new T3.Mesh(new T3.CylinderGeometry(26,26,1,20),glow); m.rotation.x=Math.PI/2; m.position.set(l[0],l[1]-2,3); scene.add(m); }
  // the moon, behind the bars
  const moon=new T3.Mesh(new T3.CylinderGeometry(7,7,1,16),new T3.MeshBasicMaterial({color:C('#f3ead8')}));
  moon.rotation.x=Math.PI/2; moon.position.set(WIN_X+12,hy1-14,-18); scene.add(moon);
}
function addGeo(g,mat,parent){ const m=new T3.Mesh(g.make(),mat); if(g.e.length) m.add(lines(g.e)); (parent||scene).add(m); return m; }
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

// gates: planks on a pole, rising out of a slot
// gates: your work binders, standing up out of the floor; in the entrance, umbrellas
function buildGate(gt){
  const g=new Geo(PS), len=gt.kind==='row'?3*TILE:gt.z1-gt.z0, um=gt.kind==='under';
  const tx=um?PR.umbrella:PR.binder, edge=[tx[0]+1,tx[1]+60,2,2], top=[tx[0]+2,tx[1]+1,8,8];
  for(let z=0;z<len;z+=TILE){
    const za=z, zb=Math.min(len,z+TILE), side=[tx[0],tx[1],tx[2]*(zb-za)/TILE,tx[3]];
    g.box(-GT/2,0,za,GT/2,um?8:GH,zb,C('#ffffff'),[edge,edge,side,side,um?[tx[0]+6,tx[1]+2,2,2]:top,edge]);
  }
  if(!um) g.box(-GT/2-1,0,-1,GT/2+1,4,len+1,C('#2a2420'),null,true); // the slot's lip
  const m=addGeo(g,propMat); m.position.set(gt.x,0,gt.z0); gt.mesh=m; gt.len=len;
  if(um){ // the folded umbrellas themselves, standing tip-down in the rack (look only, the hit box is the rack's)
    const cols=['#3a4f8f','#b8434a','#d9d2c0','#6b4fa0','#2f6d5a'], u=new Geo();
    let i=0; for(let z=13;z<len-6;z+=26,i++){
      const c=C(cols[i%cols.length]), hgt=GH-12-(i%3)*4, rt=i%2?10:11;
      const cg=new T3.CylinderGeometry(rt-3,rt,hgt-6,8), pos=cg.attributes.position, nor=cg.attributes.normal, n=pos.count, col=new Float32Array(n*3);
      for(let k=0;k<n;k++){ const lx=nor.getX(k), ly=nor.getY(k), lz=nor.getZ(k), f=Math.max(0.45,Math.min(1.15,0.78+0.32*lz-0.18*lx+0.25*ly)), stripe=((k%9)%2)?0.88:1;
        col[k*3]=c.r*f*stripe; col[k*3+1]=c.g*f*stripe; col[k*3+2]=c.b*f*stripe; }
      cg.setAttribute('color',new T3.BufferAttribute(col,3));
      const um1=new T3.Mesh(cg,colMat); um1.position.set(0,6+(hgt-6)/2,z); m.add(um1);
      u.box(-rt*0.62,hgt*0.55,z-rt*0.62,rt*0.62,hgt*0.55+2,z+rt*0.62,C('#e8e2d4'),null,false); // the strap
      u.box(-1.5,hgt,z-1.5,1.5,hgt+8,z+1.5,C('#3a2a1e'),null,false);          // shaft
      u.box(-1.5,hgt+5,z+1.5,1.5,hgt+8,z+7,C('#3a2a1e'),null,false);           // crook
      u.box(-1.5,hgt+1,z+5,1.5,hgt+8,z+8,C('#3a2a1e'),null,false);
    }
    addGeo(u,colMat,m);
  }
}
// bridges: a thick plank that turns over round the middle of the room
// bridges: a page of the desk calendar, as big as the gap, turning over on its rings; the three
// nights you did not come home are crossed out
function buildBridge(b){
  const g=new Geo(PS), x0=b.c0*TILE, x1=(b.c1+1)*TILE, hw=(x1-x0)/2, L=WZ/2;
  const top=hw*2>=190?PR.cal1:PR.cal2, back=PR.calback, paper=C('#ffffff');
  g.quad([-hw,5,L],[hw,5,L],[hw,5,0],[-hw,5,0],paper,top);
  g.quad([-hw,-5,0],[hw,-5,0],[hw,-5,L],[-hw,-5,L],C('#ffffff'),back);
  const ed=[back[0]+20,back[1]+20,4,4];
  g.box(-hw,-5,L-1,hw,5,L,C('#cfc6b6'),ed,false,[1,4,5]);
  g.box(-hw-1,-5,0,-hw,5,L,C('#bdb3a2'),ed,false,[4,5]); g.box(hw,-5,0,hw+1,5,L,C('#bdb3a2'),ed,false,[4,5]);
  const piv=new T3.Mesh(); piv.position.set((x0+x1)/2,-5,WZ/2); scene.add(piv);
  piv.add(new T3.Mesh(g.make(),propMat2));
  // the wire rings along the turning line
  const hg=new Geo(); for(let x=-hw+8;x<hw-4;x+=14) hg.box(x,-7,-4,x+5,7,4,C('#c3c8d2'),null,true);
  addGeo(hg,colMat,piv);
  b.piv=piv;
}
// the saw: steel with teeth and a brass hub, standing up across the floor, cut off at the floor line
// the robot vacuum: a low round body, its top from the props sheet, a light that says what it is
// doing and a side brush that spins; its dock stands against the wall
function buildSaw(){
  const RR=SAW.R, holder=new T3.Mesh(); scene.add(holder);
  const body=new T3.Mesh(new T3.CylinderGeometry(RR,RR,SAW.H-2,28),new T3.MeshBasicMaterial({color:C('#2c2e36')}));
  body.position.y=(SAW.H-2)/2+1; holder.add(body);
  const band=new T3.Mesh(new T3.CylinderGeometry(RR+0.6,RR+0.6,3,28),new T3.MeshBasicMaterial({color:C('#4a4e5c')})); band.position.y=4; holder.add(band);
  const tg=new Geo(PS), V=PR.vac; tg.quad([-RR,SAW.H,RR],[RR,SAW.H,RR],[RR,SAW.H,-RR],[-RR,SAW.H,-RR],C('#ffffff'),[V[0]+1,V[1]+1,V[2]-2,V[3]-2],false);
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
  const bed=new T3.Mesh(new T3.CylinderGeometry(30,32,9,24),new T3.MeshBasicMaterial({color:C('#5a4a78')})); bed.position.set(70,4.5,78); scene.add(bed);
  const bedIn=new T3.Mesh(new T3.CylinderGeometry(21,21,9.6,20),new T3.MeshBasicMaterial({color:C('#7a6aa0')})); bedIn.position.set(70,5,78); scene.add(bedIn);
  for(const [bx,col] of [[150,'#c75a4a'],[178,'#4a7ac7']]){
    const bo=new T3.Mesh(new T3.CylinderGeometry(10,8,6,16),new T3.MeshBasicMaterial({color:C(col)})); bo.position.set(bx,3,44); scene.add(bo);
    const bi=new T3.Mesh(new T3.CylinderGeometry(7,7,6.4,14),new T3.MeshBasicMaterial({color:C(bx===150?'#e8e2d6':'#9cc4e8')})); bi.position.set(bx,3.2,44); scene.add(bi);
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
let cat, catGeo, shadow;
function buildCat(){
  const k=1.3, w=52*k, h=40*k, f=INK.foot*k;
  catGeo=new T3.PlaneGeometry(w,h); catGeo.translate(0,h/2-f,0);
  const mat=new T3.MeshBasicMaterial({map:sheetTex,transparent:true,alphaTest:0.5,depthWrite:true});
  const root=new T3.Mesh(); scene.add(root);
  const spr=new T3.Mesh(catGeo,mat); root.add(spr);
  cat={root,spr};
  shadow=new T3.Mesh(new T3.CylinderGeometry(15,15,0.5,18),new T3.MeshBasicMaterial({color:C('#000000'),transparent:true,opacity:0.38,depthWrite:false}));
  shadow.scale.set(1,1,0.55); scene.add(shadow);
}
function setFrame(name){
  const r=INK.rects[name]||INK.rects.n2_idle; if(cat.frame===name) return; cat.frame=name;
  const u0=r[0]/SHEET[0], u1=(r[0]+r[2])/SHEET[0], v0=1-(r[1]+r[3])/SHEET[1], v1=1-r[1]/SHEET[1];
  const uv=catGeo.attributes.uv; uv.setXY(0,u0,v1); uv.setXY(1,u1,v1); uv.setXY(2,u0,v0); uv.setXY(3,u1,v0); uv.needsUpdate=true;
}

// ---------------------------------------------------------------- little things flying about
const PARTS=[], PKIND={
  dust:{c:'#e2d4b8',g:-60,drag:3,s:6},  chip:{c:'#a06a3e',g:-900,drag:0.5,s:4},
  spark:{c:'#ffd27a',g:-700,drag:0.8,s:2.4}, glow:{c:'#ffe9a8',g:40,drag:2,s:3.4}, puff:{c:'#d9d2ea',g:30,drag:4,s:7}
};
let partGeo, partMat={};
function buildParts(){
  partGeo=new T3.BoxGeometry(1,1,1);
  for(const k in PKIND) partMat[k]=new T3.MeshBasicMaterial({color:C(PKIND[k].c)});
  for(let i=0;i<120;i++){ const m=new T3.Mesh(partGeo,partMat.dust); m.visible=false; scene.add(m); PARTS.push({m,life:0}); }
}
let pNext=0;
function emit(kind,x,y,z,n,sp,up){
  if(!PARTS.length) return;
  const K=PKIND[kind];
  for(let i=0;i<n;i++){
    const p=PARTS[pNext=(pNext+1)%PARTS.length], a=Math.random()*TAU, v=(0.4+Math.random()*0.6)*(sp||80);
    Object.assign(p,{k:K,x,y,z,vx:Math.cos(a)*v,vz:Math.sin(a)*v*0.7,vy:(up||60)*(0.5+Math.random()),life:0.35+Math.random()*0.45,max:0.8,s:K.s*(0.6+Math.random()*0.8)});
    p.m.material=partMat[kind]; p.m.visible=true;
  }
}
function stepParts(dt){
  for(const p of PARTS){ if(p.life<=0) continue; p.life-=dt;
    const dr=Math.exp(-p.k.drag*dt); p.vx*=dr; p.vz*=dr; p.vy=p.vy*dr+p.k.g*dt;
    p.x+=p.vx*dt; p.y+=p.vy*dt; p.z+=p.vz*dt;
    if(p.k!==PKIND.glow&&p.k!==PKIND.puff&&p.y<0.5&&floorAt(p.x,p.z)){ p.y=0.5; p.vy*=-0.3; p.vx*=0.6; p.vz*=0.6; }
  }
}
function drawParts(){
  for(const p of PARTS){ if(p.life<=0){ p.m.visible=false; continue; }
    const k=Math.min(1,p.life/0.3)*p.s; p.m.position.set(p.x,p.y,p.z); p.m.scale.set(k,k,k); p.m.rotation.set(p.x*0.1,p.z*0.1,0); }
}
function shake(a){ R.shake=Math.max(R.shake||0,a); }
function flash(col,ms){ const el=document.getElementById('flash'); if(!el) return; el.style.background=col; el.style.transition='none'; el.style.opacity='0.55';
  requestAnimationFrame(()=>{ el.style.transition='opacity '+(ms||250)+'ms ease-out'; el.style.opacity='0'; }); }
// a sound, quieter the further it is from Nine
function pref(name,alt){ return AU&&AU.fileBuf&&AU.fileBuf[name]?name:alt; }
function snd(name,vol,x){ if(!AU||!AU.ready) return; let v=vol||1; if(x!==undefined){ v*=Math.max(0,1-Math.abs(x-N.x)/700); if(v<0.05) return; } AU.play(name,v); }

// ---------------------------------------------------------------- state
const N={};
function reset(full){
  if(full){ R.lives=P.LIVES; R.cp={x:2*TILE+20,z:4*TILE+20}; R.t=0; }
  Object.assign(N,{x:R.cp.x,z:R.cp.z,y:0,vx:0,vz:0,vy:0,ground:true,dir:0,walk:0,land:0,dead:0,blink:2,clear:false,idle:0,fade:0});
  R.clearT=0; R.shake=0;
  for(const b of BRIDGES) b.last=bridgeSide(b);
  cutSet.clear(); floorDirty=true;
  for(const gt of GATES){ gt.st='down'; gt.k=0; gt.zr=gt.z0; }
  Object.assign(SAW,{x:SAW.x0,z:SAW.z0,st:'idle',sink:0,up:0,spin:0,lastCut:'',head:Math.PI/2,stopT:0});
  R.camX=Math.max(330,Math.min(WX-330,N.x+20)); R.camLead=0; R.coyote=0;
}
function toast(s){ P.toast(s); }
function hud(lost){ P.updateLifeUI(R.lives,lost); }
// a miss costs a life at once, as in the flat game: the cat at the end of the row goes, and Nine
// says one line over the darkened screen (none when it was the last one: the game over says it)
function die(why){
  if(N.dead) return; N.dead=0.0001; N.why=why;
  R.lives=Math.max(0,R.lives-1); hud(true);
  if(R.lives>0) P.showQuote(P.deathQuote(R.lives,why==='saw'?'robo':why==='fall'?'pit':null));
  if(why==='fall'){ snd('death',0.8); return; }
  snd('death'); shake(7); flash('#fff4e0',200); emit('puff',N.x,N.y+18,N.z,10,90,70);
}
const RESPAWN_WAIT=1.05;
function gameOver(){
  R.msg='over';
  if(AU&&AU.ready){ AU.play('gameover'); if(AU.stopMusic) AU.stopMusic(2.5); }
  P.showGameOver('STAGE 1'+(R.cp.x>=CP_X?' の道しるべから':' から'),()=>{
    R.lives=P.LIVES; reset(false); hud();
    R.msg='story'; P.showStory([],P.STAGE1,startPlay);
  },name=>snd(name));
}
function gateBox(gt){ return {x0:gt.x-GT/2, x1:gt.x+GT/2, z0:gt.zr, z1:gt.zr+gt.len, h:GH*gt.k}; }
function hitsGate(x,z,y){
  for(const gt of GATES){ if(gt.k<=0.02) continue; const b=gateBox(gt);
    if(x+CR>b.x0&&x-CR<b.x1&&z+CR>b.z0&&z-CR<b.z1&&y<b.h) return gt; }
  return null;
}

function sim(dt){
  R.t+=dt;
  stepParts(dt); R.shake=(R.shake||0)*Math.pow(0.004,dt);
  if(R.msg) return;
  if(N.clear){
    // through the door: it swings open, Nine walks into the light
    const t0=R.clearT; R.clearT+=dt; const t=R.clearT;
    if(t0<0.45&&t>=0.45) snd('goal');
    if(t0<1.0&&t>=1.0){ snd('meow',0.7); flash('#bccbe8',600); }
    if(t>0.35){ N.dir=6; N.vz=-60; N.z+=N.vz*dt; N.walk+=60*dt; N.fade=Math.min(1,(t-0.35)/0.8); }
    // as in the flat game the door leads straight on to the next stage's story; the prototype ends there
    if(t0<1.7&&t>=1.7){ R.msg='story'; P.setHud(false); P.showStory(P.STAGE2.story,P.STAGE2,toTitle); }
    return;
  }
  if(N.dead){
    N.dead+=dt;
    if(N.why==='fall'){ N.vy-=GRAV*dt; N.y+=N.vy*dt; }
    if(R.lives<=0){ if(N.dead>0.9&&R.msg!=='over') gameOver(); return; }
    if(N.dead>RESPAWN_WAIT){ P.hideQuote(); reset(false); snd('meow',0.45); emit('glow',N.x,14,N.z,10,60,50); }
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
  if(R.jumpBuf>0&&(N.ground||(R.coyote>0&&N.vy<=0&&N.y>-6))){ N.vy=JUMP; N.y=Math.max(N.y,0); N.ground=false; R.jumpBuf=0; R.coyote=0; N.cut=false; snd('jump'); emit('dust',N.x,1,N.z,3,40,20); }
  // letting go of JUMP early makes a lower hop
  if(!N.ground&&!N.cut&&N.vy>0&&!R.input.hold){ N.vy*=CUTK; N.cut=true; }
  // move, x then z, stopped by walls and upright gates; once below the floor the cat stays in its hole
  const below=N.y<-4;
  let nx=N.x+N.vx*dt; nx=Math.max(CR+2,Math.min(WX-CR-2,nx));
  if(hitsGate(nx,N.z,N.y)||hitsProp(nx,N.z)) { nx=N.x; N.vx=0; }
  if(below&&Math.floor(nx/TILE)!==Math.floor(N.x/TILE)&&floorAt(nx,N.z)) nx=N.x;
  N.x=nx;
  let nz=N.z+N.vz*dt; nz=Math.max(CR+2,Math.min(WZ-CR-2,nz));
  if(hitsGate(N.x,nz,N.y)||hitsProp(N.x,nz)) { nz=N.z; N.vz=0; }
  if(below&&Math.floor(nz/TILE)!==Math.floor(N.z/TILE)&&floorAt(N.x,nz)) nz=N.z;
  N.z=nz;
  // up and down
  const onFloor=floorAt(N.x,N.z);
  if(N.ground&&!onFloor){ N.ground=false; N.vy=0; }
  if(!N.ground){
    N.vy-=GRAV*(N.vy<0?FALLK:1)*dt; const py=N.y; N.y+=N.vy*dt;
    if(N.vy<=0&&py>=0&&N.y<=0&&onFloor){ N.y=0; N.vy=0; N.ground=true; N.land=0.1; snd('land',0.7); emit('dust',N.x,1,N.z,5,60,25); }
    if(N.y<-30){ die('fall'); }
  }
  N.land=Math.max(0,N.land-dt);
  // the camera looks a little ahead of where Nine is walking
  R.camLead+=(Math.max(-70,Math.min(70,N.vx*0.4))-R.camLead)*(1-Math.exp(-2.5*dt));
  R.camX+=(Math.max(330,Math.min(WX-330,N.x+20+R.camLead))-R.camX)*(1-Math.exp(-7*dt));
  N.walk+=Math.hypot(N.vx,N.vz)*dt;
  N.idle=(N.ground&&Math.hypot(N.vx,N.vz)<10&&!R.input.x&&!R.input.z)?N.idle+dt:0;
  // the bridges creak as they turn, when they are near
  for(const b of BRIDGES){ const s=bridgeSide(b); if(s===-1&&b.last!==-1) snd('slide',0.55,(b.c0+b.c1+1)*TILE/2); b.last=s; }
  // checkpoint
  if(N.x>CP_X&&R.cp.x<CP_X){ R.cp={x:CP_X,z:N.z}; toast('ここからまた歩ける'); snd('checkpoint'); emit('glow',CP_X,10,30,14,70,60); }
  // gates
  for(const gt of GATES){
    if(gt.st==='down'){
      let go=false;
      if(gt.kind==='near'&&N.x>gt.trig) go=true;
      if(gt.kind==='row'&&N.x>gt.trig){ go=true; const rc=Math.floor(N.z/TILE); gt.zr=Math.max(0,Math.min(WZ-gt.len,(rc-1)*TILE)); }
      if(gt.kind==='under'&&((N.ground&&Math.abs(N.x-gt.x)<GT/2+CR)||N.x>gt.x+60)) go=true;
      if(go){ gt.st='up'; snd(gt.kind==='under'?pref('umbrella','shutter'):'shutter',0.9,gt.x); shake(gt.kind==='under'?5:2.5);
        for(let z=gt.zr+10;z<gt.zr+gt.len;z+=24){ emit('dust',gt.x-GT/2-4,2,z,2,110,80); emit('dust',gt.x+GT/2+4,2,z,2,110,80); } }
    }
    if(gt.st==='up'&&gt.k<1){
      gt.k=Math.min(1,gt.k+dt/G_RISE);
      const b=gateBox(gt);
      if(N.x+CR>b.x0&&N.x-CR<b.x1&&N.z+CR>b.z0&&N.z-CR<b.z1&&N.y<b.h){ die('gate'); N.vy=260; }
    }
  }
  // saw
  // the robot vacuum: its timer wakes it as Nine goes by; it backs off the dock and comes after Nine
  if(SAW.st==='idle'&&N.x>SAW.wake){ SAW.st='rise'; snd(pref('notify','warn')); shake(3); emit('glow',SAW.x,14,SAW.z,8,50,40); }
  if(SAW.st==='rise'){ SAW.up=Math.min(1,SAW.up+dt/0.35); SAW.z+=60*dt; if(SAW.up>=1){ SAW.st='run'; snd(pref('hydraulic','wallmove'),0.5); } }
  if(SAW.st==='run'){
    const ox=SAW.x, oz=SAW.z;
    const ax=N.x-SAW.x, az=N.z-SAW.z, al=Math.hypot(ax,az)||1;
    SAW.x+=Math.max(SAW.vxMin,ax/al*SAW.sp)*dt; SAW.z+=Math.sign(az)*Math.min(Math.abs(az),Math.abs(az/al*SAW.sp)*dt);
    SAW.head=Math.atan2(SAW.x-ox,SAW.z-oz);
    if(Math.random()<dt*14) emit('dust',SAW.x-SAW.R*0.8,2,SAW.z,1,30,20);
    // its battery runs out here, and it blinks red where it stands
    if(SAW.x>=SAW.stop){ SAW.st='stop'; SAW.stopT=0; snd(pref('alarm','warn'),0.7,SAW.x); emit('puff',SAW.x,10,SAW.z,6,40,30); }
  }
  if(SAW.st==='stop') SAW.stopT+=dt;
  if(SAW.st==='run'||SAW.st==='rise') SAW.spin+=dt*18;
  if(SAW.st==='run'&&Math.hypot(N.x-SAW.x,N.z-SAW.z)<SAW.R+CR-3&&N.y<SAW.H+2){ die('saw'); N.vy=300; }
  // door
  if(Math.abs(N.x-DOOR_X)<DOOR_W/2-6&&N.z<CR+14&&N.ground){ N.clear=true; R.clearT=0; N.vx=N.vz=0; snd('door'); }
}

// ---------------------------------------------------------------- drawing
function draw(){
  if(floorDirty) buildFloor();
  for(const b of BRIDGES) b.piv.rotation.x=-bridgeAngle(b); // lifts up like a page
  for(const gt of GATES){ gt.mesh.position.z=gt.zr; gt.mesh.scale.y=Math.max(0.001,gt.k); gt.mesh.visible=gt.k>0.01; }
  // saw: up on its edge, facing the way it runs; drawn whole, half of it hidden by a floor-coloured skirt
  const s=SAW; s.holder.position.set(s.x,0,s.z); s.holder.rotation.y=s.head-Math.PI/2; s.blade.rotation.y=-s.spin;
  s.led.material.color.set(s.st==='idle'?'#2f5a3c':s.st==='stop'?(Math.floor(s.stopT*3)%2?'#ff4a3a':'#5a1a14'):'#5ab4ff');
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
  cat.spr.rotation.x=-R.camTilt;
  cat.spr.rotation.z=dead&&N.why!=='fall'?Math.min(1,N.dead*4)*1.2:0;
  cat.root.visible=!(dead&&N.why!=='fall'&&N.dead>0.75&&Math.floor(N.dead*12)%2)&&N.fade<0.98;
  const fk=1-N.fade*0.5; cat.spr.scale.set(fk,fk,fk);
  doorPiv.rotation.y=-Math.min(1,R.clearT/0.45)*1.5;
  cushion.material.color.set(R.cp.x>=CP_X?(Math.floor(R.t*2)%2?'#6f93d8':'#7fa3e8'):'#3b5486');
  drawParts();
  const fl=floorAt(N.x,N.z)&&N.y>=-2;
  shadow.visible=fl; shadow.position.set(N.x,0.6,N.z+2); const sk=Math.max(0.4,1-Math.max(0,N.y)/120); shadow.scale.set(sk,1,0.55*sk);
  // camera: follows along the hall, the whole depth of the room in view
  const sh=R.shake||0, ox=(Math.random()-0.5)*sh, oy=(Math.random()-0.5)*sh;
  cam.position.set(R.camX+ox,R.camH+oy,R.camD); cam.lookAt(R.camX+ox,26+oy,WZ*0.46);
  renderer.render(scene,cam);
  if(blit){ const cv=document.getElementById('view'); const c2=cv.getContext&&cv.getContext('2d'); if(c2) blit(c2,cv.width,cv.height); }
}

function size(){
  const W=window.innerWidth||844, H=window.innerHeight||390, dpr=Math.min(2,window.devicePixelRatio||1);
  if(!blit) renderer.setPixelRatio(dpr);
  renderer.setSize(W,H,false);
  cam.aspect=W/H;
  // keep the whole floor in view: narrower screens step back
  const back=Math.max(1,1.9/cam.aspect);
  R.camH=470*back; R.camD=WZ+430*back; R.camTilt=Math.atan2(R.camH-26,R.camD-WZ*0.46);
  cam.updateProjectionMatrix();
}

function toTitle(){
  R.msg='title'; P.setHud(false); reset(true); hud();
  const el=document.getElementById('titleScreen'); if(el){ el.classList.remove('hide'); }
}
function startPlay(){
  R.msg=null; P.setHud(true); hud();
  if(AU&&AU.ready) AU.music('hall');
  if(!R.hinted){ R.hinted=true; setTimeout(()=>toast(document.body.classList.contains('touch')?'左側で歩く　右側で跳ぶ':'矢印で歩く　スペースで跳ぶ'),600); }
}
// from the title: the prologue, then the stage's own story and its card, then play (js/main.js)
R.start=function(){
  if(R.msg!=='title') return;
  if(AU){ if(!AU.ctx) AU.init(); AU.unlock(); AU.play('start'); }
  const el=document.getElementById('titleScreen'); if(el) el.classList.add('hide');
  reset(true); hud(); R.msg='story';
  P.instant=true;
  P.showStory(P.PROLOGUE,null,()=>P.showStory(P.STAGE1.story,P.STAGE1,startPlay));
};
R.parts=PARTS; R.sim=sim; R.draw=()=>draw(); R.info=()=>({r:renderer.info, scene}); R.rebuild=()=>{ floorDirty=true; const t0=performance.now(); buildFloor(); return t0; }; R.N=N; R.SAW=SAW; R.GATES=GATES; R.BRIDGES=BRIDGES; R.floorAt=floorAt; R.reset=reset;

// ---------------------------------------------------------------- controls
function controls(){
  const keys={};
  const upd=()=>{ R.input.x=(keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyA?1:0); R.input.z=(keys.ArrowDown||keys.KeyS?1:0)-(keys.ArrowUp||keys.KeyW?1:0); };
  window.addEventListener('keydown',e=>{ if(e.repeat) return; keys[e.code]=true;
    if(e.code==='Space'||e.code==='KeyZ'||e.code==='KeyJ'||e.code==='Enter'){ e.preventDefault();
      if(R.msg==='title') R.start(); else if(R.msg==='story') P.skipStory(); else if(!R.msg&&e.code!=='Enter'){ R.input.jump=true; R.input.hold=true; } }
    upd(); });
  window.addEventListener('keyup',e=>{ keys[e.code]=false; if(e.code==='Space'||e.code==='KeyZ'||e.code==='KeyJ') R.input.hold=!!(keys.Space||keys.KeyZ||keys.KeyJ); upd(); });
  const ts=document.getElementById('titleScreen'); if(ts) ts.addEventListener('click',()=>R.start());
  P.wire(n=>snd(n));
  // touch: a stick wherever the left half is pressed, JUMP on the right
  const base=document.getElementById('stickBase'), knob=document.getElementById('stickKnob'), jb=document.getElementById('jump');
  let sid=null, sx=0, sy=0; const jids=new Set();
  const show=(on,x,y)=>{ base.style.display=knob.style.display=on?'block':'none'; if(on){ base.style.left=sx+'px'; base.style.top=sy+'px'; knob.style.left=x+'px'; knob.style.top=y+'px'; } };
  window.addEventListener('touchstart',e=>{ document.body.classList.add('touch');
    for(const t of e.changedTouches){
      if(R.msg){ continue; }
      // anywhere on the right reads as JUMP, not only the button
      if(t.target===jb||t.clientX>=window.innerWidth*0.6){ jids.add(t.identifier); R.input.jump=true; R.input.hold=true; jb.style.background='rgba(243,234,216,.35)'; continue; }
      if(sid===null){ sid=t.identifier; sx=t.clientX; sy=t.clientY; show(true,sx,sy); }
    }
    if(!R.msg&&e.cancelable) e.preventDefault();
  },{passive:false});
  window.addEventListener('touchmove',e=>{ for(const t of e.changedTouches) if(t.identifier===sid){
      let dx=t.clientX-sx, dy=t.clientY-sy; let l=Math.hypot(dx,dy); const M=44, DZ=7;
      // past the rim the stick's middle follows the finger, so turning back needs no long slide
      if(l>M*1.35){ const k=(l-M*1.35)/l; sx+=dx*k; sy+=dy*k; dx=t.clientX-sx; dy=t.clientY-sy; l=Math.hypot(dx,dy); }
      if(l>M){ dx*=M/l; dy*=M/l; l=M; }
      // a round dead zone, then full speed a little before the rim
      const m=l<DZ?0:Math.min(1,(l-DZ)/(M*0.8-DZ));
      R.input.x=l>0?dx/l*m:0; R.input.z=l>0?dy/l*m:0; show(true,sx+dx,sy+dy); }
    if(e.cancelable) e.preventDefault(); },{passive:false});
  const end=e=>{ for(const t of e.changedTouches){ if(t.identifier===sid){ sid=null; R.input.x=R.input.z=0; show(false); }
      if(jids.delete(t.identifier)&&!jids.size){ R.input.hold=false; jb.style.background=''; } } };
  window.addEventListener('touchend',end); window.addEventListener('touchcancel',end);
  document.addEventListener('gesturestart',e=>e.preventDefault());
}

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
  buildRoom(); buildProps(); for(const gt of GATES) buildGate(gt); for(const b of BRIDGES) buildBridge(b); buildSaw(); buildCat(); buildParts();
  reset(true); size(); hud(); R.msg='title';
  window.addEventListener('resize',size);
  controls();
  R.ready=true;
  let last=null;
  const loop=now=>{ requestAnimationFrame(loop); if(last===null) last=now; let dt=Math.min(0.05,(now-last)/1000); last=now;
    while(dt>0){ const s=Math.min(dt,1/120); sim(s); dt-=s; } draw(); };
  requestAnimationFrame(loop);
}
const img=new Image(), pimg=new Image(); let n=0; const go=()=>{ if(++n===2) init(img,pimg); };
img.onload=go; pimg.onload=go; img.src=INK.png; pimg.src=PRO.png;
})();
