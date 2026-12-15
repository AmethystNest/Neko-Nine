// nekoNine EXTRA: the traps. Each kind: make(def, K) builds it and returns its state; reset(g)
// puts it back (on every respawn); sim(g, dt) moves it and may kill Nine (NX.die) or give her
// things to stand on (g.boxes); draw(g, dt, D, A, now) moves its meshes and adds its glows.
// onJump / onLand(g, on): Nine jumped / landed. Death lines: present.js TRAP_QUOTES keys.
(function(){
'use strict';
const T=window.THREE, GX=window.NX_GFX, NX=window.NX=window.NX||{}; NX.G=NX.G||{};
const G=NX.G, TAU=Math.PI*2, TILE=40;
const N=()=>NX.N, R=()=>NX.R, W=()=>NX.W, F=()=>NX.fx;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const ease=k=>k<0.5?2*k*k:1-2*(1-k)*(1-k);
const back=k=>{ const c1=1.70158, c3=c1+1; return 1+c3*Math.pow(k-1,3)+c1*Math.pow(k-1,2); };
function near(x,z,r){ const n=N(); return Math.hypot(n.x-x,n.z-z)<r; }
function onGroundOver(x0,z0,x1,z1){ const n=N(); return n.ground&&n.y<1&&n.x>x0&&n.x<x1&&n.z>z0&&n.z<z1; }
// a group of meshes that moves: a Builder's quads under one pivot
function part(K,fill,o){ const g=new T.Group(); K.add(g); const b=new GX.Builder(); fill(b); b.build(g,Object.assign({cast:true,moves:true},o||{})); return g; }
NX.part=part;
// The same four notches bracket the danger area, without marking a hidden
// trap before it is triggered. Dark underprint keeps amber legible on tile.
NX.warnFrame=function(D,A,x0,z0,x1,z1,strength){
  const w=Math.min(14,(x1-x0)*0.34), h=Math.min(18,(z1-z0)*0.34);
  for(const sx of [-1,1]) for(const sz of [-1,1]){
    const x=sx>0?x0:x1, z=sz>0?z0:z1, cx=x+sx*w/2, cz=z+sz*h/2;
    D.fl(cx,1,z,w/2+1.4,3.5,0.15,0.022,0.04,0.91,GX.FX.SQ);
    D.fl(x,1,cz,2.5,h/2+1.5,0.15,0.022,0.04,0.91,GX.FX.SQ);
    A.fl(cx,1,z,w/2,1.8,1.7,0.58,0.08,strength,GX.FX.SQ);
    A.fl(x,1,cz,1.25,h/2,1.7,0.58,0.08,strength,GX.FX.SQ);
  }
};
// the dark inside of a hole (walls and a bottom far down), so an open trapdoor shows a shaft
function well(K,x0,z0,x1,z1,depth,mat){ const B=K.S, d=-(depth||130), m=mat||GX.plain('wellside','#16131c');
  B.quad(m,[x0,d,z0],[x1,d,z0],[x1,0,z0],[x0,0,z0],{ao:[0.1,0.1,0.75,0.75]});
  B.quad(m,[x1,d,z0],[x1,d,z1],[x1,0,z1],[x1,0,z0],{ao:[0.1,0.1,0.6,0.6]});
  B.quad(m,[x0,d,z1],[x0,d,z0],[x0,0,z0],[x0,0,z1],{ao:[0.1,0.1,0.6,0.6]});
  B.quad(m,[x0,d,z1],[x1,d,z1],[x1,d,z0],[x0,d,z0],{tint:[0.15,0.15,0.18]}); }
NX.well=well;

// ---------------------------------------------------------------- trapdoor
// A hatch in the floor (the kitchen's under-floor storage; a steel plate over roadworks; a rotten
// board): it creaks under Nine's paws, then drops open. Hidden: it looks like the floor (a seam and
// a little handle give it away). It stays open until she starts again.
G.trapdoor={
  make(d,K){
    const g={d,x0:d.c*TILE,z0:d.r*TILE,x1:(d.c+(d.w||2))*TILE,z1:(d.r+(d.h||2))*TILE,st:'shut',t:0,ang:0};
    for(let c=d.c;c<d.c+(d.w||2);c++) for(let r=d.r;r<d.r+(d.h||2);r++) K.own(c,r);
    well(K,g.x0,g.z0,g.x1,g.z1,d.depth||140);
    const fm=typeof d.mat==='function'?d.mat():d.mat, seam=GX.plain('seam:'+(d.seam||'#1a120c'),d.seam||'#1a120c'), mid=(g.x0+g.x1)/2;
    // two leaves, hinged at the left and right edges, opening down
    g.L=part(K,b=>{ b.box(fm,0,-3,g.z0,mid-g.x0-0.6,0,g.z1,{ao:1,skip:'B'}); if(d.handle!==false) b.box(seam,mid-g.x0-9,-0.1,(g.z0+g.z1)/2-4,mid-g.x0-3,0.15,(g.z0+g.z1)/2+4,{ao:1}); });
    g.R=part(K,b=>{ b.box(fm,-(g.x1-mid)+0.6,-3,g.z0,0,0,g.z1,{ao:1,skip:'B'}); });
    g.L.position.set(g.x0,0,0); g.R.position.set(g.x1,0,0);
    // the seam round it: four thin dark lines in the floor
    K.S.quad(seam,[g.x0,0.12,g.z0+1],[g.x1,0.12,g.z0+1],[g.x1,0.12,g.z0],[g.x0,0.12,g.z0]);
    K.S.quad(seam,[g.x0,0.12,g.z1],[g.x1,0.12,g.z1],[g.x1,0.12,g.z1-1],[g.x0,0.12,g.z1-1]);
    K.S.quad(seam,[g.x0,0.12,g.z1],[g.x0+1,0.12,g.z1],[g.x0+1,0.12,g.z0],[g.x0,0.12,g.z0]);
    K.S.quad(seam,[g.x1-1,0.12,g.z1],[g.x1,0.12,g.z1],[g.x1,0.12,g.z0],[g.x1-1,0.12,g.z0]);
    if(d.plate){ /* a steel plate: no seam in the middle, one leaf */ }
    return g;
  },
  reset(g){ g.st='shut'; g.t=0; g.ang=0; for(let c=g.d.c;c<g.d.c+(g.d.w||2);c++) for(let r=g.d.r;r<g.d.r+(g.d.h||2);r++) NX.Kit.cutCell(c,r,false); },
  sim(g,dt){
    const n=N(), d=g.d;
    if(g.st==='shut'&&onGroundOver(g.x0+4,g.z0+4,g.x1-4,g.z1-4)){ g.st='creak'; g.t=0; F().snd('crack',0.8,g.x0); F().rsnd('land-wood',0.4,g.x0); }
    if(g.st==='creak'){ g.t+=dt; if(g.t>=(d.delay||0.12)){ g.st='open'; g.t=0;
      for(let c=d.c;c<d.c+(d.w||2);c++) for(let r=d.r;r<d.r+(d.h||2);r++) NX.Kit.cutCell(c,r,true);
      F().snd(d.sound||'trapdoor',1,(g.x0+g.x1)/2); F().shake(3); GX.emit('dust',(g.x0+g.x1)/2,1,(g.z0+g.z1)/2,10,90,40);
      if(n.x>g.x0-6&&n.x<g.x1+6&&n.z>g.z0-6&&n.z<g.z1+6){ n.pitKind=d.kind||'trapdoor'; n.vy=Math.min(n.vy,0); } } }
    if(g.st==='open') g.t+=dt;
  },
  draw(g,dt,D,A){
    let a=0;
    if(g.st==='creak'){
      a=0.03*Math.sin(g.t*90);
      NX.warnFrame(D,A,g.x0,g.z0,g.x1,g.z1,0.83);
    }
    else if(g.st==='open'){ const k=Math.min(1,g.t/0.22); a=1.5*back(k); }
    g.L.rotation.z=-a; g.R.rotation.z=a;
  }
};

// ---------------------------------------------------------------- the floor that slides away
// A gap across the whole room, with a floor panel on each side that runs on rails. Jump it, and the
// panels slide so the gap is where you are coming down (the flat game's moving pit). Seen early, a
// cat can stop short in the air: the near panel has slid out under her. They slide back later.
G.shift={
  make(d,K){
    const W0=W(), x0=d.c0*TILE, x1=(d.c1+1)*TILE, hx=d.hole*TILE, hw=(d.hw||2)*TILE;
    for(let c=d.c0;c<=d.c1;c++) for(let r=0;r<W0.rows;r++){ W0.cell[r*W0.cols+c]=0; K.own(c,r); }
    const g={d,x0,x1,hx,hw,off:0,tgt:0,st:'rest',t:0,vx:0};
    const fm=typeof d.mat==='function'?d.mat():d.mat, rail=GX.plain('rail','#4a4640'), seam=GX.plain('seam','#1a120c');
    const Z=W0.WZ, L=x1-x0+60;
    g.Lm=part(K,b=>{ b.box(fm,-L,-6,0,0,-0.4,Z,{ao:1,skip:'B'}); b.box(seam,-2,-0.38,0,0,-0.3,Z,{ao:1}); },{cast:false});
    g.Rm=part(K,b=>{ b.box(fm,0,-6,0,L,-0.4,Z,{ao:1,skip:'B'}); b.box(seam,0,-0.38,0,2,-0.3,Z,{ao:1}); },{cast:false});
    // the rails down in the gap, and its dark sides
    for(const z of [Z*0.25,Z*0.75]) K.S.box(rail,x0,-24,z-3,x1,-20,z+3,{ao:1});
    K.S.quad(GX.plain('wellside','#16131c'),[x0,-160,Z],[x1,-160,Z],[x1,-160,0],[x0,-160,0],{tint:[0.15,0.15,0.18]});
    g.boxes=[{x0,x1:hx,z0:0,z1:Z,y0:-6,y1:0,pass:true,vx:0,vz:0,sfc:d.sfc||'wood'},{x0:hx+hw,x1,z0:0,z1:Z,y0:-6,y1:0,pass:true,vx:0,vz:0,sfc:d.sfc||'wood'}];
    return g;
  },
  reset(g){ g.off=0; g.tgt=0; g.st='rest'; g.t=0; g.vx=0; this.place(g,0); },
  place(g,dt){ const a=g.hx+g.off; g.boxes[0].x1=a; g.boxes[1].x0=a+g.hw; g.boxes[0].vx=g.boxes[1].vx=0; g.Lm.position.x=a; g.Rm.position.x=a+g.hw; },
  onJump(g){
    const n=N(), d=g.d, a=g.hx+g.off;
    if(g.st!=='rest'||g.off!==0||n.vx<40||n.x>a+4||n.x<a-(d.look||170)) return;
    // where she would come down, holding the jump all the way
    const NK=NX.K, up=NK.JUMP/NK.GRAV, apex=NK.JUMP*NK.JUMP/(2*NK.GRAV), dn=Math.sqrt(2*apex/(NK.GRAV*1.3)), land=n.x+n.vx*(up+dn);
    if(land<a+g.hw-4) return;
    g.tgt=clamp(land-g.hw/2-g.hx,d.min||50,d.max||170); g.st='go'; g.t=0;
    F().snd('pitshift',1,a); F().shake(1.5);
  },
  sim(g,dt){
    const n=N(), sp=g.d.speed||820;
    const prev=g.off;
    if(g.st==='go'){ g.off=Math.min(g.tgt,g.off+sp*dt); if(g.off>=g.tgt){ g.st='held'; g.t=0; GX.emit('dust',g.hx+g.off,0,W().WZ*0.5,6,60,20); } }
    else if(g.st==='held'){ g.t+=dt; const onIt=n.x>g.x0-30&&n.x<g.x1+30&&!n.dead; if(!onIt&&g.t>0.9){ g.st='back'; F().snd('pitshift',0.6,g.hx); } else if(onIt) g.t=0; }
    else if(g.st==='back'){ g.off=Math.max(0,g.off-sp*0.4*dt); if(g.off<=0){ g.st='rest'; } }
    this.place(g,dt);
    const v=(g.off-prev)/Math.max(dt,1e-6); g.boxes[0].vx=0; g.boxes[1].vx=v;
    // falling in it: the moving pit's own line
    if(!n.ground&&n.y<-2&&n.x>g.x0&&n.x<g.x1) n.pitKind='shift';
  },
  draw(g,dt,D,A){ if(g.st==='go'||g.st==='back'){ for(const z of [W().WZ*0.25,W().WZ*0.75]) A.bb(g.hx+g.off,-20,z,6,1.2,0.8,0.5,0.5); } }
};

// ---------------------------------------------------------------- the robot vacuum
// It sleeps on its dock; as Nine goes by its timer wakes it, it backs off and comes after her
// (it never backs up after that) until its battery runs out. Touch it: 'robo'.
G.robo={
  make(d,K){
    const g=Object.assign({R:24,H:11,sp:150,vxMin:60},d,{st:'idle',d});
    g.root=new T.Group(); K.add(g.root);
    const body=GX.plain('robo','#2c2f36',{shiny:60,spec:0.35}), rim=GX.plain('roborim','#8a9098',{shiny:40}), top=GX.plain('robotop','#1a1c22',{shiny:80,spec:0.5});
    const b=new GX.Builder(); b.cyl(rim,0,1.5,0,g.R,g.R,g.H-3,22,{capMat:top}); b.cyl(body,0,g.H-1.5,0,g.R-2,g.R-5,1.6,22,{capMat:top});
    b.box(GX.plain('robobump','#555a64'),-g.R*0.7,2,g.R-3,g.R*0.7,7,g.R+0.6,{ao:1});
    b.build(g.root,{cast:true,moves:true});
    // its brush underneath, turning
    g.brush=part(K,bb=>{ for(let i=0;i<3;i++){ const a=i/3*TAU; bb.box(GX.plain('brush','#c8b070'),Math.cos(a)*4-1,0.3,Math.sin(a)*4-1,Math.cos(a)*12+1,1,Math.sin(a)*12+1,{ao:1}); } },{cast:false});
    // the dock
    K.box(GX.plain('dock','#e0e0e4',{shiny:30}),d.x-20,0,d.z-26,d.x+20,14,d.z-14,{solid:true});
    K.glow(d.x,10,d.z-13,3,'#5cff8a',0.9);
    g.light=K.light(d.x,16,d.z,'#7fb4ff',0,220,{});
    return g;
  },
  reset(g){ Object.assign(g,{x:g.d.x,z:g.d.z,st:'idle',up:0,spin:0,head:Math.PI/2,stopT:0}); },
  sim(g,dt){
    const n=N();
    if(g.st==='idle'&&n.x>g.wake&&!n.dead){ g.st='rise'; F().shake(3); GX.emit('glow',g.x,14,g.z,8,50,40); GX.emit('blue',g.x,3,g.z,16,140,6,true); F().rsnd('vac-wake',0.9,g.x); F().rsnd('vac-start',0.85,g.x); }
    if(g.st==='rise'){ g.up=Math.min(1,g.up+dt/0.35); g.z+=60*dt; if(g.up>=1) g.st='run'; }
    if(g.st==='run'){
      const ox=g.x, oz=g.z, ax=n.x-g.x, az=n.z-g.z, al=Math.hypot(ax,az)||1;
      g.x+=Math.max(g.vxMin,ax/al*g.sp)*dt; g.z+=Math.sign(az)*Math.min(Math.abs(az),Math.abs(az/al*g.sp)*dt);
      g.z=clamp(g.z,g.R+2,W().WZ-g.R-2);
      g.head=Math.atan2(g.x-ox,g.z-oz);
      if(Math.random()<dt*14) GX.emit('dust',g.x-g.R*0.8,2,g.z,1,30,20);
      if(g.x>=g.stop){ g.st='stop'; g.stopT=0; GX.emit('puff',g.x,10,g.z,6,40,30); F().rsnd('vac-stop',1,g.x); }
      if(Math.hypot(n.x-g.x,n.z-g.z)<g.R+NX.K.CR-3&&n.y<g.H+2) NX.die('robo',{parts:'spark',vy:300});
    }
    if(g.st==='stop') g.stopT+=dt;
    if(g.st==='run'||g.st==='rise') g.spin+=dt*18;
    g.boxes=g.st==='stop'?[{x0:g.x-g.R,x1:g.x+g.R,z0:g.z-g.R,z1:g.z+g.R,y0:0,y1:g.H}]:null;
  },
  title(g){ this.reset(g); },
  draw(g,dt,D,A,now){
    g.root.position.set(g.x,0,g.z); g.root.rotation.y=g.head; g.brush.position.set(g.x,0,g.z); g.brush.rotation.y=-g.spin;
    const hx=Math.sin(g.head), hz=Math.cos(g.head), redOn=Math.floor(g.stopT*3)%2;
    D.fl(g.x,0.55,g.z+3,g.R+8,(g.R+8)*0.6,0.02,0.015,0.05,0.5);
    g.light.x=g.x+hx*(g.R+10); g.light.z=g.z+hz*(g.R+10); g.light.y=14;
    g.light.i=g.st==='run'||g.st==='rise'?1600*g.up:g.st==='stop'?(redOn?900:0):0; g.light.col=g.st==='stop'?[1,0.15,0.08]:[0.5,0.7,1];
    if(g.st==='run'||g.st==='rise'){ A.fl(g.x+hx*(g.R+30),0.5,g.z+hz*(g.R+30),22,40,0.5,0.75,1.4,0.4*g.up,GX.FX.SOFT,Math.atan2(-hx,-hz));
      const S=window.NX_SOUND, n=N(); if(S&&S.loop&&!R().msg){ const nr=Math.max(0,1-Math.abs(g.x-n.x)/650); S.loop('robo','vac-loop',(0.2+0.8*nr*nr)*(g.st==='rise'?g.up:1),g.x-R().camX,(0.9+0.12*g.up)*(1+0.025*Math.sin(R().t*3.1))); } }
    const ec=g.st==='idle'?[0.3,0.9,0.5]:g.st==='stop'?(redOn?[1.6,0.3,0.2]:[0.4,0.08,0.06]):[0.6,1.1,1.8];
    const bl=(R().t%2.9)<0.09, op=g.st==='idle'?0.28:g.st==='rise'?0.28+0.72*g.up:bl?0.2:1;
    for(const sg of [-1,1]){ const a=g.head+sg*0.4, ex=g.x+Math.sin(a)*(g.R+0.9), ez=g.z+Math.cos(a)*(g.R+0.9);
      A.bb(ex,g.H-4,ez,2.3,ec[0],ec[1],ec[2],op); A.bb(ex,g.H-4,ez,6.5,ec[0],ec[1],ec[2],0.22*op); }
  }
};
})();
