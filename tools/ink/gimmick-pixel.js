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
module.exports={clock,crow};
// node tools/ink/gimmick-pixel.js            writes js/ink-things.js (what the game loads)
// node tools/ink/gimmick-pixel.js out.json   writes the frames as JSON, for looking at them
if(require.main===module){
  const fs=require('fs'), path=require('path'), all={clock0:clock(0),clock1:clock(1),crow0:crow(0),crow1:crow(1),crow2:crow(2)}, arg=process.argv[2];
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
