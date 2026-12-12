// The stage's things for the two-lane stages, drawn as pixel art from code like Nine
// (tools/ink/nine-pixel.js): round forms shaded by their normals, lit from above, in front and to
// the left, with a dark outline so they read against the floor. Each returns {w,h,pal,px} where px
// holds palette indices (0 = clear).
'use strict';
const HEX=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
const L=(()=>{ const v=[-0.3,-0.6,0.74], l=Math.hypot(...v); return v.map(x=>x/l); })();
const lit=(nx,ny,nz,b)=>nx*L[0]+ny*L[1]+nz*L[2]+(b||0);
function sheet(w,h){
  const px=new Uint8Array(w*h), mask=new Uint8Array(w*h);
  const put=(x,y,c)=>{ x=Math.round(x); y=Math.round(y); if(x>=0&&y>=0&&x<w&&y<h){ px[y*w+x]=c; mask[y*w+x]=1; } };
  const at=(x,y)=>(x>=0&&y>=0&&x<w&&y<h)?mask[y*w+x]:0;
  // a round form shaded through a ramp of palette indices, darkest first
  const ball=(cx,cy,rx,ry,ramp,b)=>{
    for(let y=Math.floor(cy-ry-1);y<=cy+ry+1;y++) for(let x=Math.floor(cx-rx-1);x<=cx+rx+1;x++){
      const nx=(x+0.5-cx)/rx, ny=(y+0.5-cy)/ry, q=nx*nx+ny*ny; if(q>1) continue;
      const d=lit(nx*0.85,ny*0.85,Math.sqrt(1-q),b), n=ramp.length;
      const i=Math.max(0,Math.min(n-1,Math.floor((d+0.35)/1.25*n)));
      put(x,y,ramp[i]);
    }
  };
  const disc=(cx,cy,r,c)=>{ for(let y=Math.floor(cy-r);y<=cy+r;y++) for(let x=Math.floor(cx-r);x<=cx+r;x++){ const dx=x+0.5-cx, dy=y+0.5-cy; if(dx*dx+dy*dy<=r*r) put(x,y,typeof c==='function'?c(dx/r,dy/r):c); } };
  const line=(x0,y0,x1,y1,c)=>{ const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)*2)); for(let i=0;i<=n;i++) put(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n,c); };
  // a dark line round the whole silhouette
  const outline=c=>{ const o=[]; for(let y=0;y<h;y++) for(let x=0;x<w;x++){ if(at(x,y)) continue; if(at(x-1,y)||at(x+1,y)||at(x,y-1)||at(x,y+1)) o.push([x,y]); } for(const [x,y] of o) put(x,y,c); };
  const tri=(a,b,c,col)=>{ const sg=(p,q,r)=>(p[0]-r[0])*(q[1]-r[1])-(q[0]-r[0])*(p[1]-r[1]);
    for(let y=Math.floor(Math.min(a[1],b[1],c[1]));y<=Math.ceil(Math.max(a[1],b[1],c[1]));y++) for(let x=Math.floor(Math.min(a[0],b[0],c[0]));x<=Math.ceil(Math.max(a[0],b[0],c[0]));x++){
      const q=[x+0.5,y+0.5], d1=sg(q,a,b), d2=sg(q,b,c), d3=sg(q,c,a);
      if(!((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0))) put(x,y,typeof col==='function'?col(x,y):col); } };
  // light the top edge of the silhouette (the moon on a black bird)
  const rim=c=>{ const o=[]; for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(at(x,y)&&!at(x,y-1)) o.push([x,y]); for(const [x,y] of o) put(x,y,c); };
  return {w,h,px,mask,put,at,ball,disc,line,outline,tri,rim};
}

// the alarm clock of the hall: a red bell-clock on two feet, a bell either side, the hammer between
// them. frame 0 and 1 rock it and swing the hammer, as it rings.
const CLOCK_PAL=['#1e1418',
  '#5e1816','#8c2620','#b8362c','#dc5242','#f2826c',   // 1-5 red
  '#a89c8a','#d6ccba','#f2ece0','#fffaf0',             // 6-9 face
  '#5a5f6a','#8c929e','#bcc1cb','#e6e9ef',             // 10-13 bells
  '#3e2a1c','#6a4a30','#222026'];                      // 14-15 feet 16 hands
function clock(frame){
  const s=sheet(36,38), lean=frame?1:-1;
  const cx=18+lean*0.5, cy=21;
  // feet
  s.line(cx-7,cy+10,cx-9,cy+14,15); s.line(cx-8,cy+10,cx-10,cy+14,14); s.line(cx+7,cy+10,cx+9,cy+14,15); s.line(cx+8,cy+10,cx+10,cy+14,14);
  // bells, and the hammer on its stem between them, off to the side it is striking
  s.ball(cx-9+lean*0.4,cy-12,5.4,5,[10,10,11,12,13],-0.1); s.ball(cx+9+lean*0.4,cy-12,5.4,5,[10,10,11,12,13],-0.1);
  s.line(cx,cy-12,cx+lean*2,cy-17,11); s.ball(cx+lean*3,cy-18,1.9,1.9,[10,11,12]);
  // the body and the face
  s.ball(cx,cy,13,12.5,[1,2,3,3,4,5],-0.12);
  s.disc(cx-0.5,cy-0.3,9.2,(nx,ny)=>{ const r=Math.hypot(nx,ny); return r>0.86?6:(nx+ny>0.55?7:(nx+ny<-0.7?9:8)); });
  // the hour marks and the hands (ten to two, the hands it has in 2D), and the pin
  for(const [dx,dy] of [[0,-7.2],[7.2,0],[0,7.2],[-7.2,0]]) s.put(cx-0.5+dx,cy-0.3+dy,16);
  s.line(cx-0.5,cy-0.3,cx-0.5-4.2,cy-0.3-4.4,16); s.line(cx-0.5,cy-0.3,cx-0.5+3.4,cy-0.3-2.2,16);
  s.put(cx-0.5,cy-0.3,3);
  // a glint on the red rim
  s.put(cx-9,cy-7,5); s.put(cx-8,cy-8,5); s.put(cx-7,cy-9,5);
  s.outline(0);
  return {w:s.w,h:s.h,pal:CLOCK_PAL,px:s.px,mask:s.mask,foot:cy+14};
}
// the crow: a black bird lit along its top by the moon, red eye, yellow beak, facing right.
// frames 0-2: wing up, level, down.
const CROW_PAL=['#040406',
  '#0a0a10','#12121c','#1c1d2c','#2c2f46','#454b6c',   // 1-5 feathers
  '#a9bcf2','#e3ecff',                                 // 6 moon rim 7 rim highlight
  '#8a6a14','#d8b030','#ffe27a',                       // 8-10 beak
  '#ff5a5a','#ffd0d0'];                                // 11 eye 12 glint
function crow(frame){
  const s=sheet(52,36), F=[-1,0,1][frame], B=[1,2,3,3,4];
  // a wing: from the shoulder to its tip, broad at the hand, with two feather lines
  const W=[[[13,1],[25,4]],[[5,14],[17,11]],[[12,34],[24,31]]];
  const wing=(dx,dy,f,c0,c1)=>{ const [tip,hand]=W[f], sh=[[16+dx,18+dy],[31+dx,18+dy]], t=[tip[0]+dx,tip[1]+dy], h=[hand[0]+dx,hand[1]+dy];
    s.tri(sh[0],sh[1],h,c0); s.tri(sh[0],h,t,c1);
    s.line(22+dx,18+dy,(t[0]+h[0])/2,(t[1]+h[1])/2,c1-1); };
  // the far wing first, behind and darker, a beat behind the near one
  if(frame!==1) wing(6,-1,frame===0?1:1,2,2);
  // tail, body, head
  s.tri([4,16],[13,18],[12,23],(x,y)=>y<19?3:2);
  s.ball(23,21,14,6.5,B,-0.05);
  s.ball(37,17,6,5.6,B,0);
  wing(0,0,frame,4,3);
  // beak and eye
  s.tri([42,15],[49,17],[42,19],(x,y)=>y<16?10:y>17?8:9);
  s.put(39,15,11); s.put(40,15,11); s.put(39,14,12);
  s.outline(0);
  s.rim(6);
  s.put(35,11,7); s.put(36,11,7);
  return {w:s.w,h:s.h,pal:CROW_PAL,px:s.px,mask:s.mask,cx:23,cy:21};
}

// shade a column of a round upright form (a pot, a lampshade): index into a ramp by how the
// column faces the light
const rowShade=(ny,ramp,b)=>{ const nz=Math.sqrt(Math.max(0,1-ny*ny)), d=lit(-0.15,ny*0.9,nz,b), n=ramp.length; return ramp[Math.max(0,Math.min(n-1,Math.floor((d+0.05)/1.0*n)))]; };
const colShade=(nx,ramp,b)=>{ const nz=Math.sqrt(Math.max(0,1-nx*nx)), d=lit(nx*0.9,-0.25,nz,b), n=ramp.length; return ramp[Math.max(0,Math.min(n-1,Math.floor((d+0.05)/1.0*n)))]; };

// the flowerpot that falls from the balcony: terracotta, a rolled rim, soil, a pink flower.
// 30 x 40, its base on row 39, centred on column 15.
const POT_PAL=['#1e1410','#4e2012','#743016','#9a4420','#be5c2c','#da7a44','#f09a66',
  '#2a1a12','#3e2a1e',                         // 7-8 soil
  '#1e4a22','#2e6a2e','#46883a','#6aa84a',     // 9-12 leaves
  '#a8305a','#e25a8a','#ff9ac0','#ffe08a'];    // 13-15 petals 16 centre
function pot(){
  const s=sheet(30,40), R=[1,2,3,4,5,6], cx=15;
  // body, narrowing to the foot
  for(let y=19;y<=38;y++){ const t=(y-19)/19, hw=10.5-3*t; for(let x=Math.floor(cx-hw);x<Math.ceil(cx+hw);x++){ const nx=(x+0.5-cx)/hw; s.put(x,y,y>=37?R[0]+1:colShade(nx,R,-0.05)); } }
  // the rim, a little wider, and its shadow on the body
  for(let y=14;y<=18;y++){ const hw=12.5; for(let x=Math.floor(cx-hw);x<Math.ceil(cx+hw);x++){ const nx=(x+0.5-cx)/hw; s.put(x,y,y===18?R[1]:colShade(nx,R,y===14?0.2:0.05)); } }
  for(let x=4;x<26;x++) s.put(x,19,2);
  // soil in the mouth
  for(let x=5;x<25;x++){ s.put(x,14,x<12?8:7); }
  // stem, leaves, the flower
  s.line(15,14,14,9,10); s.line(14,9,13,5,10);
  s.ball(10,10,3.6,2.2,[9,10,11,12],0.1); s.ball(19,11,3.8,2.2,[9,10,11,12],0.1); s.ball(17,7,2.6,1.8,[9,10,11,12],0.1);
  for(const [dx,dy] of [[-2.6,0],[2.6,0],[0,-2.4],[0,2.4],[-1.8,-1.8],[1.8,-1.8],[-1.8,1.8],[1.8,1.8]]) s.ball(13+dx,5+dy,1.9,1.9,[13,14,15],0);
  s.put(13,5,16); s.put(12,5,16);
  s.outline(0);
  return {w:s.w,h:s.h,pal:POT_PAL,px:s.px,mask:s.mask,cx:15,foot:39};
}

// the vending machine: a red cabinet lit from inside, rows of cans behind the glass, the coin
// panel and the slot at the bottom. 46 x 84, the block's own size.
const VEND_PAL=['#1a0e10','#5a1418','#8a2024','#b8302e','#d84a40','#f07a64',   // 0 line 1-5 red
  '#dfe8ee','#f6fbff','#b8c6d0',                                               // 6-8 the lit window
  '#c84a2e','#e8743c','#2e6ab8','#4a8ae0','#d8a82a','#f2d04a','#3a9a5a','#5ac07a', // 9-16 cans
  '#1c1c22','#34343e','#5a5a66','#9a9aa8','#7ad0ff'];                           // 17-20 panel 21 lamp
function vending(){
  const s=sheet(46,84), W=46, H=84;
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ let c=3; if(x<3) c=5; else if(x<5) c=4; else if(x>W-4) c=1; else if(x>W-7) c=2; if(y<3) c=x<5?5:4; if(y>H-4) c=1; s.put(x,y,c); }
  // the window and the cans: three rows, each can a little cylinder with a lit side
  for(let y=7;y<41;y++) for(let x=6;x<W-7;x++) s.put(x,y,y<9?8:(x<9?7:6));
  const cans=[[9,10],[11,12],[13,14],[15,16]];
  for(let r=0;r<3;r++) for(let k=0;k<4;k++){ const [a,b]=cans[(r+k)%4], x0=8+k*8, y0=11+r*10;
    for(let y=y0;y<y0+7;y++) for(let x=x0;x<x0+6;x++) s.put(x,y,(x===x0+1||x===x0+2)?b:a);
    s.put(x0+1,y0,20); s.put(x0+2,y0,20); for(let x=x0;x<x0+6;x++) s.put(x,y0+7,18); }
  // price lamps under each row
  for(let k=0;k<4;k++) s.put(10+k*8,41,21);
  // coin panel, buttons, the slot and the drawer
  for(let y=45;y<56;y++) for(let x=W-16;x<W-8;x++) s.put(x,y,y===45?20:18);
  s.put(W-13,48,21); s.put(W-12,48,21); s.put(W-13,52,19); s.put(W-12,52,19);
  for(let y=60;y<70;y++) for(let x=8;x<W-9;x++) s.put(x,y,y===60?2:17);
  for(let x=9;x<W-10;x++) s.put(x,64,19);
  s.put(4,6,5); s.put(4,7,5);
  return {w:W,h:H,pal:VEND_PAL,px:s.px,mask:s.mask};
}

// the swinging lamp: a brass shade and a warm bulb. 44 x 34, hung from its middle top (22,0);
// drawn about its centre (22,17).
const LAMP_PAL=['#1e140c','#4a3418','#6e5024','#946e36','#bc9450','#dcb874','#f4dca0',
  '#fff1c0','#fffbe8','#e8c070'];
function lamp(){
  const s=sheet(44,34), R=[1,2,3,4,5,6], cx=22;
  // the cap and the cone, widening down
  for(let y=1;y<=4;y++) for(let x=cx-4;x<cx+4;x++) s.put(x,y,colShade((x+0.5-cx)/4,R,0.1));
  for(let y=5;y<=27;y++){ const t=(y-5)/22, hw=5+t*15; for(let x=Math.floor(cx-hw);x<Math.ceil(cx+hw);x++){ const nx=(x+0.5-cx)/hw; s.put(x,y,y>=26?R[1]:colShade(nx,R,0.05-t*0.15)); } }
  // the bulb under the rim
  s.ball(cx,28,4.6,3.8,[9,7,8,8],0.3);
  s.outline(0);
  return {w:s.w,h:s.h,pal:LAMP_PAL,px:s.px,mask:s.mask,cx:22,cy:17};
}

// the bolt fired along the floor: a steel shaft with its thread, a hex head at the front.
// 62 x 16 facing right, centred on (31,8).
const BOLT_PAL=['#14161a','#3a3e46','#5a606a','#8a909a','#b4bac4','#dce0e8','#f6f8fc'];
function bolt(){
  const s=sheet(62,16), R=[1,2,3,4,5,6];
  for(let y=5;y<=11;y++) for(let x=3;x<50;x++){ const ny=(y+0.5-8.5)/3.5; let c=rowShade(ny,R,0.05); if(((x+y)%5)===0) c=Math.max(1,c-2); s.put(x,y,c); }
  for(let y=1;y<=15;y++) for(let x=50;x<59;x++){ const ny=(y+0.5-8)/7.5; s.put(x,y,x>=57?R[1]:rowShade(ny,R,0.1)); }
  for(let y=1;y<=15;y++) s.put(53,y,2);
  s.outline(0);
  return {w:s.w,h:s.h,pal:BOLT_PAL,px:s.px,mask:s.mask,cx:31,cy:8};
}

// the hanging advertisement: a paper poster in a thin metal frame, a blue band across the top,
// two rings for the wires. The words are written on it by the game, so the paper stays plain.
const AD_PAL=['#16181c','#3a3e44','#6a7078','#9aa0a8','#cfd3d8',   // 0 line 1-4 frame
  '#c9c2b0','#ddd6c4','#ebe5d6','#f5f1e6','#fffdf6',              // 5-9 paper, shadow to lit
  '#14406e','#1e5c9a','#2e78c0','#4a96dc','#7ab6ee'];             // 10-14 blue band
function ad(W,H){
  const s=sheet(W,H+4), P=[5,6,7,8,9], B=[10,11,12,13,14];
  for(let y=4;y<H+4;y++) for(let x=0;x<W;x++){
    const fx=x===0||x===W-1, fy=y===4||y===H+3;
    if(fx||fy){ s.put(x,y,(x===0||y===4)?3:1); continue; }
    if(x===1||y===5){ s.put(x,y,4); continue; }
    if(x===W-2||y===H+2){ s.put(x,y,2); continue; }
    const u=(x-1)/(W-3), v=(y-5)/(H-3);
    if(y<12){ const ny=(y+0.5-8.5)/3.6; s.put(x,y,rowShade(ny,B,0.08)); continue; }
    // the paper bows a little: lit at the top left, a soft shadow at the bottom right
    let d=0.95-0.55*u*0.6-0.75*v*0.7; if(((x*7+y*3)%11)===0) d-=0.12;
    s.put(x,y,P[Math.max(0,Math.min(4,Math.floor(d*5)))]);
  }
  for(const rx of [8,W-9]){ s.put(rx,1,2); s.put(rx-1,2,2); s.put(rx+1,2,2); s.put(rx,3,1); s.put(rx,2,0); s.put(rx-1,1,3); }
  return {w:W,h:H+4,pal:AD_PAL,px:s.px,mask:s.mask};
}
module.exports={clock,crow,pot,vending,lamp,bolt,ad};
// node tools/ink/gimmick-pixel.js            writes js/ink-things.js (what the game loads)
// node tools/ink/gimmick-pixel.js out.json   writes the frames as JSON, for looking at them
if(require.main===module){
  const fs=require('fs'), path=require('path'), all={clock0:clock(0),clock1:clock(1),crow0:crow(0),crow1:crow(1),crow2:crow(2),pot:pot(),vending:vending(),lamp:lamp(),bolt:bolt(),ad80:ad(80,36),ad110:ad(110,34)}, arg=process.argv[2];
  if(arg&&arg.endsWith('.json')){ fs.writeFileSync(arg,JSON.stringify(all,(k,v)=>v instanceof Uint8Array?Array.from(v):v)); }
  else{
    // one character a pixel: '.' clear, then the palette index in base 36
    const enc={}; for(const n in all){ const f=all[n]; let t=''; for(let i=0;i<f.px.length;i++) t+=f.mask[i]?f.px[i].toString(36):'.'; enc[n]={w:f.w,h:f.h,foot:f.foot,cx:f.cx,cy:f.cy,pal:f.pal,px:t}; }
    const js=`// Baked by tools/ink/gimmick-pixel.js. Do not edit by hand.
// The stage's things drawn as pixel art like Nine, for the two-lane stages (drawn by js/render.js).
(function(){
const D=${JSON.stringify(enc)};
const S={};
for(const n in D){ const f=D[n], c=document.createElement('canvas'); c.width=f.w; c.height=f.h;
  const g=c.getContext('2d'), im=g.createImageData(f.w,f.h), rgb=f.pal.map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
  for(let i=0;i<f.px.length;i++){ const ch=f.px[i]; if(ch==='.') continue; const v=rgb[parseInt(ch,36)]; im.data.set([v[0],v[1],v[2],255],i*4); }
  g.putImageData(im,0,0); S[n]={cv:c,foot:f.foot,w:f.w,cx:f.cx,cy:f.cy}; }
window.NEKO_INK_THINGS={ready:true,spr:S};
})();
`;
    fs.writeFileSync(arg||path.join(__dirname,'../../js/ink-things.js'),js);
  }
}
