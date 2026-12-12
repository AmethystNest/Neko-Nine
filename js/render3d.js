// nekoNine - the depth view for the prequel's rainy alley (a prototype).
// The game itself does not change: the same world, physics and collisions run underneath. This only
// draws the stage with real depth. The road and the ditches become solid blocks with a top you can see,
// the alley wall stands behind them, the sky and far roofs slide by more slowly, and the rain falls
// through the space in front of you and behind you. Everything that moves (the kitten, the cars' spray,
// the water pouring off the gutters, the lanterns) is drawn by the usual 2D code onto a sheet that
// stands where the kitten walks; boxes and pots get sides and tops behind that sheet.
// Loaded only on demand, after js/vendor/three.min.js; main.js falls back to 2D if anything fails.
(function(){
'use strict';
const E=window.NEKO_ENGINE, G=E.G, WH=E.WH, clamp=E.clamp;
const FOV=30, TAN=Math.tan(FOV*Math.PI/360);
const ZW=-130, ZB=-130, ZF=40, ZFAR=-900;  // the wall, the back and front of the road, the far sky
const CUT=140;                              // sky above this line is far away; the wall starts here
const PADW=260;                             // the wall goes on a little past each end of the stage
let T3;                                     // THREE, once loaded

function mkcv(w,h){ const c=document.createElement('canvas'); c.width=Math.max(1,Math.ceil(w)); c.height=Math.max(1,Math.ceil(h)); return c; }
function tex(c,near){
  const t=new T3.CanvasTexture(c);
  t.colorSpace=T3.SRGBColorSpace; t.generateMipmaps=false;
  t.magFilter=near===false?T3.LinearFilter:T3.NearestFilter; t.minFilter=T3.LinearFilter;
  t.wrapS=t.wrapT=T3.ClampToEdgeWrapping;
  return t;
}
const basic=o=>new T3.MeshBasicMaterial(o);
function col(c){ return basic({color:new T3.Color(c)}); }
// a box face list in three's order: +x, -x, +y (top), -y, +z (front), -z
function faces(side,top,front,back){ return [side,side,top,back||side,front||side,back||side]; }
function hsh(i){ const x=Math.sin(i*127.1+311.7)*43758.5453; return x-Math.floor(x); }

const R3={
  ok:false, failed:false, key:'',
  // this prototype only knows the rainy alley
  wants(w){ return !!(w && w.def && w.def.theme==='alleyEve'); },
  init(R){
    try{
      T3=window.THREE;
      if(!T3||!T3.WebGLRenderer) return false;
      this.R=R;
      const hook=window.__NEKO_GL&&window.__NEKO_GL();
      const opts={antialias:false,alpha:false,powerPreference:'low-power',stencil:false};
      if(hook){ opts.canvas=hook.canvas; opts.context=hook.gl; }
      else opts.canvas=document.createElement('canvas');
      this.r=new T3.WebGLRenderer(opts);
      this.r.setPixelRatio(1);
      this.r.autoClear=true;
      this.blit=hook&&hook.blit?hook.blit:null;
      const cv=this.r.domElement;
      if(cv&&cv.addEventListener) cv.addEventListener('webglcontextlost',e=>{ e.preventDefault&&e.preventDefault(); this.failed=true; });
      this.cam=new T3.PerspectiveCamera(FOV,16/9,40,6000);
      this.size=[0,0];
      this.ok=true;
      return true;
    }catch(err){ console.warn('3D view unavailable',err); this.failed=true; return false; }
  },
  // Build the scene for this stage once (and again only if the stage or its theme changes).
  build(w){
    const R=this.R, T=R.TH[w.def.theme], W=w.W;
    const key=w.def.name+'|'+JSON.stringify(w.def.floors);
    if(key===this.key) return;
    this.dispose();
    this.key=key; this.poolMat=null; this.haloMat=null;
    const S=this.scene=new T3.Scene();
    this.r.setClearColor(new T3.Color(T.edge),1);
    this.disp=[];
    const keep=x=>{ this.disp.push(x); return x; };

    // the far sky and roofs: drawn by the theme itself, at half resolution, much further back
    {
      const FP=900, fw=W+FP*2, fy0=-420, fy1=CUT+60, k=0.5;
      const c=mkcv(fw*k,(fy1-fy0)*k), g=c.getContext('2d');
      g.setTransform(k,0,0,k,0,0); g.translate(0,-fy0);
      g.fillStyle='#2a2140'; g.fillRect(0,fy0,fw,-fy0);
      T.bg(g,fw);
      const m=new T3.Mesh(keep(new T3.PlaneGeometry(fw,fy1-fy0)),keep(basic({map:keep(tex(c,false))})));
      m.userData={x0:-FP,fw,yc:(fy0+fy1)/2};
      this.far=m; S.add(m);
    }
    // the alley wall (with the theme's eaves, bicycle, sign and lamp post), going down into the ditches
    {
      const ww=W+PADW*2, y0=CUT, y1=WH+80;
      const c=mkcv(ww,y1-y0), g=c.getContext('2d');
      g.translate(PADW,-y0);
      g.fillStyle=T.pit; g.fillRect(-PADW,y0,ww,y1-y0);
      T.bg(g,W+PADW);
      // the left end: the wall carries on, mirrored
      g.save(); g.setTransform(-1,0,0,1,PADW,0); g.drawImage(c,PADW,0,PADW,y1-y0,0,0,PADW,y1-y0); g.restore();
      const pg=g.createLinearGradient(0,G,0,y1); pg.addColorStop(0,'#000'); pg.addColorStop(1,T.pit);
      g.fillStyle=pg; g.fillRect(-PADW,G,ww,y1-G);
      const m=new T3.Mesh(keep(new T3.PlaneGeometry(ww,y1-y0)),keep(basic({map:keep(tex(c))})));
      m.position.set(-PADW+ww/2,-(y0+y1)/2,ZW);
      S.add(m);
    }
    // the road: each stretch of floor is a block, its face painted by the theme's floor painter
    const FD=ZF-ZB;
    const endTex=(()=>{ const c=mkcv(4,128), g=c.getContext('2d'); const gr=g.createLinearGradient(0,0,0,128); gr.addColorStop(0,'#2e252c'); gr.addColorStop(0.35,'#161015'); gr.addColorStop(1,'#050306'); g.fillStyle=gr; g.fillRect(0,0,4,128); return keep(tex(c,false)); })();
    const endMat=keep(basic({map:endTex})), darkMat=keep(col('#070508'));
    this.floorTop=(x,fw)=>{
      // wet asphalt seen from above: the sunset caught in it, puddles, a shadow along the wall
      const c=mkcv(fw,FD), g=c.getContext('2d');
      g.fillStyle='#43363f'; g.fillRect(0,0,fw,FD);
      for(let i=0;i<fw*FD/60;i++){ const a=hsh(i+x)*fw, b=hsh(i*3.1+x)*FD; g.fillStyle=hsh(i*7+x)<0.5?'rgba(0,0,0,.12)':'rgba(255,220,200,.05)'; g.fillRect(a,b,2,1); }
      for(let i=0;i<Math.max(1,fw/90);i++){
        const px=hsh(i*11.3+x)*fw, py=FD*0.25+hsh(i*5.7+x)*FD*0.6, rw=20+hsh(i*2.9+x)*46;
        g.fillStyle='rgba(20,12,22,.35)'; g.beginPath(); g.ellipse(px,py,rw,5+rw*0.12,0,0,Math.PI*2); g.fill();
        g.fillStyle='rgba(255,170,120,.16)'; g.beginPath(); g.ellipse(px,py-1,rw*0.75,2+rw*0.06,0,0,Math.PI*2); g.fill();
      }
      for(let yy=8;yy<FD-6;yy+=46){ g.fillStyle='rgba(0,0,0,.14)'; g.fillRect(0,yy,fw,1); }
      const sh=g.createLinearGradient(0,0,0,34); sh.addColorStop(0,'rgba(0,0,0,.45)'); sh.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=sh; g.fillRect(0,0,fw,34);
      g.fillStyle='#6a5560'; g.fillRect(0,FD-3,fw,3);
      return keep(tex(c));
    };
    this.floorFront=(x,y,fw)=>{ const h=WH+80-y, c=mkcv(fw,h), g=c.getContext('2d'); g.translate(-x,-y); T.floor(g,x,y,fw,h); return keep(tex(c)); };
    for(const f of w.statics){
      if(f.kind!=='floor') continue;
      // the road runs on past both ends of the stage, as the wall does, so no edge shows in depth
      const x=f.x<=0?f.x-PADW:f.x, x1=f.x+f.w>=W?f.x+f.w+PADW:f.x+f.w, fw=x1-x;
      const h=WH+80-f.y;
      const m=new T3.Mesh(keep(new T3.BoxGeometry(fw,h,FD)),faces(endMat,keep(basic({map:this.floorTop(x,fw)})),keep(basic({map:this.floorFront(x,f.y,fw)})),darkMat));
      m.position.set(x+fw/2,-(f.y+h/2),(ZB+ZF)/2);
      S.add(m);
    }
    // water in the bottom of each ditch (the flooded one, where the crate floats, is nearly full)
    this.gaps=[];
    {
      const iv=w.statics.filter(f=>f.kind==='floor').map(f=>[f.x,f.x+f.w]).sort((a,b)=>a[0]-b[0]);
      for(let i=0;i+1<iv.length;i++){
        const a=iv[i][1], b=iv[i+1][0]; if(b-a<2) continue;
        const fl=w.ents.find(e=>e.kind==='mover'&&e.style==='float'&&e.s.x>=a-2&&e.s.x+e.s.w<=b+2);
        const lvl=fl?fl.by+fl.s.h+7:G+44;
        const wm=keep(basic({color:new T3.Color(fl?'#2c343e':'#2a2230'),transparent:true,opacity:0.94,depthWrite:false}));
        const m=new T3.Mesh(keep(new T3.PlaneGeometry(b-a,FD)),wm);
        m.rotation.x=-Math.PI/2; m.position.set((a+b)/2,-lvl,(ZB+ZF)/2); m.renderOrder=20;
        S.add(m);
        // seen from the side the ditch is full of murky water up to that line
        const fm=keep(basic({color:new T3.Color(fl?'#1f262e':'#1c1720'),transparent:true,opacity:0.88,depthWrite:false}));
        const fr=new T3.Mesh(keep(new T3.PlaneGeometry(b-a,WH+80-lvl)),fm);
        fr.position.set((a+b)/2,-(lvl+(WH+80-lvl)/2),ZF); fr.renderOrder=19; S.add(fr);
        // a band of sky caught on the water
        const sm=keep(basic({color:new T3.Color('#f0a060'),transparent:true,opacity:0.12,depthWrite:false}));
        const sk=new T3.Mesh(keep(new T3.PlaneGeometry(b-a,10)),sm);
        sk.rotation.x=-Math.PI/2; sk.position.set((a+b)/2,-lvl+0.5,ZB+30); sk.renderOrder=21;
        S.add(sk);
        this.gaps.push({a,b,lvl});
      }
    }
    // things in the alley that get depth: built from the stage's own entities
    this.props=[];
    const unit=keep(new T3.BoxGeometry(1,1,1));
    const boxOf=(top,side)=>new T3.Mesh(unit,faces(keep(col(side)),keep(col(top)),null,null));
    // with the Ink Studio art (?ink) the box on the road and the pot are sprites with their own depth;
    // the box and the crate down in the ditches keep their 3D bodies, since the ditch's near edge hides a sprite
    const ink=window.NEKO_INK&&window.NEKO_INK.ready;
    for(const e of w.ents){
      if(ink&&e.kind==='block'&&e.style==='box') continue;
      if(e.kind==='block'&&e.style==='box'){
        const s=e.solids[0], m=boxOf('#c99c68','#946e44');
        m.scale.set(s.w-1,s.h,40); m.position.set(s.x+s.w/2,-(s.y+s.h/2),-20.5); S.add(m);
      }else if(e.kind==='dropfloor'&&e.style==='box'){
        const m=boxOf('#c99c68','#8a6640'); S.add(m);
        this.props.push(()=>{ const s=e.s; m.visible=s.on!==false&&e.st!=='gone'; if(!m.visible) return;
          const k=e.st==='wait'?Math.min(1,e.tm/e.delay):e.st==='fall'?1:0;
          m.scale.set(s.w-1,e.thick,52); m.position.set(s.x+s.w/2,-(s.y+k*5+e.thick/2),-26.5); });
      }else if(e.kind==='mover'&&e.style==='float'){
        const m=boxOf('#a07a4a','#664a2c'); S.add(m);
        this.props.push(()=>{ const s=e.s, h=s.h+20; m.scale.set(s.w-1,h,46); m.position.set(s.x+s.w/2,-(s.y+h/2),-23.5); });
      }else if(e.kind==='fallblock'&&e.style==='pot'){
        if(e.balcony){
          const bx=e.x-22, by=e.y0+e.h, bw=e.w+44, m=boxOf('#3c3440','#2c2630');
          m.scale.set(bw,6,46); m.position.set(bx+bw/2,-(by+3),-23.5); S.add(m);
          // the floor of the balcony runs back into the wall on two brackets
          const br=boxOf('#2c2630','#221d26'); br.scale.set(4,10,-46-ZW); br.position.set(bx+8,-(by+11),(ZW-46)/2); S.add(br);
          const b2=br.clone(); b2.position.x=bx+bw-8; S.add(b2);
        }
        if(!ink){
          const pot=new T3.Mesh(keep(new T3.CylinderGeometry(12,8,e.h-6,12)),[keep(col('#a44e28')),keep(col('#3a2418')),keep(col('#8a3e20'))]);
          S.add(pot);
          this.props.push(()=>{ pot.visible=e.st!=='broken'; pot.position.set(e.x+e.w/2,-(e.y+6+(e.h-6)/2),-13); });
        }
      }else if(e.kind==='spike'&&e.style==='pour'){
        // the gutter runs along the eave from the wall
        const m=boxOf('#525866','#3a3f48');
        m.scale.set(e.w+120,8,-ZW-1); m.position.set(e.x+e.w/2,-(e.y-6),ZW/2-0.5); S.add(m);
      }else if(e.kind==='trapdoor'&&e.style==='manhole'){
        // the road over the manhole is a block of its own that slides away with the lid on top
        const road=new T3.Mesh(unit,faces(endMat,keep(basic({map:this.floorTop(e.x,e.w)})),keep(basic({map:this.floorFront(e.x-1,e.y,e.w+2)})),darkMat));
        const lid=new T3.Mesh(keep(new T3.CylinderGeometry(e.w*0.42,e.w*0.42,6,20)),[keep(col('#3c3e44')),keep(col('#5a5d64')),keep(col('#2a2c30'))]);
        S.add(road); S.add(lid);
        this.props.push(()=>{
          const s=e.s, idle=e.st==='idle'||e.st==='wait', h=WH+80-e.y;
          road.visible=idle; if(idle){ road.scale.set(e.w+2,h,FD); road.position.set(e.x+e.w/2,-(e.y+h/2),(ZB+ZF)/2); }
          const lx=e.dir==='rl'?e.x-e.open:e.x+e.open;
          lid.visible=s.on!==false||e.open<e.w+4;
          lid.position.set(lx+e.w/2,-(e.y-1),-30);
        });
      }else if(e.kind==='pendulum'&&e.style==='lamp'){
        // the lantern's light moves over the wet road as it swings
        const m=new T3.Mesh(keep(new T3.PlaneGeometry(240,FD)),this.poolMat||(this.poolMat=keep(basic({map:keep(tex(this.radial('255,205,140'),false)),transparent:true,opacity:0.55,depthWrite:false,blending:T3.AdditiveBlending}))));
        m.rotation.x=-Math.PI/2; m.renderOrder=5; S.add(m);
        // the lanterns hang from a wire strung across the alley
        const wire=new T3.Mesh(unit,keep(col('#1e1a22'))); wire.scale.set(1.5,1.5,420); wire.position.set(e.px,-e.py,ZW+210); S.add(wire);
        // and a soft halo round the lantern itself
        const halo=new T3.Mesh(keep(new T3.PlaneGeometry(170,170)),this.haloMat||(this.haloMat=keep(basic({map:keep(tex(this.radial('255,214,150'),false)),transparent:true,opacity:0.4,depthWrite:false,blending:T3.AdditiveBlending}))));
        halo.renderOrder=12; S.add(halo);
        this.props.push(()=>{ const bx=e.bx(); const f=w.statics.find(f=>f.kind==='floor'&&bx>=f.x&&bx<=f.x+f.w); m.visible=!!f; if(f) m.position.set(bx,-f.y+0.6,(ZB+ZF)/2);
          halo.position.set(bx,-(e.by()+e.r*0.6),3); });
      }
    }
    // a soft shadow under the kitten
    this.shadow=new T3.Mesh(keep(new T3.PlaneGeometry(1,1)),keep(basic({map:keep(tex(this.radial('0,0,0'),false)),transparent:true,opacity:0.5,depthWrite:false})));
    this.shadow.rotation.x=-Math.PI/2; this.shadow.renderOrder=6; S.add(this.shadow);
    // the sheet the kitten walks on: everything that moves is drawn here by the 2D renderer
    this.pc=mkcv(4,4); this.pg=this.pc.getContext('2d');
    this.ptex=keep(tex(this.pc));
    this.plane=new T3.Mesh(keep(new T3.PlaneGeometry(1,1)),keep(basic({map:this.ptex,transparent:true,depthWrite:false,alphaTest:0.004})));
    this.plane.renderOrder=10; S.add(this.plane);
    // rain falling through the whole depth of the alley
    {
      const N=320; this.drops=[];
      for(let i=0;i<N;i++) this.drops.push({x:Math.random()*1800-900,y:Math.random()*700-150,z:ZB+Math.random()*(420-ZB),s:0.75+Math.random()*0.5});
      const pos=new Float32Array(N*6), geo=keep(new T3.BufferGeometry());
      geo.setAttribute('position',new T3.BufferAttribute(pos,3));
      const lm=keep(new T3.LineBasicMaterial({color:new T3.Color('#aabee6'),transparent:true,opacity:0.32+0.08*(w.def.rain||1),depthWrite:false}));
      this.rain=new T3.LineSegments(geo,lm); this.rain.frustumCulled=false; this.rain.renderOrder=30; S.add(this.rain);
    }
  },
  radial(rgb){
    const c=mkcv(64,64), g=c.getContext('2d'), gr=g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,`rgba(${rgb},1)`); gr.addColorStop(0.5,`rgba(${rgb},.45)`); gr.addColorStop(1,`rgba(${rgb},0)`);
    g.fillStyle=gr; g.fillRect(0,0,64,64); return c;
  },
  dispose(){
    if(this.disp) for(const d of this.disp){ try{ d.dispose&&d.dispose(); }catch(_){} }
    this.disp=[]; this.scene=null; this.key='';
  },
  // The crate in the flooded ditch, without the water the 2D view paints around it (here the ditch has its own).
  drawFloat(g,e,w){
    const s=e.s, d=20, ink=window.NEKO_INK;
    if(ink&&ink.ready) ink.draw(g,'crate',s.x,s.y+s.h+d,{left:true}); else {
    g.fillStyle='#7a5a36'; g.fillRect(s.x,s.y,s.w,s.h+d); g.fillStyle='#a07a4a'; g.fillRect(s.x,s.y,s.w,3);
    g.fillStyle='rgba(0,0,0,.3)'; for(let k=1;k<3;k++) g.fillRect(s.x,s.y+k*(s.h+d)/3,s.w,1); }
    const wl=s.y+s.h+4, r=Math.sin(w.t*3)*3;
    g.strokeStyle='rgba(210,225,240,.6)'; g.lineWidth=1.2; g.beginPath();
    g.moveTo(s.x-10+r,wl); g.lineTo(s.x+4+r,wl); g.moveTo(s.x+s.w-4-r,wl); g.lineTo(s.x+s.w+10-r,wl); g.stroke();
  },
  frame(w,ui,dt){
    if(this.failed) return false;
    try{ this.draw(w,ui,dt); return true; }
    catch(err){ console.warn('3D view stopped',err); this.failed=true; return false; }
  },
  draw(w,ui,dt){
    const R=this.R, T=R.TH[w.def.theme], P=w.P;
    this.build(w);
    const v=R.view(w);
    // the same camera as the 2D view, so switching is seamless and the overlay lines up
    const maxCam=Math.max(0,w.W-v.viewW);
    const camT=w.W<=v.viewW?-(v.viewW-w.W)/2:clamp(P.x-v.viewW*0.42,0,maxCam);
    if(ui.snapCam){ R.cam=camT; ui.snapCam=false; }
    else R.cam+=(camT-R.cam)*Math.min(1,dt*6);
    const cam=R.cam;
    R.shakeA=Math.max(0,R.shakeA-dt*30);
    const sx=(Math.random()-0.5)*R.shakeA, sy=(Math.random()-0.5)*R.shakeA;
    R.xf={v,cam,sx,sy};
    // size of the 3D picture: one pixel per CSS pixel, then scaled up without smoothing
    const Wi=Math.max(2,Math.round(R.W)), Hi=Math.max(2,Math.round(R.H));
    if(this.size[0]!==Wi||this.size[1]!==Hi){ this.size=[Wi,Hi]; this.r.setSize(Wi,Hi,false); }
    const C=this.cam, hv=R.H/v.scale, D=hv/2/TAN, cx=cam+v.viewW/2, yc=WH/2;
    C.aspect=Wi/Hi; C.fov=FOV;
    const EL=D*0.2;
    C.position.set(cx+sx/v.scale,-yc+EL+sy/v.scale,D);
    C.lookAt(cx,-(yc+46),0);
    C.updateProjectionMatrix();
    // the far sky sits further back but is scaled so that it still meets the top of the wall
    {
      const f=this.far, u=f.userData, sF=(D-ZFAR)/(D-ZW), ey=C.position.y, refX=w.W/2;
      f.scale.set(sF,sF,1);
      f.position.set(refX+(u.x0+u.fw/2-refX)*sF,ey+(-u.yc-ey)*sF,ZFAR);
    }
    for(const p of this.props) p();
    // the sheet the kitten walks on
    const k=clamp(Math.ceil(v.scale*4)/4,1,2);
    const x0=Math.floor(cam-160), y0=-120, pw=Math.ceil(v.viewW+320), ph=WH+40-y0;
    const cw=Math.ceil(pw*k), ch=Math.ceil(ph*k);
    if(this.pc.width!==cw||this.pc.height!==ch){
      this.pc.width=cw; this.pc.height=ch;
      this.ptex.dispose(); this.ptex=tex(this.pc); this.plane.material.map=this.ptex; this.plane.material.needsUpdate=true; this.disp.push(this.ptex);
    }
    const g=this.pg;
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,cw,ch);
    g.setTransform(k,0,0,k,-x0*k,-y0*k); g.imageSmoothingEnabled=false;
    R.playLayer(g,w,T,ui,dt,{
      skip:e=>e.kind==='trapdoor'||(e.kind==='mover'&&e.style==='float'),
      before:gg=>{ for(const e of w.ents) if(e.kind==='mover'&&e.style==='float') this.drawFloat(gg,e,w); }
    });
    this.ptex.needsUpdate=true;
    this.plane.scale.set(pw,ph,1); this.plane.position.set(x0+pw/2,-(y0+ph/2),0);
    // the kitten's shadow on whatever is under it
    {
      let fy=null;
      if(P.ground) fy=P.y;
      else for(const f of w.statics) if(f.kind==='floor'&&P.x>=f.x&&P.x<=f.x+f.w&&f.y>=P.y-2) fy=fy===null?f.y:Math.min(fy,f.y);
      const show=!P.dead&&fy!==null&&fy-P.y<220;
      this.shadow.visible=show;
      if(show){ const a=1-clamp((fy-P.y)/220,0,1); this.shadow.scale.set(34*(0.6+0.4*a),22*(0.6+0.4*a),1); this.shadow.position.set(P.x,-fy+0.8,0); this.shadow.material.opacity=0.45*a; }
    }
    // rain
    {
      const pos=this.rain.geometry.attributes.position.array, wind=w.flags.wind||0, sl=-0.18+wind*1.2;
      let i=0;
      for(const d of this.drops){
        d.y+=820*d.s*dt; d.x+=820*d.s*dt*sl;
        if(d.y>WH+40){ d.y-=760; d.x=Math.random()*1800-900; }
        const X=cx+((((d.x-cx)%1800)+2700)%1800)-900;
        const L=16*d.s;
        pos[i++]=X; pos[i++]=-d.y; pos[i++]=d.z;
        pos[i++]=X-L*sl; pos[i++]=-(d.y-L); pos[i++]=d.z;
      }
      this.rain.geometry.attributes.position.needsUpdate=true;
    }
    this.r.render(this.scene,C);
    // onto the game's canvas, sharp
    const out=R.g;
    out.setTransform(1,0,0,1,0,0);
    out.imageSmoothingEnabled=false;
    if(this.blit) this.blit(out,R.cv.width,R.cv.height);
    else out.drawImage(this.r.domElement,0,0,R.cv.width,R.cv.height);
    out.setTransform(R.dpr,0,0,R.dpr,0,0);
    // the 2D view's finishing touches
    R.flashA=Math.max(0,R.flashA-dt*3.2);
    if(R.flashA>0){ out.fillStyle=`rgba(220,230,255,${R.flashA*0.55})`; out.fillRect(0,0,R.W,R.H); }
    const vg=out.createRadialGradient(R.W/2,R.H/2,R.H*0.35,R.W/2,R.H/2,R.H*0.95);
    vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.35)');
    out.fillStyle=vg; out.fillRect(0,0,R.W,R.H);
    if(ui.lastLife){ const a=0.12+0.1*Math.sin(performance.now()/260); out.fillStyle=`rgba(160,0,20,${a})`; out.fillRect(0,0,R.W,6); out.fillRect(0,R.H-6,R.W,6); out.fillRect(0,0,6,R.H); out.fillRect(R.W-6,0,6,R.H); }
  }
};
window.NEKO_R3=R3;
})();
