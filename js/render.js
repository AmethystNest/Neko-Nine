// Neko Nine renderer: stage themes, trap visuals, particles and the ending scene.
(function(root){
'use strict';
const E=root.NEKO_ENGINE;
const {K,G,WH,VIEW_W,clamp}=E;
const TAU=Math.PI*2;

// ---------------------------------------------------------------------------
// small helpers
// ---------------------------------------------------------------------------
function rng(seed){ let s=seed>>>0||1; return ()=>{ s^=s<<13; s>>>=0; s^=s>>17; s^=s<<5; s>>>=0; return (s%100000)/100000; }; }
function rect(g,c,x,y,w,h){ g.fillStyle=c; g.fillRect(x,y,w,h); }
function line(g,c,lw,pts){ g.strokeStyle=c; g.lineWidth=lw; g.beginPath(); g.moveTo(pts[0],pts[1]); for(let i=2;i<pts.length;i+=2) g.lineTo(pts[i],pts[i+1]); g.stroke(); }
function circ(g,c,x,y,r){ g.fillStyle=c; g.beginPath(); g.arc(x,y,r,0,TAU); g.fill(); }
// drawing far off the screen is skipped for these (see R.offScreen); the pad is in world units
const CULL_PAD=300, CULL_KINDS=new Set(['trapdoor','dropfloor','fallblock','lightfloor']);
function glow(g,x,y,r,col,a){
  const gr=g.createRadialGradient(x,y,0,x,y,r);
  gr.addColorStop(0,col.replace('A',a)); gr.addColorStop(1,col.replace('A',0));
  g.fillStyle=gr; g.fillRect(x-r,y-r,r*2,r*2);
}
function spikesUp(g,x,y,w,h,c1,c2){
  const n=Math.max(2,Math.round(w/14)); const sw=w/n;
  for(let i=0;i<n;i++){
    g.fillStyle=c1; g.beginPath(); g.moveTo(x+i*sw,y); g.lineTo(x+i*sw+sw/2,y-h); g.lineTo(x+(i+1)*sw,y); g.fill();
    g.fillStyle=c2; g.beginPath(); g.moveTo(x+i*sw+sw/2,y-h); g.lineTo(x+(i+1)*sw,y); g.lineTo(x+i*sw+sw*0.62,y); g.fill();
  }
}
function spikesDown(g,x,y,w,h,c1,c2){
  const n=Math.max(2,Math.round(w/14)); const sw=w/n;
  for(let i=0;i<n;i++){
    g.fillStyle=c1; g.beginPath(); g.moveTo(x+i*sw,y); g.lineTo(x+i*sw+sw/2,y+h); g.lineTo(x+(i+1)*sw,y); g.fill();
    g.fillStyle=c2; g.beginPath(); g.moveTo(x+i*sw+sw/2,y+h); g.lineTo(x+(i+1)*sw,y); g.lineTo(x+i*sw+sw*0.62,y); g.fill();
  }
}

// Floor painter factory: world-aligned patterns so trap floors are seamless.
// Ink Studio art (prototype, preview ?ink): the prequel alley's sprites baked from 3D models.
// Returns the loaded art only while the alley is on screen; everything else keeps its own drawing.
function inkFor(w){ const k=window.NEKO_INK; return k&&k.ready&&w&&w.def&&w.def.theme==='alleyEve'?k:null; }
function floorPainter(o){
  // the options stay on the painter, so the two-lane view can colour the tops of its floors to match
  const fn=function(g,x,y,w,h){
    if(w<=0) return;
    g.save();
    g.beginPath(); g.rect(x,y,w,h); g.clip();
    rect(g,o.body,x,y,w,h);
    if(o.band) rect(g,o.band[0],x,y+o.band[1],w,o.band[2]);
    if(o.seam){
      g.strokeStyle=o.seam; g.lineWidth=2;
      const rowH=o.rowH||42;
      for(let r=0,yy=y+(o.top?o.top[1]:5);yy<y+h;yy+=rowH,r++){
        g.beginPath(); g.moveTo(x,yy+rowH); g.lineTo(x+w,yy+rowH); g.stroke();
        const off=(r%2)*(o.step/2);
        const x0=Math.floor((x-off)/o.step)*o.step+off;
        for(let xx=x0;xx<x+w;xx+=o.step){ g.beginPath(); g.moveTo(xx,yy); g.lineTo(xx,yy+rowH); g.stroke(); }
      }
    }
    if(o.extra) o.extra(g,x,y,w,h);
    if(o.top) rect(g,o.top[0],x,y,w,o.top[1]);
    if(o.lip) rect(g,o.lip,x,y+(o.top?o.top[1]:0),w,2);
    g.restore();
  };
  fn.o=o;
  return fn;
}

// Pits: the room's wall carries on down into the dark, so a hole reads as deep, not as a black box.
// Everything here is drawn once into the static cache, so it costs nothing per frame.
function drawGear(g,cx,cy,r,n,c,a){
  g.fillStyle=c; g.beginPath();
  for(let i=0;i<n*2;i++){ const t=a+i/(n*2)*TAU, rr=i%2?r:r*0.84; g.lineTo(cx+Math.cos(t)*rr,cy+Math.sin(t)*rr); }
  g.fill(); circ(g,'#2d2016',cx,cy,r*0.3);
  g.strokeStyle='rgba(0,0,0,.25)'; g.lineWidth=3;
  for(let k=0;k<4;k++){ const t=a+k*TAU/4; line(g,'rgba(0,0,0,.22)',4,[cx+Math.cos(t)*r*0.32,cy+Math.sin(t)*r*0.32,cx+Math.cos(t)*r*0.72,cy+Math.sin(t)*r*0.72]); }
  circ(g,'#5a4029',cx,cy,r*0.12);
}
// A cheap hash for drawing particles straight from time, with no state to keep.
function hsh(i){ const x=Math.sin(i*127.1+311.7)*43758.5453; return x-Math.floor(x); }
function gapsOf(w){
  const iv=w.statics.map(f=>[f.x,f.x+f.w,f.y]).sort((a,b)=>a[0]-b[0]);
  const out=[]; let x=0, topL=null;
  for(const [a,b,y] of iv){
    if(a>x+1) out.push({x0:x,x1:a,yl:topL,yr:y});
    if(b>x){ x=b; topL=y; }
  }
  if(x<w.W-1) out.push({x0:x,x1:w.W,yl:topL,yr:null});
  return out.filter(p=>p.x1-p.x0>=8);
}
function drawPitDepth(g,T,w,p){
  const x0=p.x0, x1=p.x1, gw=x1-x0, D=WH-G;
  g.save(); g.beginPath(); g.rect(x0,G,gw,D+60); g.clip();
  // the lower part of the wall, carried on below the floor
  g.save(); g.translate(0,D); T.bg(g,w.W); g.restore();
  // light falls off fast with depth
  const dk=g.createLinearGradient(0,G,0,WH);
  dk.addColorStop(0,'rgba(0,0,0,.64)'); dk.addColorStop(0.25,'rgba(0,0,0,.88)'); dk.addColorStop(0.7,'rgba(0,0,0,.97)'); dk.addColorStop(1,'#000');
  g.fillStyle=dk; g.fillRect(x0,G,gw,D+60);
  // what lies at the bottom, barely lit
  if(T.pitDetail) T.pitDetail(g,x0,x1,rng(Math.round(x0*3+x1)+1));
  // the floors either side throw shade into the hole
  for(const [ex,dir] of [[x0,1],[x1,-1]]){
    if((dir>0&&p.yl===null)||(dir<0&&p.yr===null)) continue;
    const sg=g.createLinearGradient(ex,0,ex+dir*Math.min(28,gw/2),0);
    sg.addColorStop(0,'rgba(0,0,0,.7)'); sg.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=sg; g.fillRect(Math.min(ex,ex+dir*28),G,28,D+60);
  }
  g.restore();
}
function drawPitLips(g,w,p){
  // broken edges: a few chips hang under each lip, and the cut face catches a little light
  const r=rng(Math.round(p.x0*7+p.x1*13)+3);
  for(const [ex,dir,top] of [[p.x0,1,p.yl],[p.x1,-1,p.yr]]){
    if(top===null||top>G+2) continue;
    rect(g,'rgba(0,0,0,.45)',dir>0?ex:ex-2,top+4,2,WH-top);
    rect(g,'rgba(255,255,255,.08)',dir>0?ex-2:ex,top+4,2,40);
    for(let i=0;i<3;i++){
      const cw=2+Math.floor(r()*4), ch=2+Math.floor(r()*5), cx=ex+dir*(1+Math.floor(r()*10))-(dir<0?cw:0);
      rect(g,'rgba(0,0,0,.55)',cx,top+6+Math.floor(r()*14),cw,ch);
    }
  }
}

// Door painter.
// Large outlined text for in-world signs, readable on a phone screen.
function bigLabel(g,text,x,y,col,align){
  g.save(); g.font='900 26px system-ui,-apple-system,sans-serif'; g.textAlign=align||'center'; g.textBaseline='middle';
  g.lineJoin='round'; g.lineWidth=6; g.strokeStyle='rgba(10,12,20,.9)'; g.strokeText(text,x,y);
  g.fillStyle=col; g.fillText(text,x,y); g.restore();
}
// Small angel wings with layered feathers, a soft glow and a halo.
// Local space: the cat faces right, feet at y=0, body height dh.
function drawAngelWings(g,t,dh){
  const k=Math.sin(t*30);           // flap
  g.save();
  // glow behind everything
  const gl=g.createRadialGradient(-4,-dh*0.62,2,-4,-dh*0.62,dh*1.25);
  gl.addColorStop(0,'rgba(255,248,215,.55)'); gl.addColorStop(0.5,'rgba(255,236,170,.18)'); gl.addColorStop(1,'rgba(255,236,170,0)');
  g.fillStyle=gl; g.beginPath(); g.arc(-4,-dh*0.62,dh*1.25,0,TAU); g.fill();
  const wing=(back)=>{
    g.save(); g.translate(back?-8:-2,-dh*0.62); g.scale(back?1.55:1.8,back?1.55:1.8);
    g.rotate(-0.25+k*0.45+(back?0.25:0)); g.globalAlpha=back?0.75:1;
    g.shadowColor='rgba(255,240,190,.9)'; g.shadowBlur=8;
    // long flight feathers fanning back
    for(let i=0;i<5;i++){ const a=-2.5+i*0.24, L=24-i*2.6;
      g.save(); g.rotate(a); g.fillStyle=i%2?'#fbf8ef':'#ffffff'; g.beginPath(); g.ellipse(L*0.5,0,L*0.55,3.3,0,0,TAU); g.fill();
      g.strokeStyle='rgba(190,175,140,.55)'; g.lineWidth=0.6; g.stroke(); g.restore(); }
    // soft covert feathers near the shoulder
    g.fillStyle='#ffffff'; g.beginPath(); g.ellipse(-4,-5,6.5,4.2,-0.7,0,TAU); g.fill();
    g.strokeStyle='rgba(190,175,140,.45)'; g.lineWidth=0.6; g.stroke();
    g.fillStyle='rgba(255,236,190,.55)'; for(let i=0;i<3;i++){ g.beginPath(); g.arc(-10+i*4,-3+i*1.5,2.2,0,TAU); g.fill(); }
    g.restore();
  };
  wing(true); wing(false);
  // a few sparkles drifting off
  for(let i=0;i<5;i++){ const ph=(t*1.3+i*0.21)%1, x=-18-ph*20+Math.sin(i*7.3)*12, y=-dh*0.5-ph*26+Math.cos(i*3.1)*10, r=(1-ph)*2.2;
    g.globalAlpha=(1-ph)*0.9; g.fillStyle='#fff6cc'; g.beginPath(); g.moveTo(x,y-r*2); g.lineTo(x+r*0.6,y); g.lineTo(x,y+r*2); g.lineTo(x-r*0.6,y); g.fill();
    g.beginPath(); g.moveTo(x-r*2,y); g.lineTo(x,y+r*0.6); g.lineTo(x+r*2,y); g.lineTo(x,y-r*0.6); g.fill(); }
  g.restore();
}
function drawDoor(g,x,y,pal,t,opts){
  const w=42,h=82,top=y-h;
  opts=opts||{};
  if(opts.glow){ glow(g,x,y-40,110,'rgba(255,214,150,A)',0.28+0.06*Math.sin(t*2)); }
  rect(g,pal.frame,x-w/2-4,top-5,w+8,h+5);
  rect(g,pal.panel,x-w/2,top,w,h);
  g.strokeStyle=pal.line; g.lineWidth=2;
  if(pal.planks){ for(let dx=-w/2+10;dx<w/2;dx+=10){ g.beginPath(); g.moveTo(x+dx,top+3); g.lineTo(x+dx,top+h-3); g.stroke(); } }
  else { g.strokeRect(x-w/2+6,top+7,w-12,h*0.38); g.strokeRect(x-w/2+6,top+h*0.5,w-12,h*0.42); }
  g.strokeStyle=pal.frame; g.lineWidth=3; g.strokeRect(x-w/2,top,w,h);
  circ(g,pal.knob,x+w*0.28,top+h*0.53,3.8);
  if(opts.leak){ rect(g,'rgba(255,220,160,.85)',x-w/2+2,y-3,w-4,3); }
  if(pal.sign){ rect(g,pal.sign,x-15,top-22,30,12); g.fillStyle='#fff'; g.font='bold 8px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('EXIT',x,top-16); }
}

// ---------------------------------------------------------------------------
// Themes
// ---------------------------------------------------------------------------
const TH={};

TH.hall={
  edge:'#15151a', pit:'#020204', ceil:null,
  door:{frame:'#514334',panel:'#796148',line:'rgba(46,35,26,.42)',knob:'#d2b36f',planks:true},
  floor:floorPainter({body:'#77746c',top:['#aaa395',5],seam:'rgba(35,34,31,.16)',step:110}),
  bg(g,W){
    rect(g,'#d9caa8',0,0,W,G);
    rect(g,'#cbbb97',0,0,W,34); rect(g,'#b9a784',0,34,W,5);
    g.strokeStyle='rgba(82,72,58,.10)'; g.lineWidth=2;
    for(let x=95;x<W;x+=185){ g.beginPath(); g.moveTo(x,42); g.lineTo(x,G-18); g.stroke(); }
    line(g,'rgba(72,62,49,.13)',2,[145,112,157,124,150,139,165,151]);
    line(g,'rgba(72,62,49,.13)',2,[782,170,769,184,778,198]);
    g.fillStyle='rgba(100,83,60,.055)';
    g.beginPath(); g.ellipse(205,300,58,21,-.15,0,TAU); g.fill();
    g.beginPath(); g.ellipse(820,280,74,25,.1,0,TAU); g.fill();
    // baseboard
    rect(g,'#a8977a',0,G-14,W,14); rect(g,'#8f7f64',0,G-14,W,2);
    // window with night outside
    rect(g,'#6d5d48',628,96,112,104); rect(g,'#1c2236',634,102,100,92);
    circ(g,'#e8e2c8',706,126,9); circ(g,'#1c2236',710,123,8);
    rect(g,'#6d5d48',682,102,4,92); rect(g,'#6d5d48',634,146,100,4);
    // small framed photo: a person and a cat
    rect(g,'#6b5842',170,150,58,44); rect(g,'#efe4cc',175,155,48,34);
    circ(g,'#8a7760',192,166,5); rect(g,'#8a7760',186,171,12,14);
    rect(g,'#222',205,178,12,7); circ(g,'#222',215,176,4);
    // wall lamp
    rect(g,'#6d5d48',452,120,6,20);
    glow(g,455,150,70,'rgba(255,220,150,A)',0.25);
    g.fillStyle='#e9d9a8'; g.beginPath(); g.moveTo(440,140); g.lineTo(470,140); g.lineTo(462,158); g.lineTo(448,158); g.fill();
    line(g,'rgba(74,61,45,.20)',3,[52,G-28,126,G-28]);
  }
};

TH.home=Object.assign({},TH.hall,{
  bg(g,W){
    rect(g,'#3a3b4c',0,0,W,G);
    rect(g,'#33344a',0,0,W,34); rect(g,'#2a2b3d',0,34,W,5);
    g.strokeStyle='rgba(20,20,30,.25)'; g.lineWidth=2;
    for(let x=95;x<W;x+=185){ g.beginPath(); g.moveTo(x,42); g.lineTo(x,G-18); g.stroke(); }
    rect(g,'#2d2e3f',0,G-14,W,14);
    // moonlit windows
    for(let wx=230;wx<W-300;wx+=545){
      rect(g,'#232334',wx,96,112,104); rect(g,'#0f1426',wx+6,102,100,92);
      circ(g,'#d8dcef',wx+72,126,8);
      rect(g,'#232334',wx+54,102,4,92); rect(g,'#232334',wx+6,146,100,4);
      g.fillStyle='rgba(190,205,255,.06)'; g.beginPath(); g.moveTo(wx+6,194); g.lineTo(wx+106,194); g.lineTo(wx+160,G); g.lineTo(wx-40,G); g.fill();
    }
    // warm glow toward the last door (the door stands 100px before the end)
    const gr=g.createLinearGradient(W-450,0,W,0);
    gr.addColorStop(0,'rgba(255,190,120,0)'); gr.addColorStop(1,'rgba(255,190,120,.22)');
    g.fillStyle=gr; g.fillRect(W-450,0,450,G);
    // name plate
    rect(g,'#6d5d48',W-136,286,72,16); g.fillStyle='#e8d8b0'; g.font='bold 10px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('201',W-100,294);
  },
  floor:floorPainter({body:'#4b4a4f',top:['#6c6a6a',5],seam:'rgba(0,0,0,.2)',step:110}),
  door:{frame:'#4a3a2c',panel:'#7a5e45',line:'rgba(30,20,10,.45)',knob:'#e3c27a',planks:true}
});

TH.alley={
  edge:'#07080d', pit:'#010103', ceil:null, rain:true,
  door:{frame:'#2b2f38',panel:'#4a5566',line:'rgba(0,0,0,.35)',knob:'#c9b27a'},
  floor:floorPainter({body:'#2c2f36',top:['#50555f',4],seam:'rgba(0,0,0,.25)',step:120,rowH:46,
    extra(g,x,y,w,h){ g.fillStyle='rgba(140,170,220,.10)'; for(const px of [120,560,900]) if(px>x-60&&px<x+w+60){ g.beginPath(); g.ellipse(px,y+10,44,4,0,0,TAU); g.fill(); } }}),
  bg(g,W){
    const sky=g.createLinearGradient(0,0,0,G);
    sky.addColorStop(0,'#0b0f1e'); sky.addColorStop(1,'#1d2233');
    g.fillStyle=sky; g.fillRect(0,0,W,G);
    const r=rng(7);
    // far buildings
    for(let x=0;x<W;x+=70){ const h=120+r()*120; rect(g,'#141828',x,G-h-60,72,h+60); for(let wy=G-h-40;wy<G-60;wy+=26) for(let wx=x+10;wx<x+64;wx+=18) if(r()<.25) rect(g,'rgba(255,210,130,.35)',wx,wy,8,11); }
    // near brick wall
    rect(g,'#3b2b2a',0,150,W,G-150);
    g.strokeStyle='rgba(0,0,0,.25)'; g.lineWidth=1.5;
    for(let y=150,row=0;y<G;y+=16,row++){ g.beginPath(); g.moveTo(0,y); g.lineTo(W,y); g.stroke(); for(let x=(row%2)*20;x<W;x+=40){ g.beginPath(); g.moveTo(x,y); g.lineTo(x,y+16); g.stroke(); } }
    rect(g,'#2b1f1e',0,150,W,8);
    // pipes & sign
    rect(g,'#2a2d33',60,150,8,G-150); rect(g,'#2a2d33',620,150,6,G-150);
    rect(g,'#23262d',840,190,90,40); g.fillStyle='#e05a6a'; g.font='bold 18px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('BAR',885,211);
    glow(g,885,210,70,'rgba(224,90,106,A)',0.18);
    // lamppost
    rect(g,'#1c1e24',430,190,6,G-190); rect(g,'#1c1e24',430,190,30,5);
    g.fillStyle='rgba(255,226,160,.10)'; g.beginPath(); g.moveTo(452,198); g.lineTo(390,G); g.lineTo(530,G); g.fill();
    circ(g,'#ffe6a8',456,198,4);
    // trash bags
    circ(g,'#16181c',40,G-10,14); circ(g,'#1b1d22',62,G-8,11);
  }
};

TH.factory={
  edge:'#120c09', pit:'#060302', ceil:90,
  door:{frame:'#3a2a20',panel:'#6b4a33',line:'rgba(0,0,0,.35)',knob:'#d6a35a',planks:true},
  floor:floorPainter({body:'#4d4038',top:['#8b735d',6],seam:'rgba(20,12,8,.35)',step:100,rowH:40,
    extra(g,x,y,w,h){ g.fillStyle='rgba(220,170,115,.25)'; const x0=Math.floor(x/50)*50+25; for(let xx=x0;xx<x+w;xx+=50) g.fillRect(xx,y+14,3,3); }}),
  bg(g,W){
    rect(g,'#5b4636',0,0,W,G);
    const r=rng(3);
    for(let x=0;x<W;x+=120){ rect(g,'rgba(0,0,0,.08)',x,90,60,G-90); }
    g.strokeStyle='rgba(214,147,91,.20)'; g.lineWidth=3;
    for(let x=105;x<W;x+=190){ g.beginPath(); g.moveTo(x,94); g.lineTo(x,G-38); g.stroke(); g.beginPath(); g.moveTo(x,120); g.lineTo(x+60,190); g.stroke(); }
    // big pipes
    rect(g,'#3f2f26',0,150,W,16); rect(g,'rgba(255,200,150,.10)',0,152,W,3);
    for(let x=40;x<W;x+=160) rect(g,'#2e221b',x,146,12,24);
    // rust stains
    for(let i=0;i<14;i++){ g.fillStyle='rgba(120,60,30,.12)'; g.beginPath(); g.ellipse(r()*W,200+r()*180,20+r()*40,6+r()*12,0,0,TAU); g.fill(); }
    // hazard stripes
    for(let x=0;x<W;x+=26){ g.fillStyle=(x/26)%2?'#2a2018':'#9a7a3a'; g.fillRect(x,G-12,26,6); }
    // ceiling
    rect(g,'#352720',0,0,W,90); rect(g,'#76513a',0,83,W,7);
    g.strokeStyle='rgba(198,139,91,.28)'; g.lineWidth=2;
    for(let x=38;x<W;x+=88){ g.beginPath(); g.moveTo(x,49); g.lineTo(x,89); g.stroke(); }
    g.fillStyle='rgba(220,170,115,.34)'; for(let x=18;x<W;x+=44) g.fillRect(x,64,3,3);
    for(let x=170;x<W;x+=250){ glow(g,x,118,60,'rgba(235,178,100,A)',0.22); rect(g,'#9a6847',x-5,95,10,14); }
  }
};

TH.sewer={
  edge:'#0d0914', pit:'#050309', ceil:90,
  pitDetail(g,x0,x1,r){
    // black water far down, a few glints on it
    rect(g,'rgba(40,60,70,.35)',x0,G+92,x1-x0,2);
    for(let i=0;i<(x1-x0)/14;i++) rect(g,'rgba(150,200,210,.22)',x0+r()*(x1-x0-8),G+96+r()*14,4+r()*8,1);
  },
  door:{frame:'#2c2838',panel:'#4b5362',line:'rgba(0,0,0,.35)',knob:'#b7c08a'},
  floor:floorPainter({body:'#35303f',top:['#6a6378',4],lip:'rgba(160,190,255,.18)',seam:'rgba(0,0,0,.25)',step:90,rowH:40}),
  bg(g,W){
    rect(g,'#2a2233',0,0,W,G);
    for(let y=120;y<G;y+=60) rect(g,'rgba(255,255,255,.025)',0,y,W,30);
    g.strokeStyle='rgba(0,0,0,.25)'; g.lineWidth=2;
    for(let x=0;x<W;x+=115){ g.beginPath(); g.moveTo(x,90); g.lineTo(x,G); g.stroke(); }
    // pipes
    g.strokeStyle='#4a3f5a'; g.lineWidth=14; g.beginPath(); g.moveTo(70,140); g.lineTo(280,140); g.arc(280,170,30,-Math.PI/2,0); g.lineTo(310,240); g.stroke();
    g.strokeStyle='#3d344b'; g.lineWidth=10; g.beginPath(); g.moveTo(520,120); g.lineTo(W,120); g.stroke();
    // drips / stains
    const r=rng(11);
    for(let i=0;i<10;i++){ g.fillStyle='rgba(120,160,120,.08)'; const x=r()*W; g.fillRect(x,90,3+r()*4,60+r()*150); }
    // warning lamps
    for(let x=150;x<W;x+=260){ rect(g,'#6a3a3a',x-6,100,12,10); glow(g,x,108,40,'rgba(255,80,80,A)',0.15); }
    // hazard stripes
    for(let x=0;x<W;x+=24){ g.fillStyle=(x/24)%2?'#1f1a28':'#6f8a2e'; g.fillRect(x,G-10,24,5); }
    rect(g,'#3a2f28',0,0,W,90); rect(g,'#5a4a3c',0,83,W,7);
    g.strokeStyle='rgba(160,130,100,.22)'; g.lineWidth=2;
    for(let x=38;x<W;x+=88){ g.beginPath(); g.moveTo(x,49); g.lineTo(x,89); g.stroke(); }
  }
};

TH.lab={
  edge:'#15181b', pit:'#07080a', ceil:90,
  door:{frame:'#3a4046',panel:'#56616b',line:'rgba(0,0,0,.25)',knob:'#e0e4e8',sign:'#2f9e5a'},
  floor:floorPainter({body:'#9da3a8',top:['#eceff1',6],seam:'rgba(53,58,63,.45)',step:100,rowH:60,
    band:['#4c5257',34,18]}),
  bg(g,W){
    rect(g,'#d9dcdf',0,0,W,G);
    rect(g,'#eef0f2',0,90,W,76);
    for(const x of [70,270,470,670,870]){ rect(g,'#c3c8cc',x,106,78,200); rect(g,'#e7eaec',x+8,114,62,184); g.strokeStyle='rgba(70,76,82,.35)'; g.lineWidth=2; g.strokeRect(x+8,114,62,184); }
    g.font='bold 22px sans-serif'; g.textAlign='center'; g.textBaseline='alphabetic';
    for(let i=0;i<5;i++){ g.fillStyle='#777d82'; g.fillText(String(i+1).padStart(2,'0'),109+i*200,146); }
    rect(g,'#d86d22',22,190,W-44,6); rect(g,'#d86d22',22,310,W-44,4);
    for(const x of [150,350,550,750,950]){ rect(g,'#30353a',x-9,180,18,26); rect(g,'#ef8a3a',x-3,187,6,6); }
    rect(g,'#c9cdd1',0,0,W,90); rect(g,'#aeb4b9',0,84,W,6);
    for(let x=60;x<W;x+=180){ rect(g,'#f7f9fb',x,60,90,12); glow(g,x+45,80,60,'rgba(255,255,255,A)',0.25); }
  }
};

TH.roof={
  edge:'#04050b', pit:'#030309', ceil:null, rain:true, lightning:true,
  pitDetail(g,x0,x1,r){
    // the street, many floors down: a few lamps and windows
    for(let i=0;i<(x1-x0)/16;i++){ const x=x0+r()*(x1-x0-3), y=G+30+r()*70; rect(g,r()<0.3?'rgba(255,214,140,.35)':'rgba(255,190,110,.18)',x,y,2,3); }
    for(let x=x0+10+r()*20;x<x1-4;x+=40+r()*30){ glow(g,x,G+112,14,'rgba(255,190,110,A)',0.18); rect(g,'rgba(255,220,160,.6)',x-1,G+111,2,2); }
  },
  door:{frame:'#3b3f47',panel:'#5d6470',line:'rgba(0,0,0,.35)',knob:'#d8c48a'},
  floor:floorPainter({body:'#2b2d36',top:['#5b5f6b',6],seam:null,step:100,
    extra(g,x,y,w,h){
      // building facade below each roof
      const r=rng(Math.floor(x));
      for(let wy=y+34;wy<y+h;wy+=40) for(let wx=Math.floor(x/34)*34+10;wx<x+w-8;wx+=34){ g.fillStyle=r()<0.3?'rgba(255,214,140,.55)':'rgba(10,12,20,.55)'; g.fillRect(wx,wy,14,18); }
      rect(g,'#40434d',x,y+6,w,6);
    }}),
  bg(g,W){
    const sky=g.createLinearGradient(0,0,0,WH);
    sky.addColorStop(0,'#070a18'); sky.addColorStop(0.7,'#1a2140'); sky.addColorStop(1,'#29305a');
    g.fillStyle=sky; g.fillRect(0,0,W,WH);
    const r=rng(5);
    // distant city of lights: "the town where you live"
    for(let x=0;x<W;x+=26){ const h=40+r()*90; rect(g,'#0d1124',x,330-h,28,h+300); for(let wy=340-h;wy<330;wy+=9) for(let wx=x+4;wx<x+24;wx+=6) if(r()<.18) rect(g,r()<.2?'rgba(255,240,200,.8)':'rgba(255,200,120,.55)',wx,wy,2,3); }
    glow(g,W*0.72,300,260,'rgba(255,180,110,A)',0.12);
    // antennas / water tank on the first roof
    rect(g,'#1e2029',250,250,4,170); line(g,'#1e2029',2,[232,262,272,262]); line(g,'#1e2029',2,[238,280,266,280]);
    rect(g,'#23252f',60,350,70,70); rect(g,'#1c1e27',56,344,78,8);
    rect(g,'#23252f',870,340,90,90); rect(g,'#1b1d26',866,336,98,8);
  }
};

// ---------------------------------------------------------------------------
// Extra stages (the night before everything): the alley and the roofs at sunset,
// and the street by your apartment once night has come.
// ---------------------------------------------------------------------------
function duskSky(g,W,h,stops){
  const sky=g.createLinearGradient(0,0,0,h);
  stops.forEach(([k,c])=>sky.addColorStop(k,c));
  g.fillStyle=sky; g.fillRect(0,0,W,h);
}
// low clouds lit from below by the sun that has just gone
function duskClouds(g,W,seed,y0,y1,col){
  const r=rng(seed);
  for(let i=0;i<W/120;i++){
    const x=r()*W, y=y0+r()*(y1-y0), w=90+r()*160, h=8+r()*10;
    g.fillStyle=col; g.beginPath(); g.ellipse(x,y,w/2,h/2,0,0,TAU); g.fill();
    g.fillStyle='rgba(255,190,140,.16)'; g.beginPath(); g.ellipse(x,y+h*0.3,w*0.42,h*0.25,0,0,TAU); g.fill();
  }
}
TH.alleyEve={
  edge:'#120c14', pit:'#030205', ceil:null, rain:true,
  pitDetail(g,x0,x1,r){
    // rainwater running in the bottom of the ditch, catching the last of the sky
    rect(g,'rgba(120,90,110,.45)',x0,G+44,x1-x0,3);
    for(let i=0;i<(x1-x0)/10;i++) rect(g,'rgba(255,190,150,.28)',x0+r()*(x1-x0-8),G+47+r()*10,3+r()*9,1);
  },
  door:TH.alley.door,
  floor:(paint=>function(g,x,y,w,h){ const k=window.NEKO_INK; if(k&&k.ready) k.floor(g,x,y,w,h); else paint(g,x,y,w,h); })(floorPainter({body:'#3a3038',top:['#6a5560',4],seam:'rgba(0,0,0,.22)',step:120,rowH:46,
    extra(g,x,y,w,h){ g.fillStyle='rgba(255,170,130,.12)'; for(const px of [160,700,1100]) if(px>x-60&&px<x+w+60){ g.beginPath(); g.ellipse(px,y+10,46,4,0,0,TAU); g.fill(); } }})),
  bg(g,W){
    // the strip of sky between the roofs, going from evening to night
    duskSky(g,W,G,[[0,'#2a2140'],[0.18,'#7a3e5c'],[0.3,'#d0704a'],[0.4,'#f0a060'],[1,'#f0a060']]);
    duskClouds(g,W,21,30,110,'rgba(90,45,70,.6)');
    const r=rng(7);
    // far buildings against the sunset, a few windows already lit
    for(let x=0;x<W;x+=70){ const h=120+r()*120; rect(g,'#2a1f30',x,G-h-60,72,h+60); for(let wy=G-h-40;wy<G-60;wy+=26) for(let wx=x+10;wx<x+64;wx+=18) if(r()<.12) rect(g,'rgba(255,214,140,.55)',wx,wy,8,11); }
    // the brick wall of the alley, warm in the last light
    rect(g,'#5a3a34',0,150,W,G-150);
    g.strokeStyle='rgba(0,0,0,.22)'; g.lineWidth=1.5;
    for(let y=150,row=0;y<G;y+=16,row++){ g.beginPath(); g.moveTo(0,y); g.lineTo(W,y); g.stroke(); for(let x=(row%2)*20;x<W;x+=40){ g.beginPath(); g.moveTo(x,y); g.lineTo(x,y+16); g.stroke(); } }
    const lit=g.createLinearGradient(0,150,0,G); lit.addColorStop(0,'rgba(255,150,100,.16)'); lit.addColorStop(1,'rgba(40,20,40,.25)');
    g.fillStyle=lit; g.fillRect(0,150,W,G-150);
    // eaves along the top of the wall, dripping
    rect(g,'#2a2226',0,140,W,10); rect(g,'#4a3a3a',0,146,W,4);
    for(let x=6;x<W;x+=22) rect(g,'rgba(190,200,230,.35)',x,150,1,4+((x*7)%9));
    // a bicycle chained to the pipe, a stack of crates
    rect(g,'#2a2d33',70,150,8,G-150);
    g.strokeStyle='#1c1a20'; g.lineWidth=3; for(const cx of [110,160]){ g.beginPath(); g.arc(cx,G-18,16,0,TAU); g.stroke(); }
    line(g,'#1c1a20',3,[110,G-18,132,G-40,160,G-18,140,G-18,132,G-40,126,G-48]);
    // a shop sign not yet lit, and a lamppost just coming on
    rect(g,'#2b2224',820,190,100,40); g.fillStyle='#8a5a5a'; g.font='bold 18px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('喫茶',870,211);
    rect(g,'#1c1e24',470,190,6,G-190); rect(g,'#1c1e24',470,190,30,5);
    g.fillStyle='rgba(255,226,160,.07)'; g.beginPath(); g.moveTo(492,198); g.lineTo(430,G); g.lineTo(570,G); g.fill();
    circ(g,'#ffe6a8',496,198,4);
  }
};
TH.roofEve={
  edge:'#0c0810', pit:'#030205', ceil:null, rain:true,
  pitDetail(g,x0,x1,r){
    // the street far below: the lamps are coming on one by one
    for(let x=x0+10+r()*20;x<x1-4;x+=46+r()*30){ glow(g,x,G+112,12,'rgba(255,190,110,A)',0.16); rect(g,'rgba(255,220,160,.55)',x-1,G+111,2,2); }
  },
  door:{frame:'#3b3236',panel:'#6a5a58',line:'rgba(0,0,0,.35)',knob:'#d8c48a'},
  // clay roof tiles, rows stepping down the slope of each roof
  floor:floorPainter({body:'#5a3a32',top:['#a8664a',6],seam:null,step:100,
    extra(g,x,y,w,h){
      for(let ry=y+8,row=0;ry<y+60;ry+=10,row++){
        rect(g,row%2?'#6a4236':'#734a3c',x,ry,w,10);
        g.fillStyle='rgba(0,0,0,.22)'; for(let tx=Math.floor(x/18)*18+(row%2)*9;tx<x+w;tx+=18) g.fillRect(tx,ry,2,10);
        rect(g,'rgba(255,200,150,.14)',x,ry,w,2);
      }
      rect(g,'#3a2a2a',x,y+60,w,h-60);
      const r=rng(Math.floor(x)+5);
      for(let wy=y+76;wy<y+h;wy+=40) for(let wx=Math.floor(x/34)*34+10;wx<x+w-8;wx+=34){ g.fillStyle=r()<0.22?'rgba(255,214,140,.5)':'rgba(20,14,24,.55)'; g.fillRect(wx,wy,14,18); }
    }}),
  bg(g,W){
    duskSky(g,W,WH,[[0,'#2a2348'],[0.35,'#5a3a66'],[0.6,'#c06a5a'],[0.75,'#f0a060'],[1,'#f6c27a']]);
    // the sun has just set behind the far hills
    glow(g,W*0.62,330,320,'rgba(255,170,100,A)',0.35);
    duskClouds(g,W,33,60,190,'rgba(80,50,80,.5)');
    const r=rng(5);
    // the town spreading out below, lights coming on
    for(let x=0;x<W;x+=26){ const h=16+r()*50; rect(g,'#2a2034',x,345-h,28,h+300); for(let wy=355-h;wy<345;wy+=9) for(let wx=x+4;wx<x+24;wx+=6) if(r()<.08) rect(g,'rgba(255,210,140,.7)',wx,wy,2,3); }
    // a power line sagging across the sky, and the antenna the crow sits on
    g.strokeStyle='rgba(30,20,30,.7)'; g.lineWidth=1.5; g.beginPath(); g.moveTo(0,150); g.quadraticCurveTo(W*0.25,200,W*0.5,160); g.quadraticCurveTo(W*0.75,205,W,150); g.stroke();
    rect(g,'#241c26',756,310,4,90); line(g,'#241c26',2,[736,322,780,322]); line(g,'#241c26',2,[742,338,774,338]);
    rect(g,'#2c2430',60,350,70,70); rect(g,'#221a26',56,344,78,8);
  }
};
TH.street={
  edge:'#06070c', pit:'#010103', ceil:null, rain:true,
  pitDetail(g,x0,x1,r){
    rect(g,'rgba(60,80,110,.4)',x0,G+40,x1-x0,2);
    for(let i=0;i<(x1-x0)/12;i++) rect(g,'rgba(150,180,230,.22)',x0+r()*(x1-x0-8),G+43+r()*10,3+r()*8,1);
  },
  door:TH.alley.door,
  floor:floorPainter({body:'#2a2c33',top:['#4c505a',4],seam:'rgba(0,0,0,.22)',step:60,rowH:30,
    extra(g,x,y,w,h){ g.fillStyle='rgba(255,220,150,.10)'; for(const px of [720,1420]) if(px>x-70&&px<x+w+70){ g.beginPath(); g.ellipse(px,y+9,60,4,0,0,TAU); g.fill(); } }}),
  bg(g,W){
    duskSky(g,W,G,[[0,'#090c1a'],[1,'#1a1f33']]);
    const r=rng(17);
    for(let x=0;x<W;x+=64){ const h=110+r()*130; rect(g,'#121626',x,G-h-50,66,h+50); for(let wy=G-h-30;wy<G-50;wy+=24) for(let wx=x+9;wx<x+58;wx+=16) if(r()<.22) rect(g,'rgba(255,214,140,.32)',wx,wy,7,10); }
    // a low wall along the street
    rect(g,'#2e2f38',0,G-70,W,70); rect(g,'#3a3b46',0,G-74,W,6);
    g.strokeStyle='rgba(0,0,0,.25)'; g.lineWidth=1; for(let x=0;x<W;x+=48){ g.beginPath(); g.moveTo(x,G-68); g.lineTo(x,G); g.stroke(); }
    // a vending machine glowing halfway along
    const vx=760; rect(g,'#c8ccd2',vx,G-130,56,130); rect(g,'#eef4ff',vx+6,G-122,44,56);
    for(let i=0;i<3;i++) for(let j=0;j<3;j++) rect(g,['#d8583a','#3a8ad8','#e8c23a'][(i+j)%3],vx+9+j*14,G-118+i*17,9,12);
    rect(g,'#2b2b2b',vx+10,G-46,36,10);
    glow(g,vx+28,G-80,110,'rgba(220,235,255,A)',0.22);
    // the building you live in: an entrance with a light over it, and the windows of the floor above.
    // (Inside, a corridor leads to 201; here we only see it from the street.)
    const ax=W-430;
    rect(g,'#34343f',ax,G-300,340,300); rect(g,'#40404b',ax,G-304,340,8);
    rect(g,'#2a2a34',ax,G-156,340,6);
    for(let i=0;i<5;i++){
      const wx=ax+22+i*64;
      // ground floor windows, two lit
      if(i!==0) rect(g,(i===2||i===4)?'rgba(255,214,140,.5)':'#1a1c26',wx,G-120,40,34);
      // first floor windows: nobody home up there yet tonight
      rect(g,i===3?'rgba(255,214,140,.45)':'#1a1c26',wx,G-250,40,34);
      rect(g,'#2a2a34',wx-2,G-252,44,3); rect(g,'#2a2a34',wx-2,G-122,44,3);
    }
    // the entrance: glass doors, a small roof, a lamp
    const ex=ax+20;
    rect(g,'#24242e',ex-6,G-92,52,92);
    g.fillStyle='rgba(255,226,170,.55)'; g.fillRect(ex,G-86,19,86); g.fillRect(ex+21,G-86,19,86);
    rect(g,'#24242e',ex+19,G-86,2,86);
    rect(g,'#2a2a34',ex-16,G-100,72,8);
    glow(g,ex+20,G-60,80,'rgba(255,220,160,A)',0.18);
    rect(g,'#3a3a44',ex-12,G-5,64,5);
    // a streetlamp by the entrance, where someone has stopped
    rect(g,'#1c1e24',W-60,150,6,G-150); rect(g,'#1c1e24',W-120,150,66,5);
    g.fillStyle='rgba(255,226,160,.12)'; g.beginPath(); g.moveTo(W-110,158); g.lineTo(W-180,G); g.lineTo(W-30,G); g.fill();
    circ(g,'#ffe6a8',W-112,158,5);
  }
};

TH.station={
  edge:'#0d0f12', pit:'#030304', ceil:90,
  pitDetail(g,x0,x1){
    // the track bed: sleepers and two rails catching the platform light
    const y=G+86;
    for(let x=Math.floor(x0/26)*26;x<x1;x+=26) rect(g,'rgba(70,60,52,.55)',x,y+6,16,5);
    rect(g,'rgba(150,158,166,.42)',x0,y,x1-x0,3); rect(g,'rgba(210,218,226,.3)',x0,y,x1-x0,1);
    rect(g,'rgba(120,128,136,.3)',x0,y+20,x1-x0,3);
  },
  door:{frame:'#2e3a3a',panel:'#3f5656',line:'rgba(0,0,0,.25)',knob:'#d9d9c0',sign:'#2f9e5a'},
  floor:floorPainter({body:'#5d5f63',top:['#a6a39a',5],seam:'rgba(0,0,0,.2)',step:60,rowH:30,
    extra(g,x,y,w,h){ g.fillStyle='#d9b72a'; g.fillRect(x,y+5,w,5); }}),
  bg(g,W){
    rect(g,'#cfd6d2',0,0,W,G);
    g.strokeStyle='rgba(90,110,100,.18)'; g.lineWidth=1;
    for(let y=100;y<G;y+=22){ g.beginPath(); g.moveTo(0,y); g.lineTo(W,y); g.stroke(); }
    for(let x=0;x<W;x+=22){ g.beginPath(); g.moveTo(x,90); g.lineTo(x,G); g.stroke(); }
    rect(g,'#2f6f5f',0,230,W,12);
    for(let x=150;x<W;x+=400){ rect(g,'#9aa6a0',x,90,40,G-90); rect(g,'#b7c1bb',x+4,90,8,G-90); }
    // signs
    rect(g,'#1f2a33',420,120,150,40); g.fillStyle='#fff'; g.font='bold 18px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('終電',495,140);
    rect(g,'#1f2a33',1380,120,120,36); g.fillStyle='#8fe0a8'; g.fillText('出口 →',1440,138);
    // timetable / poster
    rect(g,'#e9e2cf',40,270,70,90); for(let i=0;i<7;i++) rect(g,'#b9b09a',48,280+i*11,54,4);
    rect(g,'#22262b',0,0,W,90); rect(g,'#33383e',0,84,W,6);
    for(let x=40;x<W;x+=160){ rect(g,'#f4f6f2',x,64,110,10); glow(g,x+55,84,70,'rgba(235,255,245,A)',0.2); }
  }
};

TH.clock={
  edge:'#0f0a07', pit:'#050302', ceil:90,
  door:{frame:'#3e2a18',panel:'#7a5230',line:'rgba(0,0,0,.35)',knob:'#e6c26a',planks:true},
  floor:floorPainter({body:'#4a3524',top:['#9a7446',6],seam:'rgba(0,0,0,.28)',step:70,rowH:36}),
  bg(g,W){
    rect(g,'#2d2016',0,0,W,G);
    for(let x=0;x<W;x+=140){ rect(g,'rgba(255,220,160,.035)',x,90,70,G-90); }
    // clock face (hands drawn dynamically)
    circ(g,'#3c2a1b',520,250,150); circ(g,'#d9c9a4',520,250,132); circ(g,'#c7b58d',520,250,120);
    g.fillStyle='#3c2a1b'; g.font='bold 20px serif'; g.textAlign='center'; g.textBaseline='middle';
    const nums=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    for(let i=0;i<12;i++){ const a=i/12*TAU-Math.PI/2; g.fillText(nums[i],520+Math.cos(a)*102,250+Math.sin(a)*102); }
    // big gears
    const gear=(cx,cy,r,n,c)=>{ g.fillStyle=c; g.beginPath(); for(let i=0;i<n*2;i++){ const a=i/(n*2)*TAU; const rr=i%2?r:r*0.84; g.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);} g.fill(); circ(g,'#2d2016',cx,cy,r*0.3); };
    // (the big gears turn: they are drawn every frame in dynBack)
    rect(g,'#23180f',0,0,W,90); rect(g,'#5a3e22',0,82,W,8);
    for(let x=0;x<W;x+=120) rect(g,'#3a2816',x,0,20,90);
  }
};

TH.dark={
  edge:'#000', pit:'#000', ceil:null, dark:true,
  door:{frame:'#e8dcc0',panel:'#fff6de',line:'rgba(200,170,110,.5)',knob:'#d9b36a'},
  floor:floorPainter({body:'#34303f',top:['#8a82a0',4],seam:'rgba(0,0,0,.25)',step:100}),
  bg(g,W){
    rect(g,'#16162a',0,0,W,WH);
    const r=rng(9);
    for(let x=0;x<W;x+=60+r()*80){ const h=150+r()*200; g.fillStyle='#24233a'; g.fillRect(x,G-h,10+r()*14,h); g.beginPath(); g.arc(x+8,G-h,30+r()*30,0,TAU); g.fill(); }
  }
};

// ---------------------------------------------------------------------------
// Entity drawing
// ---------------------------------------------------------------------------
const P=K;
// --- art for the extra stages -------------------------------------------------
// A cardboard box. wet (0..1) darkens it from the bottom up, as rain soaks in.
function drawCardboard(g,x,y,w,h,wet,t,flat){
  rect(g,'#b48a5a',x,y,w,h);
  rect(g,'#c99c68',x,y,w,4);
  if(!flat){ line(g,'#8a6440',1.5,[x+w*0.5,y,x+w*0.5,y+h*0.45]); rect(g,'rgba(220,200,160,.55)',x+w*0.5-5,y,10,h*0.4); }
  else { rect(g,'rgba(220,200,160,.5)',x,y+1,w,4); }
  const wg=g.createLinearGradient(0,y+h,0,y+h*(1-wet));
  wg.addColorStop(0,'rgba(60,36,18,.75)'); wg.addColorStop(1,'rgba(60,36,18,0)');
  g.fillStyle=wg; g.fillRect(x,y+h*(1-wet),w,h*wet);
  g.strokeStyle='rgba(60,40,20,.6)'; g.lineWidth=1.5; g.strokeRect(x+0.5,y+0.5,w-1,h-1);
  // a handwritten word on the side
  if(!flat&&h>30){ g.fillStyle='rgba(60,40,24,.6)'; g.font='bold 9px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('みかん',x+w*0.5,y+h*0.68); }
  for(let i=0;i<3;i++) rect(g,'rgba(200,220,255,.35)',x+((i*23+t*30)%w),y+2+((t*90+i*17)%(h-4)),1,3);
}
// The broken gutter. Between pours it drips, and it shudders just before it lets go.
function drawPour(g,e,w){
  const x=e.x, y=e.y, t=w.t, cx=x+e.w/2;
  // the gutter along the eave, with its split end hanging down
  rect(g,'#3a3f48',x-60,y-10,e.w+120,8); rect(g,'#525866',x-60,y-10,e.w+120,2);
  g.save(); g.translate(cx,y-2); g.rotate(e.st==='wait'?Math.sin(t*70)*0.06:0.02);
  rect(g,'#3a3f48',-e.w/2-4,0,e.w+8,6); g.restore();
  if(e.h<=0.5){
    const n=e.st==='wait'?6:2;
    for(let i=0;i<n;i++){ const k=(t*1.6+i/n)%1; rect(g,'rgba(190,210,240,.65)',x+6+((i*13)%(e.w-12)),y+6+k*(G-y-10),2,6); }
    if(e.st==='wait') for(let i=0;i<4;i++) rect(g,'rgba(210,225,250,.6)',x+4+i*(e.w-8)/3,y+6,2,4+Math.sin(t*40+i)*3);
    return;
  }
  // a solid sheet of water: exactly the width and length that hurts
  const bot=y+e.h;
  const gr=g.createLinearGradient(0,y,0,bot); gr.addColorStop(0,'rgba(170,195,230,.85)'); gr.addColorStop(1,'rgba(120,150,200,.75)');
  g.fillStyle=gr; g.fillRect(x,y,e.w,e.h);
  for(let i=0;i<6;i++){ const xx=x+3+i*(e.w-6)/5, off=(t*700+i*53)%40; for(let yy=y+off-40;yy<bot;yy+=40) rect(g,'rgba(235,245,255,.55)',xx,Math.max(y,yy),1.5,16); }
  rect(g,'rgba(255,255,255,.25)',x,y,3,e.h); rect(g,'rgba(255,255,255,.25)',x+e.w-3,y,3,e.h);
  if(bot>=G-4){ for(let i=0;i<7;i++){ const a=(t*9+i*0.9)%1; circ(g,'rgba(220,235,255,'+(0.7*(1-a)).toFixed(2)+')',cx+(i-3)*10*a*1.6,G-4-Math.sin(a*Math.PI)*14,2); } }
}
// People hurrying home under umbrellas. The canopy is the top of what you can stand on.
const UMB=['#2a3550','#4a4a52','rgba(200,215,230,.55)','#3a2a3a'];
function drawUmbrellaCrowd(g,c,w){
  c.people.forEach((p,i)=>{
    const s=p.s; if(!s.on||!inOnly(c,s)) return;
    const x=s.x, y=s.y, W_=s.w, cx=x+W_/2, bob=Math.abs(Math.sin(w.t*5+p.bob))*1.5;
    const fade=Math.max(0,Math.min(1,(s.x-c.endX)/40));
    g.save(); g.globalAlpha=fade;
    // the person underneath, a little narrower than the umbrella
    const top=y+12;
    circ(g,'#181922',cx,top+9+bob,7);
    g.fillStyle='#181922'; g.beginPath(); g.moveTo(cx-9,top+17+bob); g.lineTo(cx+9,top+17+bob); g.lineTo(cx+11,top+(G-top)*0.66); g.lineTo(cx-11,top+(G-top)*0.66); g.fill();
    const st=Math.sin(w.t*6+p.bob)*4;
    rect(g,'#181922',cx-7+st,top+(G-top)*0.64,6,(G-top)*0.36); rect(g,'#181922',cx+1-st,top+(G-top)*0.64,6,(G-top)*0.36);
    line(g,'#2a2a30',2,[cx,y+4,cx,top+22+bob]);
    // the canopy
    g.fillStyle=UMB[i%UMB.length];
    g.beginPath(); g.moveTo(x-1,y+12); g.quadraticCurveTo(x+W_*0.1,y-1,cx,y-1); g.quadraticCurveTo(x+W_*0.9,y-1,x+W_+1,y+12);
    for(let k=4;k>=0;k--) g.quadraticCurveTo(x+W_*(k+0.5)/5,y+9,x+W_*k/5-(k===0?1:0),y+12);
    g.fill();
    rect(g,'rgba(255,255,255,.12)',cx-6,y+1,12,2);
    line(g,'#2a2a30',2,[cx,y-1,cx,y-5]);
    // rain bouncing off it
    for(let k=0;k<3;k++){ const a=(w.t*3+k*0.33+i*0.17)%1; circ(g,'rgba(210,225,255,'+(0.6*(1-a)).toFixed(2)+')',x+W_*(0.2+k*0.3)+(k-1)*a*10,y-2-Math.sin(a*Math.PI)*6,1.4); }
    g.restore();
  });
}
// The end of the first stage: an eave over a dry patch of ground and an open box to curl up in.
function drawShelter(g,x,y,t){
  rect(g,'#2a2226',x-60,y-112,120,8); rect(g,'#4a3a3a',x-60,y-106,120,3);
  for(let dx=-56;dx<60;dx+=12) rect(g,'rgba(190,200,230,.45)',x+dx,y-103,1,3+((dx*7+300)%5));
  g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(x-56,y-2,112,2);
  glow(g,x,y-30,60,'rgba(255,190,140,A)',0.12+0.03*Math.sin(t*2));
  // the box, lying on its side with its flaps open
  rect(g,'#9a7448',x-26,y-30,52,30); rect(g,'#5a4026',x-22,y-26,44,24);
  g.fillStyle='#b48a5a'; g.beginPath(); g.moveTo(x-26,y-30); g.lineTo(x-34,y-40); g.lineTo(x-6,y-36); g.lineTo(x-2,y-30); g.fill();
  g.beginPath(); g.moveTo(x+26,y-30); g.lineTo(x+32,y-38); g.lineTo(x+8,y-36); g.lineTo(x+2,y-30); g.fill();
  rect(g,'#6a4a2c',x-22,y-6,44,4);
}
// You, crouching in the rain with your umbrella. Once the kitten reaches you, it tilts over it.
function drawOwner(g,x,y,t,k){
  const bx=x+24;
  glow(g,x,y-50,120,'rgba(255,214,150,A)',0.2+0.05*Math.sin(t*2));
  // crouched: knees, coat, a bag on the ground
  rect(g,'#2a2d3a',bx-2,y-34,22,34);
  circ(g,'#2a2d3a',bx+8,y-6,9);
  g.fillStyle='#3a3f52'; g.beginPath(); g.moveTo(bx-6,y-36); g.lineTo(bx+22,y-36); g.lineTo(bx+20,y-6); g.lineTo(bx-4,y-6); g.fill();
  circ(g,'#e8cfb4',bx+8,y-46,9);
  g.fillStyle='#2a2a30'; g.beginPath(); g.arc(bx+8,y-48,9.5,Math.PI,TAU); g.fill();
  rect(g,'#2a2a30',bx-2,y-50,4,8);
  rect(g,'#5a4a3a',bx+20,y-14,14,14);
  // a hand held out toward the kitten
  line(g,'#3a3f52',4,[bx-2,y-26,bx-12,y-18]); circ(g,'#e8cfb4',bx-13,y-17,3);
  // the umbrella, swinging from over you to over the kitten
  const a=-0.15-k*0.75, hx=bx+10, hy=y-40;
  g.save(); g.translate(hx,hy); g.rotate(a);
  line(g,'#2a2a30',2,[0,0,0,-46]);
  g.fillStyle='#3a5a9a'; g.beginPath(); g.moveTo(-34,-40); g.quadraticCurveTo(-30,-66,0,-68); g.quadraticCurveTo(30,-66,34,-40);
  for(let i=4;i>=0;i--) g.quadraticCurveTo(-34+68*(i+0.5)/5,-46,-34+68*i/5,-40);
  g.fill(); rect(g,'rgba(255,255,255,.14)',-10,-64,20,3);
  g.restore();
}
P.Block.prototype.draw=function(g,w,T){
  const s=this.solids[0];
  if(this.style==='vending'&&w.def.lanes&&window.NEKO_INK_THINGS){
    const v=window.NEKO_INK_THINGS.spr.vending; g.save(); g.imageSmoothingEnabled=false; g.drawImage(v.cv,Math.round(s.x),Math.round(s.y),s.w,s.h); g.restore();
    glow(g,s.x+s.w/2,s.y+25,40,'rgba(255,255,255,A)',0.15);
  }else if(this.style==='vending'){
    rect(g,'#b83a3a',s.x,s.y,s.w,s.h); rect(g,'#e9eef0',s.x+5,s.y+8,s.w-10,34);
    for(let i=0;i<3;i++) for(let j=0;j<2;j++) rect(g,['#d8583a','#3a8ad8','#e8c23a'][(i+j)%3],s.x+8+j*16,s.y+12+i*10,10,7);
    rect(g,'#2b2b2b',s.x+8,s.y+56,s.w-16,10); glow(g,s.x+s.w/2,s.y+25,40,'rgba(255,255,255,A)',0.15);
  }else if(this.style==='bench'){ rect(g,'#7a5a3a',s.x,s.y,s.w,6); rect(g,'#3a3a3a',s.x+6,s.y+6,4,s.h-6); rect(g,'#3a3a3a',s.x+s.w-10,s.y+6,4,s.h-6); }
  else if(this.style==='box'){ const k=inkFor(w); if(k) k.draw(g,'box_block',s.x,s.y+s.h,{left:true}); else drawCardboard(g,s.x,s.y,s.w,s.h,0.35,w.t); }
  else { rect(g,'#555',s.x,s.y,s.w,s.h); }
};
P.TrapFloor.prototype.draw=function(g,w,T){
  if(this.dir==='mid'){
    const k=Math.min(1,this.open/this.w);
    if(k<=0){ T.floor(g,this.x,this.y,this.w,WH+60-this.y); return; }
    const hw=this.w/2, a=k*1.35;
    g.save(); g.translate(this.x,this.y); g.rotate(a); T.floor(g,0,0,hw,14); g.restore();
    g.save(); g.translate(this.x+this.w,this.y); g.rotate(-a); T.floor(g,-hw,0,hw,14); g.restore();
    return;
  }
  if(this.style==='manhole'){
    // an iron lid flush with the road; it slides away under a kitten and leaves the shaft open
    const y=this.y;
    if(this.st==='idle'||this.st==='wait') T.floor(g,this.x-1,y,this.w+2,WH+60-y);
    else { rect(g,'#07080b',this.x,y,this.w,WH+60-y); rect(g,'rgba(255,255,255,.05)',this.x+4,y+6,2,WH-y); }
    const lx=this.dir==='rl'?this.x-this.open:this.x+this.open;
    if(this.s.on!==false||this.open<this.w+4){
      rect(g,'#3c3e44',lx,y,this.w,8); rect(g,'#5a5d64',lx,y,this.w,2);
      g.fillStyle='rgba(0,0,0,.35)'; for(let xx=lx+6;xx<lx+this.w-4;xx+=8) g.fillRect(xx,y+3,4,3);
    }
    return;
  }
  const s=this.s; if(s.on===false) return;
  if(this.style==='plate'){
    // a steel plate laid over roadworks: it tips into the hole
    const k=this.st==='idle'||this.st==='wait'?0:1;
    rect(g,'#1a1a1f',s.x,s.y+14,s.w,WH);
    rect(g,'#6a6e76',s.x,s.y,s.w,10); rect(g,'#8a8f98',s.x,s.y,s.w,3);
    g.fillStyle='rgba(0,0,0,.25)'; for(let x=s.x+6;x<s.x+s.w-4;x+=10) for(let y=s.y+3;y<s.y+9;y+=4) g.fillRect(x+((y/4|0)%2)*5,y,4,1.5);
    if(!k){ rect(g,'#e8c23a',s.x+4,s.y-6,10,6); rect(g,'#e8c23a',s.x+s.w-14,s.y-6,10,6); }
    return;
  }
  if(this.st==='idle'||this.st==='wait') T.floor(g,s.x-1,s.y,s.w+2,WH+60-s.y);
  else T.floor(g,s.x,s.y,s.w,WH+60-s.y);
  if(this.st==='opening'||this.st==='open'){
    // the slab slides into the wall: a steel edge leads it, and a dark slot shows where it went
    const ex=this.dir==='lr'?s.x:s.x+s.w;
    if(s.on!==false){ rect(g,'#9aa0a6',this.dir==='lr'?ex:ex-3,s.y,3,22); rect(g,'rgba(0,0,0,.45)',this.dir==='lr'?ex+3:ex-6,s.y,3,40); }
    const slot=this.dir==='lr'?this.x+this.w:this.x;
    rect(g,'rgba(0,0,0,.6)',this.dir==='lr'?slot-2:slot,s.y+4,2,16);
  }
};
P.ShiftPit.prototype.draw=function(g,w,T){
  T.floor(g,this.L.x,G,this.L.w,WH+60-G); T.floor(g,this.R.x,G,this.R.w,WH+60-G);
};
P.DropFloor.prototype.draw=function(g,w,T){
  const s=this.s; if(s.on===false) return;
  if(this.style==='glass'){
    const y=s.y;
    rect(g,'#3a4150',this.x-3,y-2,this.w+6,6);
    const gg=g.createLinearGradient(this.x,y,this.x+this.w,y+14);
    gg.addColorStop(0,'rgba(170,210,255,.55)'); gg.addColorStop(1,'rgba(120,160,220,.35)');
    g.fillStyle=gg; g.fillRect(this.x,y,this.w,12);
    line(g,'rgba(255,255,255,.6)',1.5,[this.x+8,y+10,this.x+22,y+2]);
    rect(g,'rgba(255,220,150,.25)',this.x,y+12,this.w,40);
    return;
  }
  if(this.style==='box'){
    // a box someone threw out, wedged in the ditch, its top flush with the road: it gives under you
    const k=this.st==='wait'?Math.min(1,this.tm/this.delay):this.st==='fall'?1:0;
    const sag=k*5;
    g.save(); if(this.st==='wait'){ g.translate(s.x+s.w/2,s.y); g.rotate(Math.sin(w.t*40)*0.012*k); g.translate(-(s.x+s.w/2),-s.y); }
    const ik=inkFor(w);
    if(ik) ik.draw(g,'box_drop',s.x,s.y+sag+this.thick,{left:true}); else drawCardboard(g,s.x,s.y+sag,s.w,this.thick,0.55+k*0.4,w.t,true);
    g.restore();
    return;
  }
  if(this.style==='tile'){
    // a few loose tiles bridging the gap between two roofs
    const shake=this.st==='wait'?Math.sin(w.t*60)*1.2:0;
    const x=s.x+shake, y=s.y;
    rect(g,'#3a2a2a',x,y+8,s.w,this.thick-6);
    for(let tx=x,i=0;tx<x+s.w;tx+=18,i++){
      const tw=Math.min(18,x+s.w-tx), dy=(i%2)*1.5+(this.st==='wait'?Math.sin(w.t*50+i)*1.2:0);
      rect(g,i%3===1?'#9a5a42':'#a8664a',tx,y+dy,tw-1,8);
      rect(g,'rgba(255,200,150,.2)',tx,y+dy,tw-1,2);
      rect(g,'rgba(0,0,0,.25)',tx+tw-2,y+dy,1,8);
    }
    rect(g,'#734a3c',x,y+8,s.w,4);
    if(this.st==='idle') line(g,'rgba(20,10,10,.6)',1,[x+30,y+1,x+40,y+7]);
    return;
  }
  if(this.style==='ledge'){
    rect(g,'#6b4a2a',s.x,s.y,s.w,this.thick); rect(g,'#a07446',s.x,s.y,s.w,5);
    for(let x=s.x+10;x<s.x+s.w;x+=40) rect(g,'#3a2816',x,s.y+this.thick,6,14);
    return;
  }
  const idle=this.st==='idle'||this.st==='wait';
  const h=idle?WH+60-s.y:22;
  if(idle) T.floor(g,s.x-1,s.y,s.w+2,h); else T.floor(g,s.x,s.y,s.w,h);
  if(this.crack && (this.st==='wait'||this.st==='fall')){
    const k=this.st==='fall'?1:this.tm/this.delay;
    g.strokeStyle='rgba(10,8,6,.85)'; g.lineWidth=2; g.beginPath();
    const cx=s.x+s.w*0.5, y=s.y;
    g.moveTo(cx,y); g.lineTo(cx-10*k,y+8*k); g.lineTo(cx-4*k,y+18*k);
    if(k>0.4){ g.moveTo(cx,y); g.lineTo(cx+14*k,y+10*k); g.lineTo(cx+26*k,y+6*k); }
    if(k>0.7){ g.moveTo(s.x+10,y); g.lineTo(s.x+22,y+12); g.moveTo(s.x+s.w-12,y); g.lineTo(s.x+s.w-24,y+14); }
    g.stroke();
  }
};
P.Crusher.prototype.draw=function(g,w,T){
  const c=this.ceil;
  if(this.period){
    // periodic presses are honest: their housing is visible
    rect(g,'#23202a',this.x-6,0,this.w+12,c+3);
    for(let y=6;y<c;y+=10) rect(g,'#e8c23a',this.x-6,y,this.w+12,3);
  }
  g.save(); g.beginPath(); g.rect(this.x-4,c-2,this.w+8,WH); g.clip();
  const x=this.x,y=this.y,W_=this.w,h=this.h;
  if(this.style==='bell'){
    rect(g,'#2b1d10',x+W_/2-3,c-10,6,Math.max(0,y-c+10));
    g.fillStyle='#b8862e'; g.beginPath(); g.moveTo(x+W_*0.3,y); g.lineTo(x+W_*0.7,y); g.quadraticCurveTo(x+W_*0.78,y+h*0.6,x+W_,y+h); g.lineTo(x,y+h); g.quadraticCurveTo(x+W_*0.22,y+h*0.6,x+W_*0.3,y); g.fill();
    rect(g,'#8a6420',x,y+h-8,W_,8); rect(g,'rgba(255,240,180,.35)',x+W_*0.36,y+8,5,h-20);
  }else drawPress(g,x,y,W_,h,c,T===TH.lab,this.st==='fall');
  g.restore();
};
// A hydraulic press: ringed piston, riveted head, hazard band and a toothed foot.
function drawPress(g,x,y,W_,h,c,lab,falling){
  const pal=lab?{rod:'#6d757c',rodHi:'#b9c0c6',body:'#8a9197',dark:'#5d646a',hi:'#d5d9dc',foot:'#c9cdd1',band:'#e0a020'}
               :{rod:'#2b201b',rodHi:'#6a5040',body:'#3a2a22',dark:'#241a15',hi:'#7a5a44',foot:'#76513a',band:'#d8b030'};
  const cx=x+W_/2, rodTop=c-6, rodH=Math.max(0,y-rodTop);
  // piston rod with rings that travel with it
  rect(g,pal.rod,cx-11,rodTop,22,rodH); rect(g,pal.rodHi,cx-5,rodTop,4,rodH); rect(g,'rgba(0,0,0,.35)',cx+7,rodTop,4,rodH);
  for(let ry=y-14;ry>rodTop;ry-=18) rect(g,'rgba(0,0,0,.4)',cx-11,ry,22,2);
  // speed streaks while it drops
  if(falling){ g.fillStyle=lab?'rgba(220,226,232,.18)':'rgba(255,220,180,.12)'; for(let i=1;i<=3;i++) g.fillRect(x+4,y-i*14,W_-8,8); }
  // head
  rect(g,pal.body,x,y,W_,h); rect(g,pal.hi,x,y,W_,4); rect(g,pal.dark,x,y+4,4,h-4); rect(g,pal.dark,x+W_-4,y+4,4,h-4);
  for(const ry of [y+10,y+h-30]) for(let rx=x+9;rx<x+W_-6;rx+=(W_-18)/3) { rect(g,'rgba(0,0,0,.45)',Math.round(rx),ry,4,4); rect(g,pal.hi,Math.round(rx),ry,2,2); }
  // hazard band
  const by=y+Math.round(h*0.42), bh=14;
  g.save(); g.beginPath(); g.rect(x+4,by,W_-8,bh); g.clip();
  rect(g,'#16120e',x+4,by,W_-8,bh); g.fillStyle=pal.band;
  for(let sx=x-bh;sx<x+W_;sx+=16){ g.beginPath(); g.moveTo(sx,by+bh); g.lineTo(sx+8,by+bh); g.lineTo(sx+8+bh,by); g.lineTo(sx+bh,by); g.fill(); }
  g.restore();
  // foot with teeth
  rect(g,pal.foot,x-2,y+h-16,W_+4,10); rect(g,'rgba(255,255,255,.18)',x-2,y+h-16,W_+4,2);
  g.fillStyle=pal.dark; const n=Math.max(4,Math.round(W_/12)), tw=(W_+4)/n;
  for(let i=0;i<n;i++){ g.beginPath(); g.moveTo(x-2+i*tw,y+h-6); g.lineTo(x-2+i*tw+tw/2,y+h); g.lineTo(x-2+(i+1)*tw,y+h-6); g.fill(); }
}
P.FallBlock.prototype.draw=function(g,w,T){
  if(this.balcony){
    // the balcony it was standing on: a slab and a thin railing, a window behind
    const bx=this.x-22, by=this.y0+this.h, bw=this.w+44;
    rect(g,'rgba(255,214,140,.18)',bx+8,by-46,bw-16,30); rect(g,'#2c2630',bx,by,bw,6); rect(g,'#3c3440',bx,by,bw,2);
    for(let xx=bx+3;xx<bx+bw;xx+=7) rect(g,'rgba(40,36,44,.9)',xx,by-14,1.5,14); rect(g,'#2c2630',bx,by-15,bw,2);
  }
  if(this.st==='broken') return;
  if(this.shadow && (this.st==='wait'||this.st==='fall')){
    const k=clamp((this.y-this.y0)/(this.landY-this.h-this.y0+1),0,1);
    g.fillStyle=`rgba(0,0,0,${0.18+0.35*k})`; g.beginPath(); g.ellipse(this.x+this.w/2,this.landY-1,this.w*(0.4+0.4*k),4,0,0,TAU); g.fill();
  }
  const x=this.x,y=this.y,W_=this.w,h=this.h;
  // Objects waiting inside the ceiling stay hidden behind it.
  g.save();
  if(T.ceil){ g.beginPath(); g.rect(x-10,T.ceil,W_+20,WH); g.clip(); }
  const ik=this.style==='pot'&&inkFor(w), it=this.style==='pot'&&w.def.lanes&&window.NEKO_INK_THINGS;
  if(ik) ik.draw(g,'pot',x+W_/2,y+h);
  else if(it){ const p=it.spr.pot; g.imageSmoothingEnabled=false; g.drawImage(p.cv,Math.round(x+W_/2-p.cx),Math.round(y+h-p.foot)); }
  else this.drawBody(g,x,y,W_,h);
  g.restore();
};
P.FallBlock.prototype.drawBody=function(g,x,y,W_,h){
  if(this.style==='pot'){
    g.fillStyle='#b5582e'; g.beginPath(); g.moveTo(x,y+6); g.lineTo(x+W_,y+6); g.lineTo(x+W_-4,y+h); g.lineTo(x+4,y+h); g.fill();
    rect(g,'#c86a3a',x-2,y+4,W_+4,5); rect(g,'#3f7a3a',x+6,y-6,4,10); circ(g,'#e25a8a',x+8,y-7,4); circ(g,'#4f8a3a',x+15,y-2,4);
  }else if(this.style==='rock'){
    g.fillStyle='#4a4757'; g.beginPath(); g.moveTo(x+4,y); g.lineTo(x+W_-6,y+3); g.lineTo(x+W_,y+h-6); g.lineTo(x+W_-10,y+h); g.lineTo(x+2,y+h-4); g.lineTo(x,y+12); g.fill();
  }else if(this.style==='stone'){
    rect(g,'#5a5068',x,y,W_,h); rect(g,'#6f6680',x,y,W_,6); g.strokeStyle='rgba(0,0,0,.3)'; g.lineWidth=2; g.strokeRect(x+1,y+1,W_-2,h-2);
    line(g,'rgba(0,0,0,.3)',2,[x+20,y+10,x+34,y+30,x+28,y+52]);
  }else{ rect(g,'#777',x,y,W_,h); }
};
P.Spikes.prototype.draw=function(g,w,T){
  if(this.style==='pour'){ drawPour(g,this,w); return; }
  if(this.h<=0.5) return;
  if(this.style==='jet'){
    // dirty water bursting up from the drain
    const x=this.x, top=this.y-this.h, t=w.t;
    rect(g,'#2a3036',x-4,this.y-4,this.w+8,6);
    const gr=g.createLinearGradient(0,top,0,this.y); gr.addColorStop(0,'rgba(220,240,245,.95)'); gr.addColorStop(1,'rgba(90,130,140,.85)');
    g.fillStyle=gr; g.beginPath(); g.moveTo(x+4,this.y);
    for(let i=0;i<=8;i++){ const xx=x+4+(this.w-8)*i/8; g.lineTo(xx,top+Math.sin(t*18+i*1.7)*5+(i%2)*6); }
    g.lineTo(x+this.w-4,this.y); g.fill();
    for(let i=0;i<5;i++) circ(g,'rgba(230,245,250,.8)',x+((i*37+t*90)%this.w),top-4-((t*60+i*13)%18),2.2);
    return;
  }
  if(this.dirn==='up'){ g.save(); g.beginPath(); g.rect(this.x-2,0,this.w+4,this.y); g.clip(); spikesUp(g,this.x,this.y,this.w,this.h,'#c8ccd4','#8a8f99'); g.restore(); }
  else { g.save(); g.beginPath(); g.rect(this.x-2,this.y,this.w+4,WH); g.clip(); spikesDown(g,this.x,this.y,this.w,this.h,'#c8ccd4','#8a8f99'); g.restore(); }
};
P.SpikeRow.prototype.draw=function(g,w,T){
  if(this.dirn==='down') spikesDown(g,this.x,this.y,this.w,this.h,'#b9bec8','#7e8490');
  else spikesUp(g,this.x,this.y,this.w,this.h,'#b9bec8','#7e8490');
};
P.Shot.prototype.draw=function(g,w,T){
  if(this.style==='wave'){ drawWave(g,w,this); return; }
  if(this.st!=='fly') return;
  const y=this.cy(), x=this.x, dir=this.from==='left'?1:-1;
  if(this.style==='bike'){
    // a bicycle with no light: only the wet rims catch the streetlights, and a rider's dark shape above
    const wy=y+6, a=this.ft*14;
    for(const cx of [x-13,x+13]){
      g.strokeStyle='rgba(200,210,225,.75)'; g.lineWidth=1.8; g.beginPath(); g.arc(cx,wy,9,0,TAU); g.stroke();
      g.strokeStyle='rgba(200,210,225,.3)'; g.lineWidth=1; g.beginPath(); g.moveTo(cx+9*Math.cos(a),wy+9*Math.sin(a)); g.lineTo(cx-9*Math.cos(a),wy-9*Math.sin(a)); g.stroke();
    }
    line(g,'#20232b',2.5,[x-13,wy,x,wy-2]); line(g,'#20232b',2.5,[x,wy-2,x+13,wy]); line(g,'#20232b',2.5,[x-4,wy-12,x+8,wy-12]);
    line(g,'#20232b',2.5,[x,wy-2,x-4,wy-12]); line(g,'#20232b',2.5,[x+13,wy,x+9,wy-16]);
    g.fillStyle='#14151b'; g.beginPath(); g.ellipse(x-2*dir,wy-30,8,15,-0.2*dir,0,TAU); g.fill();
    circ(g,'#14151b',x+3*dir,wy-48,6);
    circ(g,'rgba(220,40,40,.8)',x-dir*22,wy-6,1.8);
    return;
  }
  if(this.style==='bolt'&&w.def.lanes&&window.NEKO_INK_THINGS){
    const b=window.NEKO_INK_THINGS.spr.bolt, tail=x-dir*this.w/2;
    g.save(); g.imageSmoothingEnabled=false; g.translate(Math.round(x),Math.round(y)); if(dir<0) g.scale(-1,1); g.drawImage(b.cv,-b.cx,-b.cy); g.restore();
    for(let i=0;i<3;i++) circ(g,'rgba(255,200,120,.7)',tail-dir*(6+i*8),y+(i-1)*3,1.6);
    return;
  }
  if(this.style==='bolt'){
    const tail=x-dir*this.w/2, head=x+dir*this.w/2;
    line(g,'#9aa0a8',5,[tail,y,head,y]);
    g.fillStyle='#c8ccd4'; g.fillRect(dir>0?head:head-10,y-7,10,14);
    g.strokeStyle='rgba(0,0,0,.3)'; g.lineWidth=1; for(let i=0;i<5;i++){ const xx=tail+dir*(6+i*7); g.beginPath(); g.moveTo(xx,y-3); g.lineTo(xx+dir*3,y+3); g.stroke(); }
    for(let i=0;i<3;i++) circ(g,'rgba(255,200,120,.7)',tail-dir*(6+i*8),y+(i-1)*3,1.6);
    return;
  }
  if(this.style==='arrow'){
    const tail=x-dir*this.w/2, head=x+dir*this.w/2;
    line(g,'#d8c9a0',3,[tail,y,head,y]);
    g.fillStyle='#e8e8ec'; g.beginPath(); g.moveTo(head+dir*8,y); g.lineTo(head-dir*4,y-6); g.lineTo(head-dir*4,y+6); g.fill();
    g.fillStyle='#c0504a'; g.beginPath(); g.moveTo(tail,y); g.lineTo(tail-dir*10,y-6); g.lineTo(tail+dir*4,y); g.lineTo(tail-dir*10,y+6); g.fill();
  }else if(this.style==='crow'&&w.def.lanes&&window.NEKO_INK_THINGS){
    // the two-lane stages: pixel art like Nine (js/ink-things.js), the wing up, level or down
    const f=Math.sin(this.ft*28), spr=window.NEKO_INK_THINGS.spr['crow'+(f>0.35?0:f<-0.35?2:1)];
    g.save(); g.imageSmoothingEnabled=false; g.translate(Math.round(x),Math.round(y)); if(dir<0) g.scale(-1,1);
    g.drawImage(spr.cv,-spr.cx,-spr.cy); g.restore();
    glow(g,x+dir*16,y-6,8,'rgba(255,80,80,A)',0.5);
  }else if(this.style==='crow'){
    const f=Math.sin(this.ft*28);
    // moonlit rim so the black bird reads against the night sky
    g.save(); g.strokeStyle='rgba(185,205,255,.75)'; g.lineWidth=2.4;
    g.beginPath(); g.ellipse(x,y,15,7,0,0,TAU); g.stroke();
    g.beginPath(); g.arc(x+dir*13,y-3,6,0,TAU); g.stroke();
    g.beginPath(); g.moveTo(x-6,y-2); g.lineTo(x-4*dir,y-16*f-2); g.lineTo(x+2,y-2); g.stroke();
    g.restore();
    g.fillStyle='#0c0c10';
    g.beginPath(); g.ellipse(x,y,15,7,0,0,TAU); g.fill();
    circ(g,'#0c0c10',x+dir*13,y-3,6);
    g.beginPath(); g.moveTo(x-6,y-2); g.lineTo(x+2,y-2); g.lineTo(x-4*dir,y-16*f-2); g.fill();
    g.fillStyle='#d8b030'; g.beginPath(); g.moveTo(x+dir*18,y-4); g.lineTo(x+dir*25,y-2); g.lineTo(x+dir*18,y); g.fill();
    glow(g,x+dir*14,y-4,9,'rgba(255,80,80,A)',0.6);
    circ(g,'#ff5a5a',x+dir*14,y-4,1.8);
  }else{
    // a sliding steel block: bevelled body, chevrons pointing the way it travels, a red sensor up front
    const L=x-this.w/2, Tp=y-this.h/2, W_=this.w, H=this.h, front=dir>0?L+W_:L;
    for(let i=1;i<=3;i++) rect(g,`rgba(220,228,236,${0.16-i*0.04})`,dir>0?L-i*12:L+W_+i*12-8,Tp+6+i*2,8,H-12-i*4);
    rect(g,'#30353a',L,Tp,W_,H); rect(g,'#4a5157',L,Tp,W_,4); rect(g,'#1e2226',L,Tp+H-4,W_,4);
    rect(g,'#ef8a3a',L,Tp+4,W_,4);
    g.fillStyle='#e7eaec';
    for(let i=0;i<3;i++){ const cx=L+W_/2+(i-1)*16; g.beginPath(); g.moveTo(cx-dir*5,Tp+H/2-8); g.lineTo(cx+dir*5,Tp+H/2); g.lineTo(cx-dir*5,Tp+H/2+8); g.lineTo(cx-dir*1,Tp+H/2+8); g.lineTo(cx+dir*9-dir*4,Tp+H/2); g.lineTo(cx-dir*1,Tp+H/2-8); g.fill(); }
    rect(g,'#7a1a1a',front-(dir>0?6:0),Tp+10,6,H-20);
    rect(g,'#ff4a4a',front-(dir>0?4:-2),Tp+10+((w.t*40)%(H-24)),2,4);
    glow(g,front,y,22,'rgba(255,70,70,A)',0.3);
  }
};
// A car drives through the puddle off to the right: its headlights sweep in first,
// then a wall of muddy water rolls down the alley at kitten height.
function drawWave(g,w,o){
  const dir=o.from==='left'?1:-1, y0=G;
  if(o.st==='wait'){
    const k=Math.min(1,o.tm/Math.max(0.01,o.delay)), hx=w.P.x-dir*520;
    g.save(); g.globalAlpha=0.25+0.45*k; g.fillStyle='rgba(255,236,170,.22)';
    g.beginPath(); g.moveTo(hx,y0-30); g.lineTo(hx+dir*360,y0-70); g.lineTo(hx+dir*360,y0+4); g.lineTo(hx,y0-14); g.fill(); g.restore();
    return;
  }
  if(o.st!=='fly') return;
  const x=o.x, t=o.ft, H=o.h+6, L=x-o.w/2-10, R=x+o.w/2+10, front=dir>0?R:L, back=dir>0?L:R;
  // trailing headlight glow, so the player reads "car" and not "monster"
  glow(g,back-dir*70,y0-22,60,'rgba(255,236,170,A)',0.35);
  // spray thrown back off the crest
  for(let i=0;i<9;i++){ const ph=(t*3+i*0.37)%1, sx=back-dir*(ph*60+i*3), sy=y0-H-8+ph*ph*40-Math.sin(i*2.1)*6;
    circ(g,'rgba(210,228,240,'+(0.7*(1-ph)).toFixed(2)+')',sx,sy,2.2-ph); }
  // the body of the wave: muddy at the foot, clearer near the curl
  g.fillStyle='#4f6a78';
  g.beginPath(); g.moveTo(back-dir*36,y0); g.quadraticCurveTo(back,y0-H*0.55,x,y0-H);
  g.quadraticCurveTo(front+dir*4,y0-H-4,front+dir*10,y0-H*0.55); g.quadraticCurveTo(front-dir*2,y0-H*0.4,front+dir*6,y0); g.closePath(); g.fill();
  g.fillStyle='rgba(150,190,210,.55)';
  g.beginPath(); g.moveTo(back-dir*16,y0-4); g.quadraticCurveTo(back+dir*4,y0-H*0.5,x,y0-H+4); g.quadraticCurveTo(x+dir*6,y0-H*0.5,x-dir*2,y0-4); g.closePath(); g.fill();
  // foam on the crest and where it hits the road
  g.strokeStyle='#eef6fb'; g.lineWidth=3; g.lineCap='round';
  g.beginPath(); g.moveTo(back+dir*2,y0-H*0.6); g.quadraticCurveTo(x,y0-H-6,front+dir*10,y0-H*0.55); g.stroke(); g.lineCap='butt';
  for(let i=0;i<4;i++) circ(g,'#eef6fb',front+dir*(4+i*5),y0-2-((t*20+i*3)%4),2.4);
  rect(g,'rgba(220,235,245,.35)',Math.min(back-dir*36,front),y0-2,Math.abs(front-(back-dir*36)),2);
}
P.Laser.prototype.draw=function(g,w,T){
  const x=this.x;
  rect(g,'#30353a',x-12,this.y0,24,12); rect(g,'#4a5157',x-12,this.y0,24,2); rect(g,'#1e2226',x-6,this.y0+10,12,4);
  rect(g,'#30353a',x-12,this.y1-8,24,8); rect(g,'#4a5157',x-12,this.y1-8,24,2); rect(g,'#1e2226',x-6,this.y1-10,12,3);
  const armed=this.st!=='idle';
  circ(g,armed?'#ff5050':'#5a2020',x,this.y0+12,4);
  if(armed) circ(g,'#ffd0d0',x-1,this.y0+11,1.5);
  if(this.st==='warm'||this.charging){ g.globalAlpha=0.35+0.35*Math.sin(w.t*60); rect(g,'#ff8080',x-1,this.y0+12,2,this.y1-this.y0-20); g.globalAlpha=1; }
  if(this.on){
    glow(g,x,(this.y0+this.y1)/2,40,'rgba(255,60,60,A)',0.25);
    rect(g,'rgba(255,60,60,.55)',x-this.width/2,this.y0+12,this.width,this.y1-this.y0-20);
    rect(g,'#fff0f0',x-1.5,this.y0+12,3,this.y1-this.y0-20);
    // it burns where it lands
    glow(g,x,this.y1-10,16,'rgba(255,140,100,A)',0.55);
    for(let i=0;i<3;i++){ const a=w.t*23+i*2.1; rect(g,'#ffd0a0',x+Math.cos(a)*(4+i*3),this.y1-12-Math.abs(Math.sin(a*1.3))*8,2,2); }
  }
};
P.Lift.prototype.draw=function(g,w,T){
  const y=this.s.y, x=this.x, W_=this.w, cx=x+W_/2;
  if(y<G-1){
    // a ribbed hydraulic ram, with a collar where it leaves the floor
    const top=y+14, h=G-top;
    rect(g,'#5f676e',cx-6,top,12,h); rect(g,'#8a939a',cx-4,top,3,h);
    g.fillStyle='rgba(0,0,0,.18)'; for(let yy=top+6;yy<G;yy+=10) g.fillRect(cx-6,yy,12,2);
    rect(g,'#7b848b',cx-9,top,18,6); rect(g,'#4b5258',cx-12,G-6,24,6);
  }
  rect(g,'#aab2b8',x,y,W_,14); rect(g,'#eceff1',x,y,W_,4);
  // non-slip tread; the hazard ends only show on the side of the lift, once it is up,
  // so the plate still looks like plain floor before it moves
  g.fillStyle='rgba(0,0,0,.14)'; for(let xx=x+12;xx<x+W_-12;xx+=6) g.fillRect(xx,y+6,3,4);
  if(y<G-1){ g.save(); g.beginPath(); g.rect(x,y+4,10,10); g.rect(x+W_-10,y+4,10,10); g.clip();
  g.fillStyle='#e0b020'; g.fillRect(x,y+4,W_,10); g.fillStyle='#222';
  for(let xx=x-14;xx<x+W_+14;xx+=8){ g.beginPath(); g.moveTo(xx,y+14); g.lineTo(xx+4,y+14); g.lineTo(xx+10,y+4); g.lineTo(xx+6,y+4); g.fill(); }
  g.restore(); }
  g.strokeStyle='rgba(0,0,0,.35)'; g.lineWidth=1.5; g.strokeRect(x+0.5,y+0.5,W_-1,13);
  // a small status lamp: lit only once it is already moving, so it warns of nothing
  circ(g,this.st==='rise'?'#5fe08a':'#3a5a46',cx,y+10,2);
};
P.Arc.prototype.draw=function(g,w,T){
  // floor emitter is always there (a hint for the attentive)
  rect(g,'#30353a',this.x-10,G-3,20,3);
  if(this.h<=1) return;
  const top=G-this.h;
  glow(g,this.x,G-this.h/2,60,'rgba(120,180,255,A)',0.25);
  for(let k=0;k<3;k++){
    g.strokeStyle=k?'rgba(160,210,255,.8)':'#ffffff'; g.lineWidth=k?2:3; g.beginPath();
    let x=this.x; g.moveTo(x,G);
    for(let y=G;y>top;y-=12){ x=this.x+(Math.random()-0.5)*this.w; g.lineTo(x,y); }
    g.stroke();
  }
};
P.Shutter.prototype.draw=function(g,w,T){
  const x=this.x, W_=this.w;
  if(this.style==='shop'){
    // the last little shop still lit on the street: a narrow front, a sign, a striped awning over the door
    const fx=x-34, fw=W_+68, ft=this.top-92;
    rect(g,'#2a2730',fx,ft,fw,G-ft); rect(g,'#35313c',fx,ft,fw,3);
    rect(g,'rgba(255,214,140,.22)',fx+8,ft+14,fw-16,26); rect(g,'#1c1a22',fx+8,ft+14,fw-16,2);
    g.save(); g.fillStyle='rgba(255,236,190,.9)'; g.font='700 15px system-ui,sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText('たばこ',fx+fw/2,ft+28); g.restore();
    const ay=this.top-30;
    for(let i=0;i<8;i++) rect(g,i%2?'#d8d2c4':'#a2443c',fx+4+i*(fw-8)/8,ay,(fw-8)/8+0.5,14);
    g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(fx+4,ay+14,fw-8,3);
    if(this.bottom<G-1){ glow(g,x+W_/2,G-40,60,'rgba(255,214,140,A)',0.35); rect(g,'rgba(255,214,140,.25)',x,this.bottom,W_,G-this.bottom); }
  }
  // guide rails either side are always there
  rect(g,'#3a4046',x-6,this.top-6,4,Math.max(0,this.bottom-this.top)+6); rect(g,'#3a4046',x+W_+2,this.top-6,4,Math.max(0,this.bottom-this.top)+6);
  if(this.bottom<=this.top+0.5) { rect(g,'#30353a',x-8,this.top-8,W_+16,8); rect(g,'#4a5056',x-8,this.top-8,W_+16,2); return; }
  const y0=this.top, y1=this.bottom;
  // slats: light top edge, dark groove, so it reads as a rolling steel door
  rect(g,'#7a838a',x,y0,W_,y1-y0);
  for(let y=y1-12;y>y0-12;y-=12){ rect(g,'rgba(255,255,255,.22)',x,y,W_,2); rect(g,'rgba(0,0,0,.28)',x,y+9,W_,3); }
  rect(g,'rgba(0,0,0,.18)',x,y0,4,y1-y0); rect(g,'rgba(255,255,255,.12)',x+W_-4,y0,4,y1-y0);
  // heavy bottom bar with hazard stripes and a rubber edge
  g.save(); g.beginPath(); g.rect(x,y1-12,W_,9); g.clip(); rect(g,'#1c1c1c',x,y1-12,W_,9); g.fillStyle='#e8c23a';
  for(let sx=x-9;sx<x+W_;sx+=14){ g.beginPath(); g.moveTo(sx,y1-3); g.lineTo(sx+7,y1-3); g.lineTo(sx+16,y1-12); g.lineTo(sx+9,y1-12); g.fill(); }
  g.restore();
  rect(g,'#141414',x-1,y1-3,W_+2,3);
  rect(g,'#30353a',x-8,this.top-8,W_+16,8); rect(g,'#4a5056',x-8,this.top-8,W_+16,2);
};
P.Collapse.prototype.draw=function(g,w,T){
  const seen=R.seen;
  for(const t of this.tiles){
    const s=t.s;
    if(t.dy>WH) continue;
    if(seen && (s.x+s.w<seen.L||s.x>seen.R)) continue;
    if(!t.falling){
      T.floor(g,s.x,G,s.w,WH+60-G);
      // cracks just ahead of the collapse
      const d=s.x-this.front;
      if(this.st==='go' && d<90){ const k=1-Math.max(0,d)/90; g.strokeStyle=`rgba(10,8,6,${0.3+0.6*k})`; g.lineWidth=2; g.beginPath();
        g.moveTo(s.x+4,G); g.lineTo(s.x+14,G+10*k); g.lineTo(s.x+10,G+22*k); g.moveTo(s.x+s.w-6,G); g.lineTo(s.x+s.w-16,G+14*k); g.stroke(); }
    }else{
      g.save(); g.translate(s.x+s.w/2,G+t.dy+20); g.rotate(t.rot*Math.min(1,t.dy/80));
      T.floor(g,-s.w/2,-20,s.w,60); g.restore();
    }
  }
};
P.Truck.prototype.draw=function(g,w,T){
  if(this.st==='idle') return;
  const x=this.x, bw=this.bw, bh=this.bh, cw=this.cw, ch=this.ch, top=G-bh, t=w.t;
  const bob=this.st==='move'?Math.sin(t*30)*0.8:0;
  g.save(); g.translate(0,bob);
  // chassis
  rect(g,'#23252b',x-6,G-30,bw+cw+8,10);
  // cargo box with rear doors facing the way it backs
  rect(g,'#e6e8ec',x,top,bw,bh-28); rect(g,'#c4c8cf',x,top,bw,7);
  g.strokeStyle='rgba(0,0,0,.18)'; g.lineWidth=2;
  for(let i=1;i<5;i++){ g.beginPath(); g.moveTo(x+i*bw/5,top+10); g.lineTo(x+i*bw/5,G-34); g.stroke(); }
  rect(g,'#b9bec6',x,top,8,bh-28); line(g,'#7a7f88',3,[x+4,top+30,x+4,G-50]);
  rect(g,'#3a8ad8',x+30,top+40,bw-60,26); g.fillStyle='#fff'; g.font='bold 18px system-ui,sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('ネコ便',x+bw/2,top+54);
  // cab: window, door, headlight
  const cx=x+bw+2, ctop=G-ch;
  g.fillStyle='#d64a3a'; g.beginPath(); g.moveTo(cx,G-30); g.lineTo(cx,ctop); g.lineTo(cx+cw-26,ctop); g.lineTo(cx+cw-4,ctop+38); g.lineTo(cx+cw-4,G-30); g.fill();
  g.fillStyle='#9fc4e6'; g.beginPath(); g.moveTo(cx+cw-28,ctop+8); g.lineTo(cx+cw-12,ctop+38); g.lineTo(cx+10,ctop+38); g.lineTo(cx+10,ctop+8); g.fill();
  line(g,'rgba(0,0,0,.3)',2,[cx+8,ctop+44,cx+8,G-34]); rect(g,'#f3e9a8',cx+cw-10,G-58,6,10);
  // wheels
  for(const wx of [x+36,x+bw-40,x+bw+cw-26]){ circ(g,'#141519',wx,G-14,14); circ(g,'#8a8f99',wx,G-14,6); }
  // reversing lights and the beeper
  const blink=(t*3|0)%2===0;
  rect(g,blink?'#ff5a4a':'#7a2a24',x-4,G-64,7,14); rect(g,'#fff2c0',x-4,G-48,7,8);
  glow(g,x,G-58,46,'rgba(255,80,60,A)',blink?0.4:0.1);
  g.restore();
  if(this.st==='move'&&blink){ bigLabel(g,'バックします',x-12,top-18,'#ffcf7a','right'); }
};
P.ChaseWall.prototype.draw=function(g,w,T){
  if(this.rise<=0) return;
  if(this.style==='truck'){
    // a delivery truck backing down the alley; its tail is the part that shoves
    const x=this.x, top=G-this.h, L=260;
    rect(g,'#d8dbe0',x,top,L,this.h-26); rect(g,'#b9bec6',x,top,L,6);
    g.strokeStyle='rgba(0,0,0,.18)'; g.lineWidth=2; for(let i=1;i<4;i++){ g.beginPath(); g.moveTo(x+i*L/4,top+8); g.lineTo(x+i*L/4,G-30); g.stroke(); }
    rect(g,'#2d3036',x,G-28,L,10);
    for(const wx of [x+40,x+L-50]){ circ(g,'#1a1b1f',wx,G-12,13); circ(g,'#8a8f99',wx,G-12,5); }
    const blink=(w.t*4|0)%2===0;
    rect(g,blink?'#ff5a4a':'#7a2a24',x-3,G-60,6,14); rect(g,'#fff2c0',x-3,G-44,6,8);
    if(blink&&this.st==='move'){ g.fillStyle='rgba(255,200,120,.9)'; g.font='bold 12px system-ui,sans-serif'; g.textAlign='right'; g.fillText('バックします',x-8,top+30); g.textAlign='left'; }
    glow(g,x,G-54,40,'rgba(255,80,60,A)',blink?0.35:0.1);
    return;
  }
  const top=G-this.rise;
  g.save(); g.beginPath(); g.rect(this.x-2,0,this.w+4,G); g.clip();
  rect(g,'#6a4a3a',this.x,top,this.w,this.h);
  g.strokeStyle='rgba(0,0,0,.28)'; g.lineWidth=1.5;
  for(let y=top,row=0;y<G;y+=14,row++){ g.beginPath(); g.moveTo(this.x,y); g.lineTo(this.x+this.w,y); g.stroke(); for(let x=this.x+(row%2)*9;x<this.x+this.w;x+=18){ g.beginPath(); g.moveTo(x,y); g.lineTo(x,y+14); g.stroke(); } }
  rect(g,'#8a6a52',this.x,top,this.w,5);
  g.restore();
};
P.Lightning.prototype.draw=function(g,w,T){
  if(this.st==='aim'&&this.target!==undefined){
    const locked=this.tm>=this.lock;
    const a=locked?0.65+0.35*Math.sin(w.t*50):0.4;
    const fy=this.floorY(w);
    g.fillStyle=`rgba(180,210,255,${a*0.18})`; g.fillRect(this.target-this.width/2,0,this.width,fy);
    g.fillStyle=`rgba(200,225,255,${a})`; g.beginPath(); g.ellipse(this.target,fy-2,26,6,0,0,TAU); g.fill();
  }
  if(this.st==='strike'&&this.tm<0.2){
    const x=this.target, fy=this.floorY(w);
    g.strokeStyle='#ffffff'; g.lineWidth=5; g.beginPath(); let xx=x; g.moveTo(x+30,0);
    for(let y=0;y<fy;y+=24){ xx=x+(Math.random()-0.5)*26; g.lineTo(xx,y); } g.lineTo(x,fy); g.stroke();
    g.strokeStyle='rgba(160,200,255,.6)'; g.lineWidth=12; g.stroke();
  }
};
P.Wind.prototype.draw=function(g,w,T){
  if(T.rain || !(this.level>0.02)) return;
  const dir=Math.sign(this.v), a=this.level;
  g.save(); g.beginPath(); g.rect(this.x0,0,this.x1-this.x0,G); g.clip();
  g.strokeStyle=`rgba(210,220,255,${0.32*a})`; g.lineWidth=2; g.beginPath();
  const span=this.x1-this.x0+240;
  for(let i=0;i<22;i++){
    const y=110+((i*67)%290), len=40+(i*29)%70;
    const x=this.x0-120+(((i*131)+dir*this.tm*640)%span+span)%span;
    g.moveTo(x,y); g.lineTo(x-dir*len,y);
  }
  g.stroke(); g.restore();
};
// Over open air (a gap, a parapet drop) there is no floor to stop at: let the bolt run to the bottom of the world.
P.Lightning.prototype.floorY=function(w){ for(const s of w.statics) if(this.target>=s.x&&this.target<=s.x+s.w) return s.y; return WH; };
P.Conveyor.prototype.draw=function(g,w,T){
  const y=this.y===undefined?G:this.y, x=this.x, W_=this.w;
  if(this.style==='stream'){
    // rain running off the road toward the ditch: a shallow sheet of water with streaks going its way
    const dir=this.cur>=0?1:-1, off=((this.off%30)+30)%30;
    g.fillStyle='rgba(120,160,210,.32)'; g.beginPath(); g.moveTo(x,y); g.lineTo(x+W_,y); g.lineTo(x+W_-6,y-3); g.lineTo(x+6,y-3); g.fill();
    rect(g,'rgba(90,130,190,.28)',x,y,W_,5);
    g.save(); g.beginPath(); g.rect(x,y-4,W_,9); g.clip();
    for(let xx=x-30+off,i=0;xx<x+W_+30;xx+=30,i++){ line(g,'rgba(230,240,255,.55)',1.2,[xx,y-1+(i%2)*2,xx+dir*12,y-1+(i%2)*2]); }
    g.restore();
    return;
  }
  // a moving walkway: dark grooved belt between steel skirts, comb plates at both ends
  rect(g,'#2d3136',x,y,W_,10);
  g.save(); g.beginPath(); g.rect(x+10,y,W_-20,10); g.clip();
  const dir=this.cur>=0?1:-1;
  const off=((this.off%24)+24)%24, o6=((this.off%6)+6)%6;
  g.fillStyle='rgba(255,255,255,.07)'; for(let xx=x-6+o6;xx<x+W_+6;xx+=6) g.fillRect(xx,y+1,2,8);
  g.fillStyle=this.reversed?'#e05050':'#d9b72a';
  for(let xx=x-24+off;xx<x+W_+24;xx+=24){ g.beginPath(); g.moveTo(xx,y+2); g.lineTo(xx+dir*8,y+5); g.lineTo(xx,y+8); g.lineTo(xx+dir*3,y+5); g.fill(); }
  g.restore();
  for(const ex of [x,x+W_-10]){
    rect(g,'#9aa0a6',ex,y,10,10); rect(g,'#c9ced2',ex,y,10,2);
    g.fillStyle='#5d6268'; for(let k=0;k<4;k++) g.fillRect(ex+1+k*2.4,y+3,1,6);
  }
  rect(g,'#6d7379',x,y+9,W_,2);
};
P.Bonk.prototype.draw=function(g,w,T){
  if(this.s.hidden) return;
  const s=this.s;
  if(this.style==='ad'){
    // a hanging advertisement you didn't see until your head found it
    const ap=w.def.lanes&&window.NEKO_INK_THINGS&&window.NEKO_INK_THINGS.spr[s.w>90?'ad110':'ad80'];
    if(ap&&ap.w===s.w){
      const x0=Math.round(s.x), y0=Math.round(s.y);
      rect(g,'#2a2d32',x0+8,0,1,y0-2); rect(g,'#2a2d32',x0+s.w-9,0,1,y0-2);
      g.drawImage(ap.cv,x0,y0-4);
    } else {
    line(g,'#555',1.5,[s.x+8,0,s.x+8,s.y]); line(g,'#555',1.5,[s.x+s.w-8,0,s.x+s.w-8,s.y]);
    rect(g,'#f2efe6',s.x,s.y,s.w,s.h); rect(g,'#3a8ad8',s.x,s.y,s.w,7);
    }
    g.save(); g.fillStyle='#222'; g.font=(ap&&ap.w===s.w?'900 13px':'900 15px')+' system-ui,sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText(s.w>90?'がんばる君へ':'終電へ急げ',s.x+s.w/2,s.y+s.h/2+4); g.restore();
    return;
  }
  rect(g,'#9a5a3a',s.x,s.y,s.w,s.h); g.strokeStyle='rgba(0,0,0,.35)'; g.lineWidth=2; g.strokeRect(s.x+1,s.y+1,s.w-2,s.h-2);
  line(g,'rgba(0,0,0,.3)',2,[s.x,s.y+s.h/2,s.x+s.w,s.y+s.h/2]); g.fillStyle='#ffd'; g.font='bold 16px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('?',s.x+s.w/2,s.y+s.h/2);
};
P.Spring.prototype.draw=function(g,w,T){
  if(this.style==='futon'){
    const sq=this.squash, x=this.x, W_=this.w, top=G-16+sq*7, h=G-top;
    // folded futon left out to air: two plump layers, a striped cover, a clothes peg
    rect(g,'rgba(0,0,0,.25)',x+2,G-2,W_,3);
    g.fillStyle='#b8c4d8'; g.beginPath(); g.ellipse(x+W_/2,G-h*0.28,W_/2+2,h*0.32,0,0,TAU); g.fill();
    g.fillStyle='#e9eef6'; g.beginPath(); g.ellipse(x+W_/2,top+h*0.38,W_/2+1,h*0.42,0,0,TAU); g.fill();
    g.save(); g.beginPath(); g.ellipse(x+W_/2,top+h*0.38,W_/2+1,h*0.42,0,0,TAU); g.clip();
    for(let i=0;i<W_+8;i+=7) rect(g,'rgba(96,128,186,.55)',x-2+i,top-4,3,h);
    g.restore();
    rect(g,'rgba(255,255,255,.7)',x+6,top+1,W_-12,2);
    rect(g,'#e0a040',x+W_-9,top-3,3,7);
    return;
  }
  const sq=this.squash, x=this.x, top=G-14+sq*6;
  // coil with a lit front edge, on a bolted base plate
  const coil=(c,lw,dx)=>{ g.strokeStyle=c; g.lineWidth=lw; g.beginPath();
    for(let i=0;i<=6;i++){ const yy=G-(G-top-4)*i/6; g.lineTo(x+dx+(i%2?this.w-8:8),yy); } g.stroke(); };
  coil('#7d828a',3,1); coil('#c0c4cc',3,0); coil('rgba(255,255,255,.55)',1,-1);
  rect(g,'#e04848',x,top-4,this.w,6); rect(g,'#ff8a8a',x,top-4,this.w,2); rect(g,'rgba(0,0,0,.25)',x,top+1,this.w,1);
  rect(g,'#555',x-2,G-3,this.w+4,3); circ(g,'#8a8f96',x+1,G-1.5,1); circ(g,'#8a8f96',x+this.w-1,G-1.5,1);
};
P.Pendulum.prototype.draw=function(g,w,T){
  const bx=this.bx(), by=this.by();
  if(this.style==='lamp'){
    line(g,'#2a2a2a',2,[this.px,this.py,bx,by]);
    rect(g,'#3a3a40',this.px-10,this.py-4,20,5);
    const ik=inkFor(w), it=w.def.lanes&&window.NEKO_INK_THINGS;
    if(ik) ik.draw(g,'lantern',bx,by,{rot:-this.ang,center:true});
    else if(it){ const l=it.spr.lamp, k=this.r/18; g.save(); g.imageSmoothingEnabled=false; g.translate(bx,by); g.rotate(-this.ang); g.scale(k,k); g.drawImage(l.cv,-l.cx,-l.cy); g.restore(); }
    else {
      g.save(); g.translate(bx,by); g.rotate(-this.ang);
      g.fillStyle='#c9a36a'; g.beginPath(); g.moveTo(-6,-this.r); g.lineTo(6,-this.r); g.lineTo(this.r+2,this.r*0.6); g.lineTo(-this.r-2,this.r*0.6); g.fill();
      circ(g,'#fff1c0',0,this.r*0.6,5);
      g.restore();
    }
    glow(g,bx,by+this.r*0.6,70,'rgba(255,220,150,A)',0.35);
    return;
  }
  line(g,'#8a6a3a',4,[this.px,this.py,bx,by]);
  circ(g,'#5a4020',this.px,this.py,7);
  g.save(); g.translate(bx,by); g.rotate(-this.ang);
  g.fillStyle='#cfd3da'; g.beginPath(); g.arc(0,0,this.r+4,0.15*Math.PI,0.85*Math.PI); g.lineTo(0,-6); g.fill();
  g.fillStyle='#8a8f99'; g.beginPath(); g.arc(0,0,this.r-4,0.2*Math.PI,0.8*Math.PI); g.lineTo(0,0); g.fill();
  circ(g,'#5a4020',0,0,5);
  g.restore();
};
// The last train: cars with doors, lit windows, bogies and speed streaks.
function drawTrain(g,tx,len,t,dir){
  const top=G-160, bot=G-10, CAR=300;
  const body=g.createLinearGradient(0,top,0,bot); body.addColorStop(0,'#dfe5e9'); body.addColorStop(0.55,'#b9c2c8'); body.addColorStop(1,'#8f989e');
  g.fillStyle=body; g.fillRect(tx,top,len,bot-top);
  rect(g,'#7c858b',tx,top,len,6); rect(g,'#f2f5f7',tx,top+6,len,2);
  rect(g,'#2f6f5f',tx,G-62,len,10); rect(g,'#d9b72a',tx,G-52,len,3);
  for(let cx=tx;cx<tx+len;cx+=CAR){
    rect(g,'#3a4248',cx,top,3,bot-top);
    // two doors per car
    for(const dx of [60,CAR-104]){
      rect(g,'#a7b0b6',cx+dx,top+14,44,bot-top-24); rect(g,'rgba(0,0,0,.3)',cx+dx+21,top+14,2,bot-top-24);
      rect(g,'#1f262c',cx+dx+5,top+22,14,40); rect(g,'#1f262c',cx+dx+25,top+22,14,40);
      rect(g,'rgba(255,240,200,.55)',cx+dx+6,top+23,12,38); rect(g,'rgba(255,240,200,.55)',cx+dx+26,top+23,12,38);
    }
    // windows between the doors
    for(let wx=cx+120;wx<cx+CAR-120;wx+=38){ rect(g,'#1f262c',wx-2,top+20,32,38); rect(g,'#fff4c8',wx,top+22,28,34); rect(g,'rgba(255,255,255,.35)',wx,top+22,28,4); }
  }
  // underframe and bogies; the wheels' spokes turn
  rect(g,'#2a2f33',tx,bot-6,len,8);
  for(let cx=tx;cx<tx+len;cx+=CAR) for(const bx of [36,CAR-36]){
    rect(g,'#1c2023',cx+bx-26,bot-2,52,8);
    for(const wx of [-14,14]){ const X=cx+bx+wx, Y=bot+5; circ(g,'#111',X,Y,7); circ(g,'#555',X,Y,3);
      const a=t*40*dir; rect(g,'#888',X+Math.cos(a)*4-1,Y+Math.sin(a)*4-1,2,2); }
  }
  // speed streaks and warm light spilling onto the platform edge
  g.fillStyle='rgba(255,255,255,.18)';
  for(let i=0;i<6;i++){ const y=top+20+i*22; g.fillRect(tx+((i*137+t*900)%len),y,120,2); }
}
P.Crossing.prototype.draw=function(g,w,T){
  const x0=this.x0,x1=this.x1;
  // track bed
  rect(g,'#3b3630',x0,G,x1-x0,8);
  for(let x=x0+6;x<x1;x+=20) rect(g,'#5a4a38',x,G+1,10,4);
  rect(g,'#9aa0a6',x0,G-2,x1-x0,3);
  // train
  if(this.active){
    const tr=this.trains[this.trainIdx];
    const dir=this.trainIdx%2?-1:1;
    const k=this.pass;
    g.save(); g.beginPath(); g.rect(x0,G-170,x1-x0,172); g.clip();
    const len=900, cx=x0-len+(x1-x0+len*2)*k;
    const tx=dir>0?cx:x1+x0-cx-len+ (x1-x0);
    drawTrain(g,tx,len,w.t,dir);
    g.restore();
    rect(g,'rgba(255,255,255,.12)',x0,G-170,x1-x0,170);
  }
  // signals
  const on=this.bellOn&&this.st!=='idle';
  for(const sx of [x0-10,x1+10]){
    rect(g,'#222',sx-2,G-150,4,150);
    g.save(); g.translate(sx,G-150); g.rotate(Math.PI/4); rect(g,'#fff',-18,-3,36,6); rect(g,'#222',-18,-1,36,2); g.restore();
    g.save(); g.translate(sx,G-150); g.rotate(-Math.PI/4); rect(g,'#fff',-18,-3,36,6); rect(g,'#222',-18,-1,36,2); g.restore();
    const blink=Math.floor(w.t*5)%2;
    circ(g,on&&blink?'#ff3030':'#401010',sx-9,G-118,6); circ(g,on&&!blink?'#ff3030':'#401010',sx+9,G-118,6);
    if(on) glow(g,sx+(blink?-9:9),G-118,30,'rgba(255,50,50,A)',0.4);
  }
  // gate arms (down while ringing)
  const k=this.gk||0;
  for(const [sx,dir] of [[x0-10,1],[x1+10,-1]]){
    g.save(); g.translate(sx,G-60); g.rotate(-dir*(1-k)*Math.PI/2*0.95);
    for(let i=0;i<5;i++){ g.fillStyle=i%2?'#ffea30':'#222'; g.fillRect(dir>0?i*16:-(i+1)*16,-3,16,6); }
    g.restore();
  }
};
P.DarkChase.prototype.draw=function(g,w,T){
  if(this.st!=='chase') return;
  const x=this.x;
  const gr=g.createLinearGradient(x-160,0,x+40,0);
  gr.addColorStop(0,'rgba(0,0,0,1)'); gr.addColorStop(0.8,'rgba(0,0,0,.95)'); gr.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=gr; g.fillRect(x-2000,-50,2040,WH+100);
  g.fillStyle='rgba(0,0,0,.9)';
  for(let i=0;i<9;i++){ const y=i*64+20, len=34+24*Math.sin(w.t*3+i*1.7); g.beginPath(); g.ellipse(x+len*0.5,y,len,18,0,0,TAU); g.fill(); }
  // eyes
  const ey=250+Math.sin(w.t*1.3)*30;
  circ(g,'rgba(160,20,30,.6)',x-40,ey,3); circ(g,'rgba(160,20,30,.6)',x-22,ey,3);
};
P.DarkChase.prototype.drawOver=function(g,w,T){
  if(this.st!=='chase') return;
  if(this.right){
    // mirror of the left darkness: a solid wall of night with a restless edge
    const x=this.x;
    g.fillStyle='#020206'; g.fillRect(x+20,-100,2400,WH+200);
    const gr=g.createLinearGradient(x-40,0,x+30,0);
    gr.addColorStop(0,'rgba(2,2,6,0)'); gr.addColorStop(1,'rgba(2,2,6,1)');
    g.fillStyle=gr; g.fillRect(x-40,-100,70,WH+200);
    g.fillStyle='rgba(150,30,70,.5)';
    for(let i=0;i<9;i++){ const y=i*64+20, len=34+24*Math.sin(w.t*3+i*1.7); g.fillRect(x-len*0.5-2,y-1,4,2); }
    const ey=250+Math.cos(w.t*1.2)*30;
    circ(g,'rgba(255,60,80,.85)',x+22,ey,3.2); circ(g,'rgba(255,60,80,.85)',x+40,ey,3.2);
    return;
  }
  const x=this.x;
  const gr=g.createLinearGradient(x-60,0,x+30,0);
  gr.addColorStop(0,'rgba(90,10,40,0)'); gr.addColorStop(0.75,'rgba(120,20,60,.35)'); gr.addColorStop(1,'rgba(120,20,60,0)');
  g.fillStyle=gr; g.fillRect(x-60,0,90,WH);
  g.fillStyle='rgba(150,30,70,.5)';
  for(let i=0;i<9;i++){ const y=i*64+20, len=34+24*Math.sin(w.t*3+i*1.7); g.fillRect(x+len*0.5-2,y-1,4,2); }
  const ey=250+Math.sin(w.t*1.3)*30;
  circ(g,'rgba(255,60,80,.85)',x-40,ey,3.2); circ(g,'rgba(255,60,80,.85)',x-22,ey,3.2);
};
P.Mover.prototype.draw=function(g,w,T){
  if(this.style==='line'){
    const s=this.s, ly=this.by-70, l0=this.bx-16, l1=this.bx+this.range+this.w+16;
    const topAt=x=>{ let y=WH; for(const f of w.statics) if(x>=f.x&&x<=f.x+f.w) y=Math.min(y,f.y); return y; };
    // poles on each roof and the line between them
    for(const px of [l0,l1]){ line(g,'#5a4a3a',4,[px,topAt(px),px,ly-6]); rect(g,'#7a6650',px-7,ly-8,14,4); }
    const sag=x=>ly+10*Math.sin(Math.PI*(x-l0)/(l1-l0));
    g.strokeStyle='#cfc6b4'; g.lineWidth=1.5; g.beginPath(); for(let x=l0;x<=l1;x+=6) g.lineTo(x,sag(x)); g.stroke();
    // a towel and a sock pegged out beside the board's run
    const a=s.x+s.w/2, hx1=s.x+8, hx2=s.x+s.w-8;
    line(g,'#9a8f7a',1.5,[hx1,sag(hx1),hx1,s.y]); line(g,'#9a8f7a',1.5,[hx2,sag(hx2),hx2,s.y]);
    circ(g,'#e0a040',hx1,sag(hx1)+1,2.2); circ(g,'#e0a040',hx2,sag(hx2)+1,2.2);
    rect(g,'#7a6044',s.x,s.y,s.w,s.h); rect(g,'#a98a62',s.x,s.y,s.w,3); rect(g,'rgba(0,0,0,.3)',s.x,s.y+s.h-2,s.w,2);
    rect(g,'rgba(0,0,0,.3)',Math.round(a),s.y+1,1,s.h-2);
    g.fillStyle='rgba(40,28,18,.35)'; g.fillRect(s.x+6,s.y+6,s.w*0.3,1); g.fillRect(a+5,s.y+8,s.w*0.25,1);
    return;
  }
  if(this.style==='float'){
    // a crate drifting in the flooded ditch, bobbing; its lower half under the brown water
    const s=this.s, d=20;
    // the ditch it floats in has filled with brown water
    let L=-1e9,R=1e9; for(const f of w.statics){ if(f.x+f.w<=s.x+1) L=Math.max(L,f.x+f.w); else if(f.x>=s.x+s.w-1) R=Math.min(R,f.x); }
    const by=this.by+s.h+4+3;
    if(L>-1e9&&R<1e9){ rect(g,'rgba(52,62,72,.92)',L,by,R-L,WH+60-by); rect(g,'rgba(150,170,190,.35)',L,by,R-L,1.5);
      for(let k=0;k<4;k++){ const xx=L+((w.t*18+k*(R-L)/4)%(R-L)); line(g,'rgba(190,205,220,.3)',1,[xx,by+6+k*5,xx+14,by+6+k*5]); } }
    const ik=inkFor(w);
    if(ik) ik.draw(g,'crate',s.x,s.y+s.h+d,{left:true});
    else {
      rect(g,'#7a5a36',s.x,s.y,s.w,s.h+d); rect(g,'#a07a4a',s.x,s.y,s.w,3);
      for(let k=1;k<3;k++) rect(g,'rgba(0,0,0,.3)',s.x,s.y+k*(s.h+d)/3,s.w,1);
      line(g,'rgba(0,0,0,.35)',1,[s.x+3,s.y+3,s.x+s.w-3,s.y+s.h+d-2]);
    }
    const wl=s.y+s.h+4;
    rect(g,'rgba(70,90,110,.55)',s.x-2,wl,s.w+4,d);
    const r=Math.sin(w.t*3)*3;
    line(g,'rgba(210,225,240,.6)',1.2,[s.x-10+r,wl,s.x+4+r,wl]); line(g,'rgba(210,225,240,.6)',1.2,[s.x+s.w-4-r,wl,s.x+s.w+10-r,wl]);
    return;
  }
  const s=this.s;
  line(g,'rgba(120,110,90,.4)',1,[s.x+10,s.y+s.h,s.x+10,WH]); line(g,'rgba(120,110,90,.4)',1,[s.x+s.w-10,s.y+s.h,s.x+s.w-10,WH]);
  rect(g,'#6b5a45',s.x,s.y,s.w,s.h); rect(g,'#9a8466',s.x,s.y,s.w,4);
  // old boards: seams, a little grain and nail heads
  const n=Math.max(2,Math.round(s.w/40)), bw=s.w/n;
  for(let i=1;i<n;i++) rect(g,'rgba(0,0,0,.35)',Math.round(s.x+i*bw),s.y+1,1,s.h-1);
  g.fillStyle='rgba(40,28,18,.35)';
  for(let i=0;i<n;i++){ const bx=s.x+i*bw; g.fillRect(bx+5,s.y+8,bw*0.45,1); g.fillRect(bx+bw*0.35,s.y+11,bw*0.4,1); }
  for(let i=0;i<n;i++){ const bx=s.x+i*bw; circ(g,'#c8b89a',bx+4,s.y+6,1.2); circ(g,'#c8b89a',bx+bw-4,s.y+6,1.2); }
  g.strokeStyle='rgba(0,0,0,.35)'; g.lineWidth=1; g.strokeRect(s.x+0.5,s.y+0.5,s.w-1,s.h-1);
};
P.Deco.prototype.draw=function(g,w,T){
  if(this.type==='window'){
    rect(g,'#2a2322',this.x-26,this.y-50,52,56); rect(g,'#d9b870',this.x-22,this.y-46,44,40);
    rect(g,'#2a2322',this.x-1,this.y-46,2,40); rect(g,'#5a4a42',this.x-32,this.y+4,64,6);
  }else if(this.type==='fakecrack'){
    const near=Math.abs(w.P.x-(this.x+this.w/2))<this.w/2+10&&w.P.ground;
    if(near) this.k=Math.min(1,(this.k||0)+0.05);
    const k=this.k||0; if(k<=0) return;
    g.strokeStyle='rgba(0,0,0,.6)'; g.lineWidth=2; g.beginPath();
    const cx=this.x+this.w/2;
    g.moveTo(cx,G); g.lineTo(cx-10*k,G+8*k); g.moveTo(cx,G); g.lineTo(cx+12*k,G+6*k); g.stroke();
  }
};
P.FakeDoor.prototype.draw=function(g,w,T){ drawDoor(g,this.x,this.y,T.door,w.t); };
P.Light.prototype.draw=function(g,w,T){
  if(this.lantern){
    line(g,'#2a2a2a',2,[this.x,0,this.x,this.y-14]);
    rect(g,'#3a3024',this.x-8,this.y-14,16,4); rect(g,'rgba(255,200,120,.9)',this.x-6,this.y-10,12,16); rect(g,'#3a3024',this.x-8,this.y+6,16,4);
  }
};

// ---------------------------------------------------------------------------
// Second-lap kinds
// ---------------------------------------------------------------------------
P.AlarmClock.prototype.draw=function(g,w,T){
  if(this.st==='idle'||this.st==='done') return;
  const x=this.x, y=this.y-15, sh=this.st==='run'?(this.ring?1.5:-1.5):0;
  // shadow on the floor, smaller the higher it hops
  const k=Math.max(0,1-(G-this.y)/200);
  g.fillStyle=`rgba(0,0,0,${0.12+0.2*k})`; g.beginPath(); g.ellipse(x,G-1,10+6*k,3,0,0,TAU); g.fill();
  // in the two-lane stages it is pixel art like Nine (js/ink-things.js); it rocks as it rings
  const ink=w.def.lanes&&window.NEKO_INK_THINGS, spr=ink&&ink.spr[(this.st==='run'&&this.ring)?'clock1':'clock0'];
  if(spr){ const im=spr.cv; g.save(); g.imageSmoothingEnabled=false; g.drawImage(im,Math.round(x+sh-spr.w/2),Math.round(this.y+1-spr.foot)); g.restore(); }
  else{
  g.save(); g.translate(x+sh,y);
  // bells and hammer
  circ(g,'#c8ccd4',-9,-12,6); circ(g,'#c8ccd4',9,-12,6); rect(g,'#8a8f99',-1,-19,2,6);
  rect(g,'#6a4a30',-9,11,3,5); rect(g,'#6a4a30',6,11,3,5);
  circ(g,'#d8483a',0,0,14); circ(g,'#f4efe4',0,0,10.5);
  const a=w.t*6; line(g,'#222',2,[0,0,Math.sin(a)*6,-Math.cos(a)*6]); line(g,'#222',2,[0,0,4,1]);
  g.restore();
  }
  if(this.st==='run'&&this.ring){ g.strokeStyle='rgba(255,230,160,.8)'; g.lineWidth=1.5;
    for(const d of [-1,1]){ g.beginPath(); g.arc(x,y-10,20,d<0?Math.PI*1.05:-Math.PI*0.25,d<0?Math.PI*1.25:-Math.PI*0.05); g.stroke(); } }
};
// two lanes: the renderer draws a thing whose parts are in different lanes once per lane, with only
// set to that lane; a part in both lanes is drawn with the front lane
const inOnly=(e,s)=>e.only===undefined||(s.lane===undefined?0:s.lane)===e.only;
P.Banners.prototype.draw=function(g,w,T){
  this.solids.forEach((s,i)=>{
    const b=this.items[i];
    if(!inOnly(this,s)) return;
    if(!s.on && !(b.falling&&!b.gone)) return;
    const bl=this.blink(i);
    if(bl>0 && ((w.t*14|0)%2===0)) return;
    const x=s.x, y=s.y, W_=s.w;
    g.save(); g.globalAlpha=0.95;
    g.fillStyle='rgba(20,22,30,.35)'; g.fillRect(x+3,y+4,W_,s.h+8);
    g.fillStyle='#f3f4f8'; g.beginPath(); g.roundRect?g.roundRect(x,y,W_,s.h+8,5):g.rect(x,y,W_,s.h+8); g.fill();
    // app icon + two lines of text. The fake looks the same until you land on it
    rect(g,b.fake&&b.trip!==undefined?'#d8483a':'#3a8ad8',x+5,y+4,14,14);
    rect(g,'#9aa0ad',x+24,y+5,W_-34,3); rect(g,'#c4c8d2',x+24,y+12,W_-46,3);
    g.restore();
    if(b.fake&&b.trip!==undefined) bigLabel(g,'既読',x+W_/2,y-14,'#ff8a7a');
  });
};
P.Dizzy.prototype.draw=function(g,w,T){
  // a faint swirl marks where the floor starts to tilt
  const k=0.25+0.15*Math.sin(w.t*2);
  g.strokeStyle=`rgba(190,150,255,${k})`; g.lineWidth=2;
  for(let i=0;i<3;i++){ g.beginPath(); g.arc(this.x0+14,G-70,8+i*7,w.t*2+i,w.t*2+i+4.2); g.stroke(); }
};
P.LightFloor.prototype.draw=function(g,w,T){
  if(this.style==='street'){
    const x=this.x, W_=this.w, px=x+8, hx=x+W_/2, hy=G-196, on=this.lit&&!this.flicker;
    // the post stands in the water behind the stones; the arm reaches out over them
    rect(g,'#23262c',px-3,hy-6,6,WH-hy+6); rect(g,'#3a3e46',px-3,hy-6,2,WH-hy+6);
    line(g,'#23262c',4,[px,hy-4,hx,hy-4]); rect(g,'#30343c',hx-14,hy-6,28,7);
    if(on){ glow(g,hx,hy+4,140,'rgba(255,214,140,A)',0.5);
      g.fillStyle='rgba(255,220,150,.10)'; g.beginPath(); g.moveTo(hx-12,hy+2); g.lineTo(hx+12,hy+2); g.lineTo(x+W_+14,G); g.lineTo(x-14,G); g.fill(); }
    rect(g,on?'#fff0c0':'#4a4d55',hx-10,hy+1,20,3);
    if(this.lit){ g.save(); if(this.flicker) g.globalAlpha=0.55; T.floor(g,x,G,W_,WH+60-G); g.restore();
      // wet stone: a pale rim of lamplight on the edge
      rect(g,'rgba(255,230,170,.35)',x,G,W_,2); }
    else { // in the dark the stones sink out of sight: just rain rings on black water
      for(let i=0;i<3;i++){ const ph=(w.t*0.9+i*0.33)%1, rx=x+W_*(0.2+0.3*i);
        g.strokeStyle='rgba(190,205,235,'+(0.3*(1-ph)).toFixed(2)+')'; g.lineWidth=1;
        g.beginPath(); g.ellipse(rx,G+6,4+ph*12,1.5+ph*3,0,0,TAU); g.stroke(); } }
    return;
  }
  const x=this.x, lx=x+this.w/2;
  // lamp on its cord
  line(g,'#2a2a2a',2,[lx,0,lx,G-230]);
  rect(g,'#3a3a40',lx-12,G-232,24,8);
  const on=this.lit&&!this.flicker;
  if(on){ glow(g,lx,G-222,150,'rgba(255,220,150,A)',0.45); g.fillStyle='rgba(255,225,160,.08)'; g.beginPath(); g.moveTo(lx-10,G-224); g.lineTo(lx+10,G-224); g.lineTo(x+this.w+10,G); g.lineTo(x-10,G); g.fill(); }
  circ(g,on?'#fff1c0':'#555',lx,G-222,5);
  if(this.lit){ g.save(); if(this.flicker) g.globalAlpha=0.55; T.floor(g,x,G,this.w,WH+60-G); g.restore(); }
  else { g.setLineDash([6,6]); g.strokeStyle='rgba(200,210,255,.18)'; g.lineWidth=1.5; g.strokeRect(x+1,G+1,this.w-2,12); g.setLineDash([]); }
};
P.Scanner.prototype.draw=function(g,w,T){
  g.save(); g.textAlign='left'; g.textBaseline='alphabetic'; this.drawBody(g,w,T); g.restore();
};
P.Scanner.prototype.drawBody=function(g,w,T){
  // the rail it runs along, under the ceiling
  rect(g,'rgba(120,190,210,.25)',this.x0,92,this.x1-this.x0,3);
  if(this.phase_==='warn'){
    const on=(w.t*6|0)%2===0;
    const cyc=this.warn+this.sweep+this.rest, fromR=this.both&&Math.floor(this.tm/cyc)%2===1;
    circ(g,on?'#7fe8ff':'#2a4a55',fromR?this.x1:this.x0,100,6);
    if(Math.abs(w.P.x-(this.x0+this.x1)/2)<900 && on) bigLabel(g,'スキャン中は 動かないで',Math.min(Math.max(w.P.x,this.x0+170),this.x1-170),128,'#7fe8ff');
  }
  if(this.bx===null) return;
  const x=this.bx, moving=this.moving(w)&&Math.abs(w.P.x-x)<60;
  const col=moving?'255,90,90':'127,232,255';
  const gr=g.createLinearGradient(x-this.bw,0,x+this.bw,0);
  gr.addColorStop(0,`rgba(${col},0)`); gr.addColorStop(0.5,`rgba(${col},.45)`); gr.addColorStop(1,`rgba(${col},0)`);
  g.fillStyle=gr; g.fillRect(x-this.bw,95,this.bw*2,G-95);
  line(g,`rgba(${col},.95)`,2,[x,95,x,G]);
  rect(g,'#cfd8dc',x-8,88,16,8);
  // over the cat, the verdict
  if(Math.abs(w.P.x-x)<50) bigLabel(g,moving?'異常あり':'異常なし',w.P.x,w.P.y-80,moving?'#ff7a7a':'#7fe8ff');
};
P.Umbrella.prototype.draw=function(g,w,T){
  if(this.held) return;
  if(this.st==='blown'){
    // carried off up into the dark, turning over
    const t=this.bt; if(t>2.2) return;
    g.save(); g.globalAlpha=Math.max(0,1-t/2.2); g.translate(this.bx+40*t+30*t*t,this.by-70*t-20*t*t); g.rotate(t*4);
    g.fillStyle='#4a7ad8'; g.beginPath(); g.moveTo(-16,0); g.quadraticCurveTo(0,-16,16,0); g.closePath(); g.fill();
    line(g,'#3a3a44',2,[0,-6,0,12]);
    g.restore(); return;
  }
  // leaning on the parapet, closed
  g.save(); g.translate(this.x,this.y); g.rotate(-0.25);
  line(g,'#3a3a44',2,[0,0,0,-44]); g.fillStyle='#4a7ad8'; g.beginPath(); g.moveTo(0,-44); g.lineTo(-6,-14); g.lineTo(0,-8); g.lineTo(6,-14); g.fill();
  g.strokeStyle='#3a3a44'; g.lineWidth=2; g.beginPath(); g.arc(-4,0,4,0,Math.PI); g.stroke();
  g.restore();
  glow(g,this.x,this.y-24,26,'rgba(160,200,255,A)',0.25+0.1*Math.sin(w.t*3));
};
P.Crowd.prototype.draw=function(g,w,T){
  if(this.umbrella){ drawUmbrellaCrowd(g,this,w); return; }
  for(const p of this.people){
    const s=p.s; if(!s.on||!inOnly(this,s)) continue;
    const x=s.x, y=s.y, bob=Math.abs(Math.sin(w.t*5+p.bob))*2;
    const fade=Math.min(1,(this.dir>0?this.endX-(s.x+26):s.x-this.endX)/40);
    const flip=this.dir>0;
    if(flip){ g.save(); g.translate(x*2+26,0); g.scale(-1,1); }
    g.save(); g.globalAlpha=Math.max(0,fade);
    g.fillStyle='#1c1d26';
    // head, suit, briefcase: a commuter walking left
    circ(g,'#1c1d26',x+13,y+9-bob,8);
    g.beginPath(); g.moveTo(x+3,y+18-bob); g.lineTo(x+23,y+18-bob); g.lineTo(x+25,y+s.h*0.62); g.lineTo(x+1,y+s.h*0.62); g.fill();
    const st=Math.sin(w.t*6+p.bob)*4;
    rect(g,'#1c1d26',x+6+st,y+s.h*0.6,6,s.h*0.4); rect(g,'#1c1d26',x+14-st,y+s.h*0.6,6,s.h*0.4);
    rect(g,'#2e2a24',x-6,y+s.h*0.48,10,12);
    rect(g,'rgba(255,255,255,.08)',x+3,y+18-bob,20,3);
    g.restore();
    if(flip) g.restore();
  }
};
P.Shadow.prototype.draw=function(g,w,T){
  if(!this.pos) return;
  const [ ,x,y,f,fr,gr]=this.pos, im=R.imgs;
  const sp=gr?(fr?im.walk[fr]:im.idle):im.jump.apex;
  const dk=R.darkOf(sp), SC=window.NEKO_SPRITES.SCALE, dw=sp.width*SC, dh=sp.height*SC;
  g.save(); g.translate(Math.round(x),Math.round(y)); if(f<0) g.scale(-1,1);
  // the purple aura is blurred once per sprite frame and reused: live shadowBlur is slow on older phones
  const PAD=12, halo=R.haloOf(dk,dw,dh,PAD);
  g.globalAlpha=0.8; g.imageSmoothingEnabled=true; g.drawImage(halo,-dw/2-PAD,-dh-PAD,dw+PAD*2,dh+PAD*2);
  g.imageSmoothingEnabled=false; g.drawImage(dk,-dw/2,-dh,dw,dh); g.restore();
};
P.Shadow.prototype.drawOver=P.Shadow.prototype.draw;

// ---------------------------------------------------------------------------
// Mercy hints: faint outlines of traps that already took two lives.
// ---------------------------------------------------------------------------
P.Banners.prototype.hintRect=function(){
  const i=this.items.findIndex((b,k)=>b.fake&&!b.gone&&this.solids[k].on); if(i<0) return null;
  const s=this.solids[i]; return {x:s.x,y:s.y-4,w:s.w,h:s.h+12};
};
P.TrapFloor.prototype.hintRect=function(){ return this.st==='idle'?{x:this.x,y:this.y-4,w:this.w,h:14}:null; };
P.DropFloor.prototype.hintRect=function(){ return this.st==='idle'?{x:this.x,y:this.y0-4,w:this.w,h:14}:null; };
P.ShiftPit.prototype.hintRect=function(){ return this.done?null:{x:this.p0+this.minShift,y:G-4,w:this.maxShift-this.minShift+this.pw,h:14}; };
P.Crusher.prototype.hintRect=function(){ return this.st==='idle'&&!this.period?{x:this.x,y:this.ceil,w:this.w,h:this.floor-this.ceil}:null; };
P.FallBlock.prototype.hintRect=function(){ return this.st==='idle'?{x:this.x,y:Math.max(this.y0,40),w:this.w,h:this.landY-Math.max(this.y0,40)}:null; };
P.Spikes.prototype.hintRect=function(){ if(this.st!=='idle') return null; return this.dirn==='up'?{x:this.x,y:this.y-this.maxH,w:this.w,h:this.maxH}:{x:this.x,y:this.y,w:this.w,h:this.maxH}; };
P.Shot.prototype.hintRect=function(w){ return this.st==='idle'?{x:0,y:this.y-this.h/2,w:w.W,h:this.h,line:true}:null; };
P.Laser.prototype.hintRect=function(){ return this.st==='idle'?{x:this.x-8,y:this.y0,w:16,h:this.y1-this.y0}:null; };
P.Arc.prototype.hintRect=function(){ return this.st==='idle'?{x:this.x-this.w/2,y:G-this.maxH,w:this.w,h:this.maxH}:null; };
P.Shutter.prototype.hintRect=function(){ return this.st==='idle'?{x:this.x,y:this.top,w:this.w,h:G-this.top}:null; };
P.ChaseWall.prototype.hintRect=function(){ return this.st==='idle'?{x:this.minX,y:G-this.h,w:this.startX+this.w-this.minX,h:this.h}:null; };
P.Bonk.prototype.hintRect=function(){ return this.s.hidden?{x:this.x,y:this.y,w:this.w,h:this.h}:null; };
P.Lift.prototype.hintRect=function(){ return this.st==='idle'?{x:this.x,y:G-this.rise-40,w:this.w,h:this.rise+40}:null; };
P.Lightning.prototype.hintRect=function(w){ return null; };
function drawHint(g,r,t){
  const a=0.35+0.25*Math.sin(t*3);
  g.save();
  g.fillStyle=`rgba(190,215,255,${a*0.18})`; g.fillRect(r.x,r.y,r.w,r.h);
  g.strokeStyle=`rgba(210,230,255,${a+0.2})`; g.lineWidth=2; g.setLineDash([6,5]); g.lineDashOffset=-t*12;
  g.strokeRect(r.x+1,r.y+1,r.w-2,r.h-2);
  g.setLineDash([]);
  g.fillStyle=`rgba(230,240,255,${a+0.3})`; g.font='bold 16px sans-serif'; g.textAlign='center'; g.textBaseline='bottom';
  if(!r.line) g.fillText('!',r.x+r.w/2,r.y-3);
  g.restore();
}
// Checkpoint: a small lantern of past lives.
function drawCheckpoint(g,cp,t,im){
  const x=cp.x, y=cp.y;
  glow(g,x,y-30,cp.reached?90:60,'rgba(255,214,150,A)',cp.reached?0.45:0.25+0.1*Math.sin(t*2));
  rect(g,'#3a3024',x-2,y-44,4,44);
  rect(g,'#3a3024',x-9,y-58,18,4); rect(g,cp.reached?'rgba(255,214,150,.95)':'rgba(200,220,255,.8)',x-7,y-54,14,14); rect(g,'#3a3024',x-9,y-40,18,3);
  if(im){ g.globalAlpha=0.35+0.1*Math.sin(t*1.7); const dw=im.width*1.2,dh=im.height*1.2; g.drawImage(im,x+6,y-dh,dw,dh); g.globalAlpha=1; }
}

// ---------------------------------------------------------------------------
// Renderer object
// ---------------------------------------------------------------------------
const R={
  TH, drawDoor, drawShelter, drawOwner, drawCheckpoint, drawHint, drawCardboard, glow,
  init(canvas,imgs){
    this.cv=canvas; this.g=canvas.getContext('2d',{alpha:false});
    this.imgs=imgs;
    this.parts=[]; this.rings=[]; this.shakeA=0; this.flashA=0; this.cam=0; this.ghosts=[]; this.cacheKey='';
    this.white=new Map();
    this.darkCv=document.createElement('canvas');
    this.rain=[]; for(let i=0;i<220;i++) this.rain.push({x:Math.random()*2600,y:Math.random()*WH,s:0.7+Math.random()*0.6});
    this.resize();
  },
  resize(){
    // dprCap drops on phones that can't keep up (see the frame governor in main.js)
    this.dpr=Math.min(window.devicePixelRatio||1,this.dprCap||2);
    this.W=window.innerWidth; this.H=window.innerHeight;
    this.cv.width=Math.round(this.W*this.dpr); this.cv.height=Math.round(this.H*this.dpr);
    this.cv.style.width=this.W+'px'; this.cv.style.height=this.H+'px';
    this.cacheKey='';
  },
  darkOf(im){
    this.dark=this.dark||new Map();
    let c=this.dark.get(im); if(c) return c;
    c=document.createElement('canvas'); c.width=im.width; c.height=im.height;
    const x=c.getContext('2d'); x.drawImage(im,0,0); x.globalCompositeOperation='source-in'; x.fillStyle='#120818'; x.fillRect(0,0,c.width,c.height);
    this.dark.set(im,c); return c;
  },
  haloOf(dk,dw,dh,pad){
    this.halo=this.halo||new Map();
    let c=this.halo.get(dk); if(c) return c;
    c=document.createElement('canvas'); c.width=Math.ceil(dw+pad*2); c.height=Math.ceil(dh+pad*2);
    const x=c.getContext('2d'); x.shadowColor='rgba(150,60,200,.8)'; x.shadowBlur=10; x.drawImage(dk,pad,pad,dw,dh);
    this.halo.set(dk,c); return c;
  },
  whiteOf(im){
    let c=this.white.get(im); if(c) return c;
    c=document.createElement('canvas'); c.width=im.width; c.height=im.height;
    const x=c.getContext('2d'); x.drawImage(im,0,0); x.globalCompositeOperation='source-in'; x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height);
    this.white.set(im,c); return c;
  },
  view(w){
    const scale=Math.min(this.W/VIEW_W,this.H/WH);
    const viewW=this.W/scale;
    return {scale,viewW,oy:(this.H-WH*scale)/2};
  },
  buildCache(w,T,v){
    // loop2 stages often reuse the lap-1 name with a different layout: key on the actual floors too
    const key=w.def.name+'|'+JSON.stringify(w.def.floors)+'|'+this.W+'x'+this.H+'|'+this.dpr;
    if(key===this.cacheKey) return;
    this.cacheKey=key;
    const s=v.scale*this.dpr;
    const c=this.cache||(this.cache=document.createElement('canvas'));
    c.width=Math.ceil(w.W*s); c.height=Math.ceil(WH*s);
    const g=c.getContext('2d');
    g.setTransform(s,0,0,s,0,0);
    rect(g,T.pit,0,0,w.W,WH);
    T.bg(g,w.W);
    // pit interiors
    const pg=g.createLinearGradient(0,G,0,WH);
    pg.addColorStop(0,'#000'); pg.addColorStop(1,T.pit);
    g.fillStyle=pg; g.fillRect(0,G,w.W,WH-G);
    this.gaps=gapsOf(w);
    for(const p of this.gaps) drawPitDepth(g,T,w,p);
    for(const f of w.statics) T.floor(g,f.x,f.y,f.w,WH+60-f.y);
    for(const p of this.gaps) drawPitLips(g,w,p);
  },
  onEvent(ev,w){
    const T=TH[w.def.theme];
    switch(ev.type){
      case 'shake': this.shakeA=Math.max(this.shakeA,ev.a); break;
      case 'flash': this.flashA=Math.max(this.flashA,ev.a); break;
      case 'land': if(ev.v>0.25) this.dust(ev.x,ev.y,6,'rgba(200,190,170,.7)'); break;
      case 'jump': this.dust(ev.x,ev.y,3,'rgba(200,190,170,.5)'); break;
      case 'crumble': for(let i=0;i<18;i++) this.part(ev.x+Math.random()*ev.w,ev.y+Math.random()*8,(Math.random()-0.5)*120,-Math.random()*160,ev.style==='glass'?'rgba(180,220,255,.9)':'#6a6258',2+Math.random()*4,1.2); break;
      case 'trapfloor': for(let i=0;i<6;i++) this.part(ev.x+Math.random()*30,ev.y,(Math.random()-0.5)*60,-Math.random()*60,'#5a554c',2+Math.random()*3,0.8); break;
      case 'impact': {
        const col=ev.style==='pot'?'#b5582e':ev.style==='spark'?'#cfe4ff':'rgba(190,180,160,.8)';
        for(let i=0;i<(ev.style==='pot'?16:10);i++) this.part(ev.x+(Math.random()-0.5)*(ev.w||30),ev.y-2,(Math.random()-0.5)*220,-Math.random()*200,col,2+Math.random()*3,0.9);
        // a heavy landing pushes a low ring of dust out along the floor
        if((ev.w||0)>=60){ this.rings.push({x:ev.x,y:ev.y,w:ev.w,t:0}); for(let i=0;i<8;i++){ const d=i%2?1:-1; this.part(ev.x+d*ev.w*0.5,ev.y-3,d*(80+Math.random()*120),-Math.random()*30,'rgba(170,160,145,.55)',3+Math.random()*3,0.6,-60); } }
        break; }
      case 'checkpoint': for(let i=0;i<24;i++) this.part(ev.x+(Math.random()-0.5)*30,ev.y-40,(Math.random()-0.5)*120,-Math.random()*160,'rgba(255,220,160,.9)',2,1.0,120); break;
      case 'shield': for(let i=0;i<20;i++) this.part(ev.x,ev.y-30,(Math.random()-0.5)*260,-Math.random()*260,'rgba(255,245,210,.95)',2+Math.random()*2,0.8,60); this.shakeA=Math.max(this.shakeA,6); break;
      case 'bonk': for(let i=0;i<6;i++) this.part(ev.x,ev.y,(Math.random()-0.5)*120,Math.random()*60,'#ffe9a8',2,0.5); break;
      case 'death': {
        const y=Math.min(ev.y,WH-10);
        this.ghosts.push({x:ev.x,y:y,t:0});
        for(let i=0;i<14;i++) this.part(ev.x,y-20,(Math.random()-0.5)*200,-Math.random()*220,'#ffffff',2+Math.random()*2,0.7);
        this.deathMark={x:ev.x,y:y,t:0};
        break; }
    }
  },
  dust(x,y,n,c){ for(let i=0;i<n;i++) this.part(x+(Math.random()-0.5)*16,y-2,(Math.random()-0.5)*90,-Math.random()*40,c,2+Math.random()*2,0.45,-200); },
  part(x,y,vx,vy,c,s,life,grav){ if(this.parts.length>300) this.parts.shift(); this.parts.push({x,y,vx,vy,c,s,life,t:0,gr:grav===undefined?900:grav}); },

  frame(w,ui,dt){
    const g=this.g, T=TH[w.def.theme];
    const v=this.view(w);
    this.buildCache(w,T,v);
    const P=w.P;
    // camera
    const maxCam=Math.max(0,w.W-v.viewW);
    let camT=w.W<=v.viewW?-(v.viewW-w.W)/2:clamp(P.x-v.viewW*0.42,0,maxCam);
    if(ui.snapCam){ this.cam=camT; ui.snapCam=false; }
    else this.cam+=(camT-this.cam)*Math.min(1,dt*6);
    const cam=this.cam;
    // shake
    this.shakeA=Math.max(0,this.shakeA-dt*30);
    const sx=(Math.random()-0.5)*this.shakeA, sy=(Math.random()-0.5)*this.shakeA;

    g.setTransform(this.dpr,0,0,this.dpr,0,0);
    g.fillStyle=T.edge; g.fillRect(0,0,this.W,this.H);
    this.xf={v,cam,sx,sy};
    g.save();
    g.translate(sx,v.oy+sy);
    g.scale(v.scale,v.scale);
    g.translate(-cam,0);
    // nothing spills into the side bars: things coming from off-stage appear at the edge of the world
    g.beginPath(); g.rect(0,-200,w.W,WH+400); g.clip();
    g.imageSmoothingEnabled=false;
    // static layer
    const s=v.scale*this.dpr;
    g.save(); g.setTransform(this.dpr,0,0,this.dpr,0,0);
    g.translate(sx,v.oy+sy);
    g.drawImage(this.cache,Math.round(-cam*v.scale*this.dpr)/this.dpr,0,this.cache.width/this.dpr,this.cache.height/this.dpr);
    g.restore();

    // the part of the world on screen, with room to spare: floors and blocks far outside it are not drawn
    this.seen={L:cam-sx/v.scale-CULL_PAD,R:cam+(this.W-sx)/v.scale+CULL_PAD};
    const homeT=this.playLayer(g,w,T,ui,dt);
    this.seen=null;
    if(T.rain) this.drawRain(g,w,v,cam,dt);
    g.restore();

    this.postFx(w,ui,dt,v,cam,sx,sy,homeT);
  },
  // What comes over the whole picture after the world is drawn: the darkness, memories, dizziness, the
  // still clock, lightning, the vignette. The two-lane view calls it too; o.dy(e) is how far a thing is
  // drawn below its place (the back lane is drawn higher in the flat view), o.catDy the same for the cat.
  postFx(w,ui,dt,v,cam,sx,sy,homeT,o){
    o=o||{};
    const g=this.g, T=TH[w.def.theme];
    if(w.def.dusk){
      // the last hallway: the darkness of stage 9 lifts from every place the cat has walked
      const tr=this.trailOf(w);
      tr.max=Math.max(tr.max,w.P.x);
      tr.reveal+=(tr.max-tr.reveal)*Math.min(1,dt*1.6);
      const dk=this.duskAt(w,tr.max)*(homeT>=0?Math.max(0,1-homeT/1.1):1);
      if(dk>0.01) this.drawDark(w,v,cam,sx,sy,{alpha:dk,clearTo:tr.reveal,holes:this.duskHoles(w),motes:false,catDy:o.catDy});
    }
    if(w.def.memories){
      g.save(); g.translate(sx,v.oy+sy); g.scale(v.scale,v.scale); g.translate(-cam,0);
      this.drawMemories(g,w,dt);
      g.restore();
    }
    if(T.dark){
      this.drawDark(w,v,cam,sx,sy,{catDy:o.catDy});
      // things that must stay visible in the dark
      g.save(); g.translate(sx,v.oy+sy); g.scale(v.scale,v.scale); g.translate(-cam,0);
      for(const e of w.ents) if(e.drawOver){ const dy=o.dy?o.dy(e):0; if(dy){ g.save(); g.translate(0,dy); e.drawOver(g,w,T); g.restore(); } else e.drawOver(g,w,T); }
      g.restore();
    }

    // dizziness: a swaying double image
    const sway=w.flags.sway||0;
    if(sway>0.02){
      const ox=Math.sin(w.t*2.3)*9*sway*this.dpr, oy=Math.cos(w.t*1.7)*5*sway*this.dpr;
      g.save(); g.setTransform(1,0,0,1,0,0); g.globalAlpha=0.28*sway; g.drawImage(g.canvas,ox,oy); g.restore();
      g.fillStyle=`rgba(150,90,220,${0.1*sway})`; g.fillRect(0,0,this.W,this.H);
    }
    // the clock tower: when you stand, time stands with you
    if(w.ents.some(e=>e.superhot)){
      const still=1-(w.flags.rate===undefined?1:w.flags.rate);
      this.still=(this.still||0)+(still-(this.still||0))*Math.min(1,dt*6);
      if(this.still>0.02){ g.fillStyle=`rgba(110,130,175,${0.32*this.still})`; g.fillRect(0,0,this.W,this.H);
        const vg2=g.createRadialGradient(this.W/2,this.H/2,this.H*0.3,this.W/2,this.H/2,this.H*0.9); vg2.addColorStop(0,'rgba(0,0,0,0)'); vg2.addColorStop(1,`rgba(10,15,35,${0.45*this.still})`); g.fillStyle=vg2; g.fillRect(0,0,this.W,this.H); }
    }
    // lightning flash
    this.flashA=Math.max(0,this.flashA-dt*3.2);
    if(T.lightning){ this.bolt=(this.bolt||0)-dt; if(this.bolt<0){ this.bolt=3+Math.random()*4; this.flashA=Math.max(this.flashA,0.35); ui.thunder&&ui.thunder(); } }
    if(this.flashA>0){ g.fillStyle=`rgba(220,230,255,${this.flashA*0.55})`; g.fillRect(0,0,this.W,this.H); }
    // vignette
    // (the gradient is made once per screen size, not every frame)
    if(this.vgKey!==this.W+'x'+this.H){ this.vgKey=this.W+'x'+this.H;
      this.vg=g.createRadialGradient(this.W/2,this.H/2,this.H*0.35,this.W/2,this.H/2,this.H*0.95);
      this.vg.addColorStop(0,'rgba(0,0,0,0)'); this.vg.addColorStop(1,'rgba(0,0,0,.35)'); }
    g.fillStyle=this.vg; g.fillRect(0,0,this.W,this.H);
    if(ui.lastLife){ const a=0.12+0.1*Math.sin(performance.now()/260); g.fillStyle=`rgba(160,0,20,${a})`; g.fillRect(0,0,this.W,6); g.fillRect(0,this.H-6,this.W,6); g.fillRect(0,0,6,this.H); g.fillRect(this.W-6,0,6,this.H); }
    },
  ambient(g,w,T){
    // small signs of life in each place, computed from time alone (a few rects per frame)
    const t=w.t, W=w.W;
    if(T===TH.hall||T===TH.station||T===TH.clock||T===TH.factory){
      // dust drifting through the light
      const n=T===TH.factory?14:10, col=T===TH.station?'235,245,240':'255,235,190';
      for(let i=0;i<n;i++){
        const x=(hsh(i)*W+Math.sin(t*0.3+i)*20)%W, y=G-30-((t*(6+hsh(i+9)*8)+hsh(i+3)*300)%300);
        g.fillStyle=`rgba(${col},${0.18+0.18*Math.sin(t*1.3+i*2)})`; g.fillRect(x,y,2,2);
      }
    }
    if(T===TH.factory){
      // now and then a few sparks fall from a weld up on the girder
      for(let k=0;k<2;k++){
        const per=3.4+k*1.7, ph=(t+k*1.3)%per; if(ph>0.7) continue;
        const sx=260+k*430;
        for(let i=0;i<6;i++){ const vx=(hsh(i+k*7)-0.5)*90, tt=ph; g.fillStyle=`rgba(255,${190+i*8},120,${1-tt/0.7})`; g.fillRect(sx+vx*tt,92+60*tt+420*tt*tt*hsh(i+20),2,2); }
      }
    }
    if(T===TH.sewer){
      // drips from the ceiling, each with its own rhythm, and a splash on the floor
      for(let i=0;i<5;i++){
        const x=80+i*197+hsh(i)*60, per=1.6+hsh(i+4)*1.8, ph=(t+hsh(i+8)*per)%per, fall=0.62;
        const floorY=w.statics.some(f=>x>=f.x&&x<=f.x+f.w)?G:WH+40;
        if(ph<fall){ const y=92+(floorY-92)*(ph/fall)*(ph/fall); g.fillStyle='rgba(170,210,215,.6)'; g.fillRect(x,y,2,5); }
        else if(ph<fall+0.18&&floorY===G){ const k=(ph-fall)/0.18; g.fillStyle=`rgba(170,210,215,${0.6*(1-k)})`; g.fillRect(x-4-k*5,G-2-k*4,2,2); g.fillRect(x+4+k*5,G-2-k*4,2,2); }
      }
    }
    if(T.rain){
      // rain landing on the floors
      g.fillStyle='rgba(190,205,235,.45)';
      for(let i=0;i<22;i++){
        const seed=Math.floor(t*7+i*0.37)*31+i, x=hsh(seed)*W; const f=w.statics.find(f=>x>=f.x&&x<=f.x+f.w); if(!f) continue;
        const k=(t*7+i*0.37)%1; g.globalAlpha=1-k; g.fillRect(x-2-k*4,f.y-1-k*3,2,1); g.fillRect(x+2+k*4,f.y-1-k*3,2,1);
      }
      g.globalAlpha=1;
    }
  },
  // Everything that moves, drawn in world units into g (already transformed): the 2D frame uses it,
  // and so does the 3D view, which draws it onto the plane the cat walks in. o.skip leaves out ents
  // that the caller draws itself; o.before runs just before the ents.
  // Only floors and blocks that stay in their column (they move up and down, never sideways) are
  // skipped, and only by the 2D view (this.seen is set in frame): everything else is always drawn.
  offScreen(e){
    const s=this.seen;
    if(!s||!CULL_KINDS.has(e.kind)||typeof e.x!=='number'||typeof e.w!=='number') return false;
    return e.x+e.w<s.L||e.x>s.R;
  },
  playLayer(g,w,T,ui,dt,o={}){
    this.dynBack(g,w,T);
    // doors sit in the background: arrows, bells and falling things pass in front of them
    if(w.goal){
      const gs=w.def.goalStyle;
      if(gs==='shelter') drawShelter(g,w.goal.x,w.goal.y||G,w.t);
      else if(gs==='owner') drawOwner(g,w.goal.x,w.goal.y||G,w.t,w.cleared?Math.min(1,(w.clearT||0)/0.6):0,false);
      else drawDoor(g,w.goal.x,w.goal.y||G,T.door,w.t,{glow:w.def.final||T.dark,leak:w.def.final});
    }
    for(const e of w.ents) if(e.kind==='fakedoor') e.draw(g,w,T);
    if(o.before) o.before(g);
    for(const e of w.ents) if(e.draw && !e.front && e.kind!=='fakedoor' && !(o.skip&&o.skip(e)) && !this.offScreen(e)) e.draw(g,w,T);
    if(ui.cp) drawCheckpoint(g,ui.cp,w.t,this.whiteOf(this.imgs.sit));
    if(ui.known && ui.known.size){ for(const e of w.ents){ if(!ui.known.has(e.idx)||!e.hintRect) continue; const r=e.hintRect(w); if(r) drawHint(g,r,w.t); } }
    const homeT=(w.def.final&&w.cleared)?w.clearT:-1;
    // the warm screen glow still comes when the kitten reaches you, but no door opens there
    if(homeT>=0 && w.def.goalStyle!=='owner') this.drawHomeLight(g,w,homeT,dt);
    this.drawGhosts(g,w,dt);
    this.drawCat(g,w,ui);
    for(const e of w.ents) if(e.draw && e.front && !(o.skip&&o.skip(e)) && !this.offScreen(e)) e.draw(g,w,T);
    this.drawParts(g,dt);
    return homeT;
  },
  dynBack(g,w,T){
    if(T===TH.home){
      const f=this.flashA;
      g.save();
      for(let wx=230;wx<w.W-300;wx+=545){
        g.save(); g.beginPath(); g.rect(wx+6,102,100,92); g.clip();
        if(f>0){ g.fillStyle=`rgba(200,215,255,${Math.min(0.85,f)})`; g.fillRect(wx+6,102,100,92); }
        g.strokeStyle='rgba(170,190,230,.35)'; g.lineWidth=1; g.beginPath();
        for(let i=0;i<14;i++){ const x=wx+((i*37+w.t*60)%130)-10, y=102+((i*53+w.t*420)%112)-10; g.moveTo(x,y); g.lineTo(x-3,y+12); }
        g.stroke(); g.restore();
        rect(g,'#232334',wx+54,102,4,92); rect(g,'#232334',wx+6,146,100,4);
      }
      g.restore();
    }
    if(T===TH.clock){
      // in the second lap the tower's clock keeps your time, not the world's
      const t=w.ents.some(e=>e.superhot)?(w.stime||0):w.t;
      g.save(); g.translate(520,250);
      g.rotate(t*0.05); rect(g,'#2d2016',-3,-80,6,88); g.rotate(-t*0.05);
      g.rotate(t*0.6); rect(g,'#2d2016',-2,-108,4,116); g.restore();
      circ(g,'#2d2016',520,250,7);
      // the gears turn with the clock, and stand still when it does
      drawGear(g,120,190,70,14,'#4a3421',t*0.35);
      drawGear(g,1180,210,90,16,'#4a3421',-t*0.35*14/16);
      drawGear(g,960,340,50,12,'#3f2c1c',t*0.35*16/12);
    }
    this.ambient(g,w,T);
    if(T===TH.dark){
      // fireflies
      const r=rng(3);
      for(let i=0;i<26;i++){ const x=r()*w.W, y=120+r()*260; const a=0.4+0.4*Math.sin(w.t*2+i); circ(g,`rgba(210,255,160,${a})`,x+Math.sin(w.t+i)*12,y+Math.cos(w.t*0.7+i)*8,2); }
    }
  },
  drawRain(g,w,v,cam,dt){
    const wind=(w.flags.wind||0);
    const slant=-0.18+wind*1.2;
    const lvl=w.def.rain||1;
    g.strokeStyle=`rgba(170,190,230,${0.22+0.08*lvl})`; g.lineWidth=1.3; g.beginPath();
    const n=Math.min(this.rain.length,90*lvl);
    for(let i=0;i<n;i++){
      const d=this.rain[i];
      d.y+=dt*900*d.s; d.x+=dt*900*d.s*slant;
      if(d.y>WH){ d.y-=WH+20; d.x=cam+Math.random()*(v.viewW+200)-100; }
      if(d.x<cam-120) d.x+=v.viewW+220; if(d.x>cam+v.viewW+120) d.x-=v.viewW+220;
      g.moveTo(d.x,d.y); g.lineTo(d.x+slant*14,d.y+14);
    }
    g.stroke();
  },
  drawParts(g,dt){
    for(let i=this.parts.length-1;i>=0;i--){
      const p=this.parts[i];
      p.t+=dt; if(p.t>=p.life){ this.parts.splice(i,1); continue; }
      p.vy+=p.gr*dt; p.x+=p.vx*dt; p.y+=p.vy*dt;
      g.globalAlpha=1-p.t/p.life; g.fillStyle=p.c; g.fillRect(p.x-p.s/2,p.y-p.s/2,p.s,p.s);
    }
    g.globalAlpha=1;
    for(let i=this.rings.length-1;i>=0;i--){
      const r=this.rings[i]; r.t+=dt; if(r.t>=0.35){ this.rings.splice(i,1); continue; }
      const k=r.t/0.35;
      g.strokeStyle=`rgba(230,220,200,${0.5*(1-k)})`; g.lineWidth=2;
      g.beginPath(); g.ellipse(r.x,r.y-1,r.w*0.5+k*70,3+k*4,0,0,TAU); g.stroke();
    }
  },
  drawGhosts(g,w,dt){
    // Faint cats marking where earlier lives were lost in this stage.
    const im=this.whiteOf(this.imgs.idle);
    for(const gh of this.ghosts){
      gh.t+=dt;
      const a=Math.min(0.22,gh.t*0.5);
      g.globalAlpha=a;
      const dw=im.width*1.3, dh=im.height*1.3;
      g.drawImage(im,gh.x-dw/2,gh.y-dh+2+Math.sin(w.t*1.5+gh.x)*2,dw,dh);
    }
    g.globalAlpha=1;
  },
  sprite(w,ui){
    const P=w.P, im=this.imgs;
    if(ui&&ui.sleep) return im.sitBlink;
    if(ui&&ui.idleT>5&&P.ground&&Math.abs(P.vx)<=8) return (w.t%0.9)<0.45?im.sitBlink:im.sit;
    if(!P.ground){ if(P.vy<-120) return im.jump.rise; if(Math.abs(P.vy)<=120) return im.jump.apex; return im.jump.fall; }
    if(P.land>0) return im.jump.land;
    if(Math.abs(P.vx)>8) return im.walk[P.frame];
    return (w.t%3.6)>3.45?im.idleBlink:im.idle;
  },
  bottomOf(sp){ return sp.height; },
  drawCat(g,w,ui){
    const P=w.P;
    let sp=this.sprite(w,ui);
    const SC=window.NEKO_SPRITES.SCALE, dw=sp.width*SC, dh=sp.height*SC, pad=0;
    if(P.dead){
      // the body flashes white and fades; a small soul rises
      const t=P.deadT;
      if(P.y<WH+20 && t<0.5){
        g.save(); g.translate(Math.round(P.x),Math.round(P.y+pad)); if(P.facing<0) g.scale(-1,1);
        if(P.cause==='crush') g.scale(1.25,0.35);
        g.globalAlpha=1-t*2; g.drawImage(Math.floor(t*20)%2?this.whiteOf(sp):sp,-dw/2,-dh,dw,dh); g.restore(); g.globalAlpha=1;
      }
      const soul=this.whiteOf(this.imgs.idle);
      const sy=Math.min(P.y,WH-10)-30-t*80;
      g.globalAlpha=Math.max(0,0.75-t*0.7);
      g.drawImage(soul,P.x-soul.width*0.6+Math.sin(t*6)*4,sy-soul.height*1.2,soul.width*1.2,soul.height*1.2);
      g.globalAlpha=1;
      return;
    }
    g.save();
    g.translate(Math.round(P.x),Math.round(P.y+pad));
    if(P.facing<0) g.scale(-1,1);
    // once in a while, falling into a pit, the cat really does try to fly: little angel wings
    if(w.flap && !P.ground && P.vy>0 && P.y>G+4) drawAngelWings(g,w.t,dh);
    // rescue wings: granted for the stage after the 9th game over, gone once it's cleared
    if(w.wingMode && !P.ground) drawAngelWings(g,w.t,dh);
    if(w.wingMode && P.invuln>0 && Math.floor(w.t*16)%2) g.globalAlpha=0.45;
    g.drawImage(sp,Math.round(-dw/2),Math.round(-dh),Math.round(dw),Math.round(dh));
    g.globalAlpha=1;
    if(P.glide){
      // the umbrella, held open over the head
      const tilt=(w.flags.wind||0)*0.25;
      g.save(); g.translate(2,-dh+6); g.rotate(tilt);
      line(g,'#3a3a44',2,[0,0,0,-30]);
      g.fillStyle='#4a7ad8'; g.beginPath(); g.moveTo(-26,-26); g.quadraticCurveTo(0,-54,26,-26);
      for(let i=0;i<4;i++){ const a=-26+i*13; g.quadraticCurveTo(a+19.5,-31,a+13,-26); }
      g.fill(); rect(g,'rgba(255,255,255,.18)',-18,-36,10,3); g.restore();
    }
    g.restore();
    if(ui&&ui.sleep){
      g.save(); g.fillStyle='#eef2ff'; g.shadowColor='rgba(0,0,0,.6)'; g.shadowBlur=4; g.font="italic 700 20px 'Cormorant Garamond',Georgia,serif";
      for(let i=0;i<3;i++){ const k=((performance.now()/1000)*0.5+i/3)%1; g.globalAlpha=Math.sin(k*Math.PI); g.fillText('z',P.x+10+k*16,P.y-dh-2-k*26); }
      g.restore();
    }
  },
  // The last door: it swings open and warm light floods the hallway.
  drawHomeLight(g,w,t,dt){
    const d=w.goal, x=d.x, y=d.y||G, dw=42, dh=82, top=y-dh;
    const open=Math.min(1,t/0.7), e=1-Math.pow(1-open,3);
    // light pouring out: soft rays that fade with distance, kept above the floor
    g.save();
    g.beginPath(); g.rect(x-2000,0,2000+dw,y); g.clip();
    g.globalCompositeOperation='lighter';
    const len=240+t*700, a=Math.min(1,t/0.6)*0.16, oy=y-dh*0.5;
    for(let i=0;i<5;i++){
      const ang=Math.PI+(-0.36+i*0.15)+Math.sin(w.t*0.7+i*1.7)*0.025, spread=0.06+0.025*(i%2);
      const gr=g.createRadialGradient(x,oy,0,x,oy,len);
      gr.addColorStop(0,`rgba(255,226,170,${a})`); gr.addColorStop(1,'rgba(255,210,150,0)');
      g.fillStyle=gr;
      g.beginPath(); g.moveTo(x,oy);
      g.lineTo(x+Math.cos(ang-spread)*len,oy+Math.sin(ang-spread)*len);
      g.lineTo(x+Math.cos(ang+spread)*len,oy+Math.sin(ang+spread)*len);
      g.closePath(); g.fill();
    }
    g.restore();
    glow(g,x,y-40,120+t*260,'rgba(255,225,170,A)',0.5*Math.min(1,t/0.4));
    // warm light spilling across the floor
    glow(g,x-40,y,160+t*240,'rgba(255,220,160,A)',0.35*Math.min(1,t/0.5));
    // the doorway, then the door swinging inward on its left hinge
    rect(g,'#fff4de',x-dw/2,top,dw,dh);
    const pw=dw*(1-e);
    if(pw>0.5){ rect(g,'#7a5e45',x-dw/2,top,pw,dh); rect(g,'rgba(0,0,0,.25)',x-dw/2+pw-2,top,2,dh); }
    // motes drifting out of the light
    if(t<2.6 && Math.random()<dt*40) this.part(x+(Math.random()-0.5)*30,y-Math.random()*70,-40-Math.random()*120,-20-Math.random()*60,'rgba(255,235,190,.9)',2+Math.random()*2,1.6,-30);
  },
  // Progress through the stage survives deaths; main.js clears it when a stage starts fresh.
  trailOf(w){
    if(!this.trail||this.trail.def!==w.def) this.trail={def:w.def,max:w.P.x,reveal:w.P.x,memA:[],memSeen:[]};
    return this.trail;
  },
  // darkness still ahead: thins a little as the cat gets closer to home
  duskAt(w,x){
    const d=w.def.dusk, k=clamp((x-d.x0)/(d.x1-d.x0),0,1);
    return d.from*(1-0.45*k*k*(3-2*k));
  },
  duskHoles(w){
    const out=[];
    for(let wx=230;wx<w.W-300;wx+=545) out.push([wx+56,150,120,0.55+0.4*this.flashA]);
    for(const e of w.ents){
      if(e.kind==='laser' && (e.on||e.charging)) out.push([e.x,250,110,0.8]);
      else if(e.kind==='electric' && e.h>8) out.push([e.x,G-e.h/2,120,0.9]);
      else if(e.kind==='lightning' && (e.st==='aim'||e.st==='strike') && e.target!==undefined) out.push([e.target,G-20,90,0.9]);
      else if(e.kind==='spike' && e.h>0) out.push([e.x+e.w/2,G-10,80,0.7]);
      else if(e.kind==='pendulum') out.push([e.bx(),e.by(),80,0.85]);
    }
    return out;
  },
  // Lines of the owner's voice written faintly along the wall; they surface as the cat passes.
  drawMemories(g,w,dt){
    const P=w.P;
    const tr=this.trailOf(w), M={a:tr.memA,seen:tr.memSeen};
    g.save(); g.textAlign='center'; g.textBaseline='middle';
    g.font="500 21px 'Shippori Mincho','Hiragino Mincho ProN','Yu Mincho',serif";
    w.def.memories.forEach((m,i)=>{
      const near=clamp(1-(Math.abs(P.x-m.x)-80)/260,0,1);
      if(near>0.6) M.seen[i]=true;
      // once read, a line stays behind as a faint trace; hidden while the death line is up
      let target=P.dead?0:Math.max(near,M.seen[i]?0.16:0);
      // at the door every remembered line glows once, then melts into the light
      if(w.def.final&&w.cleared&&M.seen[i]) target=Math.max(target,0.7*clamp(1.6-w.clearT,0,1));
      const cur=M.a[i]=(M.a[i]||0)+(target-(M.a[i]||0))*Math.min(1,dt*(P.dead?8:2.5));
      if(cur<0.02) return;
      const y=m.y||250, rise=(1-Math.min(1,cur*1.4))*8;
      glow(g,m.x,y,150,'rgba(150,165,255,A)',0.10*cur);
      g.shadowColor='rgba(140,150,255,.8)'; g.shadowBlur=12;
      g.fillStyle=`rgba(208,216,255,${0.9*cur})`;
      g.fillText(m.text,m.x,y+rise);
    });
    g.restore();
  },
  // The soft disc the darkness is cut with: full strength at the middle, 0.7 at 60% out, none at the
  // edge (the gradient each hole used to build for itself). Drawn with globalAlpha = the hole's strength.
  holeSprite(){
    if(this._holeSpr) return this._holeSpr;
    const S=128, c=document.createElement('canvas'); c.width=c.height=S;
    const x=c.getContext('2d'), gr=x.createRadialGradient(S/2,S/2,0,S/2,S/2,S/2);
    gr.addColorStop(0,'rgba(0,0,0,1)'); gr.addColorStop(0.6,'rgba(0,0,0,0.7)'); gr.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=gr; x.fillRect(0,0,S,S);
    return (this._holeSpr=c);
  },
  drawDark(w,v,cam,sx,sy,o){
    o=o||{};
    // The darkness is all soft edges, so it is painted at half the screen's CSS size (an eighth of the
    // pixels of a 2x phone screen, a sixteenth at 3x) and stretched over the screen: the same picture,
    // a fraction of the fill work, which is what weaker phones run out of.
    const c=this.darkCv, DS=0.5;
    const cw=Math.max(2,Math.ceil(this.W*DS)), ch=Math.max(2,Math.ceil(this.H*DS));
    if(c.width!==cw||c.height!==ch){ c.width=cw; c.height=ch; }
    const k=cw/this.W;
    const d=c.getContext('2d');
    d.setTransform(1,0,0,1,0,0);
    d.globalCompositeOperation='source-over';
    const A=o.alpha===undefined?0.965:o.alpha;
    if(o.clearTo===undefined){ d.fillStyle=`rgba(2,2,6,${A})`; d.fillRect(0,0,c.width,c.height); }
    else d.clearRect(0,0,c.width,c.height);
    d.setTransform(k,0,0,k,0,0);
    d.translate(sx,v.oy+sy); d.scale(v.scale,v.scale); d.translate(-cam,0);
    if(o.clearTo!==undefined){
      // clear behind (the way already walked), dark ahead, with a soft edge
      const gr=d.createLinearGradient(o.clearTo-260,0,o.clearTo+20,0);
      gr.addColorStop(0,'rgba(2,2,6,0)'); gr.addColorStop(1,`rgba(2,2,6,${A})`);
      d.fillStyle=gr; d.fillRect(cam-200,-400,v.viewW+400,WH+800);
    }
    d.globalCompositeOperation='destination-out';
    // holes off the screen are skipped (the motes are spread over the whole stage)
    const L=cam-sx/v.scale, Rr=L+this.W/v.scale;
    // every hole is the same soft disc (made once, see holeSprite) stamped at its size and strength:
    // a picture blit instead of building and filling a new gradient for each of the 30-odd holes a frame
    const spr=this.holeSprite();
    const hole=(x,y,r,a)=>{ if(x+r<L||x-r>Rr) return; d.globalAlpha=a; d.drawImage(spr,x-r,y-r,r*2,r*2); };
    const P=w.P;
    hole(P.x,P.y-24+(o.catDy||0),P.dead?90:170,1);
    for(const e of w.ents) if(e.kind==='light') hole(e.x,e.y,e.r,0.9);
    if(w.goal) hole(w.goal.x,G-40,150,0.95);
    for(const gh of this.ghosts) hole(gh.x,gh.y-16,50,0.5);
    const r=rng(3);
    if(o.motes!==false) for(let i=0;i<26;i++){ const x=r()*w.W, y=120+r()*260; hole(x+Math.sin(w.t+i)*12,y+Math.cos(w.t*0.7+i)*8,26,0.5); }
    for(const e of w.ents) if(e.kind==='fallblock' && (e.st==='wait'||e.st==='fall')) hole(e.x+e.w/2,G,60,0.6);
    if(o.holes) for(const h of o.holes) hole(h[0],h[1],h[2],h[3]);
    d.globalAlpha=1;
    const g=this.g; g.save(); g.setTransform(1,0,0,1,0,0); g.imageSmoothingEnabled=true; g.drawImage(c,0,0,cw,ch,0,0,cw/k*this.dpr,ch/k*this.dpr); g.restore();
  },
  // ?debug: solids, hazards, hurtbox and trigger lines, plus a small status readout.
  drawDebug(w,ui,steps){
    if(!this.xf) return;
    const g=this.g, {v,cam,sx,sy}=this.xf, P=w.P, CFG=E.CFG;
    g.save(); g.setTransform(this.dpr,0,0,this.dpr,0,0);
    g.translate(sx,v.oy+sy); g.scale(v.scale,v.scale); g.translate(-cam,0);
    g.lineWidth=1.5/v.scale*1.2;
    for(const s of w.S){
      g.setLineDash(s.hidden?[4,4]:[]);
      g.strokeStyle=s.kin?'rgba(80,255,220,.9)':'rgba(80,200,255,.7)';
      g.strokeRect(s.x,s.y,s.w,Math.min(s.h,WH+20-s.y));
    }
    for(const e of w.ents){ if(e.s&&e.s.hidden){ g.setLineDash([4,4]); g.strokeStyle='rgba(255,255,120,.9)'; g.strokeRect(e.s.x,e.s.y,e.s.w,e.s.h); } }
    g.setLineDash([]);
    for(const e of w.ents){
      const hs=e.hazards&&e.hazards(w); if(!hs) continue;
      for(const h of hs){ g.fillStyle='rgba(255,40,60,.28)'; g.strokeStyle='rgba(255,60,80,.95)';
        if(h.r!==undefined){ g.beginPath(); g.arc(h.x,h.y,h.r,0,Math.PI*2); g.fill(); g.stroke(); }
        else { g.fillRect(h.x,Math.max(-50,h.y),h.w,Math.min(h.h,700)); g.strokeRect(h.x,Math.max(-50,h.y),h.w,Math.min(h.h,700)); } }
    }
    g.setLineDash([6,6]); g.strokeStyle='rgba(255,90,255,.8)';
    for(const e of w.ents){ if(e.tx!==undefined&&e.st==='idle'){ g.beginPath(); g.moveTo(e.tx,40); g.lineTo(e.tx,G); g.stroke(); } }
    g.setLineDash([]);
    // body (green) and hurtbox (yellow)
    g.strokeStyle='rgba(120,255,120,.95)'; g.strokeRect(P.x-CFG.halfW,P.y-CFG.bodyH,CFG.halfW*2,CFG.bodyH);
    const f=P.facing>=0?1:-1, l=f>0?P.x-CFG.hurtHalfW:P.x-CFG.hurtHead, r=f>0?P.x+CFG.hurtHead:P.x+CFG.hurtHalfW;
    g.strokeStyle='rgba(255,230,60,.95)'; g.strokeRect(l,P.y-CFG.hurtTop,r-l,CFG.hurtTop-CFG.hurtBottom);
    if(w.goal){ g.strokeStyle=w.goal.locked?'rgba(255,80,80,.9)':'rgba(255,255,255,.8)'; g.strokeRect(w.goal.x-12,(w.goal.y||G)-60,24,60); }
    g.restore();
    // readout
    g.save(); g.setTransform(this.dpr,0,0,this.dpr,0,0);
    const now=performance.now(); this.fpsT=this.fpsT||[]; this.fpsT.push(now); while(this.fpsT[0]<now-1000) this.fpsT.shift();
    const lines=[`FPS ${this.fpsT.length}  steps/frame ${steps.length}  step ${steps[0]?(steps[0]*1000).toFixed(2):'-'}ms`,
      `x ${P.x.toFixed(1)} y ${P.y.toFixed(1)} vx ${P.vx.toFixed(0)} vy ${P.vy.toFixed(0)} ${P.ground?'ground:'+(P.ref&&(P.ref.kind||'solid')):'air'}${P.dead?' DEAD:'+P.cause:''}`,
      w.ents.map((e,i)=>i+':'+e.kind+'('+e.st+')').join(' ')];
    g.font='600 11px ui-monospace,monospace'; g.textBaseline='top';
    const wmax=Math.min(this.W-20,Math.max(...lines.map(t=>g.measureText(t).width))+12);
    g.fillStyle='rgba(0,0,0,.6)'; g.fillRect(8,58,wmax,lines.length*15+8);
    g.fillStyle='#bfffc8'; lines.forEach((t,i)=>g.fillText(t,14,62+i*15,this.W-30));
    g.restore();
  },
  // Canvas-space overlay text (death quote, clear)
  overlay(w,ui,now){
    const g=this.g; g.setTransform(this.dpr,0,0,this.dpr,0,0);
    const P=w.P;
    if(P.dead && ui.deathQuote){
      const a=Math.min(1,P.deadT*4)*0.6;
      g.fillStyle=`rgba(0,0,0,${a})`; g.fillRect(0,0,this.W,this.H);
      g.globalAlpha=Math.min(1,Math.max(0,(P.deadT-0.12)*5));
      g.fillStyle='#fff'; g.font='700 26px system-ui,-apple-system,sans-serif'; g.textAlign='center'; g.textBaseline='middle';
      g.fillText(ui.deathQuote,this.W/2,this.H/2);
      g.globalAlpha=1;
    }
    const homeT=(w.def.final&&w.cleared)?w.clearT:-1;
    if(homeT>=0 && this.xf){
      const {v,cam,sx,sy}=this.xf;
      const d=w.goal, px=sx+(d.x-cam)*v.scale, py=v.oy+sy+(G-40)*v.scale;
      const r=this.H*(0.3+homeT*0.9);
      const gr=g.createRadialGradient(px,py,0,px,py,r);
      const a=Math.min(1,homeT/1.2);
      gr.addColorStop(0,`rgba(255,246,226,${0.85*a})`); gr.addColorStop(0.45,`rgba(255,214,160,${0.35*a})`); gr.addColorStop(1,'rgba(255,200,140,0)');
      g.fillStyle=gr; g.fillRect(0,0,this.W,this.H);
      const white=clamp((homeT-1.5)/1.4,0,1);
      if(white>0){ g.fillStyle=`rgba(255,247,232,${white*white*(3-2*white)})`; g.fillRect(0,0,this.W,this.H); }
    }
    else if(w.cleared){
      const ms=w.clearT*1000;
      const t=Math.min(1,ms/650), pop=Math.min(1,ms/260), eased=1-Math.pow(1-pop,3);
      g.save();
      g.globalAlpha=0.18+0.42*t; g.fillStyle='#000'; g.fillRect(0,0,this.W,this.H);
      if(ms<520){ const rt=ms/520; g.globalAlpha=(1-rt)*0.7; g.strokeStyle='#fff'; g.lineWidth=3; g.beginPath(); g.arc(this.W/2,this.H/2-10,24+rt*105,0,TAU); g.stroke(); }
      g.translate(this.W/2,this.H/2-10); g.scale(0.72+0.28*eased,0.72+0.28*eased);
      g.globalAlpha=Math.min(1,ms/150); g.fillStyle='#fff'; g.textAlign='center'; g.textBaseline='middle';
      g.font='900 32px system-ui,-apple-system,sans-serif'; g.shadowColor='rgba(255,255,255,.35)'; g.shadowBlur=10;
      g.fillText('STAGE CLEAR',0,0);
      g.restore();
    }
  },

  // ---------------------------------------------------------------------------
  // Ending scene: the dark room, you, and Nine.
  // ---------------------------------------------------------------------------
  ending(st,dt){
    const g=this.g; g.setTransform(this.dpr,0,0,this.dpr,0,0);
    const scale=Math.min(this.W/VIEW_W,this.H/WH);
    const ox=(this.W-VIEW_W*scale)/2, oy=(this.H-WH*scale)/2;
    g.fillStyle='#000'; g.fillRect(0,0,this.W,this.H);
    g.save(); g.translate(ox,oy); g.scale(scale,scale);
    const L=st.light; // 0 dark .. 1 lights on
    const mix=(a,b)=>{ const pa=a.match(/\w\w/g).map(h=>parseInt(h,16)), pb=b.match(/\w\w/g).map(h=>parseInt(h,16)); return '#'+pa.map((v,i)=>Math.round(v+(pb[i]-v)*L).toString(16).padStart(2,'0')).join(''); };
    // room
    rect(g,mix('1a1b26','e8d2ae'),0,0,VIEW_W,G);
    rect(g,mix('141520','cdb58e'),0,G-14,VIEW_W,14);
    rect(g,mix('1d1c22','8a6e50'),0,G,VIEW_W,WH-G);
    // window with the night and rain (on the second lap: the sky turning to dawn)
    const wx=600, wy=90, SUN=st.dawn?st.sun:0;
    rect(g,mix('101118','7a6146'),wx-8,wy-8,236,176);
    rect(g,'#0c1226',wx,wy,220,160);
    if(SUN>0){
      const sk=g.createLinearGradient(0,wy,0,wy+160);
      sk.addColorStop(0,`rgba(90,110,190,${Math.min(1,SUN*1.6)})`); sk.addColorStop(0.55,`rgba(240,160,130,${SUN})`); sk.addColorStop(1,`rgba(255,220,170,${SUN})`);
      g.fillStyle=sk; g.fillRect(wx,wy,220,160);
    }
    const r=rng(4);
    for(let i=0;i<60;i++){ const x=wx+r()*220, y=wy+90+r()*70; g.globalAlpha=1-SUN*0.8; rect(g,r()<.3?'rgba(255,220,150,.8)':'rgba(255,190,120,.4)',x,y,2,3); }
    g.globalAlpha=1;
    if(SUN<0.6){ g.globalAlpha=1-SUN/0.6; circ(g,'#e8e8f0',wx+170,wy+36,12); g.globalAlpha=1; }
    if(SUN>0.3){
      const k=(SUN-0.3)/0.7, sy=wy+170-k*70;
      g.save(); g.beginPath(); g.rect(wx,wy,220,160); g.clip();
      glow(g,wx+80,sy,90,'rgba(255,200,130,A)',0.7*k); circ(g,'#fff1c8',wx+80,sy,16);
      g.restore();
    }
    g.strokeStyle=`rgba(170,190,230,${0.35*(1-st.rainStop)})`; g.lineWidth=1; g.beginPath();
    for(let i=0;i<40;i++){ const x=wx+((i*53+st.t*40)%220), y=wy+((i*37+st.t*400)%160); g.moveTo(x,y); g.lineTo(x-2,y+10); } g.stroke();
    rect(g,mix('101118','7a6146'),wx+106,wy,8,160); rect(g,mix('101118','7a6146'),wx,wy+76,220,8);
    // sunlight across the floor at dawn
    if(SUN>0.3){ g.fillStyle=`rgba(255,200,140,${0.16*(SUN-0.3)/0.7})`; g.beginPath(); g.moveTo(wx,wy+160); g.lineTo(wx+220,wy+160); g.lineTo(wx+120,G+120); g.lineTo(wx-320,G+120); g.fill(); }
    // moonlight on the floor
    g.fillStyle=`rgba(180,200,255,${0.08*(1-L)})`; g.beginPath(); g.moveTo(wx,wy+160); g.lineTo(wx+220,wy+160); g.lineTo(wx+300,G+120); g.lineTo(wx-120,G+120); g.fill();
    // bed
    rect(g,mix('20202c','b8c4d8'),640,G-80,330,60); rect(g,mix('191922','8a6e50'),630,G-90,12,90); rect(g,mix('262634','f2f0ea'),650,G-96,90,22);
    // photo frame on the wall: the person and the cat
    rect(g,mix('141520','6b5842'),200,130,70,54); rect(g,mix('2a2a36','efe4cc'),206,136,58,42);
    circ(g,mix('3a3a48','8a7760'),226,150,6); rect(g,mix('3a3a48','8a7760'),219,156,14,18); rect(g,'#111',242,166,14,8); circ(g,'#111',254,163,5);
    // door (left)
    const doorOpen=st.door;
    rect(g,mix('0c0c12','5a4432'),60,G-170,100,170);
    rect(g,`rgba(255,214,150,${0.9*doorOpen})`,64,G-166,92,166);
    g.fillStyle=mix('2a2a36','8a6448'); g.beginPath(); g.moveTo(64,G-166); g.lineTo(64+92*(1-doorOpen*0.8),G-166+10*doorOpen); g.lineTo(64+92*(1-doorOpen*0.8),G-10*doorOpen); g.lineTo(64,G); g.fill();
    if(doorOpen>0) { g.fillStyle=`rgba(255,214,150,${0.18*doorOpen})`; g.beginPath(); g.moveTo(156,G-166); g.lineTo(156,G); g.lineTo(520,G+80); g.lineTo(420,G-40); g.fill(); }
    // you: sitting on the floor against the bed, knees up, facing the door
    const px=575, py=G, head=st.lookUp;
    const sil=mix('07070b','3c3246');
    const limb=(x1,y1,x2,y2,wd)=>{ g.strokeStyle=sil; g.lineWidth=wd; g.lineCap='round'; g.beginPath(); g.moveTo(x1,y1); g.lineTo(x2,y2); g.stroke(); };
    const hip=[px+14,py-14], knee=[px-32,py-68], foot=[px-62,py-8];
    const sh=[px+6-head*2,py-92+head*-4];
    limb(hip[0],hip[1],sh[0],sh[1],36);          // torso
    limb(hip[0],hip[1],knee[0],knee[1],26);      // thigh
    limb(knee[0],knee[1],foot[0],foot[1],19);    // shin
    limb(foot[0],foot[1],foot[0]-14,foot[1]+2,10);
    // head rests on the knees, then lifts toward the cat
    const hx=px-18+head*10-(1-head)*8, hy=py-90-head*34;
    const HAIR=root.NEKO_HAIR;
    if(HAIR){
      // the same wolf cut as on the title: facing Nine (left); at dawn, turning to the window
      const tv=-Math.cos(Math.PI*(st.turn||0)), dir=Math.sign(tv||1)*Math.max(0.3,Math.abs(tv)), k=0.5;
      g.save(); g.translate(hx,hy); g.rotate(-0.5*(1-head)+0.12*(st.turn||0)); g.scale(k*dir,k); g.translate(-14,135);
      g.fillStyle=sil; g.beginPath(); HAIR.path(g,Math.sin(st.t*0.8)*1.2); g.fill();
      g.restore();
    }else{
      circ(g,sil,hx,hy,19);
      g.fillStyle=mix('050508','2a2230'); g.beginPath(); g.ellipse(hx+6,hy-6,20,15,0.5,Math.PI*0.9,Math.PI*2.1); g.fill();
    }
    limb(sh[0],sh[1]+6,knee[0]+6,knee[1]+8,12);  // arm around the knees
    g.lineCap='butt';
    // the cat
    const im=this.imgs;
    const sp=st.catWalking?im.walk[Math.floor(st.t*10)%4]:(st.t%4>3.85?im.sitBlink:im.sit);
    if(sp){ const SC=2.6, dw=sp.width*SC, dh=sp.height*SC;
      g.save(); g.imageSmoothingEnabled=false; g.translate(Math.round(st.catX),G); g.drawImage(sp,-dw/2,-dh,dw,dh); g.restore(); }
    // warm light spreading
    if(L>0){ glow(g,500,G-60,520,'rgba(255,200,130,A)',0.3*L); }
    // soft lamp
    rect(g,mix('141520','6d5d48'),900,G-150,8,70); g.fillStyle=mix('222230','f3d9a0'); g.beginPath(); g.moveTo(880,G-150); g.lineTo(928,G-150); g.lineTo(918,G-178); g.lineTo(890,G-178); g.fill();
    if(L>0) glow(g,904,G-160,120,'rgba(255,220,150,A)',0.5*L);
    g.restore();
    // letterbox fade
    if(st.fade>0){ g.fillStyle=`rgba(0,0,0,${st.fade})`; g.fillRect(0,0,this.W,this.H); }
    if(st.white>0){ g.fillStyle=`rgba(255,247,232,${st.white})`; g.fillRect(0,0,this.W,this.H); }
  }
};

root.NEKO_RENDER=R;
})(window);
