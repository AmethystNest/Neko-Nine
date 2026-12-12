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
// Nine's frames follow the 2D design's poses. The body and the scarf are the model; the face is the
// 2D face ('mafu', cute eyes and whiskers) painted on at the head's centre, so Nine keeps its look.
const NINE={
  idle:{}, idleBlink:{blink:true},
  walk0:{legs:[[1,0],[-1,-1],[-1,-1],[1,0]]}, walk1:{bob:-1,flutter:1,tail:[[-2.1,1.5],[-2.22,1.98]]},
  walk2:{legs:[[-1,-1],[1,0],[1,0],[-1,-1]]}, walk3:{bob:-1,flutter:1,tail:[[-2.1,1.5],[-2.22,1.98]]},
  rise:{legs:[[-2,0],[-2,0],[2,-2],[2,-2]],head:[0,-1],flutter:2,tail:[[-2.2,1.05],[-2.65,0.8]]},
  apex:{legs:[[0,-2],[0,-2],[0,-2],[0,-2]],flutter:1},
  fall:{legs:[[-1,1],[1,1],[-1,1],[1,1]],head:[0,1],flutter:-1,tail:[[-2.0,1.75],[-1.95,2.2]]},
  land:{legs:[[-1,-2],[1,-2],[-1,-2],[1,-2]],bob:2,squash:1,tail:[[-2.1,1.0],[-1.95,1.45]]},
  sit:{sit:true}, sitBlink:{sit:true,blink:true}
};
const HEX=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
const C={iris:HEX('#3a6fd8'),glint:HEX('#ffffff'),pale:HEX('#9ad6ff'),lid:HEX('#4d4868'),whisker:HEX('#9aa5c8')};
function dot(im,x,y,c){ if(x<0||y<0||x>=im.w||y>=im.h) return; const i=(y*im.w+x)*4; im.px[i]=c[0]; im.px[i+1]=c[1]; im.px[i+2]=c[2]; im.px[i+3]=255; }
// the 2D face of the design 'mafu' (js/sprites.js), painted at the eyes and nose that the model projects:
// L and R are the eyes' centres, N the nose. The eye nearer the viewer keeps the 2D near eye (3 wide),
// the other the narrower far eye, so the face reads as turned toward us and not flat on one side.
function face(im,L,R,N,blink){
  const near=Math.abs(L[0]-N[0])>Math.abs(R[0]-N[0])?L:R, far=near===L?R:L;   // in a three-quarter face the near eye is the one further from the nose
  const I=C.iris,G=C.glint,Pl=C.pale;
  if(blink){ for(const dx of [-1,0,1]) dot(im,near[0]+dx,near[1],C.lid); for(const dx of [0,1]) dot(im,far[0]+dx-1,far[1],C.lid); }
  else{
    [[0,I,I],[G,I,I],[I,I,I],[0,Pl,Pl]].forEach((row,ry)=>row.forEach((v,rx)=>{ if(v) dot(im,near[0]-1+rx,near[1]-2+ry,v); }));
    [[I,I],[G,I],[I,I],[Pl,0]].forEach((row,ry)=>row.forEach((v,rx)=>{ if(v) dot(im,far[0]-1+rx,far[1]-2+ry,v); }));
  }
  // whiskers start at the cheek's edge on the nose's row and stick out past it, clear of the eye
  const my=N[1]; let edge=N[0]; for(let x=im.w-1;x>=0;x--) if(im.px[(my*im.w+x)*4+3]){ edge=x; break; }
  const mx=Math.max(edge-1,far[0]+2), W=C.whisker;
  for(const [x,y] of [[mx,my],[mx+1,my],[mx+2,my-1],[mx+3,my-1],[mx,my+1],[mx+1,my+2],[mx+2,my+2],[mx+3,my+3]]) dot(im,x,y,W);
}
function markerAt(im){ for(let y=0;y<im.h;y++) for(let x=0;x<im.w;x++){ const i=(y*im.w+x)*4; if(im.px[i+3]&&im.px[i]>200&&im.px[i+1]<80&&im.px[i+2]>200) return [x,y]; } return null; }
function nineCats(out){
  // seen from further round the front, as the first 3D Nine was, so the body shows its depth
  let shift=null; const YAW=0.7, TG=[-0.3,1.3,0];
  for(const [name,o] of Object.entries(NINE)){
    let im=shot(M.nine(o),44,30,TG,YAW);
    if(shift===null){ const b=bbox(im); shift=[Math.round(22-(b.x0+b.x1+1)/2),27-b.y1]; }
    im=crop(im,-shift[0],-shift[1],44,30);
    const at=k=>{ const p=markerAt(crop(shot(M.nine(Object.assign({},o,{marker:k})),44,30,TG,YAW),-shift[0],-shift[1],44,30)); if(!p) throw new Error('no '+k+' marker for '+name); return p; };
    face(im,at('eyeL'),at('eyeR'),at('nose'),o.blink);
    out['cat_'+name]=im;
  }
}
const hall={};
nineCats(hall);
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
