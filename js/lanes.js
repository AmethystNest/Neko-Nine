// nekoNine - stage 1 in two lanes (a prototype, preview build with ?lanes only).
// The hallway gets a front lane and a back lane along the wall. The physics is the usual engine (a
// solid with a lane only touches the cat in that lane); this file only draws it. Nine, the box, the
// robot vacuum and the door are pixel sprites baked from Ink Studio models (tools/ink, js/ink-hall.js).
// With three.js the lanes are real depth: each stretch of floor is a block, and the sprites stand at
// their lane's depth. Without it (?2d, or no WebGL) the back lane is drawn a little higher.
(function(){
'use strict';
const E=window.NEKO_ENGINE, G=E.G, WH=E.WH, clamp=E.clamp;
const ART=window.NEKO_INK_HALL;
const TAU=Math.PI*2;
// 3D: the wall, the line between the lanes, the front edge; the two lanes' centres
const ZW=-130, ZM=-45, ZF=40, LZ=[(ZM+ZF)/2,(ZW+ZM)/2];
const PADW=260, FOV=30, TAN=Math.tan(FOV*Math.PI/360);
// 2D: where each lane's floor is drawn (the cat's feet), and the top of the floor
const Y2=[G-10,G-38], TOP2=G-50, MID2=G-24;
const laneZ=t=>LZ[0]+(LZ[1]-LZ[0])*t;
const dy2=t=>Y2[0]-G+(Y2[1]-Y2[0])*t;
function mkcv(w,h){ const c=document.createElement('canvas'); c.width=Math.max(1,Math.ceil(w)); c.height=Math.max(1,Math.ceil(h)); return c; }
function hsh(i){ const x=Math.sin(i*127.1+311.7)*43758.5453; return x-Math.floor(x); }
const IS_TOUCH=()=>document.body.classList.contains('touch');

const L={
  ready:false,
  load(){
    if(this.loading) return this.loading;
    return this.loading=new Promise((ok,no)=>{
      if(!ART) return no(new Error('no hallway art'));
      const im=new Image();
      im.onload=()=>{ try{
        this.sheet=im;
        const c=n=>this.cut('cat_'+n);
        const f={idle:c('idle'),idleBlink:c('idleBlink'),walk:[c('walk0'),c('walk1'),c('walk2'),c('walk3')],
          jump:{rise:c('rise'),apex:c('apex'),fall:c('fall'),land:c('land')},sit:c('sit'),sitBlink:c('sitBlink')};
        f.icon=f.idle.toDataURL(); f.design='maru'; f.ink=true;
        this.cat=f;
        this.spr={box:this.cut('box'),robo:this.cut('robo'),roboLit:this.cut('robo_lit'),door:this.cut('door')};
        this.ready=true; ok(this);
      }catch(e){ no(e); } };
      im.onerror=()=>no(new Error('hallway art did not decode'));
      im.src=ART.png;
    });
  },
  cut(name){
    const r=ART.rects[name], cv=mkcv(r[2],r[3]);
    const g=cv.getContext('2d'); g.imageSmoothingEnabled=false; g.drawImage(this.sheet,r[0],r[1],r[2],r[3],0,0,r[2],r[3]);
    return cv;
  },
  // a sprite at two game pixels per sprite pixel, bottom centre at (x, y)
  put(g,cv,x,y,flip){
    const w=cv.width*2, h=cv.height*2;
    g.save(); g.imageSmoothingEnabled=false; g.translate(Math.round(x),Math.round(y)); if(flip) g.scale(-1,1);
    g.drawImage(cv,-Math.round(w/2),-h,w,h); g.restore();
  },
  // a line of help at the top of the screen, only while it is needed
  help(w){
    const P=w.P, pit=this.things(w).pit;
    // a fall into the gap that runs from you: from then on a line tells how to beat it
    if(P.dead&&pit&&this.fellIn!==w&&P.x>pit.x-30&&P.x<pit.x+pit.w+30){ this.fellIn=w; this.pitFalls=(this.pitFalls||0)+1; }
    if(P.dead||w.cleared) return '';
    if(this.pitFalls&&pit&&P.x>pit.x-420&&P.x<pit.x) return '橋は逃げる　穴のすぐ手前か空中で乗り換えよう';
    if(P.lane||P.laneT>0.01) this.used=true;
    if(!this.used) return IS_TOUCH()?'「奥へ」ボタンで　奥と手前を行き来できる':'S か ↓ キーで　奥と手前を行き来できる';
    if(w.goal&&w.goal.lane===1&&P.lane===0&&P.x>w.goal.x-90) return 'ドアは奥の壁ぎわ';
    return '';
  },
  drawHelp(R,w){
    const t=this.help(w); if(!t) return;
    const g=R.g;
    g.save(); g.setTransform(R.dpr,0,0,R.dpr,0,0);
    g.font="700 15px 'Zen Maru Gothic','Hiragino Maru Gothic ProN',sans-serif"; g.textAlign='center'; g.textBaseline='middle';
    const tw=g.measureText(t).width+28, x=R.W/2, y=Math.max(40,R.H*0.13);
    g.fillStyle='rgba(12,12,20,.55)'; g.beginPath(); if(g.roundRect) g.roundRect(x-tw/2,y-16,tw,32,16); else g.rect(x-tw/2,y-16,tw,32); g.fill();
    g.fillStyle='rgba(245,240,230,.95)'; g.fillText(t,x,y+1);
    g.restore();
  },
  // the things in the lanes, for both views
  things(w){
    const out={box:[],robo:null,pit:null,trap:null};
    for(const e of w.ents){
      if(e.kind==='block'&&e.style==='box') out.box.push(e);
      else if(e.kind==='robo') out.robo=e;
      else if(e.kind==='lanepit') out.pit=e;
      else if(e.kind==='trapdoor') out.trap=e;
    }
    return out;
  },
  camera(R,w,ui,dt){
    const v=R.view(w), P=w.P;
    const maxCam=Math.max(0,w.W-v.viewW);
    const camT=w.W<=v.viewW?-(v.viewW-w.W)/2:clamp(P.x-v.viewW*0.42,0,maxCam);
    if(ui.snapCam){ R.cam=camT; ui.snapCam=false; }
    else R.cam+=(camT-R.cam)*Math.min(1,dt*6);
    R.shakeA=Math.max(0,R.shakeA-dt*30);
    const sx=(Math.random()-0.5)*R.shakeA, sy=(Math.random()-0.5)*R.shakeA;
    R.xf={v,cam:R.cam,sx,sy};
    return R.xf;
  },
  finish(R,ui,dt){
    const out=R.g;
    out.setTransform(R.dpr,0,0,R.dpr,0,0);
    R.flashA=Math.max(0,R.flashA-dt*3.2);
    if(R.flashA>0){ out.fillStyle=`rgba(220,230,255,${R.flashA*0.55})`; out.fillRect(0,0,R.W,R.H); }
    const vg=out.createRadialGradient(R.W/2,R.H/2,R.H*0.35,R.W/2,R.H/2,R.H*0.95);
    vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.35)');
    out.fillStyle=vg; out.fillRect(0,0,R.W,R.H);
    if(ui.lastLife){ const a=0.12+0.1*Math.sin(performance.now()/260); out.fillStyle=`rgba(160,0,20,${a})`; out.fillRect(0,0,R.W,6); out.fillRect(0,R.H-6,R.W,6); out.fillRect(0,0,6,R.H); out.fillRect(R.W-6,0,6,R.H); }
  },
  // wooden floorboards seen from above, x0..x0+w, depth d (rows run along the hall)
  boards(g,x0,w,d,seed){
    g.fillStyle='#7e5f42'; g.fillRect(0,0,w,d);
    const rowH=d/4;
    for(let r=0;r<4;r++){
      const y=r*rowH, off=hsh(r+seed)*120;
      g.fillStyle=r%2?'#866548':'#7a5b3e'; g.fillRect(0,y,w,rowH-1);
      g.fillStyle='rgba(40,26,16,.35)'; g.fillRect(0,y+rowH-1,w,1);
      for(let x=-((x0+off)%140);x<w;x+=140){ g.fillRect(x,y,1,rowH-1); }
      g.fillStyle='rgba(255,230,190,.06)'; g.fillRect(0,y,w,1);
    }
  },

  // -------------------------------------------------------------------------------- the 2D view
  frame2d(R,w,ui,dt){
    const g=R.g, T=R.TH[w.def.theme], P=w.P, th=this.things(w);
    const {v,cam,sx,sy}=this.camera(R,w,ui,dt);
    // the wall, drawn once
    const key=w.W+'|'+R.W+'x'+R.H+'|'+R.dpr;
    if(this.wallKey!==key){
      this.wallKey=key;
      const s=v.scale*R.dpr, c=this.wall2||(this.wall2=mkcv(1,1));
      c.width=Math.ceil(w.W*s); c.height=Math.ceil(WH*s);
      const wg=c.getContext('2d'); wg.setTransform(s,0,0,s,0,0);
      wg.fillStyle=T.pit; wg.fillRect(0,0,w.W,WH);
      wg.save(); wg.translate(0,TOP2-G); T.bg(wg,w.W); wg.restore();
      const pg=wg.createLinearGradient(0,TOP2,0,WH); pg.addColorStop(0,'#000'); pg.addColorStop(1,T.pit);
      wg.fillStyle=pg; wg.fillRect(0,TOP2,w.W,WH-TOP2);
    }
    g.setTransform(R.dpr,0,0,R.dpr,0,0);
    g.fillStyle=T.edge; g.fillRect(0,0,R.W,R.H);
    g.save(); g.setTransform(R.dpr,0,0,R.dpr,0,0); g.translate(sx,v.oy+sy);
    g.drawImage(this.wall2,Math.round(-cam*v.scale*R.dpr)/R.dpr,0,this.wall2.width/R.dpr,this.wall2.height/R.dpr);
    g.restore();
    g.save(); g.translate(sx,v.oy+sy); g.scale(v.scale,v.scale); g.translate(-cam,0);
    g.beginPath(); g.rect(0,-200,w.W,WH+400); g.clip();
    g.imageSmoothingEnabled=false;
    const pit=th.pit, pk=pit?pit.plank():null;
    const floors=lane=>w.S.filter(s=>s.kind==='floor'&&s.lane===lane&&s.on!==false&&!(pit&&s.owner===pit));
    // the back half of the floor
    for(const s of floors(1)){ g.save(); g.translate(s.x,TOP2); this.boards2(g,s.x,s.w,MID2-TOP2,3); g.restore(); }
    const plank=()=>{ const sh=pk.shake?Math.sin(w.t*60)*2:0, y=TOP2+(MID2-TOP2)*(1-pk.laneT);
      g.save(); g.translate(pit.x+sh,y); g.fillStyle='#a07a52'; g.fillRect(0,0,pit.w,MID2-TOP2); g.fillStyle='rgba(60,40,24,.5)'; for(let x=40;x<pit.w;x+=80) g.fillRect(x,0,1,MID2-TOP2);
      g.fillStyle='#5a4028'; g.fillRect(0,MID2-TOP2,pit.w,4); g.restore(); };
    if(pk&&pk.laneT>=0.5) plank();
    // the door, the box, and whatever stands in the back lane
    if(w.goal) this.put(g,this.spr.door,w.goal.x,TOP2+2);
    for(const e of th.box){ const s=e.solids[0]; this.put(g,this.spr.box,s.x+s.w/2,s.y+s.h+dy2(1)); }
    const robo=th.robo, rt=robo?robo.laneT():0;
    const drawRobo=()=>{ if(!robo||!robo.on&&robo.x===robo.x0&&false) return; this.put(g,(w.t%0.8)<0.4?this.spr.roboLit:this.spr.robo,robo.x,G+dy2(rt),robo.dir<0); };
    const catLane=P.laneT;
    const drawCat=()=>{ g.save(); g.translate(0,dy2(catLane)); R.drawCat(g,w,ui); g.restore(); };
    if(robo&&rt>=0.5) drawRobo();
    if(catLane>=0.5) drawCat();
    // the front half of the floor, and its edge going down
    for(const s of floors(0)){
      g.save(); g.translate(s.x,MID2); this.boards2(g,s.x,s.w,G-MID2,7); g.restore();
      g.fillStyle='rgba(30,18,10,.45)'; g.fillRect(s.x,MID2,s.w,2);
      T.floor(g,s.x,G,s.w,WH+60-G);
    }
    if(pk&&pk.laneT<0.5) plank();
    if(robo&&rt<0.5) drawRobo();
    if(ui.cp) R.drawCheckpoint(g,{x:ui.cp.x,y:Y2[0],reached:ui.cp.reached},w.t,R.whiteOf(R.imgs.sit));
    this.hints(R,g,w,ui,th,true);
    if(catLane<0.5) drawCat();
    g.save(); g.translate(0,dy2(catLane)); R.drawGhosts(g,w,dt); g.restore();
    g.save(); g.translate(0,dy2(0)); R.drawParts(g,dt); g.restore();
    g.restore();
    this.finish(R,ui,dt);
    this.drawHelp(R,w);
    return true;
  },
  boards2(g,x0,w,d,seed){
    g.fillStyle=seed===3?'#6c5038':'#866548'; g.fillRect(0,0,w,d);
    g.fillStyle='rgba(40,26,16,.3)'; g.fillRect(0,Math.round(d/2),w,1);
    for(let x=-((x0+seed*37)%140);x<w;x+=140) g.fillRect(x,0,1,d);
    g.fillStyle='rgba(255,230,190,.08)'; g.fillRect(0,0,w,1);
  },
  hints(R,g,w,ui,th,flat){
    if(!(ui.known&&ui.known.size)) return;
    for(const e of w.ents){
      if(!ui.known.has(e.idx)||!e.hintRect) continue;
      const r=e.hintRect(w); if(!r) continue;
      let lt=0;
      if(e.kind==='robo') lt=e.laneT(); else if(e.kind==='lanepit') lt=e.gl; else if(e.lane!==undefined) lt=e.lane;
      R.drawHint(g,flat?{x:r.x,y:r.y+dy2(lt),w:r.w,h:r.h}:r,w.t);
    }
  },

  // -------------------------------------------------------------------------------- the 3D view
  init3d(R){
    try{
      const T3=this.T3=window.THREE;
      if(!T3||!T3.WebGLRenderer) return false;
      this.R=R;
      const hook=window.__NEKO_GL&&window.__NEKO_GL();
      const opts={antialias:false,alpha:false,powerPreference:'low-power',stencil:false};
      if(hook){ opts.canvas=hook.canvas; opts.context=hook.gl; } else opts.canvas=document.createElement('canvas');
      this.r=new T3.WebGLRenderer(opts); this.r.setPixelRatio(1);
      this.blit=hook&&hook.blit?hook.blit:null;
      const cv=this.r.domElement;
      if(cv&&cv.addEventListener) cv.addEventListener('webglcontextlost',e=>{ e.preventDefault&&e.preventDefault(); this.failed=true; });
      this.cam=new this.T3.PerspectiveCamera(FOV,16/9,40,6000);
      this.size=[0,0];
      this.ok3d=true;
      return true;
    }catch(err){ console.warn('3D view unavailable',err); this.failed=true; return false; }
  },
  tex(c,near){
    const T3=this.T3, t=new T3.CanvasTexture(c);
    t.colorSpace=T3.SRGBColorSpace; t.generateMipmaps=false;
    t.magFilter=near===false?T3.LinearFilter:T3.NearestFilter; t.minFilter=T3.LinearFilter;
    t.wrapS=t.wrapT=T3.ClampToEdgeWrapping;
    return this.keep(t);
  },
  keep(x){ this.disp.push(x); return x; },
  mat(o){ return this.keep(new this.T3.MeshBasicMaterial(o)); },
  col(c){ return this.mat({color:new this.T3.Color(c)}); },
  // a block of floor: boards on top, the hallway's floor painter on the front
  block(x,w,lane,T,thin){
    const T3=this.T3, h=thin||WH+420-G, d=ZF-ZM;
    const top=mkcv(w,d), tg=top.getContext('2d'); this.boards(tg,x,w,d,lane*5+3);
    const sh=tg.createLinearGradient(0,0,0,22); sh.addColorStop(0,'rgba(0,0,0,'+(lane?0.4:0.18)+')'); sh.addColorStop(1,'rgba(0,0,0,0)'); tg.fillStyle=sh; tg.fillRect(0,0,w,22);
    const fr=mkcv(w,h), fg=fr.getContext('2d');
    if(thin){ fg.fillStyle='#6a4a30'; fg.fillRect(0,0,w,h); fg.fillStyle='rgba(255,230,190,.18)'; fg.fillRect(0,0,w,2); fg.fillStyle='rgba(0,0,0,.35)'; fg.fillRect(0,h-3,w,3); }
    else { fg.translate(-x,-G); T.floor(fg,x,G,w,h); }
    if(lane){ fg.setTransform(1,0,0,1,0,0); fg.fillStyle='rgba(0,0,0,.25)'; fg.fillRect(0,0,w,h); }
    const side=this.endMat;
    const m=new T3.Mesh(this.keep(new T3.BoxGeometry(w,h,d)),[side,side,this.mat({map:this.tex(top)}),side,this.mat({map:this.tex(fr)}),this.darkMat]);
    m.position.set(x+w/2,-(G+h/2),lane?(ZW+ZM)/2:(ZM+ZF)/2);
    return m;
  },
  // a flat sprite standing at a depth: pixel art with a hard edge, so it can write depth
  bill(cv,o={}){
    const T3=this.T3;
    const m=new T3.Mesh(this.unitPlane,this.mat({map:this.tex(cv),transparent:true,alphaTest:o.soft?0.01:0.5,depthWrite:!o.soft}));
    m.scale.set(cv.width*2,cv.height*2,1);
    m.renderOrder=o.order||8;
    this.scene.add(m);
    return m;
  },
  at(m,x,y,z,flip){ const w=Math.abs(m.scale.x); m.scale.x=flip?-w:w; m.position.set(x,-(y-m.scale.y/2),z); },
  build(w){
    const key=w.def.name+'|'+w.W;
    if(key===this.key) return;
    this.dispose();
    this.key=key;
    const T3=this.T3, R=this.R, T=R.TH[w.def.theme], W=w.W;
    const S=this.scene=new T3.Scene();
    this.r.setClearColor(new T3.Color('#050407'),1);
    this.unitPlane=this.keep(new T3.PlaneGeometry(1,1));
    // the wall, with the ceiling above it
    {
      const ww=W+PADW*2, y0=-360, y1=G;
      const c=mkcv(ww,y1-y0), g=c.getContext('2d');
      g.translate(PADW,-y0);
      g.fillStyle='#bfae8a'; g.fillRect(-PADW,y0,ww,-y0);
      T.bg(g,W+PADW);
      g.save(); g.setTransform(-1,0,0,1,PADW,0); g.drawImage(c,PADW,0,PADW,y1-y0,0,0,PADW,y1-y0); g.restore();
      const m=new T3.Mesh(this.keep(new T3.PlaneGeometry(ww,y1-y0)),this.mat({map:this.tex(c)}));
      m.position.set(-PADW+ww/2,-(y0+y1)/2,ZW);
      S.add(m);
      // a dark floor far below, so a gap reads as deep
      const pit=new T3.Mesh(this.unitPlane,this.col('#020103')); pit.rotation.x=-Math.PI/2; pit.scale.set(ww,ZF-ZW-2,1); pit.position.set(-PADW+ww/2,-(WH+60),(ZW+ZF)/2); S.add(pit);
    }
    const endC=mkcv(4,128), eg=endC.getContext('2d'); const gr=eg.createLinearGradient(0,0,0,128); gr.addColorStop(0,'#5a4a3a'); gr.addColorStop(0.3,'#241c16'); gr.addColorStop(1,'#050403'); eg.fillStyle=gr; eg.fillRect(0,0,4,128);
    this.endMat=this.mat({map:this.tex(endC,false)}); this.darkMat=this.col('#070508');
    // the floors that never move
    for(const f of w.statics){
      if(f.kind!=='floor') continue;
      const x=f.x<=0?f.x-PADW:f.x, x1=f.x+f.w>=W?f.x+f.w+PADW:f.x+f.w;
      S.add(this.block(x,x1-x,f.lane||0,T));
    }
    // the floors that do: the trapdoor's stretch, the plank over the gap
    this.dyn=[];
    const th=this.things(w);
    if(th.trap){
      const e=th.trap, m=this.block(e.x,e.w,e.lane||0,T); S.add(m);
      const z=m.position.z;
      this.dyn.push((w,th)=>{ const e=th.trap; if(!e){ m.visible=false; return; } const s=e.s; m.visible=s.on!==false&&s.w>0.5; if(!m.visible) return; m.scale.x=s.w/e.w; m.position.set(s.x+s.w/2,m.position.y,z); });
    }
    if(th.pit){
      const e=th.pit, m=this.block(e.x,e.w,0,T,16);
      // the plank is lighter than the floor around it, so it reads as a loose board
      m.material[2]=this.mat({map:this.tex((()=>{ const c=mkcv(e.w,ZF-ZM), g=c.getContext('2d'); g.fillStyle='#a5805a'; g.fillRect(0,0,e.w,ZF-ZM); g.fillStyle='rgba(60,40,24,.45)'; for(let y=0;y<ZF-ZM;y+=ZF-ZM>>2) g.fillRect(0,y,e.w,1); for(let x=60;x<e.w;x+=100) g.fillRect(x,0,1,ZF-ZM); return c; })())});
      S.add(m);
      this.dyn.push((w,th)=>{ const e=th.pit; if(!e) return; const p=e.plank(), sh=p.shake?Math.sin(w.t*60)*2.5:0; m.position.set(e.x+e.w/2+sh,m.position.y,laneZ(p.laneT)); });
    }
    // sprites at their depth
    this.sprites=[];
    if(w.goal){ const m=this.bill(this.spr.door); this.at(m,w.goal.x,G,ZW+4); }
    for(const e of th.box){ const s=e.solids[0], m=this.bill(this.spr.box); this.at(m,s.x+s.w/2,s.y+s.h+2,laneZ(e.lane||0)); }
    if(th.robo){
      const e=th.robo, a=this.bill(this.spr.robo), b=this.bill(this.spr.roboLit);
      this.dyn.push((w,th)=>{ const e=th.robo; if(!e) return; const lit=(w.t%0.8)<0.4; a.visible=!lit; b.visible=lit; const z=laneZ(e.laneT()); this.at(a,e.x,G+1,z,e.dir<0); this.at(b,e.x,G+1,z,e.dir<0); });
    }
    // a soft shadow under Nine
    const sc=mkcv(64,64), sg=sc.getContext('2d'), rg=sg.createRadialGradient(32,32,0,32,32,32); rg.addColorStop(0,'rgba(0,0,0,1)'); rg.addColorStop(0.5,'rgba(0,0,0,.45)'); rg.addColorStop(1,'rgba(0,0,0,0)'); sg.fillStyle=rg; sg.fillRect(0,0,64,64);
    this.shadow=new T3.Mesh(this.unitPlane,this.mat({map:this.tex(sc,false),transparent:true,opacity:0.5,depthWrite:false}));
    this.shadow.rotation.x=-Math.PI/2; this.shadow.renderOrder=6; S.add(this.shadow);
    // Nine, drawn by the usual 2D code into a small canvas that stands at Nine's depth
    this.cc=mkcv(4,4); this.cg=this.cc.getContext('2d'); this.ctex=this.tex(this.cc);
    this.catM=new T3.Mesh(this.unitPlane,this.mat({map:this.ctex,transparent:true,depthWrite:false,alphaTest:0.01}));
    this.catM.renderOrder=12; S.add(this.catM);
    // sparks, hints and the checkpoint lantern, on a sheet in the front lane
    this.fc=mkcv(4,4); this.fg=this.fc.getContext('2d'); this.ftex=this.tex(this.fc);
    this.fxM=new T3.Mesh(this.unitPlane,this.mat({map:this.ftex,transparent:true,depthWrite:false,alphaTest:0.004}));
    this.fxM.renderOrder=14; S.add(this.fxM);
  },
  dispose(){
    if(this.disp) for(const d of this.disp){ try{ d.dispose&&d.dispose(); }catch(_){} }
    this.disp=[]; this.scene=null; this.key='';
  },
  canvasFor(cv,g,tx,w,h){
    if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; return true; }
    return false;
  },
  frame3d(R,w,ui,dt){
    if(this.failed) return false;
    try{ this.draw3d(R,w,ui,dt); return true; }
    catch(err){ console.warn('3D view stopped',err); this.failed=true; return false; }
  },
  draw3d(R,w,ui,dt){
    const T3=this.T3, P=w.P;
    this.build(w);
    const {v,cam,sx,sy}=this.camera(R,w,ui,dt);
    const Wi=Math.max(2,Math.round(R.W)), Hi=Math.max(2,Math.round(R.H));
    if(this.size[0]!==Wi||this.size[1]!==Hi){ this.size=[Wi,Hi]; this.r.setSize(Wi,Hi,false); }
    const C=this.cam, hv=R.H/v.scale, D=hv/2/TAN, cx=cam+v.viewW/2, yc=WH/2;
    C.aspect=Wi/Hi; C.fov=FOV;
    C.position.set(cx+sx/v.scale,-yc+D*0.36+sy/v.scale,D);
    C.lookAt(cx,-(yc+64),0);
    C.updateProjectionMatrix();
    // the scene is built once per stage, but every death brings a new world (traps back in place),
    // so the moving parts always follow the entities of the world being drawn now
    const th=this.things(w);
    for(const f of this.dyn) f(w,th);
    // Nine
    {
      const k=2, bw=170, bh=260, x0=Math.round(P.x-bw/2), y0=Math.round(Math.min(P.y,WH+20)+50-bh);
      if(this.canvasFor(this.cc,null,null,bw*k,bh*k)){ this.ctex.dispose(); this.ctex=this.tex(this.cc); this.catM.material.map=this.ctex; this.catM.material.needsUpdate=true; }
      const g=this.cg; g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,this.cc.width,this.cc.height);
      g.setTransform(k,0,0,k,-x0*k,-y0*k); g.imageSmoothingEnabled=false;
      R.drawCat(g,w,ui);
      this.ctex.needsUpdate=true;
      this.catM.scale.set(bw,bh,1); this.catM.position.set(x0+bw/2,-(y0+bh/2),laneZ(P.laneT));
    }
    // its shadow on the floor under it
    {
      let fy=null;
      if(P.ground) fy=P.y;
      else for(const s of w.SP) if(s.kind==='floor'&&s.on!==false&&P.x>=s.x&&P.x<=s.x+s.w&&s.y>=P.y-2) fy=fy===null?s.y:Math.min(fy,s.y);
      const show=!P.dead&&fy!==null&&fy-P.y<220;
      this.shadow.visible=show;
      if(show){ const a=1-clamp((fy-P.y)/220,0,1); this.shadow.scale.set(34*(0.6+0.4*a),22*(0.6+0.4*a),1); this.shadow.position.set(P.x,-fy+0.8,laneZ(P.laneT)); this.shadow.material.opacity=0.45*a; }
    }
    // sparks, hints, the checkpoint
    {
      const k=clamp(Math.ceil(v.scale*4)/4,1,2);
      const x0=Math.floor(cam-160), y0=-120, pw=Math.ceil(v.viewW+320), ph=WH+40-y0;
      if(this.canvasFor(this.fc,null,null,Math.ceil(pw*k),Math.ceil(ph*k))){ this.ftex.dispose(); this.ftex=this.tex(this.fc); this.fxM.material.map=this.ftex; this.fxM.material.needsUpdate=true; }
      const g=this.fg; g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,this.fc.width,this.fc.height);
      g.setTransform(k,0,0,k,-x0*k,-y0*k); g.imageSmoothingEnabled=false;
      if(ui.cp) R.drawCheckpoint(g,ui.cp,w.t,R.whiteOf(R.imgs.sit));
      this.hints(R,g,w,ui,null,false);
      R.drawGhosts(g,w,dt);
      R.drawParts(g,dt);
      this.ftex.needsUpdate=true;
      this.fxM.scale.set(pw,ph,1); this.fxM.position.set(x0+pw/2,-(y0+ph/2),LZ[0]+2);
    }
    this.r.render(this.scene,C);
    const out=R.g;
    out.setTransform(1,0,0,1,0,0); out.imageSmoothingEnabled=false;
    if(this.blit) this.blit(out,R.cv.width,R.cv.height);
    else out.drawImage(this.r.domElement,0,0,R.cv.width,R.cv.height);
    this.finish(R,ui,dt);
    this.drawHelp(R,w);
  }
};
window.NEKO_LANES=L;
})();
