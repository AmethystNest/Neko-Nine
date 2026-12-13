#!/usr/bin/env node
// Bake Another Side stage 1 from Ink Studio: Nine from 8 sides at every pose (nine8-frames.js) and the
// stage's things and surfaces (stage1-models.js). Pictures are rendered once here, so the game only
// loads one small sheet and draws it with the three.js view it already has: light enough for iPhone.
// Usage: node tools/ink/bake-stage1.js <path to an ink-studio checkout at the pinned commit>
// Writes assets/ink/stage1.png (to look at) and js/ink-stage1.js (what the game loads).
const fs=require('fs'), path=require('path');
const INK=path.resolve(process.argv[2]||process.env.INK_STUDIO||'');
if(!fs.existsSync(path.join(INK,'cli/render.js'))){ console.error('usage: node tools/ink/bake-stage1.js <ink-studio checkout>'); process.exit(1); }
const studio=require(INK); const RND=require(path.join(INK,'cli/render.js')); const PNG=require(path.join(INK,'cli/png.js'));
const {makeBuilder,makeSculpt,KIT:K}=studio.load();
const ROOT=path.resolve(__dirname,'../..');
const M=require('./stage1-models.js')(K,makeBuilder,makeSculpt);
const N=require('./nine8-frames.js')(INK,RND,K,makeBuilder,makeSculpt);
const shot=(world,w,h,target,yaw,pitch)=>{ const f=RND.render(world,{t:0,w,h,px:1,yaw,pitch,ortho:true,target,transparent:true,dist:0.15*h,dither:0});
  const px=new Uint8Array(w*h*4); for(let i=0;i<w*h;i++){ px[i*4]=f.rgb[i*3]; px[i*4+1]=f.rgb[i*3+1]; px[i*4+2]=f.rgb[i*3+2]; px[i*4+3]=f.alpha[i]>127?255:0; } return {w,h,px}; };
function bbox(im){ let x0=im.w,y0=im.h,x1=-1,y1=-1;
  for(let y=0;y<im.h;y++) for(let x=0;x<im.w;x++) if(im.px[(y*im.w+x)*4+3]){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
  return {x0,y0,x1,y1}; }
function crop(im,x0,y0,w,h){ const o={w,h,px:new Uint8Array(w*h*4)};
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const sx=x+x0, sy=y+y0; if(sx<0||sy<0||sx>=im.w||sy>=im.h) continue;
    o.px.set(im.px.subarray((sy*im.w+sx)*4,(sy*im.w+sx)*4+4),(y*w+x)*4); } return o; }
const trim=im=>{ const b=bbox(im); return crop(im,b.x0,b.y0,b.x1-b.x0+1,b.y1-b.y0+1); };
// a surface that repeats: every pixel filled (the gaps between boards show what is under them)
const solid=im=>{ for(let i=3;i<im.px.length;i+=4) im.px[i]=255; return im; };
const TOP=Math.PI/2-0.001;

const F={};
// Nine: n<k>_<pose>, k the direction
// (NINE_CACHE=<file> keeps Nine's frames between runs while the stage's things are being worked on)
const CACHE=process.env.NINE_CACHE;
let nine;
if(CACHE&&fs.existsSync(CACHE)){ const c=JSON.parse(fs.readFileSync(CACHE,'utf8')); nine={}; for(const k in c) nine[k]=c[k].map(f=>({w:f.w,h:f.h,px:Uint8Array.from(Buffer.from(f.px,'base64'))})); }
else{ nine=N.all(); if(CACHE){ const c={}; for(const k in nine) c[k]=nine[k].map(f=>({w:f.w,h:f.h,px:Buffer.from(f.px).toString('base64')})); fs.writeFileSync(CACHE,JSON.stringify(c)); } }
for(const [pose,list] of Object.entries(nine)) list.forEach((fr,k)=>{ F['n'+k+'_'+pose]=fr; });
// the saw blade, turned a third of a tooth further each time, all in one box so they line up; only the
// part above the floor is kept (its centre is 6 pixels above the floor)
{ const sw=[0,1,2].map(p=>shot(M.saw(p),40,40,[0,0,0],0,0)); let b={x0:99,y0:99,x1:-1,y1:-1};
  for(const im of sw){ const c=bbox(im); b={x0:Math.min(b.x0,c.x0),y0:Math.min(b.y0,c.y0),x1:Math.max(b.x1,c.x1),y1:Math.max(b.y1,c.y1)}; }
  const floor=20+6;
  sw.forEach((im,i)=>{ F['saw'+i]=crop(im,b.x0,b.y0,b.x1-b.x0+1,floor-b.y0); }); }
F.gate=trim(shot(M.gate(),24,78,[0,3.6,0],0,0));
F.lamp=trim(shot(M.lamp(),24,26,[0,1.15,0],0,0.15));
F.photo=trim(shot(M.photo(),32,26,[0,1.1,0],0,0));
// the window frame: where its opening is in the picture, so the game can put it round the hole in the wall
let winHole;
{ const W=2.5, H=4.6, w=64, h=60, im=shot(M.windowFrame(W,H),w,h,[0,H/2,0],0,0), b=bbox(im);
  const op=(x,y)=>im.px[(y*w+x)*4+3]>0;
  let x=Math.round(w/2-W/2/0.1-0.5), y=Math.round(h/2-(H*0.25)/0.1-0.5);
  if(op(x,y)) throw new Error('window: the pane is not empty');
  let x0=x; while(!op(x0-1,y)) x0--; let y0=y; while(!op(x,y0-1)) y0--;
  F.win=crop(im,b.x0,b.y0,b.x1-b.x0+1,b.y1-b.y0+1); winHole=[x0-b.x0,y0-b.y0]; }
// surfaces, each a tile that repeats sideways
F.boards=solid(shot(M.boards(16,4.2,5,0),160,42,[0,0,0],0,TOP));
F.plank=solid(shot(M.plank(),128,64,[0,0,0],0,TOP));
F.front=solid(shot(M.front(6.4),64,24,[0,-1.2,0],0,0));
F.plaster=solid(shot(M.plaster(9.6,8),96,80,[0,4,0],0,0));
F.base=solid(shot(M.baseboard(6.4),64,10,[0,0.4,0],0,0));

// pack into one sheet, rows left to right
const names=Object.keys(F); let X=0,Y=0,rowH=0; const SW=512; const rects={};
for(const k of names){ const f=F[k]; if(X+f.w>SW){ X=0; Y+=rowH+1; rowH=0; } rects[k]=[X,Y,f.w,f.h]; X+=f.w+1; rowH=Math.max(rowH,f.h); }
const SH=Y+rowH; const sheet=new Uint8Array(SW*SH*4);
for(const k of names){ const f=F[k], [x,y]=rects[k]; for(let r=0;r<f.h;r++) sheet.set(f.px.subarray(r*f.w*4,(r+1)*f.w*4),((y+r)*SW+x)*4); }
const png=PNG.encode(SW,SH,sheet,4);
fs.mkdirSync(path.join(ROOT,'assets/ink'),{recursive:true});
fs.writeFileSync(path.join(ROOT,'assets/ink/stage1.png'),png);
const js=`// Baked by tools/ink/bake-stage1.js from Ink Studio models. Do not edit by hand.
window.NEKO_INK_STAGE1={png:'data:image/png;base64,${png.toString('base64')}',poses:${JSON.stringify(Object.keys(N.POSES))},winHole:${JSON.stringify(winHole)},foot:${N.FH-N.AY},rects:${JSON.stringify(rects)}};
`;
fs.writeFileSync(path.join(ROOT,'js/ink-stage1.js'),js);
console.log('ink-stage1.js sheet',SW+'x'+SH,'png',png.length,'bytes, js',js.length,'bytes');
