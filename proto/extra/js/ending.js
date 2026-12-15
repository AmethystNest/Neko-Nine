// nekoNine EXTRA: the ending. Your room at night, in the rain: you sit on the floor against the bed
// with your head on your knees. The door opens, Nine walks in and sits in front of you, and the two
// of you talk (the first telling's words, a little changed: here it was your voice she heard along
// the way). At 「おかえり」 the lamp comes on and the rain stops. Then the credits with the run's
// deaths, the lives brought home and the time; a tap goes back to the title.
(function(){
'use strict';
const NX=window.NX, T=window.THREE, GX=window.NX_GFX, AU=window.NEKO_AUDIO, PI=Math.PI, TILE=40;
const KIT=()=>NX.kit, P=()=>window.NX_PRESENT;
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,k)=>a+(b-a)*k, ease=k=>k<0.5?2*k*k:1-2*(1-k)*(1-k);
const KANA_NUM=['ひとつ','ふたつ','みっつ','よっつ','いつつ','むっつ','ななつ','やっつ','ここのつ'];
const LIVES=9;

// ---------------------------------------------------------------- what is said
// d: deaths on the way, left: the lives Nine still has
function lines(d,left){
  const died=d>0?`ここに来るまでにぼくは ${d} 回死んだ`:'ここに来るまでぼくは一度も死ななかった';
  return [
    ['you','……ナイン',()=>{ E.lookTo=1; }],
    ['you','どこに行ってたの……ずっと探してたんだよ'],
    ['cat','ぼくも君を探してた'],
    ['cat',died],
    ['cat',d>0?'そのたびに君の声がぼくを立たせてくれた':'君の声がずっとぼくを前へ進ませてくれた'],
    ['you','……ずっと「大丈夫」って言ってたけど'],
    ['you','ほんとはぜんぜん大丈夫じゃなかった'],
    ['cat','知ってたよ'],
    ['cat','だから今度はぼくが言う番'],
    ['cat','もうひとりで頑張らなくていい'],
    ['cat','君の命はひとつだけ'],
    ['cat','うまく生きられない日があっても'],
    ['cat','そのひとつをどうか手放さないで'],
    ['cat',`残った${KANA_NUM[left-1]}の命はぜんぶ君のそばで使うよ`],
    ...(left>=LIVES?[['you','……九つともちゃんと持って帰ってきたんだね'],['cat','うん　ぜんぶ君に会うためにとっておいた']]:
        left===1?[['you','……たったひとつしか残ってないの？'],['cat','うん　最後のひとつで間に合った']]:[]),
    ['you','……おかえり　ナイン',()=>{ E.lightTo=1; E.handTo=1; }],
    ['cat','ただいま',()=>{ E.closer=true; }]
  ];
}

// ---------------------------------------------------------------- the room
const COLS=20, WX=COLS*TILE, WZ=320;
const DOOR_X=128, YOU={x:636,z:214}, NINE_AT={x:540,z:220};
const E={on:false}, LIT=[0,0,0];
function grid(){ const m=[]; for(let r=0;r<8;r++) m.push('.'.repeat(COLS)); return m; }

// you, drawn as Nine is: a flat picture standing in the room, lit by what falls on it. Sitting on
// the floor against the side of the bed, knees up, arms round them, facing the door (left); the
// head on the knees, then lifted toward her; a hand reaching out at the end. Painted once, from the
// shapes of the first telling's ending, into six frames: head down, half up, up, up with the eyes
// shut a moment, and the two reaching.
const FW=84, FH=76, PK=1.3, PS=0.46, HIP=54;
const COL={hood:'#59617e',hoodD:'#434962',pants:'#30344a',skin:'#ecd2b8',skinD:'#d2b498',hair:'#2a2731',hairL:'#3d3846',sock:'#8e93a2',eye:'#2a2026'};
function paintYou(g,head,reach,blink){
  g.save(); g.translate(HIP,FH-2); g.scale(PS,PS);
  const L=(c,w,pts)=>{ g.strokeStyle=c; g.lineWidth=w; g.lineCap='round'; g.lineJoin='round'; g.beginPath(); g.moveTo(pts[0],pts[1]); for(let i=2;i<pts.length;i+=2) g.lineTo(pts[i],pts[i+1]); g.stroke(); };
  const C=(c,x,y,r)=>{ g.fillStyle=c; g.beginPath(); g.arc(x,y,r,0,PI*2); g.fill(); };
  const hip=[14,-15], knee=[-32,-68], foot=[-60,-8], sh=[6-head*2,-92-head*4];
  // the far leg, a shade darker, just behind
  L(COL.pants,22,[hip[0]-4,hip[1],knee[0]+5,knee[1]+2]); L(COL.pants,17,[knee[0]+5,knee[1]+2,foot[0]+6,foot[1]]);
  // the body: the hood's back, the torso
  L(COL.hoodD,36,[hip[0],hip[1]-2,sh[0]+2,sh[1]]); L(COL.hood,30,[hip[0]-3,hip[1]-2,sh[0]-1,sh[1]+2]);
  C(COL.hoodD,sh[0]+12,sh[1]+4,9);
  // the near leg: thigh, shin, the sock
  L(COL.pants,26,[hip[0],hip[1],knee[0],knee[1]]); L(COL.pants,19,[knee[0],knee[1],foot[0],foot[1]]);
  L(COL.sock,11,[foot[0]+2,foot[1]+2,foot[0]-13,foot[1]+3]);
  // the head: down on the knees, or lifted toward her
  const hx=-18+head*12-(1-head)*8, hy=-90-head*32;
  g.save(); g.translate(hx,hy); g.rotate(-0.55*(1-head));
  C(COL.skin,0,0,18); C(COL.skinD,6,6,10);
  g.fillStyle=COL.hair; g.beginPath();
  g.moveTo(-20,-1); g.quadraticCurveTo(-20,-22,0,-22); g.quadraticCurveTo(20,-22,21,2);
  g.lineTo(22,14); g.lineTo(17,11); g.lineTo(18,22); g.lineTo(11,15); g.lineTo(9,24); g.lineTo(5,13);
  g.lineTo(4,3); g.lineTo(-6,-5); g.lineTo(-10,1); g.lineTo(-13,-4); g.lineTo(-17,4); g.closePath(); g.fill();
  g.fillStyle=COL.hairL; g.beginPath(); g.moveTo(-10,-18); g.quadraticCurveTo(2,-24,14,-16); g.lineTo(10,-13); g.quadraticCurveTo(0,-18,-8,-14); g.closePath(); g.fill();
  if(head>0.9){ g.fillStyle=COL.eye; if(blink) g.fillRect(-14,2,6,2); else g.fillRect(-13,0,4,5); g.fillStyle='rgba(230,140,130,.5)'; g.fillRect(-12,8,5,3); }
  g.restore();
  // the near arm: round the knees, or out to her with the hand open
  if(reach){ const hand=[-84,-34]; L(COL.hood,13,[sh[0]-2,sh[1]+8,-30,-58,hand[0]+6,hand[1]-2]); C(COL.skin,hand[0],hand[1],6); C(COL.skin,hand[0]-5,hand[1]+2,3.5); }
  else { L(COL.hood,13,[sh[0]-2,sh[1]+8,knee[0]+10,knee[1]+12]); C(COL.skin,knee[0]+4,knee[1]+14,6); }
  g.restore();
}
const FRAMES=[[0,0,0],[0.5,0,0],[1,0,0],[1,0,1],[1,1,0],[1,1,1]];
function buildYou(K){
  const cv=document.createElement('canvas'); cv.width=FW*FRAMES.length; cv.height=FH;
  const g=cv.getContext('2d');
  FRAMES.forEach((f,i)=>{ g.save(); g.translate(i*FW,0); g.beginPath(); g.rect(0,0,FW,FH); g.clip(); paintYou(g,f[0],f[1],f[2]); g.restore(); });
  // hard pixel edges, as Nine's
  const id=g.getImageData(0,0,cv.width,cv.height), d=id.data; for(let i=3;i<d.length;i+=4) d[i]=d[i]>=120?255:0; g.putImageData(id,0,0);
  const tex=new T.CanvasTexture(cv); tex.colorSpace=T.SRGBColorSpace; tex.magFilter=tex.minFilter=T.NearestFilter; tex.generateMipmaps=false;
  const w=FW*PK, h=FH*PK, geo=new T.PlaneGeometry(w,h); geo.translate(0,h/2-2*PK,0);
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:0.5});
  GX.spriteInk(mat);
  const mesh=new T.Mesh(geo,mat); mesh.castShadow=true;
  mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:3201,map:tex,alphaTest:0.5});
  K.disposable(tex); K.disposable(mat); K.disposable(mesh.customDepthMaterial);
  mesh.position.set(YOU.x-(HIP-FW/2)*PK,0,YOU.z); K.add(mesh);
  const Y={mesh,mat,geo,frame:-1,set(i){ if(Y.frame===i) return; Y.frame=i; const u0=i/FRAMES.length, u1=(i+1)/FRAMES.length, uv=geo.attributes.uv;
    uv.setXY(0,u0,1); uv.setXY(1,u1,1); uv.setXY(2,u0,0); uv.setXY(3,u1,0); uv.needsUpdate=true; }};
  Y.set(0); return Y;
}
let YOUP=null;
const W=()=>NX.W, R=()=>NX.R, N=()=>NX.N;

const DEF={
  name:'おかえり', theme:'home', music:null, final:true,
  map:grid(), sfc:'wood',
  tiles:{ '.':{mat:()=>GX.mat('room:floor','boards',['#7a5a40',{h:8}],80,{}),sfc:'wood'} },
  pitMat:()=>GX.mat('room:under','boards',['#3a2a1e',{h:8}],80,{}), slabMat:()=>GX.mat('room:slab','boards',['#4a3424',{h:8,long:true}],80,{}),
  start:{x:DOOR_X,z:-24}, cps:[], goal:null,
  look:{
    key:{dir:[-0.38,0.5,-0.8],color:'#9aacdc',i:2.2}, hemi:{sky:'#36406a',ground:'#1e1a18',i:1.6}, fill:{color:'#6a7ab8',i:0.7},
    decay:1.4, exposure:1.15, bloom:0.6, thr:0.82, sat:0.92, contrast:1.06, vig:0.6, tint:'#f4f4ff', lift:'#090b18', dofT:0.55, dofB:0.45, clear:'#05050a', halfW:560, halfH:460
  },
  build(K){
    const kit=KIT();
    const wall=GX.mat('room:wall','paper',['#8e8678','#80786a'],40,{}), skirt=GX.mat('walnut','boards',['#4e3424',{h:8,long:true}],80,{});
    const door={x0:DOOR_X-28,x1:DOOR_X+28,y0:0,y1:112}, win={x0:432,x1:548,y0:74,y1:160};
    kit.backWall(K,-40,WX+40,200,[door,win],{mat:wall,base:[skirt,10],cap:GX.plain('cornice','#e2dacb'),thick:24});
    const side=GX.mat('room:side','paper',['#7a7264','#6e665a'],40,{});
    kit.sideWall(K,-26,0,0,WZ,70,side); kit.sideWall(K,WX,WX+26,0,WZ,70,side);
    kit.window(K,490,74,116,86,{sky:'rain',curtain:'#4c5068',patchA:0.24,motes:12});
    E.door=kit.door(K,DOOR_X,56,112,{out:'light',lightI:5600,peep:true});
    K.S.quad(GX.mat('doormat','fabric',['#5a5048'],40,{}),[DOOR_X-30,0.35,46],[DOOR_X+30,0.35,46],[DOOR_X+30,0.35,6],[DOOR_X-30,0.35,6]);
    // the bed along the right wall, its head at the back; a little table and the lamp by it
    const frame=GX.mat('walnut','boards',['#4e3424',{h:8,long:true}],80,{}), sheet=GX.mat('room:sheet','fabric',['#d8d4cc'],40,{}), quilt=GX.mat('room:quilt','fabric',['#5a6278'],40,{});
    K.box(frame,664,0,8,WX,22,250,{solid:true}); K.B.box(frame,WX-12,0,0,WX,62,250,{ao:1});
    K.B.box(sheet,668,22,12,WX-12,36,246,{ao:0.9}); K.B.box(sheet,700,36,18,WX-16,46,70,{ao:0.85});
    K.B.box(quilt,664,36,92,WX-12,43,252,{ao:0.85}); K.B.box(quilt,660,8,92,668,43,252,{ao:0.8});
    K.box(frame,604,0,6,652,40,52,{solid:true}); K.B.box(GX.plain('lampbase','#3a3430'),620,40,22,636,44,38,{ao:1});
    K.B.cyl(GX.plain('lampstem','#8a8070',{shiny:40}),628,44,30,1.6,1.6,20,6,{});
    K.B.cyl(GX.plain('lampshade','#d8c8a4'),628,62,30,13,8,16,12,{open:true});
    E.bulb=K.glow(628,66,30,26,'#ffd9a0',0,{});
    E.lamp=K.light(628,72,40,'#ffcf90',0,560,{on:()=>E.light>0.01});
    // the street lamp outside the window, faint and cold, so you read as a shape in the dark
    E.street=K.light(560,150,60,'#8ea4ec',1500,420,{});
    E.room=K.light(420,186,170,'#ffd8a8',0,820,{on:()=>E.light>0.01});
    // the rug, the low table with a mug and your phone face down; the shelf with the photo
    K.S.quad(GX.mat('room:rug','fabric',['#5c4a58'],40,{}),[250,0.4,292],[470,0.4,292],[470,0.4,150],[250,0.4,150]);
    kit.table(K,300,198,404,252,24,{});
    K.B.cyl(GX.plain('mug','#c8d0d8',{shiny:50}),330,24,220,5,5,9,10,{}); K.B.cyl(GX.plain('mugin','#3a2a20'),330,32.2,220,4.2,4.2,0.6,10,{});
    K.B.box(GX.plain('phone','#1c1c22',{shiny:60,spec:0.3}),360,24,214,376,25.4,240,{ao:1});
    kit.shelf(K,190,300,2,26,84,{n:3});
    const photo=GX.decal('end:photo',40,32,(c,w,h)=>{ c.fillStyle='#e9dcc0'; c.fillRect(0,0,w,h); c.fillStyle='#b8a888'; c.fillRect(2,2,w-4,h-4);
      const g=c.createLinearGradient(0,0,0,h); g.addColorStop(0,'#9fb2d8'); g.addColorStop(1,'#d8c8a8'); c.fillStyle=g; c.fillRect(3,3,w-6,h-6);
      c.fillStyle='#3c3646'; c.beginPath(); c.arc(15,13,4,0,PI*2); c.fill(); c.fillRect(10,17,10,12);
      c.fillStyle='#111'; c.beginPath(); c.arc(28,23,4.4,0,PI*2); c.fill(); c.fillRect(23,23,9,6); c.beginPath(); c.moveTo(25,20); c.lineTo(26,16); c.lineTo(28,19); c.fill(); c.beginPath(); c.moveTo(29,19); c.lineTo(31,16); c.lineTo(32,20); c.fill(); });
    K.B.box(GX.plain('photoframe','#3a2a1e'),222,84,6,262,116,10,{ao:1});
    K.B.quad(GX.decalMat('lit'),[224,86,10.2],[260,86,10.2],[260,114,10.2],[224,114,10.2],{uv:photo});
    kit.plant(K,330,22,0.9);
    // her bed by the shelf, waiting
    kit.catBed(K,150,268,20);
    YOUP=buildYou(K);
    K.motes(380,600,10,170,10,200,22,'#c8d4ff');
  },
  // you are lit by what falls where you sit (never quite black), with a soft shadow on the boards
  draw(K,dt,D,A){ if(!YOUP) return; const c=GX.lightAt(YOU.x-22,46,YOU.z+8,LIT), lum=Math.max(c[0],c[1],c[2]), lo=0.1, k=lum<lo?lo/Math.max(lum,1e-4):1;
    YOUP.mat.color.setRGB(Math.min(2,c[0]*k*1.2+0.01),Math.min(2,c[1]*k*1.2+0.012),Math.min(2,c[2]*k*1.2+0.02));
    D.fl(YOU.x-26,0.6,YOU.z+3,58,15,0.02,0.015,0.05,0.5);
    // On the outside of the window, behind the muntins. Fade with the rain bus.
    if(E.rain>0.01) for(let i=0;i<10;i++){
      const t=(E.t*(0.94+i%4*0.18)+i*0.39)%1;
      const x=444+(i*37%97)-4*t, y=154-74*t;
      A.q(x,y,-18,1.2,0,0,0.35,5,0,0.52,0.74,1,0.34*E.rain,GX.FX.RAIN);
    }
  },
  ambience(S,R){ if(R.msg==='ending'&&E.rain>0.01) S.loop('rainwin','rain-window',0.55*E.rain,0,1,4800); },
  gims:[]
};

// ---------------------------------------------------------------- the light coming on
const DARK={sky:'#36406a',gnd:'#1e1a18',hemi:1.6,key:2.2,keyCol:'#9aacdc',exp:1.15,sat:0.92,tint:'#f4f4ff',lift:'#090b18'};
const WARM={sky:'#a08a78',gnd:'#4a3628',hemi:1.9,key:0.7,keyCol:'#a8b4d8',exp:1.22,sat:1.0,tint:'#fff4e6',lift:'#120c08'};
const lin=h=>GX.lin(h);
function lerpCol(a,b,k){ const x=lin(a), y=lin(b); return [lerp(x[0],y[0],k),lerp(x[1],y[1],k),lerp(x[2],y[2],k)]; }
function hex(c){ const f=v=>Math.round(clamp(Math.pow(clamp(v,0,1),1/2.2),0,1)*255).toString(16).padStart(2,'0'); return '#'+f(c[0])+f(c[1])+f(c[2]); }
function applyLight(k){
  const L=GX.L, lk=W().def.look;
  const sky=lerpCol(DARK.sky,WARM.sky,k), gnd=lerpCol(DARK.gnd,WARM.gnd,k);
  L.amb=sky; L.gnd=gnd; L.hemiI=lerp(DARK.hemi,WARM.hemi,k);
  L.hemi.color.setRGB(sky[0],sky[1],sky[2]); L.hemi.groundColor.setRGB(gnd[0],gnd[1],gnd[2]); L.hemi.intensity=L.hemiI;
  const kc=lerpCol(DARK.keyCol,WARM.keyCol,k); L.keyCol=kc; L.keyI=lerp(DARK.key,WARM.key,k); L.key.color.setRGB(kc[0],kc[1],kc[2]); L.key.intensity=L.keyI;
  lk.exposure=lerp(DARK.exp,WARM.exp,k); lk.sat=lerp(DARK.sat,WARM.sat,k);
  lk.tint=hex(lerpCol(DARK.tint,WARM.tint,k)); lk.lift=hex(lerpCol(DARK.lift,WARM.lift,k));
  E.lamp.i=3400*k; E.room.i=2600*k; E.bulb.a=0.55*k; E.street.i=1500*(1-0.6*k);
}

// ---------------------------------------------------------------- the scene
function startEnding(){
  const r=R(), n=N();
  E.stats={deaths:r.run.deaths||0,lives:clamp(r.lives||1,1,LIVES),time:r.run.time||0,practice:!!r.run.practice};
  if(!NX.noSave) NX.markCleared();
  r.msg='ending'; r.endCat=true; r.paused=false;
  const p=P(); if(p){ p.setHud(false); p.hideQuote(); }
  if(AU&&AU.stopMusic) AU.stopMusic(1.2);
  NX.buildStage(DEF);
  const S=window.NX_SOUND; if(S&&S.stage) S.stage(DEF);
  Object.assign(E,{on:true,t:0,phase:'enter',light:0,lightTo:0,rain:1,look:0,lookTo:0,hand:0,handTo:0,closer:false,opened:false,path2:false,closeDone:false,idx:-1,lineAt:0,shown:0,
    lines:lines(E.stats.deaths,E.stats.lives),path:[[DOOR_X,40],[NINE_AT.x-90,NINE_AT.z+6],[NINE_AT.x,NINE_AT.z]],pi:0,doorK:0,music:false,mew:false,credits:false,tapAt:0});
  applyLight(0);
  Object.assign(n,{x:DOOR_X,z:-30,y:0,vx:0,vz:0,vy:0,dir:2,ground:true,walk:0,step:0,land:0,dead:0,clear:false,idle:0,fade:1,sq:0,sqv:0,spawn:0,on:null});
  r.fade=1; r.shake=0;
  cam(true,0);
  const el=document.getElementById('endingText'); if(el){ el.className=''; el.textContent=''; }
}
NX.startEnding=startEnding;

// the camera: from the door to the two of you, then in close; set straight onto R (draw() reads it)
function cam(snap,dt){
  const r=R(), n=N(), c=NX.cam&&NX.cam(); if(!c) return;
  const t=E.t;
  // where it looks and how close it is: following her across the room, then the two of you
  const k=ease(clamp((n.x-DOOR_X)/(NINE_AT.x-DOOR_X),0,1)), talk=E.phase==='talk'||E.phase==='outro'?ease(clamp((t-E.talkT)/9,0,1)):0;
  let x=lerp(DOOR_X+150,(NINE_AT.x+YOU.x)/2-10,k), z=lerp(120,206,k), zm=lerp(1.05,1.55,k)+0.18*talk;
  if(E.phase==='outro'){ const o=ease(clamp((t-E.outroT)/4,0,1)); zm-=0.35*o; z-=10*o; }
  x+=6*Math.sin(t*0.13); z+=4*Math.sin(t*0.09);
  const back=Math.max(1,1.9/c.aspect), H=26+444*back/zm, D=603*back/zm;
  const a=snap?1:1-Math.exp(-2.2*dt);
  r.camX+= (x-r.camX)*a; r.camZ+=(z-r.camZ)*a; r.camY+=((talk>0?14:6)-r.camY)*a;
  r.camH=r.camH===undefined||snap?H:r.camH+(H-r.camH)*a; r.camD=r.camD===undefined||snap?D:r.camD+(D-r.camD)*a;
}

// Nine walking: to each point of the path in turn, at a walk, her paws on the boards
function walk(dt,sp){
  const n=N(), p=E.path[E.pi]; if(!p) { n.vx=n.vz=0; return true; }
  const dx=p[0]-n.x, dz=p[1]-n.z, d=Math.hypot(dx,dz);
  if(d<2){ E.pi++; return !E.path[E.pi]; }
  const v=Math.min(sp,d*6); n.vx=dx/d*v; n.vz=dz/d*v; n.x+=n.vx*dt; n.z+=n.vz*dt; n.walk+=v*dt;
  const a=Math.atan2(dz,dx); n.dir=((Math.round(a/(PI/4))%8)+8)%8;
  const st=Math.floor(n.walk/14)%4;
  if(st!==n.step&&(st===0||st===2)&&n.fade<0.5){
    const S=window.NX_SOUND; if(S&&S.paw) S.paw('wood',0.55);
    NX.fx.pawPrint('wood',st);
  }
  n.step=st;
  n.idle=0; return false;
}

NX.endingSim=function(dt){
  if(!E.on) return;
  const r=R(), n=N(); E.t+=dt; const t=E.t;
  r.fade=Math.max(0,r.fade-dt*0.8);
  // the door opens, she steps in out of the light, crosses the room and sits in front of you
  if(E.phase==='enter'){
    E.doorK=Math.min(1,Math.max(0,(t-0.5)/1.1)); E.door.set(ease(E.doorK));
    if(t>0.5&&!E.opened){ E.opened=true; const S=window.NX_SOUND; if(S&&S.sfx) S.sfx('door-open',0.8,null); }
    if(t>1.0&&!E.music){ E.music=true; if(AU&&AU.musicBox) AU.musicBox(); }
    if(t>1.5){ n.fade=Math.max(0,n.fade-dt*2.2); if(walk(dt,92)){ E.phase='arrive'; E.arriveT=t; n.vx=n.vz=0; n.dir=0; } }
  } else if(E.phase==='arrive'){
    n.idle+=dt;
    if(!E.mew&&t-E.arriveT>0.5){ E.mew=true; if(AU&&AU.play) AU.play('mew',0.55); }
    if(t-E.arriveT>1.4){ E.phase='talk'; E.talkT=t; E.lineAt=t+0.3; }
  } else if(E.phase==='talk'){
    n.idle=Math.max(n.idle,3)+dt;
    if(t>=E.lineAt) nextLine();
  } else if(E.phase==='outro'){
    n.idle+=dt;
    if(t-E.outroT>4.6&&!E.credits) showCredits();
  }
  // the door swings back a little once she is in
  if(E.phase!=='enter'&&E.doorK>0.25){ E.doorK=Math.max(0.25,E.doorK-dt*0.35); E.door.set(ease(E.doorK)); }
  // after 「ただいま」 she comes the last bit, to your feet, and curls up
  if(E.closer&&!E.closeDone){ if(!E.path2){ E.path2=true; E.path=[[YOU.x-62,YOU.z+10]]; E.pi=0; }
    if(walk(dt,48)){ E.closeDone=true; n.vx=n.vz=0; n.dir=0; n.idle=0; } }
  E.light+=(E.lightTo-E.light)*(1-Math.exp(-dt*0.9)); if(E.lightTo>0&&E.light>0.995) E.light=1;
  E.rain=Math.max(0,1-E.light*1.15);
  E.look+=(E.lookTo-E.look)*(1-Math.exp(-dt*1.6));
  E.hand+=(E.handTo-E.hand)*(1-Math.exp(-dt*1.2));
  // you: breathing; the head lifting from your knees toward her; a blink now and then; your hand
  if(YOUP){ const L=E.look, H=E.hand>0.5, bl=L>0.95&&(t%4.3)<0.14;
    YOUP.set(L<0.3?0:L<0.75?1:H?(bl?5:4):(bl?3:2));
    YOUP.mesh.scale.set(1,(1+0.008*Math.sin(t*1.25))/Math.cos(r.camTilt||0.63),1); }
  cam(false,dt);
};
NX.endingFrame=function(dt){ if(E.on) applyLight(E.light); };

// one line at a time at the bottom of the screen: your words pale blue, hers warm white
function nextLine(){
  const el=document.getElementById('endingText');
  if(E.idx>=0&&el) el.classList.remove('on');
  E.idx++;
  if(E.idx>=E.lines.length){ E.phase='outro'; E.outroT=E.t; return; }
  const [who,text,fx]=E.lines[E.idx];
  setTimeout(()=>{ if(!E.on||!el) return; el.textContent=text; el.className=who==='you'?'you on':'on'; },E.idx?450:0);
  if(fx) fx();
  E.shown=E.t; E.lineAt=E.t+Math.max(3.0,1.6+text.length*0.13);
}
function tap(){
  if(!E.on) return;
  const now=performance.now(); if(now-E.tapAt<250) return; E.tapAt=now;
  if(E.credits){ closeCredits(); return; }
  if(E.phase==='talk'&&E.idx>=0&&E.t-E.shown>0.6){ E.lineAt=Math.min(E.lineAt,E.t+0.05); const S=window.NX_SOUND; if(S&&S.ui) S.ui('ui-page',0.6); }
}
NX.endingTap=tap;
document.addEventListener('pointerdown',e=>{ if(!E.on||R().msg!=='ending') return; if(e.target&&e.target.closest&&e.target.closest('.sheet,#pauseBtn')) return; tap(); });

// ---------------------------------------------------------------- the credits
function fmt(s){ s=Math.max(0,Math.floor(s)); const h=Math.floor(s/3600), m=Math.floor(s%3600/60), x=s%60; return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0'); }
function showCredits(){
  E.credits=true;
  const el=document.getElementById('endingText'); if(el) el.className='';
  const c=document.getElementById('credits'); if(!c) return;
  const lv=c.querySelector('.lives'); lv.replaceChildren();
  const icon=P()&&P().icon?P().icon():'';
  for(let i=0;i<LIVES;i++){ const im=document.createElement('img'); im.alt=''; if(icon) im.src=icon; if(i>=E.stats.lives) im.classList.add('used'); lv.appendChild(im); }
  const st=c.querySelector('.stats'); st.replaceChildren();
  for(const t of ['死んだ回数　'+E.stats.deaths,'持って帰った命　'+E.stats.lives+' / '+LIVES,'プレイ時間　'+fmt(E.stats.time)]){ const d=document.createElement('div'); d.textContent=t; st.appendChild(d); }
  c.querySelector('.thanks').textContent=E.stats.practice?'ステージ選択からの記録です':'ここまで歩いてくれて　ありがとう';
  c.classList.add('show'); c.setAttribute('aria-hidden','false');
  E.tapAt=performance.now()+900;
}
function closeCredits(){
  const c=document.getElementById('credits'); if(c){ c.classList.remove('show'); c.setAttribute('aria-hidden','true'); }
  E.on=false; E.credits=false;
  const S=window.NX_SOUND; if(S&&S.ui) S.ui('ui-close',0.6);
  if(R().toTitle) R().toTitle(); else NX.toTitle();
}
// (for looking at the room in tests: the light on, your head up, your hand out)
NX.endingDebug=function(){ E.lightTo=1; E.lookTo=1; E.handTo=1; };
})();
