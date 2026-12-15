// nekoNine EXTRA: the pixel plate. Code-painted materials and batched sprites,
// one shadow-casting key, local lamps, camera-snapped low-res light and ink.
// This file only takes care of the picture, never game state or hit tests.
(function(){
'use strict';
const T=window.THREE, TAU=Math.PI*2;
const GX={}; window.NX_GFX=GX;

// ---------------------------------------------------------------- colours and chance
function hex(s){ if(Array.isArray(s)) return s; const n=parseInt(s.slice(1),16);
  return s.length===4?[((n>>8)&15)*17,((n>>4)&15)*17,(n&15)*17]:[(n>>16)&255,(n>>8)&255,n&255]; }
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
function rng(seed){ let s=(seed>>>0)||1; return ()=>{ s=(s+0x6D2B79F5)>>>0; let t=s; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
function hsh(i){ const x=Math.sin(i*127.1+311.7)*43758.5453; return x-Math.floor(x); }
// a colour as the renderer's linear light (for materials and lamps): sRGB hex in, linear out
function lin(s){ const c=hex(s); return c.map(v=>{ v/=255; return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4); }); }
GX.hex=hex; GX.mix=mix; GX.mul=mul; GX.rng=rng; GX.hsh=hsh; GX.lin=lin;

// ---------------------------------------------------------------- pixel pictures
function Pix(w,h,seed){ this.w=w; this.h=h; this.d=new Uint8ClampedArray(w*h*4); this.r=rng(seed||7); }
const PP=Pix.prototype;
PP.wrap=function(x,y){ x=((x|0)%this.w+this.w)%this.w; y=((y|0)%this.h+this.h)%this.h; return (y*this.w+x)*4; };
PP.set=function(x,y,c,a){ const o=this.wrap(x,y), d=this.d; d[o]=c[0]; d[o+1]=c[1]; d[o+2]=c[2]; d[o+3]=a===undefined?255:a; return this; };
PP.get=function(x,y){ const o=this.wrap(x,y); return [this.d[o],this.d[o+1],this.d[o+2]]; };
PP.alpha=function(x,y,a){ this.d[this.wrap(x,y)+3]=a; return this; };
PP.fill=function(c){ c=hex(c); for(let y=0;y<this.h;y++) for(let x=0;x<this.w;x++) this.set(x,y,c); return this; };
PP.rect=function(x,y,w,h,c,a){ c=hex(c); for(let j=0;j<h;j++) for(let i=0;i<w;i++) this.set(x+i,y+j,c,a); return this; };
PP.k=function(x,y,k){ const c=this.get(x,y); return this.set(x,y,[c[0]*k,c[1]*k,c[2]*k],this.d[this.wrap(x,y)+3]); };
PP.kr=function(x,y,w,h,k){ for(let j=0;j<h;j++) for(let i=0;i<w;i++) this.k(x+i,y+j,k); return this; };
PP.tint=function(x,y,c,t){ const o=this.get(x,y); return this.set(x,y,mix(o,hex(c),t),this.d[this.wrap(x,y)+3]); };
PP.noise=function(a,b){ for(let y=0;y<this.h;y++) for(let x=0;x<this.w;x++) this.k(x,y,1+(this.r()-0.5)*a+(b?(this.r()<b?-0.12:0):0)); return this; };
PP.hl=function(x,y,w,c,a){ c=hex(c); for(let i=0;i<w;i++) this.set(x+i,y,c,a); return this; };
PP.vl=function(x,y,h,c,a){ c=hex(c); for(let j=0;j<h;j++) this.set(x,y+j,c,a); return this; };
// soft blotches: n round patches, lighter or darker
PP.blot=function(n,rad,k){ for(let i=0;i<n;i++){ const cx=this.r()*this.w, cy=this.r()*this.h, r=rad*(0.5+this.r()), kk=1+(this.r()<0.5?-k:k)*(0.5+this.r()*0.5);
  for(let y=-r;y<=r;y++) for(let x=-r;x<=r;x++){ const d=Math.hypot(x,y)/r; if(d<1&&this.r()<1-d*0.6) this.k(cx+x,cy+y,1+(kk-1)*(1-d)); } } return this; };
PP.canvas=function(){ const c=document.createElement('canvas'); c.width=this.w; c.height=this.h; const x=c.getContext('2d');
  const im=x.createImageData(this.w,this.h); im.data.set(this.d); x.putImageData(im,0,0); return c; };
GX.Pix=Pix;

// ---------------------------------------------------------------- painters
// Each returns a picture that repeats; one picture pixel is about 1.25 units of the world (a floor
// tile of 40 units is 32 pixels), the same size as one pixel of Nine.
const PAINT={
  // floorboards along x: 8 boards of 8 pixels in 64 (80 units); joints, grain, a dark gap below each
  boards(base,o){ o=o||{}; const p=new Pix(64,64,o.seed||11), B=hex(base), H=o.h||8;
    for(let b=0;b<64/H;b++){ const k=0.9+p.r()*0.2, c=mul(B,k), y0=b*H;
      p.rect(0,y0,64,H,c);
      for(let i=0;i<3;i++){ const gy=y0+1+Math.floor(p.r()*(H-2)), gx=Math.floor(p.r()*64), gl=6+Math.floor(p.r()*18); for(let x=0;x<gl;x++) p.k(gx+x,gy,0.9); }
      // A two-texel bevel survives the slanted floor's mip level.
      p.hl(0,y0,64,mul(c,1.18)); p.hl(0,y0+H-2,64,mul(c,0.86)); p.hl(0,y0+H-1,64,mul(c,0.48));
      const j=Math.floor(p.r()*64), j2=(j+24+Math.floor(p.r()*16))%64;
      for(const jx of o.long?[j]:[j,j2]){ p.vl(jx,y0,H-1,mul(c,0.48)); p.vl(jx+1,y0,H-1,mul(c,1.12)); }
      if(o.nails){ p.set(j+3,y0+2,mul(c,0.55)); p.set(j+3,y0+H-3,mul(c,0.55)); } }
    return p.noise(0.06); },
  // square tiles with grout lines; n to a side in 32 pixels
  tiles(base,grout,o){ o=o||{}; const n=o.n||2, s=32/n, p=new Pix(32,32,o.seed||12), B=hex(base), G=hex(grout);
    for(let ty=0;ty<n;ty++) for(let tx=0;tx<n;tx++){ const c=mul(B,0.94+p.r()*0.1); p.rect(tx*s,ty*s,s,s,c);
      p.hl(tx*s,ty*s+1,s-1,mul(c,1.07)); p.vl(tx*s+1,ty*s+1,s-2,mul(c,1.05));
      if(o.speck) for(let i=0;i<o.speck;i++) p.k(tx*s+2+p.r()*(s-3),ty*s+2+p.r()*(s-3),0.85); }
    for(let i=0;i<n;i++){ p.hl(0,i*s,32,mul(G,0.78)); p.vl(i*s,0,32,mul(G,0.78)); }
    return p.noise(o.noise||0.04); },
  plaster(base,o){ o=o||{}; const p=new Pix(32,32,o.seed||13).fill(base); p.noise(0.07); p.blot(3,5,0.05); return p; },
  // wallpaper: soft vertical stripes and a little repeated mark
  paper(base,stripe,o){ o=o||{}; const p=new Pix(32,32,o.seed||14).fill(base), S=hex(stripe);
    for(let x=0;x<32;x+=16){ for(let y=0;y<32;y++){ p.tint(x+3,y,S,0.55); p.tint(x+4,y,S,0.35); } }
    for(let y=4;y<32;y+=16) for(let x=10;x<32;x+=16){ p.tint(x,y,S,0.7); p.tint(x+1,y+1,S,0.5); p.tint(x-1,y+1,S,0.5); p.tint(x,y+2,S,0.7); }
    return p.noise(0.04); },
  // running bond: bricks 16x6 with mortar, a few darker and chipped
  bricks(base,mortar,o){ o=o||{}; const p=new Pix(64,64,o.seed||15).fill(mortar), B=hex(base);
    for(let r=0;r<8;r++){ const off=r%2?8:0;
      for(let c=-1;c<4;c++){ const x0=c*16+off, k=0.82+p.r()*0.3, col=o.mix&&p.r()<0.2?mix(B,hex(o.mix),0.5):mul(B,k);
        p.rect(x0+1,r*8+1,15,7,col); p.hl(x0+1,r*8+1,15,mul(col,1.1)); p.hl(x0+1,r*8+7,15,mul(col,0.8));
        if(p.r()<0.25) p.k(x0+2+Math.floor(p.r()*12),r*8+2+Math.floor(p.r()*4),0.7); } }
    return p.noise(0.08); },
  concrete(base,o){ o=o||{}; const p=new Pix(64,64,o.seed||16).fill(base); p.noise(0.1,0.04); p.blot(5,7,0.07);
    if(o.seams) { p.hl(0,0,64,mul(hex(base),0.7)); p.vl(0,0,64,mul(hex(base),0.72)); }
    if(o.cracks) for(let i=0;i<o.cracks;i++){ let x=p.r()*64, y=p.r()*64; for(let s=0;s<14;s++){ p.k(x,y,0.6); x+=p.r()<0.5?1:0; y+=p.r()<0.6?1:-0; x+=p.r()<0.2?-1:0; } }
    return p; },
  asphalt(base,o){ o=o||{}; const p=new Pix(64,64,o.seed||17).fill(base); p.noise(0.22,0.05);
    for(let i=0;i<40;i++) p.k(p.r()*64,p.r()*64,1.35); if(o.line) for(let x=0;x<64;x++) if(x%32<18) { p.tint(x,o.line,'#e8e2c8',0.75); p.tint(x,o.line+1,'#e8e2c8',0.75); }
    return p; },
  // steel plates with rivets and scratches
  metal(base,o){ o=o||{}; const p=new Pix(64,64,o.seed||18), B=hex(base);
    for(let py=0;py<2;py++) for(let px=0;px<2;px++){ const c=mul(B,0.9+p.r()*0.15); p.rect(px*32,py*32,32,32,c);
      p.hl(px*32,py*32,32,mul(c,1.18)); p.vl(px*32,py*32,32,mul(c,1.1)); p.hl(px*32,py*32+31,32,mul(c,0.6)); p.vl(px*32+31,py*32,32,mul(c,0.65));
      for(const [rx,ry] of [[3,3],[28,3],[3,28],[28,28]]){ p.set(px*32+rx,py*32+ry,mul(c,1.4)); p.set(px*32+rx+1,py*32+ry+1,mul(c,0.55)); } }
    for(let i=0;i<10;i++){ let x=p.r()*64, y=p.r()*64; const l=4+p.r()*10; for(let s=0;s<l;s++) p.k(x+s,y+s*0.3,1.12); }
    if(o.rust) for(let i=0;i<o.rust;i++) p.blot(1,4,0); if(o.rust) for(let i=0;i<o.rust*30;i++) p.tint(p.r()*64,p.r()*64,'#7a3a1c',0.35+p.r()*0.3);
    return p.noise(0.05); },
  // grating: bars every 4 pixels, dark between
  grate(base,o){ o=o||{}; const p=new Pix(32,32,o.seed||19).fill(o.hole||'#0c0b10'), B=hex(base);
    for(let y=0;y<32;y++) for(let x=0;x<32;x++){ if(x%4===0||y%8===0) p.set(x,y,mul(B,y%8===0?1.1:0.95)); }
    return p.noise(0.08); },
  hazard(o){ o=o||{}; const p=new Pix(32,32,o.seed||20);
    for(let y=0;y<32;y++) for(let x=0;x<32;x++) p.set(x,y,((x+y)>>3)%2?hex('#1d1b18'):hex(o.c||'#e0b030'));
    return p.noise(0.12,0.05); },
  tatami(o){ o=o||{}; const p=new Pix(32,32,o.seed||21).fill('#b7a56a');
    for(let y=0;y<32;y++) for(let x=0;x<32;x++) if(y%2===0) p.k(x,y,0.9);
    for(let x=0;x<32;x++){ p.set(x,0,hex('#3a3426')); p.set(x,1,hex('#4a4232')); }
    return p.noise(0.05); },
  // One woven piece, not a crop of a repeating tile. Preserve whole
  // diamonds at the corners and a double selvedge along the edge.
  rug(c1,c2,o){
    const p=new Pix(160,96,(o&&o.seed)||22), yarn=hex(c1);
    const base=mul(yarn,0.72), thread=mul(hex(c2),1.16);
    for(let y=0;y<p.h;y++) for(let x=0;x<p.w;x++){
      const edge=Math.min(x,y,p.w-1-x,p.h-1-y);
      const dx=Math.abs(x%16-7.5), dy=Math.abs(y%16-7.5);
      const stitch=dx+dy, accent=(dx<=1||dy<=1)&&stitch<=3;
      const value=edge<2?0:edge<4?0.92:edge<6?0.17:edge<8?0.65:
        stitch===7||stitch===8?0.75:accent?1:stitch<6?0.05:0.22;
      p.set(x,y,mix(base,thread,value));
    }
    return p.noise(0.045);
  },
  water(o){ o=o||{}; const p=new Pix(64,64,o.seed||23).fill(o.c||'#14303a');
    for(let i=0;i<22;i++){ const x=p.r()*64, y=p.r()*64, l=3+p.r()*7; for(let s=0;s<l;s++) p.tint(x+s,y,'#8fd0d8',0.35+p.r()*0.2); }
    return p.noise(0.08); },
  // wainscot: vertical boards
  vboards(base,o){ o=o||{}; const p=new Pix(32,32,o.seed||24), B=hex(base);
    for(let b=0;b<4;b++){ const c=mul(B,0.9+p.r()*0.16); p.rect(b*8,0,8,32,c); p.vl(b*8,0,32,mul(c,0.6)); p.vl(b*8+1,0,32,mul(c,1.12)); }
    return p.noise(0.06); },
  // flagstones, laid in a loose grid
  stone(base,o){ o=o||{}; const p=new Pix(32,32,o.seed||25), B=hex(base), G=hex(o.grout||'#2a2724');
    p.fill(G);
    const cells=[[0,0,15,15],[16,0,15,10],[16,11,15,20],[0,16,9,15],[10,16,5,15]];
    for(const [x,y,w,h] of cells){ const c=mul(B,0.88+p.r()*0.18); p.rect(x+1,y+1,w-1,h-1,c); p.hl(x+1,y+1,w-1,mul(c,1.12)); p.vl(x+1,y+1,h-1,mul(c,1.06)); }
    return p.noise(0.08); },
  gravel(base,o){ o=o||{}; const p=new Pix(32,32,o.seed||26).fill(base);
    for(let i=0;i<160;i++){ const x=p.r()*32, y=p.r()*32, k=0.6+p.r()*0.8; p.k(x,y,k); p.k(x+1,y,k*0.95); }
    return p.noise(0.1); },
  fabric(base,o){ o=o||{}; const p=new Pix(32,32,o.seed||27).fill(base);
    for(let y=0;y<32;y++) for(let x=0;x<32;x++) if((x+y)%2===0) p.k(x,y,0.94);
    return p.noise(0.05); },
  // a plain colour (still a picture, so it takes the same light and fog as everything else)
  flat(base){ return new Pix(4,4,1).fill(base); }
};
GX.PAINT=PAINT;

// ---------------------------------------------------------------- textures and materials
const TEX={}, MAT={};
let maxAniso=1;
function texOf(pix,o){ o=o||{};
  const t=new T.CanvasTexture(pix.canvas());
  t.colorSpace=T.SRGBColorSpace; t.magFilter=T.NearestFilter; t.minFilter=o.smooth?T.LinearMipmapLinearFilter:T.NearestMipmapLinearFilter;
  t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=o.smooth?Math.min(4,maxAniso):1; t.generateMipmaps=true; return t; }
GX.texOf=texOf;
// a material: a painter (name and its arguments), the world size one repeat of it covers, and how
// it takes the light. Kept by key, so asking twice gives the same one.
//   o.shiny: wet or polished (Phong highlights); o.glow: light of its own (not lit, bright);
//   o.tint: a colour over it; o.alpha: cut-out at half alpha; o.side: 2 for both faces
GX.mat=function(key,paint,args,size,o){
  if(MAT[key]) return MAT[key]; o=o||{};
  const pix=typeof paint==='function'?paint():PAINT[paint].apply(null,args||[]);
  const tex=TEX[key]=texOf(pix,o);
  let m;
  const common={map:tex,vertexColors:true,side:o.side||T.FrontSide};
  if(o.glow) m=new T.MeshBasicMaterial(Object.assign(common,{color:new T.Color(o.glow,o.glow,o.glow)}));
  else if(o.shiny) m=new T.MeshPhongMaterial(Object.assign(common,{shininess:o.shiny,specular:new T.Color(o.spec||0.35,o.spec||0.35,o.spec||0.35)}));
  else m=new T.MeshLambertMaterial(common);
  if(o.tint){ const c=lin(o.tint); m.color.setRGB(c[0]*(o.glow||1),c[1]*(o.glow||1),c[2]*(o.glow||1)); }
  if(o.alpha){ m.alphaTest=0.5; }
  if(o.transparent){ m.transparent=true; m.opacity=o.opacity===undefined?0.7:o.opacity; m.depthWrite=false; }
  if(o.emissive){ const c=lin(o.emissive); m.emissive=new T.Color(c[0],c[1],c[2]); if(o.emissiveMap) m.emissiveMap=tex; }
  m.userData.size=size||40; m.userData.key=key;
  MAT[key]=m; return m;
};
// a plain material without a picture
GX.plain=function(key,color,o){
  if(MAT[key]) return MAT[key]; o=o||{};
  const c=lin(color);
  let m;
  if(o.glow) m=new T.MeshBasicMaterial({color:new T.Color(c[0]*o.glow,c[1]*o.glow,c[2]*o.glow),vertexColors:true,side:o.side||T.FrontSide,fog:o.fog!==false});
  else if(o.shiny) m=new T.MeshPhongMaterial({color:new T.Color(c[0],c[1],c[2]),vertexColors:true,shininess:o.shiny,specular:new T.Color(o.spec||0.3,o.spec||0.3,o.spec||0.3),side:o.side||T.FrontSide});
  else m=new T.MeshLambertMaterial({color:new T.Color(c[0],c[1],c[2]),vertexColors:true,side:o.side||T.FrontSide});
  if(o.transparent){ m.transparent=true; m.opacity=o.opacity===undefined?0.6:o.opacity; m.depthWrite=false; }
  if(o.emissive){ const e=lin(o.emissive); m.emissive=new T.Color(e[0],e[1],e[2]); }
  m.userData.size=40; m.userData.key=key; MAT[key]=m; return m;
};
GX.MAT=MAT; GX.TEX=TEX;

// ---------------------------------------------------------------- the decal sheet
// Signs, posters, photos, windows: drawn once with the canvas into one big sheet. decal(name, w, h,
// draw) keeps a place in it; draw(ctx, w, h) paints there. Lit (it takes the room's light) or glowing.
const DEC={cv:null,ctx:null,x:0,y:0,row:0,S:1024,rects:{},tex:null,dirty:false};
GX.decal=function(name,w,h,draw){
  if(DEC.rects[name]) return DEC.rects[name];
  if(!DEC.cv){ DEC.cv=document.createElement('canvas'); DEC.cv.width=DEC.cv.height=DEC.S; DEC.ctx=DEC.cv.getContext('2d'); }
  if(DEC.x+w+2>DEC.S){ DEC.x=0; DEC.y+=DEC.row+2; DEC.row=0; }
  const x=DEC.x+1, y=DEC.y+1; DEC.x+=w+2; DEC.row=Math.max(DEC.row,h);
  const c=DEC.ctx; c.save(); c.beginPath(); c.rect(x,y,w,h); c.clip(); c.translate(x,y); draw(c,w,h); c.restore();
  // a margin of the same colours round it, so the picture never bleeds into its neighbour
  try{ c.drawImage(DEC.cv,x,y,w,1,x,y-1,w,1); c.drawImage(DEC.cv,x,y+h-1,w,1,x,y+h,w,1); c.drawImage(DEC.cv,x,y-1,1,h+2,x-1,y-1,1,h+2); c.drawImage(DEC.cv,x+w-1,y-1,1,h+2,x+w,y-1,1,h+2); }catch(_){}
  const S=DEC.S, r=[x/S,1-(y+h)/S,(x+w)/S,1-y/S];
  DEC.rects[name]=r; DEC.dirty=true; return r;
};
function decTex(){ if(!DEC.tex){ DEC.tex=new T.CanvasTexture(DEC.cv); DEC.tex.colorSpace=T.SRGBColorSpace; DEC.tex.magFilter=T.NearestFilter; DEC.tex.minFilter=T.LinearMipmapLinearFilter; DEC.tex.anisotropy=Math.min(4,maxAniso); }
  if(DEC.dirty){ DEC.tex.needsUpdate=true; DEC.dirty=false; } return DEC.tex; }
GX.decalMat=function(kind){ const key='decal:'+kind; if(MAT[key]) return MAT[key];
  if(!DEC.cv) GX.decal('_blank',4,4,(c)=>{ c.fillStyle='#fff'; c.fillRect(0,0,4,4); });
  let m;
  if(kind==='glow') m=new T.MeshBasicMaterial({map:decTex(),vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false});
  else if(kind==='lit') m=new T.MeshLambertMaterial({map:decTex(),vertexColors:true,alphaTest:0.5,side:T.DoubleSide});
  else if(kind==='wet') m=new T.MeshPhongMaterial({map:decTex(),vertexColors:true,alphaTest:0.5,shininess:110,specular:new T.Color(0.32,0.36,0.42)});
  else m=new T.MeshBasicMaterial({map:decTex(),vertexColors:true,alphaTest:0.5,side:T.DoubleSide});
  m.userData.size=40; m.userData.decal=true; MAT[key]=m; return m; };
GX.decalsDone=function(){ if(DEC.tex) decTex(); };
GX.resetDecals=function(){ if(!DEC.cv) return; DEC.ctx.clearRect(0,0,DEC.S,DEC.S); DEC.x=DEC.y=DEC.row=0; DEC.rects={}; DEC.dirty=true; };

// ---------------------------------------------------------------- building geometry
// Quads go into buckets by material and become one mesh each (one draw call per material). The
// picture is laid on in world units (a material's size per repeat), so everything shares one grain.
function Builder(o){ this.parts=new Map(); this.o=o||{}; }
const BP=Builder.prototype;
BP.bucket=function(m){ let b=this.parts.get(m); if(!b){ b={p:[],n:[],u:[],c:[]}; this.parts.set(m,b); } return b; };
// a, b, c, d: corners counter-clockwise seen from the front. o.uv [u0,v0,u1,v1] a picture rect
// (else laid by position); o.ao corner shades; o.tint a colour [r,g,b] 0..1 (or a hex string);
// o.uo [du,dv] shifts the laid picture (so like things do not look stamped)
BP.quad=function(m,a,b,c,d,o){
  o=o||{}; const B=this.bucket(m), S=m.userData.size||40;
  // the facing from the two diagonals: right for any quad, a triangle (two corners the same, as
  // round tops are) too. A zero normal would light as NaN and the glow would spread it in blocks
  const ux=c[0]-a[0],uy=c[1]-a[1],uz=c[2]-a[2],vx=d[0]-b[0],vy=d[1]-b[1],vz=d[2]-b[2];
  let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx; const nl=Math.hypot(nx,ny,nz);
  if(nl<1e-9){ nx=0; ny=1; nz=0; } else { nx/=nl; ny/=nl; nz/=nl; }
  const P=[a,b,c,d], U=[];
  if(o.uv){ const r=o.uv; U.push([r[0],r[1]],[r[2],r[1]],[r[2],r[3]],[r[0],r[3]]); }
  else { const du=o.uo?o.uo[0]:0, dv=o.uo?o.uo[1]:0, ax=Math.abs(nx), ay=Math.abs(ny), az=Math.abs(nz);
    for(const q of P){ let u,v;
      if(ay>=ax&&ay>=az){ u=q[0]/S; v=ny>0?-q[2]/S:q[2]/S; }
      else if(az>=ax){ u=nz>0?q[0]/S:-q[0]/S; v=q[1]/S; }
      else { u=nx>0?-q[2]/S:q[2]/S; v=q[1]/S; }
      U.push([u+du,v+dv]); } }
  const tc=o.tint?(typeof o.tint==='string'?lin(o.tint):o.tint):null, ao=o.ao;
  for(const t of [0,1,2,0,2,3]){
    const q=P[t]; B.p.push(q[0],q[1],q[2]); B.n.push(nx,ny,nz); B.u.push(U[t][0],U[t][1]);
    const k=ao?ao[t]:1; B.c.push((tc?tc[0]:1)*k,(tc?tc[1]:1)*k,(tc?tc[2]:1)*k);
  }
  return this;
};
// a box; o.skip: faces left out ('t' top, 'f' front +z, 'b' back, 'r' right +x, 'l' left, 'B'
// bottom, which is left out unless o.bottom); o.mats: a material per face; o.ao: how dark the sides
// are at their feet (default: dark where it stands on the floor)
BP.box=function(m,x0,y0,z0,x1,y1,z1,o){
  o=o||{}; const sk=o.skip||'', M=f=>(o.mats&&o.mats[f])||m, a=o.ao===undefined?(y0<=0.5?0.58:0.86):o.ao, A=[a,a,1,1];
  const base={tint:o.tint,uo:o.uo};
  if(!sk.includes('t')) this.quad(M('t'),[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],Object.assign({},base,{uv:o.uvTop}));
  if(!sk.includes('f')) this.quad(M('f'),[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],Object.assign({},base,{ao:A,uv:o.uvFront}));
  if(!sk.includes('b')) this.quad(M('b'),[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],Object.assign({},base,{ao:A}));
  if(!sk.includes('r')) this.quad(M('r'),[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],Object.assign({},base,{ao:A,uv:o.uvSide}));
  if(!sk.includes('l')) this.quad(M('l'),[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],Object.assign({},base,{ao:A,uv:o.uvSide}));
  if(o.bottom) this.quad(M('B'),[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],base);
  return this;
};
// a round thing standing up: radius r0 at the foot, r1 at the top
BP.cyl=function(m,cx,y0,cz,r0,r1,h,seg,o){
  o=o||{}; const y1=y0+h, P=(r,a,y)=>[cx+Math.cos(a)*r,y,cz+Math.sin(a)*r], a=o.ao===undefined?(y0<=0.5?0.6:0.9):o.ao;
  for(let i=0;i<seg;i++){ const t0=i/seg*TAU+(o.rot||0), t1=(i+1)/seg*TAU+(o.rot||0);
    this.quad(m,P(r0,t1,y0),P(r0,t0,y0),P(r1,t0,y1),P(r1,t1,y1),{tint:o.tint,ao:[a,a,1,1]});
    if(!o.open) this.quad(o.capMat||m,[cx,y1,cz],P(r1,t1,y1),P(r1,t0,y1),[cx,y1,cz],{tint:o.capTint||o.tint}); }
  return this;
};
// a flat piece of picture standing in the world (a sign, a poster): centre x,y,z, half sizes; facing +z
BP.card=function(m,x,y,z,hw,hh,uv,o){ o=o||{};
  if(o.flat) return this.quad(m,[x-hw,y,z+hh],[x+hw,y,z+hh],[x+hw,y,z-hh],[x-hw,y,z-hh],{uv,tint:o.tint});
  return this.quad(m,[x-hw,y-hh,z],[x+hw,y-hh,z],[x+hw,y+hh,z],[x-hw,y+hh,z],{uv,tint:o.tint}); };
// one mesh per material; props cast shadows, everything takes them
BP.build=function(parent,o){
  o=o||{}; const out=[];
  for(const [m,b] of this.parts){ if(!b.p.length) continue;
    if(m.isMeshLambertMaterial||m.isMeshPhongMaterial) m.onBeforeCompile=paintLight;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.p,3)); g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(b.u,2)); g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,m); mesh.castShadow=!!o.cast&&!m.userData.decal&&!(m.isMeshBasicMaterial); mesh.receiveShadow=o.receive!==false&&!m.isMeshBasicMaterial;
    mesh.matrixAutoUpdate=!!o.moves; if(!o.moves) mesh.updateMatrix();
    if(m.transparent) mesh.renderOrder=3;
    parent.add(mesh); out.push(mesh); }
  this.parts.clear(); return out;
};
GX.Builder=Builder;

// ---------------------------------------------------------------- soft light, sparks and shadows
// One picture holds the shapes the glows are cut from; quads of it go into a few batches (one draw
// call each, however many quads), rebuilt every frame.
const FXS=[256,256];
const FX={SOFT:[0,0,64,64],SQ:[72,8,48,48],FADE:[128,0,64,64],RING:[192,0,64,64],BEAM:[0,64,64,64],STAR:[64,64,64,64],STREAK:[128,64,64,64],CONE:[192,64,64,64],
  PANE:[0,128,64,64],PANE2:[64,128,64,64],LEAF:[128,128,64,64],DISC:[192,128,64,64],SHAFT:[0,192,64,64],GLINT:[64,192,64,64],PAW:[128,192,64,64],RAIN:[192,192,64,64]};
GX.FX=FX;
let fxTex=null;
function makeFxTex(){
  const c=document.createElement('canvas'); c.width=FXS[0]; c.height=FXS[1]; const x=c.getContext('2d');
  const g=x.createRadialGradient(32,32,0,32,32,32);
  for(const [s,a] of [[0,1],[0.18,0.78],[0.4,0.38],[0.62,0.14],[0.82,0.035],[1,0]]) g.addColorStop(s,'rgba(255,255,255,'+a+')');
  x.fillStyle=g; x.fillRect(0,0,64,64);
  x.fillStyle='#fff'; x.fillRect(64,0,64,64);
  let l=x.createLinearGradient(0,0,0,64); for(const [s,a] of [[0,0.9],[0.3,0.45],[0.65,0.12],[1,0]]) l.addColorStop(s,'rgba(255,255,255,'+a+')');
  x.fillStyle=l; x.fillRect(128,0,64,64);
  // a ring (splashes, shockwaves)
  const rg=x.createRadialGradient(224,32,0,224,32,32); for(const [s,a] of [[0,0],[0.55,0],[0.78,0.9],[0.9,0.35],[1,0]]) rg.addColorStop(s,'rgba(255,255,255,'+a+')');
  x.fillStyle=rg; x.fillRect(192,0,64,64);
  // a beam: bright in the middle row, soft to the edges (lasers, light shafts)
  l=x.createLinearGradient(0,64,0,128); for(const [s,a] of [[0,0],[0.3,0.25],[0.46,0.9],[0.5,1],[0.54,0.9],[0.7,0.25],[1,0]]) l.addColorStop(s,'rgba(255,255,255,'+a+')');
  x.fillStyle=l; x.fillRect(0,64,64,64);
  // a four-pointed sparkle
  const sg=x.createRadialGradient(96,96,0,96,96,30); sg.addColorStop(0,'rgba(255,255,255,1)'); sg.addColorStop(0.25,'rgba(255,255,255,.35)'); sg.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=sg; x.fillRect(64,64,64,64); x.fillStyle='rgba(255,255,255,.9)'; x.fillRect(95,68,2,56); x.fillRect(68,95,56,2);
  // a streak (rain): a thin line, soft at both ends
  l=x.createLinearGradient(0,64,0,128); for(const [s,a] of [[0,0],[0.35,0.8],[0.8,1],[1,0]]) l.addColorStop(s,'rgba(255,255,255,'+a+')');
  x.fillStyle=l; x.fillRect(158,64,4,64);
  // a cone of light from the top edge, widening and fading downward
  for(let yy=0;yy<64;yy++){ const t=yy/63, half=6+t*26, a=(1-t)*(1-t)*0.95; const gg=x.createLinearGradient(224-half,0,224+half,0);
    gg.addColorStop(0,'rgba(255,255,255,0)'); gg.addColorStop(0.5,'rgba(255,255,255,'+a+')'); gg.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=gg; x.fillRect(224-half,64+yy,half*2,1); }
  // window light on the floor: four panes (and two), soft edged
  const pane=(px,py,w,h)=>{ for(let i=0;i<6;i++){ x.fillStyle='rgba(255,255,255,'+(i<5?0.17:0.2)+')'; x.fillRect(px+i,py+i,w-2*i,h-2*i); } };
  pane(4,132,27,27); pane(33,132,27,27); pane(4,161,27,27); pane(33,161,27,27);
  pane(68,132,27,56); pane(97,132,27,56);
  // dappled leaf shadow-light (through trees): blots of light
  let sd=7; const rr=()=>{ sd=(sd*16807)%2147483647; return sd/2147483647; };
  for(let i=0;i<26;i++){ const cx=134+rr()*52, cy=134+rr()*52, rad=3+rr()*7, gg=x.createRadialGradient(cx,cy,0,cx,cy,rad); gg.addColorStop(0,'rgba(255,255,255,.55)'); gg.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=gg; x.fillRect(cx-rad,cy-rad,rad*2,rad*2); }
  // a hard-edged disc (spotlights, round lamps on the floor)
  const dg=x.createRadialGradient(224,160,0,224,160,30); for(const [s0,a] of [[0,1],[0.7,0.85],[0.86,0.5],[1,0]]) dg.addColorStop(s0,'rgba(255,255,255,'+a+')');
  x.fillStyle=dg; x.fillRect(192,128,64,64);
  // a shaft of light: soft at both sides, fading from its top (the window) to its foot
  for(let yy=0;yy<64;yy++){ const t=yy/63, a=0.9*(1-t*0.85), gg=x.createLinearGradient(0,0,64,0);
    gg.addColorStop(0,'rgba(255,255,255,0)'); gg.addColorStop(0.22,'rgba(255,255,255,'+a*0.8+')'); gg.addColorStop(0.5,'rgba(255,255,255,'+a+')'); gg.addColorStop(0.78,'rgba(255,255,255,'+a*0.8+')'); gg.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle=gg; x.fillRect(0,192+yy,64,1); }
  // a glint: a thin bright cross (on glass, water, metal)
  const gl=x.createRadialGradient(96,224,0,96,224,8); gl.addColorStop(0,'rgba(255,255,255,1)'); gl.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=gl; x.fillRect(80,208,32,32);
  for(const [ww,hh,aa] of [[60,2,0.6],[2,40,0.5]]){ const lg=x.createRadialGradient(96,224,0,96,224,30); lg.addColorStop(0,'rgba(255,255,255,'+aa+')'); lg.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=lg; x.fillRect(96-ww/2,224-hh/2,ww,hh); }
  // Paw print and stepped raindrop, painted to integer texels in the two
  // remaining cells. Upright on screen = toward -z when laid on the floor.
  x.fillStyle='#fff';
  const beans=['..##.##..','..##.##..','##.....##','##.###.##','..#####..','.#######.','.#######.','..##.##..'];
  beans.forEach((row,y)=>{ for(let i=0;i<row.length;i++) if(row[i]==='#') x.fillRect(129+7*i,196+7*y,7,7); });
  for(let i=0;i<8;i++){
    x.fillStyle='rgba(255,255,255,'+[0.16,0.27,0.4,0.55,0.7,0.84,1,0.72][i]+')';
    x.fillRect(204,192+i*8,40,8);
  }
  const t=new T.CanvasTexture(c); t.generateMipmaps=false; t.minFilter=t.magFilter=T.NearestFilter; return t;
}
// a batch of quads, rebuilt each frame
function Dyn(scene,max,add,order){
  this.max=max; this.n=0;
  this.pos=new Float32Array(max*12); this.col=new Float32Array(max*16); this.uv=new Float32Array(max*8);
  const idx=new Uint16Array(max*6); for(let i=0;i<max;i++){ const a=i*4, o=i*6; idx[o]=a; idx[o+1]=a+1; idx[o+2]=a+2; idx[o+3]=a; idx[o+4]=a+2; idx[o+5]=a+3; }
  const g=new T.BufferGeometry(); g.setIndex(new T.BufferAttribute(idx,1));
  const at=(arr,k)=>{ const a=new T.BufferAttribute(arr,k); a.setUsage(T.DynamicDrawUsage); return a; };
  g.setAttribute('position',this.pa=at(this.pos,3)); g.setAttribute('color',this.ca=at(this.col,4)); g.setAttribute('uv',this.ua=at(this.uv,2));
  this.m=new T.Mesh(g,new T.MeshBasicMaterial({map:fxTex,vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,blending:add?T.AdditiveBlending:T.NormalBlending,fog:!add}));
  this.m.frustumCulled=false; this.m.renderOrder=order||0; this.g=g; scene.add(this.m);
}
const DP=Dyn.prototype;
DP.q=function(x,y,z,rx,ry,rz,ux,uy,uz,r,g,b,a,cell){
  if(this.n>=this.max||a<=0.003) return;
  const i=this.n++, p=this.pos, o=i*12;
  p[o]=x-rx-ux; p[o+1]=y-ry-uy; p[o+2]=z-rz-uz;   p[o+3]=x+rx-ux; p[o+4]=y+ry-uy; p[o+5]=z+rz-uz;
  p[o+6]=x+rx+ux; p[o+7]=y+ry+uy; p[o+8]=z+rz+uz; p[o+9]=x-rx+ux; p[o+10]=y-ry+uy; p[o+11]=z-rz+uz;
  const c=this.col; for(let j=i*16,e=j+16;j<e;j+=4){ c[j]=r; c[j+1]=g; c[j+2]=b; c[j+3]=a; }
  // (a texel inside the cell's edge: the neighbouring cell never bleeds in as a thin line)
  const cl=cell||FX.SOFT, u=this.uv, m=i*8, u0=(cl[0]+1)/FXS[0], u1=(cl[0]+cl[2]-1)/FXS[0], v0=1-(cl[1]+cl[3]-1)/FXS[1], v1=1-(cl[1]+1)/FXS[1];
  u[m]=u0; u[m+1]=v0; u[m+2]=u1; u[m+3]=v0; u[m+4]=u1; u[m+5]=v1; u[m+6]=u0; u[m+7]=v1;
};
// facing the camera (it only slides, so "facing" is the same everywhere): BB_UY/UZ is screen-up
let BB_UY=1, BB_UZ=0;
DP.bb=function(x,y,z,s,r,g,b,a,cell,sy){ const h=s*(sy||1); this.q(x,y,z,s,0,0,SLANT*BB_UZ*h,BB_UY*h,BB_UZ*h,r,g,b,a,cell); };
// lying on the floor, w across and d deep, turned by ang
DP.fl=function(x,y,z,w,d,r,g,b,a,cell,ang){
  if(!ang){ this.q(x,y,z,w,0,0,0,0,-d,r,g,b,a,cell); return; }
  const cs=Math.cos(ang), sn=Math.sin(ang); this.q(x,y,z,w*cs,0,-w*sn,-d*sn,0,-d*cs,r,g,b,a,cell); };
// standing up like a wall: w across, h up (from y), facing +z
DP.up=function(x,y,z,w,h,r,g,b,a,cell){ this.q(x,y+h,z,w,0,0,0,h,0,r,g,b,a,cell); };
// a beam from p to q, thickness t, its broad side to the camera
DP.beam=function(x0,y0,z0,x1,y1,z1,t,r,g,b,a,cell){
  const dx=x1-x0, dy=y1-y0, dz=z1-z0, L=Math.hypot(dx,dy,dz)||1;
  // across: the beam's direction crossed with the direction to the camera
  const cx=0, cy=BB_UZ, cz=-BB_UY; // toward the camera, roughly (its back is screen-up turned)
  let ax=dy*cz-dz*cy, ay=dz*cx-dx*cz, az=dx*cy-dy*cx; const al=Math.hypot(ax,ay,az)||1; ax*=t/al; ay*=t/al; az*=t/al;
  this.q((x0+x1)/2,(y0+y1)/2,(z0+z1)/2,dx/2,dy/2,dz/2,ax,ay,az,r,g,b,a,cell||FX.BEAM);
};
DP.end=function(){
  const n=this.n; this.g.setDrawRange(0,n*6); this.m.visible=n>0;
  if(n) for(const [a,k] of [[this.pa,12],[this.ca,16],[this.ua,8]]){ if(a.clearUpdateRanges){ a.clearUpdateRanges(); a.addUpdateRange(0,n*k); } a.needsUpdate=true; }
  this.n=0;
};
GX.Dyn=Dyn;

// ---------------------------------------------------------------- little things flying about
const PARTS=[], PKIND={
  dust:{c:[0.89,0.83,0.72],a:0.7,g:-60,drag:3,s:6,life:0.6},  chip:{c:[0.63,0.42,0.24],a:1,g:-900,drag:0.5,s:3.4,sq:1,life:0.7},
  spark:{c:[2.4,1.5,0.6],a:1,g:-700,drag:0.8,s:2.4,add:1,life:0.5}, glow:{c:[1.6,1.3,0.75],a:0.9,g:40,drag:2,s:4.2,add:1,life:0.8},
  puff:{c:[0.85,0.82,0.92],a:0.5,g:30,drag:4,s:9,life:0.7}, blue:{c:[0.6,1.1,1.8],a:0.95,g:50,drag:2.2,s:4.4,add:1,life:0.9},
  paper:{c:[0.93,0.9,0.84],a:1,g:-500,drag:1.6,s:3,sq:1,life:0.9}, step:{c:[0.8,0.74,0.66],a:0.38,g:20,drag:5,s:5,life:0.45},
  drop:{c:[0.75,0.9,1.3],a:0.85,g:-800,drag:0.6,s:2,sq:1,add:1,life:0.6}, air:{c:[0.82,0.8,0.9],a:0.22,g:12,drag:5,s:12,life:0.5},
  splash:{c:[0.7,0.85,1],a:0.8,g:-700,drag:1,s:2.4,sq:1,life:0.5}, glass:{c:[0.8,0.95,1.1],a:0.9,g:-900,drag:0.4,s:2.6,sq:1,life:0.9},
  steam:{c:[0.9,0.9,0.95],a:0.3,g:60,drag:2,s:14,life:1.1}, ember:{c:[2.6,1.1,0.35],a:1,g:30,drag:1.2,s:1.8,add:1,life:1.2},
  feather:{c:[0.12,0.12,0.16],a:1,g:-120,drag:3,s:3.2,sq:1,life:1.3}, leaf:{c:[0.45,0.5,0.3],a:1,g:-160,drag:2.5,s:3,sq:1,life:1.4},
  stone:{c:[0.45,0.42,0.4],a:1,g:-1000,drag:0.4,s:4,sq:1,life:0.8}, shadow:{c:[0.02,0.02,0.05],a:0.75,g:40,drag:2.5,s:8,life:0.9},
  star:{c:[1.5,1.4,1.1],a:1,g:0,drag:2.5,s:5,add:1,star:1,life:0.7}
};
for(let i=0;i<260;i++) PARTS.push({life:0});
let pNext=0;
GX.groundAt=()=>0;    // the game tells where the floor is (particles bounce on it)
GX.emit=function(kind,x,y,z,n,sp,up,ring,col){
  const K=PKIND[kind]; if(!K) return;
  for(let i=0;i<n;i++){
    const p=PARTS[pNext=(pNext+1)%PARTS.length], a=ring?(i/n)*TAU+Math.random()*0.3:Math.random()*TAU, v=(ring?0.8+Math.random()*0.3:0.4+Math.random()*0.6)*(sp||80);
    p.k=K; p.x=x; p.y=y; p.z=z; p.vx=Math.cos(a)*v; p.vz=Math.sin(a)*v*0.7; p.vy=(up||60)*(0.5+Math.random());
    p.life=p.max=K.life*(0.55+Math.random()*0.6); p.s=K.s*(0.6+Math.random()*0.8); p.rot=Math.random()*TAU; p.c=col||K.c;
  }
};
GX.stepParts=function(dt){
  for(const p of PARTS){ if(p.life<=0) continue; p.life-=dt;
    const dr=Math.exp(-p.k.drag*dt); p.vx*=dr; p.vz*=dr; p.vy=p.vy*dr+p.k.g*dt;
    p.x+=p.vx*dt; p.y+=p.vy*dt; p.z+=p.vz*dt; p.rot+=dt*(p.vx*0.05+(p.k===PKIND.feather||p.k===PKIND.leaf?3:0));
    if(!p.k.add&&p.k.g<0){ const gy=GX.groundAt(p.x,p.z); if(p.y<gy+0.5&&p.y>gy-8){ p.y=gy+0.5; p.vy*=-0.3; p.vx*=0.6; p.vz*=0.6; } }
  }
};
GX.drawParts=function(D,A){
  for(const p of PARTS){ if(p.life<=0) continue;
    const K=p.k, f=Math.min(1,p.life/(p.max*0.45)), big=K===PKIND.puff||K===PKIND.air||K===PKIND.steam||K===PKIND.shadow, s=p.s*(K.sq?1:0.55+0.45*f)*(big?1.6-0.6*f:1);
    // Keep the flight continuous; snap the cel, not the underlying motion.
    const b=K.add?A:D, a=K.a*Math.ceil(f*5)/5, c=p.c;
    if(K.sq){
      const rot=Math.round(p.rot/(TAU/8))*(TAU/8), size=Math.max(1.2,Math.round(s)*0.5);
      const cs=Math.cos(rot)*size, sn=Math.sin(rot)*size, length=K===PKIND.feather||K===PKIND.leaf?1.7:1;
      b.q(p.x,p.y,p.z,cs,sn*BB_UY,sn*BB_UZ,-sn*length,cs*length*BB_UY,cs*length*BB_UZ,c[0],c[1],c[2],a,FX.SQ);
    } else if(K.star||K===PKIND.glow||K===PKIND.blue){
      b.bb(p.x,p.y,p.z,Math.max(3,Math.round(s*1.3)),c[0],c[1],c[2],a,FX.STAR);
    } else if(big) b.bb(p.x,p.y,p.z,Math.round(s),c[0],c[1],c[2],a,FX.SOFT);
    else b.bb(p.x,p.y,p.z,Math.max(1.2,Math.round(s*0.45)),c[0],c[1],c[2],a*(K.add?1:0.65),K.add?FX.SQ:FX.DISC);
  }
};
GX.clearParts=function(){ for(const p of PARTS) p.life=0; };

// ---------------------------------------------------------------- rain
// Streaks round the camera, falling and slanting with the wind; where one lands, a small ring.
const RAIN={on:0,drops:[],rings:[],wind:0,seed:rng(42)};
GX.rainFloor=()=>true; // overridden by the game: the entire ripple must fit on solid floor
for(let i=0;i<320;i++) RAIN.drops.push({x:0,y:0,z:0,v:0});
for(let i=0;i<70;i++) RAIN.rings.push({x:0,z:0,t:9,y:0});
let ringI=0;
GX.rain=function(level,wind){
  RAIN.on=level||0; RAIN.wind=wind||0; RAIN.seed=rng(42); ringI=0;
  for(const d of RAIN.drops) d.v=0;
  for(const r of RAIN.rings) r.t=9;
};
GX.drawRain=function(A,dt,cx,cz,tint,quality){
  if(!RAIN.on) return;
  const density=quality===0?0.5:quality===1?0.75:1;
  const n=Math.floor(RAIN.drops.length*density*Math.min(1,RAIN.on/2)), c=tint||[0.55,0.62,0.85], x0=cx-700, wv=RAIN.wind, rnd=RAIN.seed;
  for(let i=0;i<n;i++){ const d=RAIN.drops[i];
    if(!d.v){ d.v=840+rnd()*320; d.x=x0+rnd()*1400; d.z=cz-330+rnd()*700; d.y=rnd()*420; }
    d.y-=d.v*dt; d.x+=wv*dt;
    d.x=((d.x-x0)%1400+1400)%1400+x0;
    const gy=GX.groundAt(d.x,d.z);
    if(d.y<Math.max(gy,-220)){
      // Narrow rails and poles have collision tops high above the floor.
      // Never project their hit rings onto the skyline or straddle an opening.
      if(gy===0&&i%2===0&&GX.rainFloor(d.x,d.z)){
        const r=RAIN.rings[ringI=(ringI+1)%RAIN.rings.length];
        r.x=d.x; r.z=d.z; r.y=0.8; r.t=0;
      }
      d.y=380+rnd()*80; d.z=cz-330+rnd()*700; d.x=x0+rnd()*1400;
    }
    // A short, stepped glint survives minification. Keep near drops faint across the cat.
    const L=d.v>1000?11:8;
    A.q(d.x,d.y,d.z,1.25,0,0,-wv*L/d.v,L,0,c[0],c[1],c[2],d.z>cz?0.13:0.2,FX.RAIN);
  }
  for(const r of RAIN.rings){
    if(r.t>=0.32) continue; r.t+=dt;
    if(!GX.rainFloor(r.x,r.z)||GX.groundAt(r.x,r.z)!==0){ r.t=9; continue; }
    const cell=Math.min(4,Math.floor(r.t/0.08));
    A.fl(r.x,r.y,r.z,4+cell*2,3+cell*2,c[0],c[1],c[2],0.3-0.075*cell,FX.RING);
  }
};

// ---------------------------------------------------------------- the lamps
// The stage lists its lights; each frame the few nearest the camera's middle get one of the pool's
// point lights (fading in and out as they come and go, so nothing pops). A lamp may flicker.
const LAMP_R=34;
const L={hemi:null,key:null,fill:null,fillI:0,fillCol:[0,0,0],pool:[],src:[],focus:[0,0,0],keyDir:[0.3,0.8,0.5],keyI:1,keyCol:[1,1,1],amb:[0.1,0.1,0.15],gnd:[0.05,0.04,0.04],hemiI:1,decay:1.5,shadowSize:1024,halfW:520,halfH:420};
GX.L=L;
GX.lights=function(scene,o){
  o=o||{};
  if(!L.hemi){ L.hemi=new T.HemisphereLight(0xffffff,0x000000,1); scene.add(L.hemi);
    L.key=new T.DirectionalLight(0xffffff,1); L.key.castShadow=true; scene.add(L.key); scene.add(L.key.target);
    // a soft fill from your side (no shadow): the faces turned to you never go flat black
    L.fill=new T.DirectionalLight(0xffffff,0); scene.add(L.fill); scene.add(L.fill.target);
    const s=L.key.shadow; s.bias=-0.0006; s.normalBias=0.6; s.radius=2.2; L.shadowSize=o.shadowSize||2048; s.mapSize.set(L.shadowSize,L.shadowSize);
    for(let i=0;i<(o.pool||6);i++){ const p=new T.PointLight(0xffffff,0,600,L.decay); p.userData.src=null; p.userData.w=0; scene.add(p); L.pool.push(p); } }
  return L;
};
// the stage's light: key (direction, colour, strength), the sky and ground fill, the pool's falloff
GX.setLook=function(look){
  const k=look.key||{}, h=look.hemi||{};
  const d=k.dir||[0.3,0.8,0.5], dl=Math.hypot(d[0],d[1],d[2]); L.keyDir=[d[0]/dl,d[1]/dl,d[2]/dl];
  L.keyCol=lin(k.color||'#9fb4ff'); L.keyI=k.i===undefined?1:k.i;
  L.amb=lin(h.sky||'#30355a'); L.gnd=lin(h.ground||'#1a1410'); L.hemiI=h.i===undefined?1:h.i;
  L.hemi.color.setRGB(L.amb[0],L.amb[1],L.amb[2]); L.hemi.groundColor.setRGB(L.gnd[0],L.gnd[1],L.gnd[2]); L.hemi.intensity=L.hemiI;
  L.key.color.setRGB(L.keyCol[0],L.keyCol[1],L.keyCol[2]); L.key.intensity=L.keyI; L.key.castShadow=L.keyI>0.02&&k.shadow!==false;
  const f=look.fill||{}; L.fillCol=lin(f.color||'#8a9ad8'); L.fillI=f.i||0; const fd=f.dir||[0.15,0.45,1];
  L.fill.color.setRGB(L.fillCol[0],L.fillCol[1],L.fillCol[2]); L.fill.intensity=L.fillI; L.fill.position.set(fd[0]*100,fd[1]*100,fd[2]*100); L.fill.target.position.set(0,0,0);
  L.decay=look.decay||1.5; for(const p of L.pool) p.decay=L.decay;
  // The darkest rooms need reflected moonlight on horizontal surfaces.
  // Keep vertical pit faces, distant buildings and empty space dark.
  moon.value=Math.min(1,Math.max(0,(0.7-L.keyI)*2.1));
  L.src.length=0;
  for(const p of L.pool){ p.userData.src=null; p.userData.w=0; p.intensity=0; }
};
// a light: x,y,z, colour (hex), strength, reach; o.flick: how much it flickers; o.on: a function or bool
GX.addLight=function(x,y,z,color,i,range,o){ const s=Object.assign({x,y,z,col:lin(color),i,range:range||500,flick:0,on:true,ph:Math.random()*10,cur:0},o||{}); L.src.push(s); return s; };
GX.setShadowSize=function(n){ if(n===L.shadowSize) return; L.shadowSize=n; const s=L.key.shadow; s.mapSize.set(n,n); if(s.map){ s.map.dispose(); s.map=null; } };
GX.removeLight=function(s){ const i=L.src.indexOf(s); if(i>=0) L.src.splice(i,1); };
let flickT=0;
GX.updateLights=function(fx,fy,fz,dt,t){
  L.focus[0]=fx; L.focus[1]=fy; L.focus[2]=fz;
  // the key light follows the camera's middle; its shadow's frame snaps to its own pixels (no shimmer)
  const k=L.key, D=L.keyDir, dist=900;
  k.position.set(fx+D[0]*dist,fy+D[1]*dist,fz+D[2]*dist); k.target.position.set(fx,fy,fz);
  const sc=k.shadow.camera; sc.left=-L.halfW; sc.right=L.halfW; sc.top=L.halfH; sc.bottom=-L.halfH; sc.near=200; sc.far=1900;
  const texel=(2*L.halfW)/L.shadowSize, row=(2*L.halfH)/L.shadowSize;
  // snap: move the focus to the shadow map's grid, measured across the light's own axes
  const up=Math.abs(D[1])>0.99?[0,0,1]:[0,1,0];
  let rx=up[1]*D[2]-up[2]*D[1], ry=up[2]*D[0]-up[0]*D[2], rz=up[0]*D[1]-up[1]*D[0]; const rl=Math.hypot(rx,ry,rz)||1; rx/=rl; ry/=rl; rz/=rl;
  const ux=D[1]*rz-D[2]*ry, uy=D[2]*rx-D[0]*rz, uz=D[0]*ry-D[1]*rx;
  const pr=fx*rx+fy*ry+fz*rz, pu=fx*ux+fy*uy+fz*uz, sr=Math.round(pr/texel)*texel-pr, su=Math.round(pu/row)*row-pu;
  const ox=rx*sr+ux*su, oy=ry*sr+uy*su, oz=rz*sr+uz*su;
  k.position.x+=ox; k.position.y+=oy; k.position.z+=oz; k.target.position.x+=ox; k.target.position.y+=oy; k.target.position.z+=oz;
  sc.updateProjectionMatrix();
  // the nearest lamps
  flickT+=dt;
  for(const s of L.src){ const on=typeof s.on==='function'?s.on():s.on; let v=on?s.i:0;
    if(s.flick&&on){ v*=1-s.flick*(0.5+0.5*Math.sin(t*13+s.ph*7))*(0.6+0.4*Math.sin(t*37.7+s.ph)); }
    if(s.pulse) v*=s.pulse(t);
    s.cur=v; s.score=v>0?Math.hypot((s.x-fx)*0.8,(s.z-fz)*1.2,(s.y-fy)*0.5)-s.range*0.5:1e9; }
  const want=L.src.filter(s=>s.cur>0).sort((a,b)=>a.score-b.score).slice(0,L.pool.length);
  const fade=Math.min(1,dt*6);
  for(const p of L.pool){ const s=p.userData.src;
    if(s&&!want.includes(s)){ p.userData.w=Math.max(0,p.userData.w-dt*5); if(p.userData.w<=0) p.userData.src=null; }
    else if(s) p.userData.w=Math.min(1,p.userData.w+fade); }
  for(const s of want){ if(L.pool.some(p=>p.userData.src===s)) continue; const free=L.pool.find(p=>!p.userData.src); if(free){ free.userData.src=s; free.userData.w=0; } }
  for(const p of L.pool){ const s=p.userData.src;
    if(!s){ p.intensity=0; p.visible=true; continue; }
    p.position.set(s.x,s.y,s.z); p.distance=s.range; p.color.setRGB(s.col[0],s.col[1],s.col[2]); p.intensity=s.cur*p.userData.w; }
};
// how much light falls on a point (for the sprites, which are not lit by the renderer): linear rgb
GX.lightAt=function(x,y,z,out){
  out=out||[0,0,0];
  // what a lit surface facing sideways would get: half sky, half ground; the key light as if half
  // turned to it; each lamp as if two thirds turned to it (the renderer's own sums, divided by pi)
  const h=L.hemiI*0.5; let r=(L.amb[0]+L.gnd[0])*h, g=(L.amb[1]+L.gnd[1])*h, b=(L.amb[2]+L.gnd[2])*h;
  const kk=L.keyI*0.6; r+=L.keyCol[0]*kk; g+=L.keyCol[1]*kk; b+=L.keyCol[2]*kk;
  if(L.fillI){ const fk=L.fillI*0.8; r+=L.fillCol[0]*fk; g+=L.fillCol[1]*fk; b+=L.fillCol[2]*fk; }
  for(const p of L.pool){ if(p.intensity<=0) continue; const dx=p.position.x-x, dy=p.position.y-y, dz=p.position.z-z, d=Math.hypot(dx,dy,dz);
    if(d>=p.distance) continue; const c=Math.pow(Math.max(0,1-Math.pow(d/p.distance,4)),2)/Math.max(Math.pow(Math.max(d,LAMP_R),p.decay),0.01), w=p.intensity*c*0.66;
    r+=p.color.r*w; g+=p.color.g*w; b+=p.color.b*w; }
  for(const s of GX.extraLight){ const d=Math.hypot(s.x-x,s.y-y,s.z-z); if(d<s.range){ const w=s.i*(1-d/s.range); r+=s.col[0]*w; g+=s.col[1]*w; b+=s.col[2]*w; } }
  out[0]=r/Math.PI; out[1]=g/Math.PI; out[2]=b/Math.PI;
  return out;
};
GX.extraLight=[];

// ---------------------------------------------------------------- the pixel plate
// Orthographic cabinet projection. X and vertical edges stay straight; 3 pixels
// into the floor mean one pixel across it. No vertex-by-vertex rounding of boxes
// (it would open seams). Instead the camera moves in whole projected pixels.
const INCLINE=0.6, UP=0.8, SLANT=INCLINE/3;
const raster=new T.Vector2(1,1), origin=new T.Vector2(), snappedAim=new T.Vector3();
GX.tilt=Math.atan2(INCLINE,UP);

GX.grid=function(width,height,dpr,level){
  const px=Math.max(1,Math.round(width*dpr)), py=Math.max(1,Math.round(height*dpr));
  const aim=[194,252,326][level];
  // The last enlarged pixel may run past the right/bottom edge. Crop it rather
  // than fitting a fractional number of pixels into the display.
  const scale=Math.max(1,Math.round(Math.min(px/1.9,py)/aim),
    Math.ceil(px/[472,608,800][level]), Math.ceil(py/600));
  return {w:Math.ceil(px/scale),h:Math.ceil(py/scale),scale};
};
GX.frameCamera=function(cam,x,y,z,distance){
  const unit=2*Math.tan(Math.PI/12)*distance/raster.y;
  origin.set(Math.round((x-SLANT*z)/unit-raster.x/2),
             Math.round((UP*y-INCLINE*z)/unit-raster.y/2));
  z=Math.round(z/unit)*unit;
  const cx=(origin.x+raster.x/2)*unit+SLANT*z;
  const cy=((origin.y+raster.y/2)*unit+INCLINE*z)/UP;
  cam.position.set(cx,cy+INCLINE*distance,z+UP*distance);
  cam.rotation.x=-GX.tilt;
  cam.right=unit*raster.x/2; cam.left=-cam.right;
  cam.top=unit*raster.y/2; cam.bottom=-cam.top;
  cam.updateProjectionMatrix();
  // ortho x' = x - SLANT*z in world axes (rather than leaning every lamp).
  const p=cam.projectionMatrix.elements;
  p[4]=SLANT*INCLINE/cam.right;
  p[8]=-SLANT*UP/cam.right;
  p[12]=p[8]*distance;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.updateMatrixWorld();
  return snappedAim.set(cx,cy,z);
};
// Translate the entire cutout by its anchor's rounding error. Do NOT snap the
// individual corners, change its UVs, the physics, or the shadow camera.
GX.spriteInk=function(m){
  const prepare=m.onBeforeCompile, key=m.customProgramCacheKey();
  m.onBeforeCompile=function(shader,renderer){
    prepare.call(this,shader,renderer);
    shader.uniforms.nxRaster={value:raster};
    shader.vertexShader='uniform vec2 nxRaster;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`#include <project_vertex>
      vec2 pivot=(projectionMatrix*modelViewMatrix[3]).xy;
      vec2 px=(pivot*0.5+0.5)*nxRaster;
      gl_Position.xy+=(floor(px+0.5)-px)*2.0/nxRaster;`);
  };
  m.customProgramCacheKey=()=>'pixel-cutout:'+key;
  return m;
};

// A small deck of hand-picked ramps. Shared anchors keep rooms related. Mist
// and moonlight lean blue, while sodium lamps, hot metal and signs stay distinct.
// Build the nearest-colour cube once, NOT a search over every swatch per pixel.
const RAMPS=[
  '060712 0b0c1b 101327 171b34 202442 2d3353 3b4463 50597a 697494 8b99b3 a7b7cc c5d3de e2e8ed fffaf0',
  '111126 1b1933 272140 382c50 4c3c63 654f77 806590 a689ad c6abc8 ead7de',
  '111932 17254a 23366b 304d91 3b67b6 5587de 72a5ff 99c3ff c9e2ff eff9ff',
  '111d29 152c42 19435d 205978 2b7898 389ec1 55c5e4 8be7f2 c4faff',
  '0c1a23 122934 173c48 24575d 347273 49988c 62b9a1 8edbbb c8f6d8',
  '142025 23332e 354a3b 4f6847 70895b 96ac68 bbd786 d8eeaa',
  '231820 35232b 503430 694739 866244 a57d4c cd9c58 f4c26e ffdd97 fff2c7',
  '281723 43232c 643232 894239 b05e40 d97b46 ff9f57 ffc487 ffe3bb',
  '31132a 511f36 782e45 a23b4e cf4a56 ff5f5a ff8875 ffa599 ffd2bd',
  '28132c 49213d 6f2e59 a33973 d85193 f47bb6 f5a7ce ffcfe8',
  '1c1731 2c2452 443472 594895 7865bc 988ce5 b3b0fc e0dcff',
  '1b1824 29242e 39333e 504651 675e69 857780 a99899 c6b4b1 e2d1c4 f9e8d9',
  '10141d 1b202b 272f39 38434b 505a62 69757c 879298 a0adb2 bcc9c7 dbe1d9',
  '161633 252346 3e3b67 54527e 696a93 7f85a6 9498b9',
  '23132a 30182f 402036 50293d 653447 834357 a65b68',
  '2d1a27 392130 492b35 593741 724755 935b63 ac7776',
  '131b2b 22304a 313e56 414e68 5c6a83 6c7d9c 879db7',
  '122c33 1a3b40 28504c 37625b 49766a 6a9681 93af99 b1c1ac',
  '100e28 231749 382e77 295db5 248cef 16b6ff 73e1ff ffffff',
  '50343b 64454c 80585d 926c69 ac846e cda078 efbd88',
  '392932 523c44 725459 886861 977562 be9474 d5b691',
  'fff06c ffd135 ef6350 9affb5 29efc7 4cdcff 2691ff ff8ceb'
];
const SWATCHES=RAMPS.flatMap(r=>r.split(' ').map(c=>hex('#'+c)));
function makeCube(){
  // 48 slices packed 6 across and 8 down (works on small WebGL canvases).
  const n=48, d=new Uint8Array(n*n*n*4);
  for(let b=0;b<n;b++) for(let g=0;g<n;g++) for(let r=0;r<n;r++){
    const R=r*255/(n-1), G=g*255/(n-1), B=b*255/(n-1);
    let best=Infinity, chosen;
    for(let i=0;i<SWATCHES.length;i++){
      const c=SWATCHES[i], x=R-c[0], y=G-c[1], z=B-c[2];
      // Costly hue changes (especially jumping between warm and cool
      // ramps) are worse than a small error in value.
      const dist=0.26*x*x+0.51*y*y+0.23*z*z+0.22*((x-y)*(x-y)+(y-z)*(y-z));
      if(dist<best){ best=dist; chosen=c; }
    }
    let pos=4*(r+(b%6)*n+6*n*(g+Math.floor(b/6)*n));
    d[pos++]=chosen[0]; d[pos++]=chosen[1]; d[pos++]=chosen[2]; d[pos++]=255;
  }
  const t=new T.DataTexture(d,6*n,8*n,T.RGBAFormat,T.UnsignedByteType);
  t.minFilter=t.magFilter=T.NearestFilter; t.generateMipmaps=false; t.needsUpdate=true;
  return t;
}

// Material pass. Quantise incident diffuse light (not the paint or emissive
// detail). A cool, three-value fill respects the actual face normals, so the
// near edge of a wall still reads in low light, even on the cheapest tier.
const moon={value:0};
function paintLight(shader){
  shader.uniforms.nxAnchor={value:origin};
  shader.uniforms.nxMoon=moon;
  shader.fragmentShader='uniform vec2 nxAnchor; uniform float nxMoon;\n'+shader.fragmentShader.replace('#include <aomap_fragment>',`
    #include <aomap_fragment>
    vec3 bounce=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
    vec3 incoming=bounce/max(diffuseColor.rgb,vec3(0.002));
    float v=max(max(incoming.r,incoming.g),incoming.b);
    float stepL=floor(sqrt(v)*7.0+0.5)/7.0;
    float tone=mix(1.0,stepL*stepL/max(v,0.001),0.65);
    vec3 face=inverseTransformDirection(normal,viewMatrix);
    float sky=floor(2.0*max(dot(face,vec3(-0.32,0.79,0.51)),0.0)+0.5);
    vec3 fill=vec3(0.011,0.017,0.039)*(0.4+sky*0.65);
    fill+=vec3(0.33,0.37,0.60)*nxMoon*max(face.y,0.0);
    reflectedLight.directDiffuse=bounce*tone;
    reflectedLight.indirectDiffuse=diffuseColor.rgb*fill;
    #ifdef PHONG
      // Break glossy vertical pools up into short, horizontal pixel runs.
      // The gloss stays on wet surfaces only and follows the world, not time.
      if(face.y>0.85){
        vec2 p=floor(gl_FragCoord.xy+nxAnchor);
        vec2 cell=vec2(floor((p.x+mod(p.y*7.0,13.0))/13.0),p.y);
        vec3 h=fract(cell.xyx*vec3(0.1031,0.11369,0.13787));
        h+=dot(h,h.yzx+19.19);
        float glint=fract((h.x+h.y)*h.z);
        reflectedLight.directSpecular*=0.69+0.23*step(0.16,glint)+0.42*step(0.79,glint);
      }
      reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(1.4));
    #endif
  `);
}
const VS='varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }';
// Only the highlights are diffused; artwork itself never goes through a blur.
// Decimating *after* extraction keeps one-pixel sparks from disappearing.
const GLOW=`
  uniform sampler2D plate;
  uniform float threshold;
  uniform vec2 stepUV;
  varying vec2 vUv;
  vec3 pool(vec2 d){
    vec3 a=texture2D(plate,vUv+d*stepUV).rgb;
    return min(a,vec3(2.5))*smoothstep(threshold*0.45,threshold,max(max(a.r,a.g),a.b));
  }
  void main(){
    gl_FragColor=vec4((pool(vec2(-1.0,-1.0))+pool(vec2(1.0,-1.0))+
      pool(vec2(-1.0,1.0))+pool(vec2(1.0,1.0)))*0.25,1.0);
  }`;
const SPREAD=`
  uniform sampler2D tSrc; uniform vec2 dir; varying vec2 vUv;
  void main(){
    vec3 c=texture2D(tSrc,vUv).rgb*0.227027;
    c+=(texture2D(tSrc,vUv+dir*1.3846).rgb+texture2D(tSrc,vUv-dir*1.3846).rgb)*0.316216;
    c+=(texture2D(tSrc,vUv+dir*3.2308).rgb+texture2D(tSrc,vUv-dir*3.2308).rgb)*0.070270;
    gl_FragColor=vec4(c,1.0);
  }`;
const INK=`
  uniform sampler2D plate, gloss, cube;
  uniform vec2 stepUV, anchor;
  uniform float depthUnits, bloom, exposure, sat, contrast, vig, fade;
  uniform vec3 tint, lift, flash;
  varying vec2 vUv;
  #ifdef NX_Z
    uniform highp sampler2D zPlate;
    float depthAt(vec2 p){ return texture2D(zPlate,p).x; }
  #else
    // Legacy WebGL without a sampleable depth attachment: one-sided luma ink.
    float depthAt(vec2 p){ return -dot(texture2D(plate,p).rgb,vec3(0.26,0.62,0.12)); }
  #endif

  // 4x4 ordered screen in *projected world pixels*, not a time-varying grain.
  float bayer2(vec2 p){ return mod(2.0*p.x+3.0*p.y,4.0); }
  float dither(vec2 p){
    vec2 q=mod(floor(p),4.0);
    return (4.0*bayer2(mod(q,2.0))+bayer2(floor(q*0.5))-7.5)/16.0;
  }
  vec3 swatch(vec3 c){
    vec3 i=floor(clamp(c,0.0,1.0)*47.0+0.5);
    vec2 cell=i.xy+48.0*vec2(mod(i.z,6.0),floor(i.z/6.0));
    return texture2D(cube,(cell+0.5)/vec2(288.0,384.0)).rgb;
  }
  void main(){
    vec2 x=vec2(stepUV.x,0.0), y=vec2(0.0,stepUV.y);
    vec3 raw=texture2D(plate,vUv).rgb;
    // In ortho, depth is linear. Opposite samples cancel the slope of an
    // unbroken floor, so there is no false outline on glancing faces. Put
    // the dark stroke on the *far* side, never inside thin rods or Nine.
    float z=depthAt(vUv);
    vec4 dn=(vec4(depthAt(vUv-x),depthAt(vUv+x),depthAt(vUv-y),depthAt(vUv+y))-z)*depthUnits;
    float nearest=min(min(dn.x,dn.y),min(dn.z,dn.w));
    float ink=smoothstep(2.0,3.5,-nearest);
    float crease=smoothstep(1.25,2.1,max(-dn.x-dn.y,-dn.z-dn.w));
    float rim=smoothstep(1.25,2.5,max(dn.w,dn.x))*(1.0-ink);
    #ifdef NX_Z
      // The far drop into a pit also gets a single cool pixel on its near lip.
      float drop=max(max(dn.x,dn.y),max(dn.z,dn.w));
      rim=max(rim,0.62*smoothstep(20.0,60.0,drop)*(1.0-ink));
    #endif
    // Leave hot light sources and the centre lines of warning beams alone.
    float hot=smoothstep(0.32,1.0,max(max(raw.r,raw.g),raw.b));
    ink=max(ink,crease*0.58)*(1.0-hot*0.8);
    // A bright floor must not bleach the dark fur in front of it.
    float gate=smoothstep(0.006,0.14,max(max(raw.r,raw.g),raw.b));
    vec3 value=(raw+texture2D(gloss,vUv).rgb*bloom*(0.035+0.965*gate))*exposure*tint;
    // Deep toe, long shoulder. Keep dim inks legible without making the night grey.
    vec3 c=pow(max(value/(value+0.41),0.0),vec3(0.79));
    c=mix(vec3(dot(c,vec3(0.26,0.62,0.12))),c,sat*1.38);
    c=(c-0.24)*(1.0+(contrast-1.0)*0.62)+0.24;
    c+=(sqrt(lift)*0.28+vec3(0.012,0.014,0.033))*(1.0-c)*(1.0-c);
    c+=rim*(vec3(0.054,0.072,0.104)+0.12*c);
    c=mix(c,vec3(0.025,0.03,0.075),ink*0.66);
    vec2 q=(vUv-0.5)*vec2(1.45,1.0);
    c*=1.0-vig*0.6*smoothstep(0.33,0.9,length(q));
    // Flat ink inside the brightest marks. Cap flashes in the palette too.
    float stipple=dither(gl_FragCoord.xy+anchor);
    c+=stipple*mix(0.025,0.002,max(ink,hot))*smoothstep(0.0,0.02,max(max(raw.r,raw.g),raw.b));
    c=mix(c,vec3(1.0),clamp(flash*1.2,0.0,1.0));
    gl_FragColor=vec4(swatch(c)*(1.0-clamp(fade,0.0,1.0)),1.0);
  }`;

function Post(renderer){
  this.r=renderer;
  const gl=renderer.getContext(), gl2=renderer.capabilities.isWebGL2;
  this.depth=gl2||!!gl.getExtension('WEBGL_depth_texture');
  this.float=gl2&&!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));
  // One screen triangle reused by all passes. Keep renderer.info useful:
  // count the world + shadows + post, rather than just the last triangle.
  this.scene=new T.Scene(); this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  this.quad=new T.Mesh(g,null); this.quad.frustumCulled=false; this.scene.add(this.quad);
  const make=(fs,u,defines)=>new T.ShaderMaterial({
    vertexShader:VS,fragmentShader:fs,uniforms:u,defines:defines||{},depthTest:false,depthWrite:false
  });
  const stepUV={value:new T.Vector2()}, plate={value:null};
  this.mGlow=make(GLOW,{plate,stepUV,threshold:{value:0.85}});
  this.mSpread=make(SPREAD,{tSrc:{value:null},dir:{value:new T.Vector2()}});
  this.mInk=make(INK,{
    plate,stepUV,zPlate:{value:null},gloss:{value:null},cube:{value:makeCube()},anchor:{value:origin},
    depthUnits:{value:1},bloom:{value:0},exposure:{value:1},sat:{value:1},contrast:{value:1},
    vig:{value:0},fade:{value:0},flash:{value:new T.Vector3()},tint:{value:new T.Vector3()},
    lift:{value:new T.Vector3()}
  },this.depth?{NX_Z:1}:{});
  this.targets=[]; this.info={colors:SWATCHES.length,depth:this.depth,passes:0};
  renderer.info.autoReset=false;
}
Post.prototype.setSize=function(grid,level){
  const {w,h,scale}=grid, info=this.info;
  info.scale=scale;
  if(info.w===w&&info.h===h&&info.level===level) return;
  for(const t of this.targets) t.dispose();
  this.targets.length=0;
  Object.assign(info,{w,h,level,hdr:this.float});
  raster.set(w,h);
  const plate=new T.WebGLRenderTarget(w,h,{
    type:info.hdr?T.HalfFloatType:T.UnsignedByteType,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true,stencilBuffer:false
  });
  if(this.depth) plate.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);
  this.plate=plate; this.targets.push(plate);
  const u=this.mInk.uniforms;
  u.plate.value=plate.texture; u.zPlate.value=plate.depthTexture;
  u.stepUV.value.set(1/w,1/h);
  this.light=null; this.temp=null;
  if(level){
    const dim=level===2?3:4;
    const halo=()=>{
      const target=new T.WebGLRenderTarget(Math.ceil(w/dim),Math.ceil(h/dim),{
        type:info.hdr?T.HalfFloatType:T.UnsignedByteType,
        minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false
      });
      this.targets.push(target); return target;
    };
    this.light=halo(); this.temp=halo();
  }
  u.gloss.value=this.light?this.light.texture:plate.texture;
};
Post.prototype.pass=function(material,target){
  this.quad.material=material;
  this.r.setRenderTarget(target); this.r.render(this.scene,this.cam);
  this.info.passes++;
};
Post.prototype.render=function(scene,cam,look,flash,fade){
  const r=this.r, t=this.light, u=this.mInk.uniforms;
  r.info.reset(); this.info.passes=1;
  r.setRenderTarget(this.plate); r.render(scene,cam);
  if(t){
    this.mGlow.uniforms.threshold.value=look.thr||0.85;
    this.pass(this.mGlow,t);
    const b=this.mSpread.uniforms;
    b.tSrc.value=t.texture; b.dir.value.set(1/t.width,0); this.pass(this.mSpread,this.temp);
    b.tSrc.value=this.temp.texture; b.dir.value.set(0,1/t.height); this.pass(this.mSpread,t);
  }
  u.depthUnits.value=this.depth?(cam.far-cam.near)*raster.y/(cam.top-cam.bottom):8;
  u.bloom.value=t?(look.bloom===undefined?0.5:look.bloom)*0.42:0;
  u.exposure.value=look.exposure||1; u.sat.value=look.sat===undefined?1:look.sat;
  u.contrast.value=look.contrast||1.04; u.vig.value=look.vig===undefined?0.45:look.vig;
  u.tint.value.fromArray(lin(look.tint||'#fff')); u.lift.value.fromArray(lin(look.lift||'#000'));
  u.flash.value.fromArray(flash); u.fade.value=fade;
  this.pass(this.mInk,null);
};
GX.Post=Post;


// ---------------------------------------------------------------- setting up
GX.init=function(canvas,o){
  o=o||{};
  const opts={canvas,antialias:false,powerPreference:'high-performance',stencil:false,alpha:false,depth:true};
  const r=new T.WebGLRenderer(opts);
  r.setClearColor(0x06050a,1);
  r.shadowMap.enabled=true; r.shadowMap.type=T.PCFSoftShadowMap; r.shadowMap.autoUpdate=true;
  maxAniso=r.capabilities.getMaxAnisotropy?r.capabilities.getMaxAnisotropy():1;
  GX.r=r; GX.webgl2=r.capabilities.isWebGL2;
  if(!fxTex) fxTex=makeFxTex();
  // lamps have a size: nothing nearer than LAMP_R takes more light than at LAMP_R (a wall beside a
  // lamp glows instead of burning white). lightAt does the same sum
  const ch=T.ShaderChunk, k='lights_pars_begin';
  if(ch&&ch[k]&&ch[k].indexOf('pow( lightDistance, decayExponent )')>=0) ch[k]=ch[k].replace('pow( lightDistance, decayExponent )','pow( max( lightDistance, '+LAMP_R.toFixed(1)+' ), decayExponent )');
  return r;
};
GX.billboardUp=function(uy,uz){ BB_UY=uy; BB_UZ=uz; };
GX.fxTex=()=>fxTex;
})();
