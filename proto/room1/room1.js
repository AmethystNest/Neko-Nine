// nekoNine prototype: Another Side stage 1 as a room seen from above.
// Nine walks freely in eight directions across the hallway floor and jumps with JUMP. The same
// dangers as stage 1, laid out for a floor you can walk round: a gate that rises out of a slot,
// bridges that turn over a gap, a saw blade that comes after you and cuts the floor, and the door
// at the far end. A separate page: nothing of the real game is changed or loaded except the three.js
// subset and stage 1's Ink Studio sheet. The subset has no lights, so the light is worked out per
// corner and kept as the shapes' colours.
(function(){
'use strict';
const T3=window.THREE, INK=window.NEKO_INK_STAGE1, AU=window.NEKO_AUDIO;
// the game's recorded sounds sit two folders up from this page
if(window.NEKO_SE_BASE&&window.fetch){ const f0=window.fetch.bind(window); window.fetch=(u,o)=>f0(typeof u==='string'&&u.indexOf('./audio/se/')===0?window.NEKO_SE_BASE+u.slice(11):u,o); }
const TILE=40, COLS=46, ROWS=8, WX=COLS*TILE, WZ=ROWS*TILE, TAU=Math.PI*2;
const SPEED=190, ACC=1260, FRIC=1380, AIRK=0.55, JUMP=340, GRAV=1300, CR=12;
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
const GT=14, GH=64, G_RISE=0.12;
const SAW={x0:19*TILE, wake:21*TILE, stop:28*TILE+20, vx:150, vz:90, R:31};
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
function Geo(){ this.p=[]; this.c=[]; this.u=[]; this.e=[]; }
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
    if(U) this.u.push(U[t][0]/SHEET[0],1-U[t][1]/SHEET[1]); else this.u.push(0,0);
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
const R={ ready:false, t:0, lives:9, cp:{x:2*TILE+20,z:4*TILE+20}, msg:'title', input:{x:0,z:0,jump:false}, jumpBuf:0 };
window.NEKO_ROOM=R;
let doorPiv, cushion, renderer, scene, cam, blit=null, sheetTex, texMat, colMat, edgeMat, floorMesh, cutSet=new Set(), floorDirty=true;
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
function buildRoom(){
  const g=new Geo(), p=new Geo(), I=INK.rects;
  // back wall: a base strip, wood panels, plaster with the window's hole, a rail, the cornice
  const baseC=C('#4a2e1a'), panC=C('#8a5a36'), railC=C('#6a4429');
  for(let x=-80;x<WX+80;x+=64) g.quad([x,0,0.5],[x+64,0,0.5],[x+64,12,0.5],[x,12,0.5],C('#ffffff'),I.base);
  for(let x=-80;x<WX+80;x+=40) p.quad([x,12,0.4],[x+40,12,0.4],[x+40,70,0.4],[x,70,0.4],C(hsh(x)>0.5?'#7d5434':'#76502f'));
  for(let x=-80;x<WX+80;x+=88) p.box(x-5,12,0,x+5,70,4,C('#5e3b22'),null,true);
  p.box(-80,68,0,WX+80,76,7,railC,null,true);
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
    g.quad([x,ya,0],[x+96,ya,0],[x+96,yb,0],[x,yb,0],C('#ffffff').lerp(C('#5a5070'),(ya-76)/(WALLH-76)*0.65),u);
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
  // the door at the far end, with light under it
  const dx=DOOR_X;
  p.quad([dx-DOOR_W/2,0,0.3],[dx+DOOR_W/2,0,0.3],[dx+DOOR_W/2,DOOR_H,0.3],[dx-DOOR_W/2,DOOR_H,0.3],C('#ffe2a6'),null,false);
  p.box(dx-DOOR_W/2-8,0,0,dx-DOOR_W/2,DOOR_H+6,8,C('#4a2e1a'),null,true); p.box(dx+DOOR_W/2,0,0,dx+DOOR_W/2+8,DOOR_H+6,8,C('#4a2e1a'),null,true);
  p.box(dx-DOOR_W/2-8,DOOR_H,0,dx+DOOR_W/2+8,DOOR_H+8,8,C('#4a2e1a'),null,true);
  p.quad([dx-DOOR_W/2+3,0.6,6],[dx+DOOR_W/2-3,0.6,6],[dx+DOOR_W/2-3,0.6,-1],[dx-DOOR_W/2+3,0.6,-1],C('#ffd98a'),null,false);
  addGeo(g,texMat); addGeo(p,colMat);
  const d=new Geo(), W2=DOOR_W;
  d.box(0,0,0,W2,DOOR_H,4,C('#8a5832'),null,true);
  d.box(8,DOOR_H*0.56,4,W2-8,DOOR_H*0.9,5.4,C('#9a6638'),null,true);
  d.box(8,DOOR_H*0.12,4,W2-8,DOOR_H*0.48,5.4,C('#9a6638'),null,true);
  d.box(W2-12,DOOR_H*0.47,4,W2-7,DOOR_H*0.52,8,C('#d0a54a'),null,true);
  doorPiv=new T3.Mesh(); doorPiv.position.set(dx-DOOR_W/2,0,0.5); scene.add(doorPiv); addGeo(d,colMat,doorPiv);
  // the cushion where Nine starts again after the saw's corridor
  cushion=new T3.Mesh(new T3.CylinderGeometry(17,19,7,22),new T3.MeshBasicMaterial({color:C('#3b5486')}));
  cushion.position.set(CP_X,3.5,30); scene.add(cushion);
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
  if(floorMesh){ scene.remove(floorMesh); floorMesh.geometry.dispose(); floorMesh.children.forEach(c=>c.geometry.dispose()); }
  const g=new Geo(), I=INK.rects, white=C('#ffffff'), drop=C('#3a2616'), FD=24, DD=150;
  for(let c=0;c<COLS;c++) for(let r=0;r<ROWS;r++){
    if(!solid(c,r)) continue;
    const x0=c*TILE, x1=x0+TILE, z0=r*TILE, z1=z0+TILE;
    const bu=[I.boards[0]+(c%4)*40,I.boards[1],40,40];
    g.quad([x0,0,z1],[x1,0,z1],[x1,0,z0],[x0,0,z0],white.clone().multiplyScalar(0.92+hsh(c*9+r)*0.12),bu);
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
      if(zb>za) g.quad([gt.x-GT/2-1,0.3,zb],[gt.x+GT/2+1,0.3,zb],[gt.x+GT/2+1,0.3,za],[gt.x-GT/2-1,0.3,za],C('#1a110a'),null,false);
    }
  }
  floorMesh=addGeo(g,texMat); floorDirty=false;
}

// gates: planks on a pole, rising out of a slot
function buildGate(gt){
  const g=new Geo(), I=INK.rects, len=gt.kind==='row'?3*TILE:gt.z1-gt.z0;
  const gu=I.gate, side=[gu[0],gu[1],gu[2],gu[3]], top=C('#7a4c2b');
  for(let z=0;z<len;z+=TILE){
    const za=z, zb=Math.min(len,z+TILE);
    g.box(-GT/2,0,za,GT/2,GH,zb,C('#ffffff'),[[I.plank[0],I.plank[1],40,20],[I.plank[0],I.plank[1],40,20],side,side,[I.plank[0],I.plank[1]+20,14,40],side]);
  }
  for(let z=0;z<=len;z+=TILE) g.box(-GT/2-2,0,Math.min(len,z)-3,GT/2+2,GH+6,Math.min(len,z)+3,top,null,true);
  const m=addGeo(g,texMat); m.position.set(gt.x,0,gt.z0); gt.mesh=m; gt.len=len;
}
// bridges: a thick plank that turns over round the middle of the room
function buildBridge(b){
  const g=new Geo(), I=INK.rects, x0=b.c0*TILE, x1=(b.c1+1)*TILE, pu=[I.plank[0],I.plank[1],128,64];
  for(let x=x0;x<x1;x+=TILE) for(let z=0;z<WZ/2;z+=TILE*2){
    g.quad([x-(x0+x1)/2,5,z+TILE*2],[x+TILE-(x0+x1)/2,5,z+TILE*2],[x+TILE-(x0+x1)/2,5,z],[x-(x0+x1)/2,5,z],C('#ffffff'),[pu[0]+(x/TILE%3)*40,pu[1],40,64]);
    g.quad([x-(x0+x1)/2,-5,z],[x+TILE-(x0+x1)/2,-5,z],[x+TILE-(x0+x1)/2,-5,z+TILE*2],[x-(x0+x1)/2,-5,z+TILE*2],C('#d8c0a0'),[pu[0]+(x/TILE%3)*40,pu[1],40,64]);
  }
  const hw=(x1-x0)/2;
  g.box(-hw,-5,WZ/2-6,hw,5,WZ/2,C('#5e3b22'),null,false,[1,4,5]);
  g.box(-hw,-5,0,hw,5,4,C('#5e3b22'),null,false,[4,5]);
  g.box(-hw-4,-5,0,-hw,5,WZ/2,C('#4a2c18'),null,false); g.box(hw,-5,0,hw+4,5,WZ/2,C('#4a2c18'),null,false);
  // iron hinges at the turning line
  const piv=new T3.Mesh(); piv.position.set((x0+x1)/2,-5,WZ/2); scene.add(piv);
  const m=new T3.Mesh(g.make(),new T3.MeshBasicMaterial({map:sheetTex,vertexColors:true,side:2})); m.position.set(0,0,0); piv.add(m);
  const hg=new Geo(); for(let x=x0;x<x1;x+=TILE) hg.box(x-(x0+x1)/2+16,-6,-3,x-(x0+x1)/2+24,6,3,C('#3b3f48'),null,true);
  addGeo(hg,colMat,piv);
  b.piv=piv;
}
// the saw: steel with teeth and a brass hub, standing up across the floor, cut off at the floor line
function buildSaw(){
  const g=new Geo(), RR=SAW.R, n=20;
  const pts=[]; for(let t=0;t<n;t++){ const a0=t/n*TAU, a1=(t+0.55)/n*TAU; pts.push([Math.cos(a0)*(RR-5),Math.sin(a0)*(RR-5)],[Math.cos(a1)*RR,Math.sin(a1)*RR]); }
  const steel=C('#c6ccd6'), inner=C('#939ba7'), hub=C('#c79a3e');
  const disc=(P,z,col)=>{ for(let k=0;k<P.length;k++){ const a=P[k], b=P[(k+1)%P.length]; g.quad([0,0,z],[a[0],a[1],z],[b[0],b[1],z],[0,0,z],col,null,false); } };
  const circ=(r,m)=>{ const o=[]; for(let k=0;k<m;k++){ const a=k/m*TAU; o.push([Math.cos(a)*r,Math.sin(a)*r]); } return o; };
  disc(pts,2,steel); disc(pts.slice().reverse(),-2,steel.clone().multiplyScalar(0.8));
  disc(circ(19,24),2.4,inner); disc(circ(19,24).reverse(),-2.4,inner.clone().multiplyScalar(0.8));
  disc(circ(6,12),4,hub); disc(circ(6,12).reverse(),-4,hub);
  for(let k=0;k<pts.length;k++){ const a=pts[k], b=pts[(k+1)%pts.length]; g.quad([a[0],a[1],2],[a[0],a[1],-2],[b[0],b[1],-2],[b[0],b[1],2],C('#8c939e'),null,false); }
  const holder=new T3.Mesh(); scene.add(holder);
  const blade=addGeo(g,colMat,holder); // the blade turns; the holder faces the way it goes
  // a slot of floor light where it comes up, and a mask so the lower half stays under the floor
  SAW.holder=holder; SAW.blade=blade;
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
function snd(name,vol,x){ if(!AU||!AU.ready) return; let v=vol||1; if(x!==undefined){ v*=Math.max(0,1-Math.abs(x-N.x)/700); if(v<0.05) return; } AU.play(name,v); }

// ---------------------------------------------------------------- state
const N={};
function reset(full){
  if(full){ R.lives=9; R.cp={x:2*TILE+20,z:4*TILE+20}; R.t=0; }
  Object.assign(N,{x:R.cp.x,z:R.cp.z,y:0,vx:0,vz:0,vy:0,ground:true,dir:0,walk:0,land:0,dead:0,blink:2,clear:false,idle:0,fade:0});
  R.clearT=0; R.shake=0;
  for(const b of BRIDGES) b.last=bridgeSide(b);
  cutSet.clear(); floorDirty=true;
  for(const gt of GATES){ gt.st='down'; gt.k=0; gt.zr=gt.z0; }
  Object.assign(SAW,{x:SAW.x0,z:WZ/2,st:'idle',sink:0,up:0,spin:0,lastCut:''});
  R.camX=N.x;
}
function toast(s,t){ const el=document.getElementById('toast'); if(!el) return; el.textContent=s; el.classList.remove('off'); clearTimeout(toast.t); toast.t=setTimeout(()=>el.classList.add('off'),t||1400); }
function hud(){ const el=document.getElementById('lives'); if(el) el.textContent=String(R.lives); }
function die(why){
  if(N.dead) return; N.dead=0.0001; N.why=why;
  if(why==='fall'){ snd('death',0.8); return; }
  snd('death'); shake(7); flash('#fff4e0',200); emit('puff',N.x,N.y+18,N.z,10,90,70);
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
    if(t0<1.0&&t>=1.0){ snd('meow',0.7); flash('#ffe2a6',600); }
    if(t>0.35){ N.dir=6; N.vz=-60; N.z+=N.vz*dt; N.walk+=60*dt; N.fade=Math.min(1,(t-0.35)/0.8); }
    if(t0<1.6&&t>=1.6) showMsg('clear');
    return;
  }
  if(N.dead){
    N.dead+=dt;
    if(N.why==='fall'){ N.vy-=GRAV*dt; N.y+=N.vy*dt; }
    if(N.dead>1.0){
      R.lives--; hud();
      if(R.lives<=0){ toast('おしまい　はじめから',1800); snd('gameover'); reset(true); hud(); }
      else { toast('あと '+R.lives,1100); reset(false); }
      emit('glow',N.x,14,N.z,10,60,50);
    }
    return;
  }
  // input
  let ix=R.input.x, iz=R.input.z; const il=Math.hypot(ix,iz); if(il>1){ ix/=il; iz/=il; }
  const tx=ix*SPEED, tz=iz*SPEED, ak=(N.ground?1:AIRK)*dt;
  const app=(v,t)=>{ const a=(t!==0?ACC:FRIC)*ak; return v<t?Math.min(t,v+a):Math.max(t,v-a); };
  N.vx=app(N.vx,tx); N.vz=app(N.vz,tz);
  if(il>0.2) N.dir=((Math.round(Math.atan2(iz,ix)/(Math.PI/4))%8)+8)%8;
  if(R.input.jump){ R.jumpBuf=0.12; R.input.jump=false; }
  R.jumpBuf=Math.max(0,R.jumpBuf-dt);
  if(R.jumpBuf>0&&N.ground){ N.vy=JUMP; N.ground=false; R.jumpBuf=0; snd('jump'); emit('dust',N.x,1,N.z,3,40,20); }
  // move, x then z, stopped by walls and upright gates; once below the floor the cat stays in its hole
  const below=N.y<-4;
  let nx=N.x+N.vx*dt; nx=Math.max(CR+2,Math.min(WX-CR-2,nx));
  if(hitsGate(nx,N.z,N.y)) { nx=N.x; N.vx=0; }
  if(below&&Math.floor(nx/TILE)!==Math.floor(N.x/TILE)&&floorAt(nx,N.z)) nx=N.x;
  N.x=nx;
  let nz=N.z+N.vz*dt; nz=Math.max(CR+2,Math.min(WZ-CR-2,nz));
  if(hitsGate(N.x,nz,N.y)) { nz=N.z; N.vz=0; }
  if(below&&Math.floor(nz/TILE)!==Math.floor(N.z/TILE)&&floorAt(N.x,nz)) nz=N.z;
  N.z=nz;
  // up and down
  const onFloor=floorAt(N.x,N.z);
  if(N.ground&&!onFloor){ N.ground=false; N.vy=0; }
  if(!N.ground){
    N.vy-=GRAV*dt; const py=N.y; N.y+=N.vy*dt;
    if(N.vy<=0&&py>=0&&N.y<=0&&onFloor){ N.y=0; N.vy=0; N.ground=true; N.land=0.1; snd('land',0.7); emit('dust',N.x,1,N.z,5,60,25); }
    if(N.y<-30){ die('fall'); }
  }
  N.land=Math.max(0,N.land-dt);
  N.walk+=Math.hypot(N.vx,N.vz)*dt;
  N.idle=(N.ground&&Math.hypot(N.vx,N.vz)<10&&!R.input.x&&!R.input.z)?N.idle+dt:0;
  // the bridges creak as they turn, when they are near
  for(const b of BRIDGES){ const s=bridgeSide(b); if(s===-1&&b.last!==-1) snd('slide',0.55,(b.c0+b.c1+1)*TILE/2); b.last=s; }
  // checkpoint
  if(N.x>CP_X&&R.cp.x<CP_X){ R.cp={x:CP_X,z:N.z}; toast('ここから'); snd('checkpoint'); emit('glow',CP_X,10,30,14,70,60); }
  // gates
  for(const gt of GATES){
    if(gt.st==='down'){
      let go=false;
      if(gt.kind==='near'&&N.x>gt.trig) go=true;
      if(gt.kind==='row'&&N.x>gt.trig){ go=true; const rc=Math.floor(N.z/TILE); gt.zr=Math.max(0,Math.min(WZ-gt.len,(rc-1)*TILE)); }
      if(gt.kind==='under'&&((N.ground&&Math.abs(N.x-gt.x)<GT/2+CR)||N.x>gt.x+60)) go=true;
      if(go){ gt.st='up'; snd('shutter',0.9,gt.x); shake(gt.kind==='under'?5:2.5);
        for(let z=gt.zr+10;z<gt.zr+gt.len;z+=24){ emit('dust',gt.x-GT/2-4,2,z,2,110,80); emit('dust',gt.x+GT/2+4,2,z,2,110,80); } }
    }
    if(gt.st==='up'&&gt.k<1){
      gt.k=Math.min(1,gt.k+dt/G_RISE);
      const b=gateBox(gt);
      if(N.x+CR>b.x0&&N.x-CR<b.x1&&N.z+CR>b.z0&&N.z-CR<b.z1&&N.y<b.h){ die('gate'); N.vy=260; }
    }
  }
  // saw
  if(SAW.st==='idle'&&N.x>SAW.wake){ SAW.st='rise'; snd('spike'); shake(6); emit('spark',SAW.x,4,SAW.z,14,140,160); }
  if(SAW.st==='rise'){ SAW.up=Math.min(1,SAW.up+dt/0.35); if(SAW.up>=1) SAW.st='run'; }
  if(SAW.st==='run'){
    if(Math.random()<dt*40) emit('spark',SAW.x-12,2,SAW.z,1,120,120);
    SAW.x+=SAW.vx*dt; const dz=N.z-SAW.z; SAW.z+=Math.sign(dz)*Math.min(Math.abs(dz),SAW.vz*dt);
    const c=Math.floor(SAW.x/TILE), r=Math.floor(SAW.z/TILE), key=c+','+r;
    if(key!==SAW.lastCut&&c>=0&&c<COLS){ SAW.lastCut=key; if(!cutSet.has(key)&&!HOLE_COLS.has(c)){ cutSet.add(key); floorDirty=true; snd('crack',0.45); emit('chip',SAW.x,2,SAW.z,6,110,180); shake(1.5); } }
    if(SAW.x>=SAW.stop){ SAW.st='sink'; }
  }
  if(SAW.st==='sink'){ if(SAW.sink===0){ snd('floorbreak',0.5,SAW.x); emit('spark',SAW.x,2,SAW.z,10,120,120); } SAW.sink=Math.min(1,SAW.sink+dt/0.5); }
  if(SAW.st!=='idle') SAW.spin+=dt*14;
  if(SAW.st==='run'&&Math.hypot(N.x-SAW.x,N.z-SAW.z)<SAW.R-4+CR&&N.y<SAW.R-8){ die('saw'); N.vy=300; }
  // door
  if(Math.abs(N.x-DOOR_X)<DOOR_W/2-6&&N.z<CR+14&&N.ground){ N.clear=true; R.clearT=0; N.vx=N.vz=0; snd('door'); }
}

// ---------------------------------------------------------------- drawing
function draw(){
  if(floorDirty) buildFloor();
  for(const b of BRIDGES) b.piv.rotation.x=-bridgeAngle(b); // lifts up like a page
  for(const gt of GATES){ gt.mesh.position.z=gt.zr; gt.mesh.scale.y=Math.max(0.001,gt.k); gt.mesh.visible=gt.k>0.01; }
  // saw: up on its edge, facing the way it runs; drawn whole, half of it hidden by a floor-coloured skirt
  const s=SAW; s.holder.visible=s.st!=='idle'&&s.sink<1;
  s.holder.position.set(s.x,8-(1-s.up)*44-s.sink*44,s.z); s.holder.rotation.y=0; s.blade.rotation.z=-s.spin;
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
  R.camX+=(Math.max(330,Math.min(WX-330,N.x+40))-R.camX)*0.12;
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

function showMsg(kind){
  R.msg=kind; const el=document.getElementById('msg'); if(!el) return;
  el.classList.remove('off');
  el.querySelector('h1').textContent=kind==='clear'?'とびらに着いた':'はじまりの廊下';
  el.querySelector('p').textContent=kind==='clear'?'残りの命 '+R.lives:'見下ろし試作';
  el.querySelector('.go').textContent=kind==='clear'?'もう一度':'はじめる';
}
R.start=function(){
  const el=document.getElementById('msg'); if(el) el.classList.add('off');
  if(R.msg==='clear'){ reset(true); hud(); }
  R.msg=null;
  if(AU){ if(!AU.ctx) AU.init(); AU.unlock(); AU.music('hall'); AU.play('start'); }
  if(!R.hinted){ R.hinted=true; toast(document.body.classList.contains('touch')?'左側で歩く　JUMPで跳ぶ':'矢印で歩く　スペースで跳ぶ',3200); }
};
R.parts=PARTS; R.sim=sim; R.draw=()=>draw(); R.info=()=>({r:renderer.info, scene}); R.rebuild=()=>{ floorDirty=true; const t0=performance.now(); buildFloor(); return t0; }; R.N=N; R.SAW=SAW; R.GATES=GATES; R.BRIDGES=BRIDGES; R.floorAt=floorAt; R.reset=reset;

// ---------------------------------------------------------------- controls
function controls(){
  const keys={};
  const upd=()=>{ R.input.x=(keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyA?1:0); R.input.z=(keys.ArrowDown||keys.KeyS?1:0)-(keys.ArrowUp||keys.KeyW?1:0); };
  window.addEventListener('keydown',e=>{ if(e.repeat) return; keys[e.code]=true;
    if(e.code==='Space'||e.code==='KeyZ'||e.code==='KeyJ'){ if(R.msg) R.start(); else R.input.jump=true; e.preventDefault(); }
    if(e.code==='Enter'&&R.msg) R.start(); upd(); });
  window.addEventListener('keyup',e=>{ keys[e.code]=false; upd(); });
  const msg=document.getElementById('msg'); if(msg) msg.addEventListener('click',()=>R.start());
  // touch: a stick wherever the left half is pressed, JUMP on the right
  const base=document.getElementById('stickBase'), knob=document.getElementById('stickKnob'), jb=document.getElementById('jump');
  let sid=null, sx=0, sy=0;
  const show=(on,x,y)=>{ base.style.display=knob.style.display=on?'block':'none'; if(on){ base.style.left=sx+'px'; base.style.top=sy+'px'; knob.style.left=x+'px'; knob.style.top=y+'px'; } };
  window.addEventListener('touchstart',e=>{ document.body.classList.add('touch');
    for(const t of e.changedTouches){
      if(R.msg){ continue; }
      if(t.target===jb){ R.input.jump=true; jb.style.background='rgba(243,234,216,.35)'; continue; }
      if(sid===null&&t.clientX<window.innerWidth*0.6){ sid=t.identifier; sx=t.clientX; sy=t.clientY; show(true,sx,sy); }
    }
    if(!R.msg&&e.cancelable) e.preventDefault();
  },{passive:false});
  window.addEventListener('touchmove',e=>{ for(const t of e.changedTouches) if(t.identifier===sid){
      let dx=t.clientX-sx, dy=t.clientY-sy; const l=Math.hypot(dx,dy), M=48; if(l>M){ dx*=M/l; dy*=M/l; }
      R.input.x=Math.abs(dx)<6?0:dx/M; R.input.z=Math.abs(dy)<6?0:dy/M; show(true,sx+dx,sy+dy); }
    if(e.cancelable) e.preventDefault(); },{passive:false});
  const end=e=>{ for(const t of e.changedTouches){ if(t.identifier===sid){ sid=null; R.input.x=R.input.z=0; show(false); } if(t.target===jb) jb.style.background=''; } };
  window.addEventListener('touchend',end); window.addEventListener('touchcancel',end);
  document.addEventListener('gesturestart',e=>e.preventDefault());
}

// ---------------------------------------------------------------- start
function init(img){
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
  edgeMat=new T3.LineBasicMaterial({color:C('#1a110a')});
  buildRoom(); for(const gt of GATES) buildGate(gt); for(const b of BRIDGES) buildBridge(b); buildSaw(); buildCat(); buildParts();
  reset(true); size(); hud();
  window.addEventListener('resize',size);
  controls();
  R.ready=true;
  let last=null;
  const loop=now=>{ requestAnimationFrame(loop); if(last===null) last=now; let dt=Math.min(0.05,(now-last)/1000); last=now;
    while(dt>0){ const s=Math.min(dt,1/120); sim(s); dt-=s; } draw(); };
  requestAnimationFrame(loop);
}
const img=new Image(); img.onload=()=>init(img); img.src=INK.png;
})();
