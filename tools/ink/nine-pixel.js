// Nine for the two-lane stage, drawn as pixel art from code (no 3D model).
// The 2D design 'mafu' (js/sprites.js) seen a little from the front: the same face, ears, scarf
// and proportions, shaded as round forms lit from above and in front so the body has volume.
// Every frame comes from one recipe, so the cat stays the same from frame to frame.
// Frames are 44 x 30, facing right, paws on row 27, the box the other cat frames use.
'use strict';
const W=44, H=30;
const HEX=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
// fur ramp, darkest to lightest, then the face and the scarf
const PAL=[null,
  '#0a0911','#121019','#1c1926','#28243a','#38324f','#4d4868',   // 1-6 fur
  '#3a6fd8','#ffffff','#9ad6ff','#4d4868','#9aa5c8',              // 7 iris 8 glint 9 pale 10 lid 11 whisker
  '#2556b8','#3d86f0','#a8ceff','#5a5378'                         // 12-14 scarf deep/mid/light 15 inner ear
].map(c=>c&&HEX(c));
// light from above, a little in front and to the left (screen x right, y down, z toward us)
const SC=[0,12,12,13,13,14,14];   // tone -> scarf colour
const L=(()=>{ const v=[-0.3,-0.6,0.74], l=Math.hypot(...v); return v.map(x=>x/l); })();
function tone(nx,ny,nz,bias){
  const d=nx*L[0]+ny*L[1]+nz*L[2]+(bias||0);
  return d>0.8?5:d>0.5?4:d>0.18?3:d>-0.12?2:1;
}
function grid(){ return new Uint8Array(W*H); }
// the kitten of the extra: the same recipe drawn smaller about the paws (Z), with nothing round its neck.
// Shapes shrink; the eyes, nose and mouth stay the same pixels on the smaller head.
let Z=null, BARE=false;
const zx=x=>Z?Z.ax+(x-Z.ax)*Z.k:x, zy=y=>Z?Z.ay+(y-Z.ay)*Z.k:y, zr=r=>Z?r*Z.k:r, zp=p=>[zx(p[0]),zy(p[1])];
function put(g,x,y,c){ x=Math.round(x); y=Math.round(y); if(x>=0&&y>=0&&x<W&&y<H) g[y*W+x]=c; }
function at(g,x,y){ return (x>=0&&y>=0&&x<W&&y<H)?g[y*W+x]:0; }
// a round form: each pixel is shaded by the normal of an ellipsoid
function ball(g,cx,cy,rx,ry,bias){
  cx=zx(cx); cy=zy(cy); rx=zr(rx); ry=zr(ry);
  for(let y=Math.floor(cy-ry-1);y<=cy+ry+1;y++) for(let x=Math.floor(cx-rx-1);x<=cx+rx+1;x++){
    const nx=(x+0.5-cx)/rx, ny=(y+0.5-cy)/ry, q=nx*nx+ny*ny; if(q>1) continue;
    put(g,x,y,tone(nx*0.85,ny*0.85,Math.sqrt(1-q),bias));
  }
}
// a limb or a tail: a tube along a polyline, shaded across its width
function tube(g,pts,r,bias,r2,map){
  pts=pts.map(zp); r=zr(r); if(r2!=null) r2=zr(r2);
  const segs=[]; let tot=0;
  for(let i=0;i<pts.length-1;i++){ const l=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]); segs.push(l); tot+=l; }
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const p of pts){ x0=Math.min(x0,p[0]); y0=Math.min(y0,p[1]); x1=Math.max(x1,p[0]); y1=Math.max(y1,p[1]); }
  const R=Math.max(r,r2||r);
  for(let y=Math.floor(y0-R-1);y<=y1+R+1;y++) for(let x=Math.floor(x0-R-1);x<=x1+R+1;x++){
    const px=x+0.5, py=y+0.5; let best=null, acc=0;
    for(let i=0;i<pts.length-1;i++){
      const [ax,ay]=pts[i],[bx,by]=pts[i+1], vx=bx-ax, vy=by-ay, l2=vx*vx+vy*vy||1;
      const t=Math.max(0,Math.min(1,((px-ax)*vx+(py-ay)*vy)/l2)), qx=ax+vx*t, qy=ay+vy*t, d=Math.hypot(px-qx,py-qy);
      const along=(acc+segs[i]*t)/(tot||1), rr=r2==null?r:r+(r2-r)*along;
      if(d<=rr&&(!best||d/rr<best.k)) best={k:d/rr,dx:(px-qx)/rr,dy:(py-qy)/rr};
      acc+=segs[i];
    }
    if(!best) continue;
    const nz=Math.sqrt(Math.max(0,1-best.k*best.k));
    const tn=tone(best.dx*0.9,best.dy*0.9,nz,bias); put(g,x,y,map?map[tn]:tn);
  }
}
function tri(g,a,b,c,col){
  a=zp(a); b=zp(b); c=zp(c);
  const minx=Math.floor(Math.min(a[0],b[0],c[0])), maxx=Math.ceil(Math.max(a[0],b[0],c[0]));
  const miny=Math.floor(Math.min(a[1],b[1],c[1])), maxy=Math.ceil(Math.max(a[1],b[1],c[1]));
  const s=(p,q,r)=>(p[0]-r[0])*(q[1]-r[1])-(q[0]-r[0])*(p[1]-r[1]);
  for(let y=miny;y<=maxy;y++) for(let x=minx;x<=maxx;x++){
    const p=[x+0.5,y+0.5], d1=s(p,a,b), d2=s(p,b,c), d3=s(p,c,a);
    if(!((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0))) put(g,x,y,typeof col==='function'?col(x,y):col);
  }
}
function bez(p0,p1,p2,n){ const o=[]; for(let i=0;i<=n;i++){ const t=i/n,u=1-t; o.push([u*u*p0[0]+2*u*t*p1[0]+t*t*p2[0],u*u*p0[1]+2*u*t*p1[1]+t*t*p2[1]]); } return o; }
// light the top edge of the silhouette one step, as the 2D sprite's rim light does
function rim(g){
  const o=g.slice();
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const v=at(g,x,y); if(v<2||v>5) continue; if(!at(g,x,y-1)) o[y*W+x]=Math.min(v+1,6); }
  g.set(o);
}

// the head: the 2D head with a muzzle, both ears, the 2D face (near eye 3 wide, far eye 2 wide)
function head(g,HX,HY,blink,K){
  const k=K||0.9, rx=7.2*k, ry=6.4*k, E=(dx,dy)=>[HX+dx*k,HY+dy*k];
  // far ear first, darker, then the head over its base, then the near ear
  tri(g,E(+0.6,-4.8),E(+5.2,-11.4),E(+6.9,-2.4),(x,y)=>y<HY-8*k?3:2);
  tri(g,E(+3.4,-6.6),E(+5.1,-9.8),E(+5.9,-5.2),15);
  ball(g,HX,HY,rx,ry,0.05);
  ball(g,HX+4.3*k,HY+2.5*k,3.1*k,2.3*k,0.12);          // muzzle, turned a little toward us
  tri(g,E(-6.8,-2.2),E(-4.6,-11.8),E(-0.4,-5.6),(x,y)=>y<HY-8*k?5:4);
  tri(g,E(-5.0,-4.6),E(-4.5,-9.4),E(-2.4,-5.6),15);
  // the face of 'mafu': cute eyes with a glint, whiskers past the cheek
  const I=7,G=8,P=9;
  if(Z){ HX=Math.round(zx(HX)); HY=Math.round(zy(HY)); }
  if(blink){
    for(const dx of [-1,0,1]) put(g,HX-1+dx,HY+0.5,10);
    for(const dx of [0,1]) put(g,HX+4+dx,HY+0.5,10);
  }else{
    [[0,I,I],[G,I,I],[I,I,I],[0,P,P]].forEach((row,ry2)=>row.forEach((v,rx2)=>{ if(v) put(g,HX-2+rx2,HY-2+ry2,v); }));
    [[I,I],[G,I],[I,I],[P,0]].forEach((row,ry2)=>row.forEach((v,rx2)=>{ if(v) put(g,HX+4+rx2,HY-2+ry2,v); }));
  }
  put(g,HX+5.5-(Z?1:0),HY+2,10);                  // nose
  const mx=HX+6.5-(Z?1.5:0), my=HY+2.5;
  const wh=Z?[[mx,my],[mx+1,my],[mx+2,my-1],[mx,my+1],[mx+1,my+2],[mx+2,my+2]]:[[mx,my],[mx+1,my],[mx+2,my-1],[mx+3,my-1],[mx,my+1],[mx+1,my+2],[mx+2,my+2],[mx+3,my+3]];
  for(const [x,y] of wh) put(g,x,y,11);
}
// the scarf: a band round the neck, lower where it comes toward us, the knot on the near side
// with two ends down the chest, and one end flying behind
// the scarf is a ring round the neck, seen a little from above: its back half sits higher and
// shows behind the head at the nape, its front half dips toward us under the chin
// tilted: the back of the ring rides up over the nape so it crosses the line of the back,
// the front drops under the chin
// slim: one band about three pixels deep, the two halves of the ring almost on top of each other
const SV={ry:0.9,back:2,front:3,tip:0.8,fill:false,ends:'slim'};
const RING=(HX,HY)=>({cx:HX-4.3,cy:HY+4.4,rx:4.9,ry:SV.ry,tilt:2.3});
const ringAt=(R,t,dy)=>[Math.round(R.cx+R.rx*Math.cos(t)),Math.round(R.cy+(dy||0)+R.ry*Math.sin(t)+R.tilt*Math.cos(t))];
function scarfBack(g,HX,HY,flutter,stand){
  if(BARE) return;
  const f=flutter||0, R=RING(HX,HY), w=SV.tip;
  // the loose end flies back from the nape
  const nx=R.cx-R.rx+0.8, ny=R.cy-R.tilt+1;
  if(stand) tube(g,[[nx,ny],[nx-2.4,ny+1.6+f*0.5],[nx-4,ny+3.2+f*0.8]],w,0.05,w*0.7,SC);
  else tube(g,[[nx,ny],[nx-2.8,ny+1.8+f*0.4],[nx-4.2,ny+2+f]],w,0.1,w*0.7,SC);
  // the back half of the ring, behind the neck, in shade
  for(let k=0;k<=24;k++){
    const [x,y]=ringAt(R,Math.PI+k/24*Math.PI);
    for(let r=0;r<SV.back;r++) put(g,x,y+r,r===SV.back-1?12:13);
  }
}
function scarf(g,HX,HY,flutter,stand){
  if(BARE) return;
  const R=RING(HX,HY);
  if(SV.fill){ const top={}, bot={};
    for(let k=0;k<=96;k++){ const t=k/96*Math.PI*2, [x,y]=ringAt(R,t); if(top[x]==null||y<top[x]) top[x]=y; if(bot[x]==null||y>bot[x]) bot[x]=y; }
    for(const xs in top){ const x=+xs; for(let y=top[x]+1;y<=bot[x];y++){ const v=at(g,x,y); if(v>=1&&v<=6) put(g,x,y,12); } } }
  // the front half of the ring, under the chin, lit on top
  const n=SV.front;
  for(let k=0;k<=28;k++){
    const t=k/28*Math.PI, [x,y]=ringAt(R,t,-0.4);
    for(let r=0;r<n;r++) put(g,x,y+r,r===0?(Math.abs(Math.cos(t))<0.8?14:13):r===n-1?12:13);
  }
  const kx=stand?HX-2:HX-3, ky=HY+8, len=stand?-1:0;
  if(SV.ends==='slim'){
    // a small knot and two narrow ends
    for(const [dx,dy,c] of [[0,0,14],[1,0,13],[0,1,13],[1,1,12]]) put(g,kx+dx,ky+dy,c);
    for(let y=ky+2;y<=ky+5+len;y++){ const s2=y>ky+3?1:0; put(g,kx-s2,y,y===ky+5+len?12:13); }
    for(let y=ky+2;y<=ky+4+len;y++) put(g,kx+1+(y>ky+3?1:0),y,12);
    return;
  }
  // knot on the near side and two broad ends hanging down the chest
  for(const [dx,dy,c] of [[-1,0,13],[0,0,14],[1,0,13],[-1,1,13],[0,1,13],[1,1,12]]) put(g,kx+dx,ky+dy,c);
  for(let y=ky+2;y<=ky+6+len;y++){ const s2=y>ky+4?1:0; put(g,kx-1-s2,y,13); put(g,kx-s2,y,y===ky+6+len?12:13); }
  for(let y=ky+2;y<=ky+5+len;y++){ put(g,kx+1,y,12); put(g,kx+2,y,y<ky+4?13:12); }
}
function recolor(g,x0,y0,x1,y1,fn){
  for(let y=Math.floor(y0);y<=y1;y++) for(let x=Math.floor(x0);x<=x1;x++){ const v=at(g,x,y); if(v>=1&&v<=6) g[y*W+x]=fn(v); }
}

// o: {bob, legs:[[dx,dlen]x4] (far back, near back, far front, near front), head:[dx,dy],
//     tail:[[cx,cy],[tx,ty]] offsets, squash, blink, sit, flutter}
// body proportions for the standing frames: head size, how far the body is lifted on longer legs,
// how deep and how long the body is
const V={head:0.9,up:-0.2,fat:1.22,len:0.82};
function paint(o){
  const g=grid();
  if(o.sit) return paintSit(o);
  const b=o.bob||0, sq=o.squash||0, u=V.up, f=V.fat, l=V.len, X=x=>18+(x-18)*l;
  const T=o.tail||[[0,0],[0,0]];
  // tail behind everything, an S that ends in a curled tip
  tube(g,bez([X(11),16.5-u+b],[X(11)-8+T[0][0],15.5-u+b+T[0][1]],[X(11)-5.5+T[1][0],4.5-u+b+T[1][1]],18),1.5,-0.1,1.1);
  const LG=o.legs||[[0,0],[0,0],[0,0],[0,0]], top=19-u+b;
  const paw=(x,y,bias)=>ball(g,x+0.5,y-0.6,1.75,1.0,bias+0.15);
  // far legs, darker, a pixel higher
  const far=(i,x)=>{ const [dx,dl]=LG[i]; tube(g,[[x+dx,top],[x+dx+0.1,26+dl-1.2]],1.25,-0.42); paw(x+dx,26+dl,-0.42); };
  far(0,X(15.2)); far(2,X(25.4));
  // body: haunch, barrel, chest, short and round so it reads as a cat and not a long box
  ball(g,X(13),17.6-u+b+sq*0.4,5.3*l,(4.9-sq*0.6)*f,-0.02);
  ball(g,18,17.4-u+b+sq*0.5,6.4*l,(4.5-sq*0.7)*f,0);
  ball(g,X(22.6),17.2-u+b+sq*0.4,4.7*l,(5.2-sq*0.6)*f,0.04);
  // near legs: a round thigh and a hind leg that slopes back, a shoulder and a straight foreleg
  { const [dx,dl]=LG[1], x=X(12.6); ball(g,x+dx*0.5,19.6-u+b,3.3*f,3.7*f,0.05); tube(g,[[x-0.2+dx,21-u+b],[x-1.2+dx,27+dl-1.2]],1.4,0.02); paw(x-1.2+dx,27+dl,0.02); }
  { const [dx,dl]=LG[3], x=X(22.4); ball(g,x+dx*0.4,19.4-u+b,2.7*f,3.1*f,0.07); tube(g,[[x+0.1+dx,20.5-u+b],[x+0.4+dx,27+dl-1.2]],1.35,0.05); paw(x+0.4+dx,27+dl,0.05); }
  // neck, head
  const HX=X(22.6)+6.9+(o.head?o.head[0]:0), HY=10.6-u+(o.head?o.head[1]:0)+b;
  ball(g,X(22.6)+2.7,13.8-u+b,3.7,4.1,0.02);
  rim(g);
  scarfBack(g,HX,HY,o.flutter,true);
  head(g,HX,HY,o.blink,V.head);
  scarf(g,HX,HY,o.flutter,true);
  return g;
}
function paintSit(o){
  const g=grid();
  // tail curled round the front paws, root behind the haunch
  ball(g,18.5,20.2,6.0,6.2,0);          // body, upright
  ball(g,17.5,24.4,5.4,2.9,-0.04);      // haunch on the floor
  tube(g,[[25.5,19],[25.6,26.4]],1.35,-0.38); ball(g,26.1,26.4,1.7,1.0,-0.22);  // far front leg
  tube(g,[[22.8,18.5],[23,26.6]],1.5,0.05); ball(g,23.6,26.4,1.9,1.0,0.2);      // near front leg
  tube(g,bez([13,25.5],[17,28.4],[22,27.2],12),1.2,-0.05,1.05);
  const HX=26, HY=10.5;
  ball(g,22.5,14.5,4.3,4.4,0.02);
  rim(g);
  scarfBack(g,HX,HY,0.5);
  head(g,HX,HY,o.blink);
  scarf(g,HX,HY,0.5);
  return g;
}
const POSES={
  idle:{}, idleBlink:{blink:true},
  walk0:{legs:[[1,0],[-1,-1],[-1,-1],[1,0]]},
  walk1:{bob:-1,flutter:1,tail:[[-1,1],[0,1]]},
  walk2:{legs:[[-1,-1],[1,0],[1,0],[-1,-1]]},
  walk3:{bob:-1,flutter:1,tail:[[-1,1],[0,1]]},
  rise:{legs:[[-2,0],[-2,0],[2,-2],[2,-2]],head:[0,-1],flutter:2,tail:[[-5,2],[-9,7]]},
  apex:{legs:[[0,-2],[0,-2],[0,-2],[0,-2]],flutter:1},
  fall:{legs:[[-1,1],[1,1],[-1,1],[1,1]],head:[0,1],flutter:-1,tail:[[0,-4],[3,-1]]},
  land:{legs:[[-1,-2],[1,-2],[-1,-2],[1,-2]],bob:2,squash:1,tail:[[0,3],[0,6]]},
  sit:{sit:true}, sitBlink:{sit:true,blink:true}
};
function toImage(g){
  const px=new Uint8Array(W*H*4);
  for(let i=0;i<W*H;i++){ const c=PAL[g[i]]; if(!c) continue; px[i*4]=c[0]; px[i*4+1]=c[1]; px[i*4+2]=c[2]; px[i*4+3]=255; }
  return {w:W,h:H,px};
}
function nineFrames(){ const out={}; for(const [k,o] of Object.entries(POSES)) out['cat_'+k]=toImage(paint(o)); return out; }
// the kitten: k how much smaller (the head keeps Nine's balance with the body, so it stays small)
function kittenFrames(k){
  Z={k:k||0.82,ax:20,ay:27.4}; BARE=true;
  try{ const out={}; for(const [n,o] of Object.entries(POSES)) out['cat_'+n]=toImage(paint(Object.assign({},o,{flutter:0}))); return out; }
  finally{ Z=null; BARE=false; }
}
module.exports={nineFrames,kittenFrames,W,H,V,SV};
