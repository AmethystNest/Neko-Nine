// nekoNine EXTRA: the pieces stages are built from. Walls with windows and doors cut into them,
// furniture, lamps; each a few textured boxes, so the rooms read as small lit dioramas.
(function(){
'use strict';
const GX=window.NX_GFX, T=window.THREE, NX=window.NX=window.NX||{};
const KIT=NX.kit={};
const lin=GX.lin;

// the back wall from x0 to x1 (its face at z=0, top at h), with holes cut for windows and doors.
// o.mat: the wall; o.base: a skirting [mat, height]; o.lower: a lower part [mat, height] (wainscot,
// tiles); o.cap: the cornice [mat]; o.thick: how far back it goes
KIT.backWall=function(K,x0,x1,h,holes,o){
  o=o||{}; holes=holes||[]; const B=K.S, th=o.thick||22;
  const xs=new Set([x0,x1]); for(const q of holes){ xs.add(Math.max(x0,Math.min(x1,q.x0))); xs.add(Math.max(x0,Math.min(x1,q.x1))); }
  const X=[...xs].sort((a,b)=>a-b);
  const bands=[]; let y=0;
  if(o.base){ bands.push([0,o.base[1],o.base[0],0.7]); y=o.base[1]; }
  if(o.lower){ bands.push([y,o.lower[1],o.lower[0],0.85]); y=o.lower[1]; }
  bands.push([y,h,o.mat,1]);
  for(let i=0;i<X.length-1;i++){ const a=X[i], b=X[i+1]; if(b-a<0.01) continue; const mx=(a+b)/2;
    const cut=holes.filter(q=>q.x0<mx&&q.x1>mx);
    for(const [ya,yb,m] of bands){
      // the band minus the holes in this strip
      let segs=[[ya,yb]];
      for(const q of cut) segs=segs.flatMap(([s0,s1])=>{ const out=[]; if(q.y0>s0) out.push([s0,Math.min(s1,q.y0)]); if(q.y1<s1) out.push([Math.max(s0,q.y1),s1]); return out.filter(([p,r])=>r-p>0.01); });
      for(const [s0,s1] of segs) B.quad(m,[a,s0,0],[b,s0,0],[b,s1,0],[a,s1,0],{ao:s0<0.5?[0.62,0.62,1,1]:[1,1,1,1]});
    }
  }
  // a top edge to the wall (seen from above, it is the wall's thickness)
  B.quad(o.capMat||o.mat,[x0,h,0],[x1,h,0],[x1,h,-th],[x0,h,-th],{tint:[0.55,0.52,0.6]});
  // the holes' insides (reveals): the wall's thickness round each opening
  for(const q of holes){ const rm=q.reveal||o.mat, d=-th;
    B.quad(rm,[q.x0,q.y0,0],[q.x0,q.y0,d],[q.x0,q.y1,d],[q.x0,q.y1,0],{tint:[0.6,0.6,0.66]});
    B.quad(rm,[q.x1,q.y0,d],[q.x1,q.y0,0],[q.x1,q.y1,0],[q.x1,q.y1,d],{tint:[0.6,0.6,0.66]});
    if(q.y0>0.5) B.quad(rm,[q.x0,q.y0,0],[q.x1,q.y0,0],[q.x1,q.y0,d],[q.x0,q.y0,d],{tint:[0.8,0.8,0.85]});
    B.quad(rm,[q.x0,q.y1,d],[q.x1,q.y1,d],[q.x1,q.y1,0],[q.x0,q.y1,0],{tint:[0.45,0.45,0.5]}); }
  // (the cornice and rail throw no shadow: with the light behind the wall it would be a long line)
  if(o.cap) K.S.box(o.cap,x0,h-6,0,x1,h,7,{ao:1,skip:'b'});
  if(o.rail) K.S.box(o.rail[0],x0,o.rail[1]-3,0,x1,o.rail[1]+3,5,{ao:1,skip:'b'});
};
// a wall at the end of the room (or a partition) along z, low enough to see past: x, z0..z1, h
KIT.sideWall=function(K,x0,x1,z0,z1,h,mat,o){ o=o||{}; K.box(mat,x0,0,z0,x1,h,z1,{solid:true,shell:!o.cast,uo:o.uo,tint:o.tint}); };

// a window in the back wall: a deep frame, the night outside (a glowing picture), a sill; its light
// lies on the floor in front as a soft patch (and a shaft, if o.shaft)
KIT.window=function(K,x,y0,w,h,o){
  o=o||{}; const fm=o.frame||GX.plain('winframe','#d8d2c4'), d=-20;
  const sky=GX.decal('sky:'+(o.sky||'night')+w+'x'+h,Math.round(w),Math.round(h),(c,W,H)=>KIT.paintNight(c,W,H,o.sky||'night'));
  K.B.card(GX.decalMat('glow0'),x,y0+h/2,d,w/2,h/2,sky);
  // the glass's own faint light, and the outside's light coming in
  K.glow(x,y0+h*0.5,d+2,Math.max(w,h)*0.55,o.glowCol||'#6f86d8',0.12);
  const B=K.B, t=3;
  B.box(fm,x-w/2-t,y0-t,d,x-w/2,y0+h+t,2,{ao:1}); B.box(fm,x+w/2,y0-t,d,x+w/2+t,y0+h+t,2,{ao:1});
  B.box(fm,x-w/2,y0+h,d,x+w/2,y0+h+t,2,{ao:1}); B.box(fm,x-w/2-6,y0-t-3,d,x+w/2+6,y0,9,{ao:1});
  B.box(fm,x-1.2,y0,d+1,x+1.2,y0+h,d+4,{ao:1}); if(o.bars!==false) B.box(fm,x-w/2,y0+h*0.5-1.2,d+1,x+w/2,y0+h*0.5+1.2,d+4,{ao:1});
  if(o.curtain){ const cm=GX.mat('curtain:'+o.curtain,'fabric',[o.curtain],40,{});
    for(const side of [-1,1]){
      const edge=x+side*w/2;
      B.box(cm,edge-11+3*side,y0-12,2,edge+11+3*side,y0+h+14,7,{ao:0.8});
      for(const i of [-4,4,12]){
        const fold=edge+i*side;
        B.box(cm,fold-2,y0-14,7,fold+2,y0+h+14,10,{tint:[1.25,1.35,1.55]});
      }
    }
    B.box(GX.plain('rod','#6a5a48'),x-w/2-20,y0+h+14,3,x+w/2+20,y0+h+17,6,{ao:1}); }
  if(o.patch!==false) KIT.windowLight(K,x,y0,w,h,o);
};
// the outside's light through a window in the back wall. With the key light behind the wall (the
// moon, the street), the panes fall on the floor where its rays would put them, slanted, with a
// faint shaft from the glass to the floor and dust in it; else a soft patch in front.
KIT.windowLight=function(K,x,y0,w,h,o){
  o=o||{}; const col=o.patchCol||'#8aa0f0', a=o.patchA===undefined?0.22:o.patchA, D=GX.L.keyDir||[0,1,0];
  if(D[2]<-0.12&&D[1]>0.2){
    const sx=-D[0]/D[1], sz=-D[2]/D[1], yc=y0+h/2, xc=x+sx*yc, zc=sz*yc, dd=sz*h/2, dx=sx*h/2;
    const ww=w*0.5*0.96, p=GX.FX[o.bars===false?'PANE2':'PANE'];
    K.glow(xc,0.5,zc,0,col,a,{quad:[ww,0,0,dx,0,dd],cell:p});
    K.glow(xc,0.45,zc,0,col,a*0.35,{quad:[ww*1.5,0,0,dx*1.6,0,dd*1.6],cell:GX.FX.SOFT});
    if(o.shaft!==false){ const mx=(xc+x)/2, my=(0.5+yc)/2, mz=(zc-10)/2;
      K.glow(mx,my,mz,0,col,(o.shaftA||0.032),{quad:[ww*1.1,0,0,(x-xc)/2,(yc-0.5)/2,(-10-zc)/2],cell:GX.FX.SHAFT});
      K.motes(Math.min(x,xc)-w*0.4,Math.max(x,xc)+w*0.4,6,yc,4,zc+dd,o.motes||14,col); }
  } else {
    const pz=o.pz||120;
    K.glow(x+(o.px||0),0.5,pz,w*0.62,col,a*0.75,{flat:true,d:h*0.55,cell:GX.FX.SOFT});
    if(o.shaft) K.glow(x,y0+h*0.5,30,w*0.5,col,0.05,{up:true,h:h*0.9,cell:GX.FX.CONE});
  }
};
// the night outside a window: sky, far buildings with a few lit windows, sometimes the moon
KIT.paintNight=function(c,W,H,kind){
  const wet=kind==='rain', r=GX.rng(W*17+H), pick=n=>Math.floor(r()*n);
  const sky=kind==='dawn'?['#3b4674','#655282','#946787','#dc9079','#f1bc8b']:
    wet?['#121a32','#1c2d4e','#303d62','#44577a','#61829a']:
        ['#101632','#1c2955','#2d4276','#415996','#655a91'];
  // Fixed integer texels: short checker transitions, no translucent outlines.
  sky.forEach((tone,i)=>{
    const y=Math.floor(H*i*0.15);
    c.fillStyle=tone; c.fillRect(0,y,W,H-y);
    if(i) for(let j=1;j<=2;j++) for(let x=j%2;x<W;x+=2*j) c.fillRect(x,y-j,1,1);
  });
  if(!wet){
    c.fillStyle='#91b8df';
    for(let i=0;i<W*H/350;i++) c.fillRect(pick(W),pick(H*0.42),1,1);
    const mx=Math.floor(W*0.72), my=Math.floor(H*0.26), rad=Math.max(3,Math.round(H*0.08));
    const disc=(radius,tone)=>{
      c.fillStyle=tone;
      for(let y=-radius;y<=radius;y++){
        const w=Math.floor(Math.sqrt((radius+0.35)**2-y*y));
        c.fillRect(mx-w,my+y,2*w+1,1);
      }
    };
    disc(2*rad,'#c8deff16'); disc(rad+2,'#c8deff30'); disc(rad,'#fff2ca');
    c.fillStyle='#ead6bb'; c.fillRect(mx-2,my+1,2,2); c.fillRect(mx,my+3,2,1);
  }
  for(const near of [false,true]){
    const ink=near?'#101529':'#233356', rim=near?'#2a3450':'#3d5278';
    for(let x=-3;x<W;){
      const w=8+pick(near?21:13), y=Math.floor(H*((near?0.54:0.38)+r()*0.22));
      c.fillStyle=ink; c.fillRect(x,y,w,H-y); c.fillRect(x+2,y-3,w>>1,3);
      if(r()<0.38){
        c.fillRect(x+4,y-9,1,6); c.fillRect(x+2,y-7,5,1);
        c.fillStyle='#eb8272'; c.fillRect(x+4,y-10,1,1);
      }
      c.fillStyle=rim; c.fillRect(x,y,w,1); c.fillRect(x,y,1,H-y);
      for(let yy=y+3;yy<H-2;yy+=5) for(let xx=x+2;xx<x+w-2;xx+=4){
        const k=r();
        if(k>0.5) continue;
        c.fillStyle=near?(k<0.1?'#ffc179':k<0.24?'#88bbdf':rim):(k<0.14?'#7b91bd':rim);
        c.fillRect(xx,yy,near?2:1,2);
      }
      x+=w+1;
    }
  }
  if(wet){
    c.fillStyle='#a8d4ff35';
    for(let i=0;i<W*0.35;i++){
      const x=pick(W),y=pick(H); c.fillRect(x,y,1,2); c.fillRect(x-1,y+2,1,2);
    }
  }
};

// a door in the back wall (its hole must be cut in the wall): frame, the door on a hinge, a light
// through it when it opens. Returns {piv, open(k)} for the goal to swing it.
KIT.door=function(K,x,w,h,o){
  o=o||{}; const fm=o.frame||GX.plain('doorframe','#3a2a1e'), dm=o.mat||GX.mat('door:steel','metal',['#5d6470'],80,{}), d=-22;
  const B=K.B;
  B.box(fm,x-w/2-6,0,d,x-w/2,h+6,6,{ao:1}); B.box(fm,x+w/2,0,d,x+w/2+6,h+6,6,{ao:1}); B.box(fm,x-w/2-6,h,d,x+w/2+6,h+8,6,{ao:1});
  // what is behind it: a corridor, lit
  const out=GX.decal('door-out:'+(o.out||'corridor'),64,112,(c,W,H)=>KIT.paintOutside(c,W,H,o.out||'corridor'));
  K.B.quad(GX.decalMat('glow0'),[x-w/2,0,d-8],[x+w/2,0,d-8],[x+w/2,h,d-8],[x-w/2,h,d-8],{uv:out,tint:[1.3,1.25,1.15]});
  K.S.quad(GX.plain('door-in-floor','#4a4c55'),[x-w/2,0.2,0],[x+w/2,0.2,0],[x+w/2,0.2,d-8],[x-w/2,0.2,d-8]);
  // the door itself, on its hinge at the left edge
  const piv=new T.Group(); piv.position.set(x-w/2,0,-2); K.add(piv);
  const db=new GX.Builder(); db.box(dm,0,0,-4,w,h,0,{ao:0.9}); db.box(GX.plain('knob','#c9b26a',{shiny:60}),w-10,h*0.45,0,w-5,h*0.45+4,4,{ao:1});
  if(o.peep!==false) db.box(GX.plain('peep','#222'),w/2-1.5,h*0.68,0,w/2+1.5,h*0.68+3,1,{ao:1});
  if(o.slot) db.box(GX.plain('slot','#2a2a2e'),w/2-9,h*0.36,0,w/2+9,h*0.36+3,1,{ao:1});
  db.build(piv,{cast:true,moves:true});
  // light from the corridor once it opens (a lamp that is off until then)
  const st={k:0}; const lamp=K.light(x,h*0.7,d-10,o.lightCol||'#ffe2b0',0,300,{on:()=>st.k>0.02});
  return {piv,st,set(k){ st.k=k; piv.rotation.y=-k*1.45; lamp.i=k*(o.lightI||5200); }};
};
KIT.paintOutside=function(c,W,H,kind){
  if(kind==='light'){ const g=c.createRadialGradient(W/2,H*0.45,2,W/2,H*0.45,H*0.7); g.addColorStop(0,'#fffaf0'); g.addColorStop(1,'#e6d2b4'); c.fillStyle=g; c.fillRect(0,0,W,H); return; }
  // the flats' open corridor at night, in the rain: a wall, a lamp, the railing
  c.fillStyle='#3a3f52'; c.fillRect(0,0,W,H);
  c.fillStyle='#565c72'; c.fillRect(0,H*0.62,W,H*0.38);
  c.fillStyle='#22263a'; c.fillRect(0,H*0.5,W,4);
  for(let x=2;x<W;x+=6){ c.fillStyle='#1c2030'; c.fillRect(x,H*0.5,2,H*0.14); }
  const g=c.createRadialGradient(W*0.5,H*0.18,1,W*0.5,H*0.18,W*0.6); g.addColorStop(0,'rgba(255,236,190,.95)'); g.addColorStop(0.2,'rgba(255,220,160,.35)'); g.addColorStop(1,'rgba(255,220,160,0)');
  c.fillStyle=g; c.fillRect(0,0,W,H);
  c.fillStyle='#fff6dc'; c.fillRect(W*0.5-4,H*0.16,8,3);
  c.strokeStyle='rgba(190,205,255,.35)'; for(let i=0;i<40;i++){ const x=(i*37)%W, y=(i*53)%H; c.beginPath(); c.moveTo(x,y); c.lineTo(x-1,y+5); c.stroke(); }
};

// ---------------------------------------------------------------- furniture (for rooms)
const M={};
function m(name){ if(M[name]) return M[name]; const D={
  oak:()=>GX.mat('oak','boards',['#8a6040',{h:8,long:true}],80,{}),
  walnut:()=>GX.mat('walnut','boards',['#4e3424',{h:8,long:true}],80,{}),
  white:()=>GX.mat('whitewood','plaster',['#e4e0d8'],40,{}),
  sofa:()=>GX.mat('sofa','fabric',['#4e6266'],40,{}),
  cushion:()=>GX.mat('cushion','fabric',['#a26a56'],40,{}),
  bed:()=>GX.mat('catbed','fabric',['#8a6c5a'],40,{}),
  metal:()=>GX.mat('metal:grey','metal',['#8a9098'],80,{}),
  fridge:()=>GX.plain('fridge','#dcdcd8',{shiny:40,spec:0.25}),
  black:()=>GX.plain('blackplastic','#1e1f24',{shiny:30,spec:0.2}),
  counter:()=>GX.mat('counter','plaster',['#cfc8ba'],40,{}),
  cab:()=>GX.mat('cabinet','vboards',['#a58a68'],40,{}),
  book:()=>GX.mat('books','paper',['#6a4a3a','#2a3a5a'],40,{}),
  plant:()=>GX.plain('leaf','#3f6a3a'),
  pot:()=>GX.plain('pot','#9a5a3a'),
  card:()=>GX.mat('cardboard','fabric',['#b08a58'],40,{})
}; return M[name]=D[name](); }
KIT.m=m;
// a sofa against the back wall: x0..x1, depth d
KIT.sofa=function(K,x0,x1,z0,o){ o=o||{}; const S=m('sofa'), d=46, B=K.B;
  B.box(S,x0,0,z0,x1,14,z0+d,{}); B.box(S,x0,14,z0,x1,40,z0+12,{}); B.box(S,x0,14,z0,x0+10,30,z0+d,{}); B.box(S,x1-10,14,z0,x1,30,z0+d,{});
  B.box(m('cushion'),x0+12,14,z0+12,(x0+x1)/2-1,21,z0+d-2,{ao:0.85}); B.box(m('cushion'),(x0+x1)/2+1,14,z0+12,x1-12,21,z0+d-2,{ao:0.85});
  K.solid(x0,z0,x1,z0+d,21,{sfc:'cloth'}); K.solid(x0,z0,x1,z0+12,40,{sfc:'cloth'}); };
KIT.table=function(K,x0,z0,x1,z1,h,o){ o=o||{}; const W=o.mat||m('oak'), B=K.B;
  B.box(W,x0,h-4,z0,x1,h,z1,{ao:1}); for(const [a,b] of [[x0+2,z0+2],[x1-6,z0+2],[x0+2,z1-6],[x1-6,z1-6]]) B.box(W,a,0,b,a+4,h-4,b+4,{});
  K.solid(x0,z0,x1,z1,h,{y0:h-4,sfc:'wood'}); };
KIT.shelf=function(K,x0,x1,z0,d,h,o){ o=o||{}; const W=o.mat||m('walnut'), B=K.B, n=o.n||4;
  B.box(W,x0,0,z0,x0+3,h,z0+d,{}); B.box(W,x1-3,0,z0,x1,h,z0+d,{}); B.box(W,x0,0,z0,x1,h,z0+2,{ao:0.9});
  for(let i=0;i<=n;i++){ const y=i*(h/n); B.box(W,x0,y,z0,x1,y+3,z0+d,{ao:1}); if(i<n&&o.books!==false){ let x=x0+4; while(x<x1-10){ const bw=4+((x*7)%5), bh=h/n*(0.55+((x*13)%7)/20);
      B.box(m('book'),x,y+3,z0+3,x+bw,y+3+bh,z0+d-3,{ao:0.9,uo:[x*0.37,i*0.2]}); x+=bw+0.8; } } }
  K.solid(x0,z0,x1,z0+d,h,{sfc:'wood'}); };
KIT.counter=function(K,x0,x1,z0,d,h,o){ o=o||{}; const B=K.B;
  B.box(m('cab'),x0,0,z0,x1,h-4,z0+d-2,{}); B.box(o.top||m('counter'),x0-1,h-4,z0,x1+1,h,z0+d,{ao:1});
  for(let x=x0+20;x<x1-10;x+=40) B.box(GX.plain('handle','#c8c0b0'),x,h-16,z0+d-2,x+12,h-14,z0+d,{ao:1});
  K.solid(x0,z0,x1,z0+d,h,{sfc:'stone'}); };
KIT.fridge=function(K,x0,z0,w,d,h){ const B=K.B; B.box(m('fridge'),x0,0,z0,x0+w,h,z0+d,{}); B.box(GX.plain('fridgeline','#9a9a98'),x0,h*0.62,z0+d,x0+w,h*0.62+1,z0+d+0.5,{ao:1});
  B.box(GX.plain('handle','#c8c0b0'),x0+w-8,h*0.66,z0+d,x0+w-5,h*0.9,z0+d+3,{ao:1}); K.solid(x0,z0,x0+w,z0+d,h); };
// the cat's own bed: a ring of cloth, a cushion in it
KIT.catBed=function(K,x,z,r){ const B=K.B; B.cyl(m('bed'),x,0,z,r,r*0.92,10,16,{open:true}); B.cyl(m('bed'),x,0,z,r*0.8,r*0.84,10,16,{open:true,tint:[0.7,0.66,0.7]});
  B.cyl(m('bed'),x,9.6,z,r,r*0.8,0.4,16,{open:true,tint:[1.15,1.1,1.05]}); B.cyl(GX.mat('catbed:in','fabric',['#d8ccb8'],40,{}),x,0,z,r*0.8,r*0.8,4,16,{}); };
KIT.bowl=function(K,x,z){ K.B.cyl(GX.plain('bowl','#d8d4cc',{shiny:50}),x,0,z,7,9,4,10,{}); K.B.cyl(GX.plain('bowlin','#5a4a3a'),x,3.4,z,6,6,0.8,10,{}); };
KIT.plant=function(K,x,z,s){ s=s||1; const B=K.B; B.cyl(m('pot'),x,0,z,8*s,10*s,14*s,8,{});
  B.cyl(m('pot'),x,11*s,z,11*s,11*s,3*s,8,{tint:[1.5,1.3,1.25],capTint:[0.24,0.15,0.12]});
  // A cutout grows from the centre of the pot instead of floating cubes.
  const leaf=GX.decal('fern',19,20,c=>{
    const pal=['','#132333','#265044','#43805c','#7fb874','#bfdc8a'];
    const rows=[
      '.........11........','........141........','..111..15421.......',
      '..1431.14321..111..','..1543114321.1441..','..143321332114541..',
      '...12331221144321..','....122113143321...','.....1111312221....',
      '..1111..13111..111.','.1454431131..14341.','143323331314443321.',
      '12112221113332221..','......1123211111...','...1144113123211...',
      '..143321131.13431..','..1211..131..1111..','........131........',
      '........121........','........111........'
    ];
    rows.forEach((row,j)=>{ for(let i=0;i<row.length;i++) if(row[i]!=='.'){
      c.fillStyle=pal[row[i]]; c.fillRect(i,j,1,1);
    } });
  });
  B.card(GX.decalMat('lit'),x,32*s,z,17*s,19*s,leaf,{tint:[1.65,1.65,1.55]});
  K.solid(x-10*s,z-10*s,x+10*s,z+10*s,30*s,{noAO:true}); };
// a floor lamp; on: its bulb lights the room
KIT.floorLamp=function(K,x,z,o){ o=o||{}; const B=K.B; B.cyl(GX.plain('lampbase','#2a2a2e'),x,0,z,7,7,2,10,{}); B.box(GX.plain('lamppole','#3a3a3e'),x-1,2,z-1,x+1,96,z+1,{ao:1});
  B.cyl(GX.plain('shade','#e8dcc0',{glow:o.on?1.6:0}),x,96,z,13,8,16,10,{open:true});
  if(o.on){ K.light(x,100,z+6,o.col||'#ffcf8a',o.i||5200,o.range||420,{flick:o.flick||0}); K.glow(x,104,z,24,o.col||'#ffcf8a',0.5); K.glow(x,0.6,z,70,o.col||'#ffcf8a',0.14,{flat:true,d:42}); }
  K.solid(x-7,z-7,x+7,z+7,96,{noAO:true}); };
// a desk with a computer left on: the screen's light
KIT.desk=function(K,x0,x1,z0,o){ o=o||{}; const B=K.B, h=46, d=44;
  KIT.table(K,x0,z0,x1,z0+d,h,{mat:m('white')});
  const mx=(x0+x1)/2; B.box(m('black'),mx-22,h,z0+6,mx+22,h+30,z0+9,{ao:1}); B.box(m('black'),mx-3,h,z0+8,mx+3,h+4,z0+14,{ao:1});
  const scr=GX.decal('screen:'+(o.screen||'mail'),40,26,(c,W,H)=>{ c.fillStyle='#cfe0ff'; c.fillRect(0,0,W,H); c.fillStyle='#3a5a9a'; c.fillRect(0,0,W,4);
    for(let y=7;y<H-2;y+=3){ c.fillStyle=y%6?'#7a8aaa':'#5a6a8a'; c.fillRect(3,y,W*(0.4+((y*7)%5)/10),1); } c.fillStyle='#e05050'; c.fillRect(W-8,6,5,5); });
  B.quad(GX.decalMat('glow0'),[mx-20,h+2,z0+9.2],[mx+20,h+2,z0+9.2],[mx+20,h+28,z0+9.2],[mx-20,h+28,z0+9.2],{uv:scr,tint:[1.25,1.32,1.6]});
  K.light(mx,h+18,z0+34,'#b8ccff',o.i||560,280,{flick:0.03});
  K.glow(mx,h+15,z0+12,30,'#a8c0ff',0.12);
  B.box(GX.plain('keyboard','#d0d0d0'),mx-16,h,z0+20,mx+16,h+1.5,z0+29,{ao:1});
};
KIT.tv=function(K,x0,x1,z0){ const B=K.B, mx=(x0+x1)/2; B.box(m('walnut'),x0,0,z0,x1,24,z0+38,{}); B.box(m('black'),mx-34,24,z0+8,mx+34,66,z0+11,{ao:1});
  B.box(m('black'),mx-8,24,z0+10,mx+8,27,z0+18,{ao:1}); K.solid(x0,z0,x1,z0+38,24,{sfc:'wood'}); K.solid(mx-34,z0+8,mx+34,z0+11,66,{top:false}); };
KIT.box=function(K,x0,z0,x1,z1,h,o){ o=o||{}; K.B.box(o.mat||m('card'),x0,0,z0,x1,h,z1,{uo:[x0*0.13,z0*0.17]}); K.B.box(GX.plain('tape','#cdb88a'),x0+(x1-x0)/2-3,h,z0,x0+(x1-x0)/2+3,h+0.3,z1,{ao:1}); K.solid(x0,z0,x1,z1,h,{sfc:'paper'}); };
KIT.photo=function(K,x,y,o){ o=o||{}; const r=GX.decal('photo:'+(o.kind||'you'),24,18,(c,W,H)=>{ const g=c.createLinearGradient(0,0,0,H); g.addColorStop(0,'#c8d8e8'); g.addColorStop(1,'#e8d8b8'); c.fillStyle=g; c.fillRect(0,0,W,H);
    c.fillStyle='#3a3020'; c.beginPath(); c.arc(W*0.4,H*0.42,3.2,0,7); c.fill(); c.fillRect(W*0.4-4,H*0.55,8,H*0.45);
    c.fillStyle='#e8c8a8'; c.beginPath(); c.arc(W*0.4,H*0.42,2.4,0,7); c.fill();
    c.fillStyle='#141418'; c.fillRect(W*0.6,H*0.62,6,4); c.fillRect(W*0.6+5,H*0.55,2,3); c.fillRect(W*0.6,H*0.55,2,3); });
  const B=K.B, w=o.w||26, h=o.h||20;
  B.box(GX.plain('photoframe','#6a4a2e'),x-w/2-3,y-h/2-3,0,x+w/2+3,y+h/2+3,3,{ao:1});
  B.quad(GX.decalMat('lit'),[x-w/2,y-h/2,3.2],[x+w/2,y-h/2,3.2],[x+w/2,y+h/2,3.2],[x-w/2,y+h/2,3.2],{uv:r,tint:[1.2,1.2,1.2]}); };
// Wall-mounted dial. A cylinder's top would read as a horizontal shelf.
KIT.wallClock=function(K,x,y,hour,minute){
  const clock=GX.decal('dial:'+hour+':'+minute,32,32,c=>{
    for(let j=0;j<32;j++) for(let i=0;i<32;i++){
      const r=Math.hypot(i-15.5,j-15.5); if(r>15.8) continue;
      c.fillStyle=r>14?'#291e24':r>12?'#c59761':'#fff3d6';
      c.fillRect(i,j,1,1);
    }
    c.fillStyle='#251b26';
    const mark=(turn,d)=>c.fillRect(15+Math.round(d*Math.sin(turn*2*Math.PI)),15-Math.round(d*Math.cos(turn*2*Math.PI)),2,2);
    for(let j=0;j<12;j++) mark(j/12,10);
    for(let j=0;j<=9;j++) mark(minute/60,j);
    for(let j=0;j<=6;j++) mark((hour+minute/60)/12,j);
  });
  K.B.card(GX.decalMat('lit'),x,y,2,18,21,clock);
};
// a rug: a flat quad of cloth on the floor
KIT.rug=function(K,x0,z0,x1,z1,c1,c2){ K.S.quad(GX.mat('rug:'+c1+c2,'rug',[c1,c2],60,{}),[x0,0.3,z1],[x1,0.3,z1],[x1,0.3,z0],[x0,0.3,z0],{uv:[0,0,1,1]}); };
// a cushion where Nine starts again (a checkpoint)
KIT.cushion=function(K,x,z,col){
  const B=K.B, c=col||'#7a6a8c';
  B.cyl(GX.mat('cpcushion:'+c,'fabric',[c],40,{}),x,0,z,18,16,7,16,{});
  B.cyl(GX.plain('cpbutton','#d8c8a0'),x,4,z,18,18,1.4,16,{open:true});
  K.W.cpObj.push({x,z,y:7.6});
};
KIT.lightSwitch=function(K,x,y){ K.B.box(GX.plain('switch','#e8e4dc'),x-3,y-4,0,x+3,y+4,1.5,{ao:1}); };
KIT.clock=function(K,x,y,r){ const B=K.B; B.cyl(GX.plain('clockface','#f0ead8'),x,0,0,r,r,2,16,{rot:0}); };
// stairs of boxes, for things to climb: from (x0,z0), each step w wide, h higher
KIT.steps=function(K,mat,x0,z0,z1,n,w,h){ for(let i=0;i<n;i++) K.box(mat,x0+i*w,0,z0,x0+(i+1)*w,(i+1)*h,z1,{solid:true}); };

// ================================================================ outside, the works, the station
// a building's face along the back (z=0): its wall up to h, a grid of windows (some lit, warm or
// cool, a few flickering), a ledge per floor. o.mat, o.win [w,h], o.floors [y,...], o.gap, o.lit
KIT.facade=function(K,x0,x1,h,o){
  o=o||{}; const B=K.S, m=o.mat||GX.mat('facade:brick','bricks',['#6a4a3c','#3a2c26'],40,{});
  B.quad(m,[x0,0,0],[x1,0,0],[x1,h,0],[x0,h,0],{ao:[0.6,0.6,1,1]});
  B.quad(o.capMat||m,[x0,h,0],[x1,h,0],[x1,h,-20],[x0,h,-20],{tint:[0.5,0.5,0.55]});
  const ww=(o.win||[22,30])[0], wh=(o.win||[22,30])[1], gap=o.gap||64, ys=o.floors||[70,150];
  let sd=Math.floor(x0*7+h*3)+(o.seed||0); const r=()=>{ sd=(sd*16807)%2147483647; return sd/2147483647; };
  const glass=GX.plain('winglass','#141a26',{shiny:90,spec:0.6});
  for(const y of ys){ K.S.box(GX.plain('ledge','#5a5a5e'),x0,y-4,0,x1,y,5,{ao:1});
    for(let x=x0+gap/2;x<x1-ww;x+=gap){ if(o.skip&&o.skip(x,y)) continue; const lit=r()<(o.lit===undefined?0.35:o.lit), warm=r()<0.72;
      K.S.box(GX.plain('winframe2','#2a2a30'),x-2,y+6,0,x+ww+2,y+wh+10,2,{ao:1});
      if(lit){ const c=warm?'#ffd28a':'#a8d0ff'; K.S.box(GX.plain('winlit:'+c,c,{glow:1.35}),x,y+8,0,x+ww,y+wh+8,2.4,{ao:1});
        K.glow(x+ww/2,y+8+wh/2,6,ww*1.4,c,0.13,{flick:r()<0.1?0.6:0});
        if(r()<0.5) K.S.box(GX.plain('curtain2:'+(warm?'w':'c'),warm?'#c89a5a':'#6a8aa8',{glow:0.7}),x,y+8,0,x+ww*0.35,y+wh+8,2.8,{ao:1}); }
      else K.S.box(glass,x,y+8,0,x+ww,y+wh+8,2.4,{ao:1});
      if(o.ac&&r()<o.ac) KIT.ac(K,x+ww/2,y-2); } }
};
KIT.ac=function(K,x,y){ const B=K.B; B.box(GX.plain('acbox','#c8c8c0',{shiny:20}),x-14,y-20,0,x+14,y,14,{ao:1});
  const r=GX.decal('acgrill',20,14,(c,W,H)=>{ c.fillStyle='#3a3a3a'; c.fillRect(0,0,W,H); c.strokeStyle='#888'; c.beginPath(); c.arc(W/2,H/2,6,0,7); c.stroke(); for(let i=0;i<W;i+=3){ c.fillStyle='#555'; c.fillRect(i,0,1,H); } });
  B.quad(GX.decalMat('lit'),[x-10,y-18,14.2],[x+10,y-18,14.2],[x+10,y-4,14.2],[x-10,y-4,14.2],{uv:r}); };
KIT.pipe=function(K,x0,x1,y,z,r,col){ K.B.box(GX.plain('pipe:'+(col||'#6a6e74'),col||'#6a6e74',{shiny:50,spec:0.3}),x0,y-r,z-r,x1,y+r,z+r,{ao:1}); };
// a street lamp at the back (its pool of light on the ground)
KIT.streetLamp=function(K,x,z,o){ o=o||{}; const B=K.B, h=o.h||150, col=o.col||'#ffb45a';
  K.box(GX.plain('lamppost','#3a3c42',{shiny:30}),x-3,0,z-3,x+3,h,z+3,{solid:true});
  B.box(GX.plain('lamppost','#3a3c42',{shiny:30}),x-2,h-4,z,x+2,h,z+34,{ao:1}); B.box(GX.plain('lamphead','#2a2c30'),x-8,h-10,z+26,x+8,h-4,z+44,{ao:1});
  B.box(GX.plain('lampglass:'+col,col,{glow:2}),x-6,h-11,z+28,x+6,h-10,z+42,{ao:1});
  K.light(x,h-20,z+36,col,o.i||5200,o.range||460,{flick:o.flick||0});
  K.glow(x,h-12,z+35,20,col,0.55,{flick:o.flick||0}); K.glow(x,0.6,z+40,o.pool||110,col,0.1,{flat:true,d:(o.pool||110)*0.6});
  if(o.cone!==false) K.glow(x,h*0.5,z+36,o.pool||100,col,0.035,{up:true,h:h*0.5,cell:GX.FX.CONE}); };
// a neon sign on a wall: its letters glowing, a coloured light
KIT.neon=function(K,x,y,text,col,o){ o=o||{}; const w=o.w||text.length*16+16, h=o.h||28;
  const r=GX.decal('neon:'+text+col,w,h,(c,W,H)=>{ c.fillStyle='rgba(0,0,0,0)'; c.clearRect(0,0,W,H); c.font='bold '+Math.round(H*0.62)+'px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
    c.shadowColor=col; c.shadowBlur=4; c.fillStyle='#fff'; c.fillText(text,W/2,H/2+1); c.strokeStyle=col; c.lineWidth=2; c.strokeRect(2,2,W-4,H-4); });
  K.B.box(GX.plain('neonback','#16161c'),x-w/2-3,y-h/2-3,0,x+w/2+3,y+h/2+3,3,{ao:1});
  K.B.quad(GX.decalMat('glow0'),[x-w/2,y-h/2,3.3],[x+w/2,y-h/2,3.3],[x+w/2,y+h/2,3.3],[x-w/2,y+h/2,3.3],{uv:r,tint:GX.lin(col).map(v=>v*1.6+0.4)});
  K.glow(x,y,8,w*0.8,col,0.2,{flick:o.flick||0}); K.light(x,y,30,col,o.i||1400,300,{flick:o.flick||0});
  K.glow(x,0.6,40,w*0.6,col,0.07,{flat:true,d:30}); };
KIT.vending=function(K,x,z,o){ o=o||{}; const B=K.B, col=o.col||'#d84040', w=44, d=36, h=86;
  K.box(GX.plain('vendbody:'+col,col,{shiny:40,spec:0.3}),x-w/2,0,z,x+w/2,h,z+d,{solid:true});
  const r=GX.decal('vendfront'+col,36,56,(c,W,H)=>{ c.fillStyle='#e8f0ff'; c.fillRect(0,0,W,H); for(let row=0;row<3;row++) for(let i=0;i<5;i++){ c.fillStyle=['#e04040','#40a0e0','#f0c040','#60c060','#f08040'][(i+row*2)%5]; c.fillRect(3+i*6.6,5+row*15,4,9); }
    c.fillStyle='#202830'; c.fillRect(0,H-12,W,12); c.fillStyle='#f0e040'; c.fillRect(W-10,H-9,6,5); });
  B.quad(GX.decalMat('glow0'),[x-w/2+4,30,z+d+0.3],[x+w/2-8,30,z+d+0.3],[x+w/2-8,h-6,z+d+0.3],[x-w/2+4,h-6,z+d+0.3],{uv:r,tint:[1.35,1.4,1.5]});
  K.light(x,50,z+d+26,'#dfe8ff',o.i||1700,240,{}); K.glow(x,48,z+d+4,40,'#dfe8ff',0.16); K.glow(x,0.6,z+d+30,50,'#dfe8ff',0.1,{flat:true,d:30}); };
KIT.crate=function(K,x0,z0,x1,z1,h,o){ o=o||{}; K.box(o.mat||GX.mat('crate','vboards',['#8a6a44'],40,{}),x0,0,z0,x1,h,z1,{solid:true,sfc:'wood',uo:[x0*0.1,z0*0.1]}); };
KIT.drum=function(K,x,z,col){ K.B.cyl(GX.plain('drum:'+(col||'#3a5a8a'),col||'#3a5a8a',{shiny:40}),x,0,z,13,13,40,12,{}); K.B.cyl(GX.plain('drumring','#2a2a30'),x,24,z,13.4,13.4,2,12,{open:true}); K.solid(x-13,z-13,x+13,z+13,40,{sfc:'metal'}); };
KIT.bag=function(K,x,z,s){ s=s||1; K.B.cyl(GX.plain('trashbag','#1e2228',{shiny:60,spec:0.4}),x,0,z,12*s,7*s,16*s,7,{}); K.B.cyl(GX.plain('trashbag','#1e2228',{shiny:60,spec:0.4}),x,16*s,z,4*s,1*s,4*s,5,{}); };
KIT.cone=function(K,x,z){ K.B.cyl(GX.plain('tcone','#f06020',{shiny:20}),x,0,z,7,1.5,22,8,{}); K.B.cyl(GX.plain('tconew','#f0f0f0'),x,9,z,5.2,4.2,4,8,{open:true}); K.B.box(GX.plain('tconebase','#1a1a1a'),x-8,0,z-8,x+8,2,z+8,{ao:1}); };
KIT.barrier=function(K,x0,x1,z,o){ o=o||{}; const h=o.h||30; K.box(GX.mat('hazard','hazard',[{}],40,{}),x0,h-10,z-2,x1,h,z+2,{solid:false});
  for(const x of [x0+3,x1-3]) K.box(GX.plain('barleg','#e8e8e8'),x-2,0,z-6,x+2,h-10,z+6,{solid:false}); K.solid(x0,z-4,x1,z+4,h); };
KIT.railing=function(K,x0,x1,z,h,col){ const m=GX.plain('railing:'+(col||'#6a7078'),col||'#6a7078',{shiny:40}); K.B.box(m,x0,h-3,z-1.5,x1,h,z+1.5,{ao:1});
  for(let x=x0;x<=x1;x+=24) K.B.box(m,x-1.2,0,z-1.2,x+1.2,h,z+1.2,{ao:1}); K.solid(x0,z-3,x1,z+3,h+40); };
// a puddle: an uneven dark shape that shines (one of four shapes, by where it is)
KIT.puddle=function(K,x,z,w,d){ const v=Math.abs(Math.round(x*3+z*7))%4;
  const r=GX.decal('puddle'+v,64,40,(c,W,H)=>{
    const rn=GX.rng(v*977+13);
    c.fillStyle='#151d31';
    for(let i=0;i<7;i++){
      const x=Math.round(W*(0.22+rn()*0.56)), y=Math.round(H*(0.3+rn()*0.4));
      const a=7+Math.floor(rn()*10), b=6+Math.floor(rn()*7);
      for(let j=-b;j<=b;j++){
        const k=Math.round(a*Math.sqrt(1-j*j/(b*b)));
        c.fillRect(x-k,y+j,2*k+1,1);
      }
    }
    // Reflected, broken bands of light. Clip them to this puddle's silhouette.
    c.globalCompositeOperation='source-atop';
    for(let i=0;i<17;i++){
      c.fillStyle=i%4?'#334260':'#667995';
      c.fillRect(Math.floor(rn()*W),Math.floor(rn()*H),2+Math.floor(rn()*11),1);
    }
  });
  K.S.quad(GX.decalMat('wet'),[x-w,0.25,z+d],[x+w,0.25,z+d],[x+w,0.25,z-d],[x-w,0.25,z-d],{uv:r}); };
KIT.manhole=function(K,x,z){ K.S.cyl(GX.mat('manhole','grate',['#4a4a4e',{hole:'#2a2a2c'}],20,{}),x,0,z,15,15,0.3,14,{}); };
})();
