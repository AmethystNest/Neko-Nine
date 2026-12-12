#!/usr/bin/env node
// Bake the Ink Studio models into the pixel sprites nekoNine draws with ?ink.
// Usage: node tools/ink/bake.js <path to an ink-studio checkout at the pinned commit>
// Writes assets/ink/atlas.png (to look at) and js/ink-art.js (what the game loads).
const fs=require('fs'), path=require('path'), zlib=require('zlib');
const INK=path.resolve(process.argv[2]||process.env.INK_STUDIO||'');
if(!fs.existsSync(path.join(INK,'cli/render.js'))){ console.error('usage: node tools/ink/bake.js <ink-studio checkout>'); process.exit(1); }
const studio=require(INK); const {render}=require(path.join(INK,'cli/render.js')); const PNG=require(path.join(INK,'cli/png.js'));
const {makeBuilder,makeSculpt,KIT:K}=studio.load();
const M=require('./models.js')(K,makeBuilder,makeSculpt);
const ROOT=path.resolve(__dirname,'../..');
const UPP=0.1; // world units per sprite pixel
// render a world orthographically at one sprite pixel = 0.1 units; returns {w,h,px:Uint8Array RGBA}
function shot(world,w,h,target,yaw,pitch=0.22){
  const f=render(world,{t:0,w,h,px:1,yaw,pitch,ortho:true,target,transparent:true,dist:UPP*1.5*h,dither:0});
  const px=new Uint8Array(w*h*4);
  for(let i=0;i<w*h;i++){ px[i*4]=f.rgb[i*3]; px[i*4+1]=f.rgb[i*3+1]; px[i*4+2]=f.rgb[i*3+2]; px[i*4+3]=f.alpha[i]>127?255:0; }
  return {w,h,px};
}
function bbox(im){ let x0=im.w,y0=im.h,x1=-1,y1=-1;
  for(let y=0;y<im.h;y++) for(let x=0;x<im.w;x++) if(im.px[(y*im.w+x)*4+3]){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
  return {x0,y0,x1,y1}; }
function crop(im,x0,y0,w,h){ const o={w,h,px:new Uint8Array(w*h*4)};
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const sx=x+x0, sy=y+y0; if(sx<0||sy<0||sx>=im.w||sy>=im.h) continue;
    o.px.set(im.px.subarray((sy*im.w+sx)*4,(sy*im.w+sx)*4+4),(y*w+x)*4); } return o; }
const trim=im=>{ const b=bbox(im); return crop(im,b.x0,b.y0,b.x1-b.x0+1,b.y1-b.y0+1); };

const frames={};
// ---- the kitten: 44 x 30 frames, feet on row 27, the same box the hand-drawn frames use
const n=0, KIT={
  idle:{}, idleBlink:{blink:true},
  walk0:{legs:[[1,n],[-1,n-1],[-1,n-1],[1,n]]}, walk1:{legs:[[0,n],[0,n],[0,n],[0,n]],bob:-1,tail:[[-1.95,1.0],[-1.8,1.55]]},
  walk2:{legs:[[-1,n-1],[1,n],[1,n],[-1,n-1]]}, walk3:{legs:[[0,n],[0,n],[0,n],[0,n]],bob:-1,tail:[[-1.95,1.0],[-1.8,1.55]]},
  rise:{legs:[[-2,n],[-2,n],[2,n-2],[2,n-2]],head:[0,-1],tail:[[-2.0,0.75],[-2.45,0.5]]},
  apex:{legs:[[0,n-2],[0,n-2],[0,n-2],[0,n-2]]},
  fall:{legs:[[-1,n+1],[1,n+1],[-1,n+1],[1,n+1]],head:[0,1],tail:[[-1.75,1.45],[-1.45,1.8]]},
  land:{legs:[[-1,n-2],[1,n-2],[-1,n-2],[1,n-2]],bob:2,squash:1,tail:[[-1.85,0.85],[-1.8,1.2]]},
  sit:{sit:true}, sitBlink:{sit:true,blink:true}
};
function cats(out,extra){
  let shift=null;
  for(const [name,o] of Object.entries(KIT)){
    let im=shot(M.kitten(Object.assign({},o,extra)),44,30,[-0.3,1.2,0],0.7);
    if(shift===null){ const b=bbox(im); shift=[Math.round(22-(b.x0+b.x1+1)/2),27-b.y1]; }
    im=crop(im,-shift[0],-shift[1],44,30);
    out['cat_'+name]=im;
  }
}
cats(frames,{});
// ---- props, trimmed to their pixels and drawn from the bottom centre
const T=(w,h,world,target,yaw)=>trim(shot(world,w,h,target,yaw));
frames.box_block=T(48,40,M.box(29,22,1),[0,1.1,0],0.3);
frames.box_drop=T(56,44,M.box(36,25,2),[0,1.25,0],0.3);
frames.pot=T(24,28,M.pot(),[0,0.85,0],0.3);
frames.crate=T(56,36,M.crate(35,18),[0,0.9,0],0.3);
frames.lantern=T(28,26,M.lantern(),[0,0,0],0.3);
// ---- the floor: a tile 64 sprite pixels wide that wraps sideways, road top on row 0
{ const im=shot(M.floor(64,100),64,104,[0,-5,0],0); const b=bbox(im); frames.floor=crop(im,0,b.y0,64,100); }

// ---- the hallway (stage 1 in two lanes, ?lanes): Nine, a box, the robot vacuum, the door
// Nine is hand-drawn pixel art (tools/ink/nine-pixel.js): the 2D design seen a little from the front,
// shaded as round forms. The 3D model made too few pixels to hold its shape at 30 px tall.
const hall={};
Object.assign(hall,require('./nine-pixel.js').nineFrames());
hall.box=T(48,40,M.boxDry(24,17,7),[0,0.9,0],0.3);
hall.robo=T(40,24,M.robo(false),[0,0.3,0],0.3);
hall.robo_lit=T(40,24,M.robo(true),[0,0.3,0],0.3);
hall.door=T(40,56,M.door(),[0,2.1,0],0);

// ---- pack each set into one sheet, rows left to right
function pack(frames,file,global,png_out){
  const names=Object.keys(frames); let X=0,Y=0,rowH=0; const SW=256; const rects={};
  for(const k of names){ const f=frames[k]; if(X+f.w>SW){ X=0; Y+=rowH+1; rowH=0; } rects[k]=[X,Y,f.w,f.h]; X+=f.w+1; rowH=Math.max(rowH,f.h); }
  const SH=Y+rowH; const sheet=new Uint8Array(SW*SH*4);
  for(const k of names){ const f=frames[k], [x,y]=rects[k]; for(let r=0;r<f.h;r++) sheet.set(f.px.subarray(r*f.w*4,(r+1)*f.w*4),((y+r)*SW+x)*4); }
  const png=PNG.encode(SW,SH,sheet,4);
  fs.mkdirSync(path.join(ROOT,'assets/ink'),{recursive:true});
  fs.writeFileSync(path.join(ROOT,'assets/ink',png_out),png);
  const js=`// Baked by tools/ink/bake.js from Ink Studio models. Do not edit by hand.
window.${global}={png:'data:image/png;base64,${png.toString('base64')}',rects:${JSON.stringify(rects)}};
`;
  fs.writeFileSync(path.join(ROOT,'js',file),js);
  console.log(file,'sheet',SW+'x'+SH,'png',png.length,'bytes, js',js.length,'bytes');
  for(const k of names) console.log('  '+k.padEnd(14),rects[k].join(','));
}
pack(frames,'ink-art.js','NEKO_INK_ART','atlas.png');
pack(hall,'ink-hall.js','NEKO_INK_HALL','hall.png');
