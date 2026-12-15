// nekoNine EXTRA: the traps of nights 2 to 10, the flat game's traps turned to be seen from above.
// Same shape as gimmicks.js: make(def, K) → state; reset(g); sim(g, dt); draw(g, dt, D, A, now).
// Most wait until Nine crosses def.at (going right), so a checkpoint past one never sets it off.
(function(){
'use strict';
const T=window.THREE, GX=window.NX_GFX, NX=window.NX=window.NX||{}; NX.G=NX.G||{};
const G=NX.G, TAU=Math.PI*2, TILE=40;
const N=()=>NX.N, R=()=>NX.R, W=()=>NX.W, F=()=>NX.fx, SND=()=>window.NX_SOUND;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const part=(K,fill,o)=>NX.part(K,fill,o);
const lin=GX.lin;
// Most hazards use a forgiving head height. Closing solids need the full
// height, or depenetration can push her out before the crush registers.
function hits(x0,x1,z0,z1,y0,y1,pad,head=0.8){ const n=N(); if(n.dead||n.clear) return false;
  const cr=NX.K.CR-(pad===undefined?3:pad), cx=clamp(n.x,x0,x1), cz=clamp(n.z,z0,z1);
  return (n.x-cx)*(n.x-cx)+(n.z-cz)*(n.z-cz)<cr*cr&&n.y<y1&&n.y+NX.K.BODY*head>y0; }
// crossing def.at going right (not standing past it when she starts again)
function crossed(g,at){ const n=N(); if(at===undefined) return !n.dead; if(g.px===undefined){ g.px=n.x; return false; }
  const c=!n.dead&&g.px<at&&n.x>=at; g.px=n.x; return c; }
function tone(f,dur,vol,type,f2,x){ const s=SND(); if(s&&s.tone&&!R().msg) s.tone(f,dur,vol,type,f2,x===undefined?0:x-R().camX); }
function hum(id,vol,f,o,x){ const s=SND(); if(!s||!s.hum||R().msg) return; let v=vol; if(x!==undefined) v*=Math.max(0,1-Math.abs(x-N().x)/700); if(v>0.002) s.hum(id,v,f,o); }
function near(x,r){ return Math.abs(N().x-x)<r; }
// a timed hazard: idle → warn → on, over and over (period), once armed
function phase(g,d,dt){
  if(!g.armed){ if(d.at===undefined||crossed(g,d.at)) g.armed=true; else return 'idle'; }
  if(d.always) return 'on';
  g.ct=(g.ct===undefined?(d.phase||0):g.ct)+dt; const P=d.period||3, on=d.on||0.8, w=d.warn===undefined?0.6:d.warn, t=g.ct%P;
  g.pt=t; return t<P-w-on?'idle':t<P-on?'warn':'on';
}

// ================================================================ things that fall
// A shadow grows where it will land (where Nine is going, if aimed), then it comes down: a pot, a
// rock, a sign, a block, a bell, a lamp. Some stay where they fall (something to walk round).
const FALL={
  pot:{rx:11,rz:11,h:24,key:'fallblock:pot',snd:'pot',parts:'chip',stay:false,build(b){
    b.cyl(GX.plain('terracotta','#a8603e'),0,0,0,8,11,15,10,{ao:0.8}); b.cyl(GX.plain('soil','#3a2a1e'),0,14.6,0,10,10,0.6,10,{});
    for(let i=0;i<5;i++){ const a=i*1.3; b.box(GX.plain('potleaf','#4f7a3e'),Math.cos(a)*5-2.5,15,Math.sin(a)*4-2.5,Math.cos(a)*5+2.5,22+i%3*3,Math.sin(a)*4+2.5,{ao:0.85}); } }},
  rock:{rx:17,rz:15,h:26,key:'fallblock:rock',snd:'blockfall',parts:'stone',stay:true,build(b){
    const m=GX.mat('rock','stone',['#6a6660',{grout:'#4a4642'}],40,{}); b.box(m,-17,0,-15,17,18,15,{}); b.box(m,-12,18,-10,12,26,9,{}); b.box(m,-19,4,-8,-15,14,8,{ao:0.8}); }},
  stone:{rx:15,rz:15,h:22,key:'fallblock:rock',snd:'blockfall',parts:'stone',stay:true,build(b){
    const m=GX.mat('sewerstone','bricks',['#5e6a62','#3a443e'],40,{}); b.box(m,-15,0,-15,15,22,15,{}); }},
  sign:{rx:36,rz:22,h:7,key:'fallblock:sign',snd:'blockfall',parts:'glass',stay:true,build(b){
    b.box(GX.plain('signframe','#4a4e58',{shiny:30}),-36,0,-22,36,6,22,{});
    const r=GX.decal('adsign',72,44,(c,W,H)=>{
      c.fillStyle='#f6c64a'; c.fillRect(0,0,W,H);
      for(let y=0;y<H;y+=2){
        c.fillStyle='#ef904a'; c.fillRect(42-y,y,W,2);
        c.fillStyle='#e8584a'; c.fillRect(70-y,y,W,2);
      }
      c.fillStyle='#fff8e8'; c.fillRect(6,8,40,6); c.fillRect(6,18,29,4);
      c.fillStyle='#2a2a40'; c.font='bold 13px sans-serif'; c.textAlign='center'; GX.inkText(c,'SALE',W/2,H*0.86);
      GX.disc(c,58,15,9,'#fff'); });
    b.quad(GX.decalMat('lit'),[-33,6.2,19],[33,6.2,19],[33,6.2,-19],[-33,6.2,-19],{uv:r}); }},
  block:{rx:20,rz:20,h:30,key:'crush',snd:'blockfall',parts:'stone',stay:true,build(b){
    const m=GX.mat('concblock','concrete',['#8a8680'],40,{}); b.box(m,-20,0,-20,20,30,20,{}); b.box(GX.plain('hookring','#3a3a40'),-3,30,-3,3,36,3,{ao:1}); }},
  bell:{rx:30,rz:30,h:46,key:'bell',snd:'bellslam',parts:'spark',stay:true,build(b){
    const m=GX.plain('bronze','#8a6a2e',{shiny:70,spec:0.6}); b.cyl(m,0,0,0,30,22,30,20,{ao:0.7}); b.cyl(m,0,30,0,22,12,12,20,{}); b.cyl(m,0,42,0,6,6,6,10,{});
    b.cyl(GX.plain('bronzerim','#a8843a',{shiny:80,spec:0.7}),0,0,0,32,31,4,20,{open:true}); }},
  lamp:{rx:15,rz:15,h:26,key:'pendulum:lamp',snd:'glass',parts:'glass',stay:false,build(b){
    b.cyl(GX.plain('lampshade2','#d8c8a0'),0,6,0,15,6,14,14,{open:true}); b.cyl(GX.plain('bulb','#fff0c8',{glow:2.2}),0,4,0,4,4,6,8,{}); }},
};
G.fall={
  make(d,K){ const k=FALL[d.kind||'rock'], s=d.s||1;
    const g={d,k,s,rx:k.rx*s,rz:k.rz*s,h:k.h*s,x:d.x,z:d.z,y:0,vy:0,st:'wait',t:0};
    g.m=part(K,b=>k.build(b),{cast:true}); g.m.scale.setScalar(s); g.m.visible=false; return g; },
  reset(g){ Object.assign(g,{st:'wait',t:0,y:0,vy:0,x:g.d.x,z:g.d.z,boxes:null,px:undefined}); g.m.visible=false; g.m.position.set(g.x,0,g.z); g.m.rotation.set(0,0,0); },
  sim(g,dt){ const n=N(), d=g.d;
    if(g.st==='wait'){ if(crossed(g,d.at)){ g.st='warn'; g.t=0;
        if(d.aim){ const L=d.lead===undefined?0.3:d.lead; g.x=clamp(n.x+n.vx*L+(d.dx||0),d.x0||0,d.x1||W().WX); g.z=clamp(n.z+n.vz*L,g.rz+6,W().WZ-g.rz-6); }
        if(d.whoosh!==false&&AU()) AU().whoosh(0.7,0.05,900); } return; }
    if(g.st==='warn'){ g.t+=dt; if(g.t>=(d.warn||0.65)){ g.st='fall'; g.t=0; g.y=d.h||360; g.vy=-200; g.m.visible=true; } return; }
    if(g.st==='fall'){ g.vy-=2600*dt; g.y+=g.vy*dt;
      if(hits(g.x-g.rx,g.x+g.rx,g.z-g.rz,g.z+g.rz,Math.max(0,g.y),g.y+g.h)) NX.die(g.k.key,{vy:0,shake:9,parts:g.k.parts});
      if(g.y<=0){ g.y=0; g.st='down'; g.t=0; F().snd(g.k.snd,1,g.x); F().shake(g.k.stay?6:3);
        GX.emit(g.k.parts,g.x,4,g.z,g.k.stay?8:16,120,140); GX.emit('dust',g.x,2,g.z,12,140,40,true);
        if(g.d.kind==='pot') GX.emit('leaf',g.x,6,g.z,6,70,90);
        if(!g.k.stay){ g.m.visible=false; } else g.boxes=[{x0:g.x-g.rx,x1:g.x+g.rx,z0:g.z-g.rz,z1:g.z+g.rz,y0:0,y1:g.h,top:g.h<=NX.K.STEP+1||g.d.top===true,sfc:'stone'}]; }
      return; }
    if(g.st==='down') g.t+=dt;
  },
  draw(g,dt,D,A){
    g.m.position.set(g.x,g.y,g.z);
    if(g.st==='fall'&&g.d.spin) g.m.rotation.y+=dt*g.d.spin;
    if(g.st==='warn'||g.st==='fall'){ const k=g.st==='warn'?Math.min(1,g.t/(g.d.warn||0.65))*0.55:0.55+0.45*(1-clamp(g.y/(g.d.h||360),0,1));
      D.fl(g.x,0.7,g.z,g.rx*(0.5+0.8*k),g.rz*(0.5+0.8*k),0.01,0.01,0.02,0.2+0.6*k);
      NX.warnFrame(D,A,g.x-g.rx,g.z-g.rz,g.x+g.rx,g.z+g.rz,0.56+0.44*k); }
    if(g.st==='down'&&!g.k.stay&&g.t<6) D.fl(g.x,0.5,g.z,g.rx*1.3,g.rz*1.1,0.12,0.08,0.06,0.5*Math.max(0,1-g.t/6));
  }
};
const AU=()=>window.NEKO_AUDIO&&window.NEKO_AUDIO.ready?window.NEKO_AUDIO:null;

// ================================================================ a truck that backs out
// Parked nose-in in a garage in the back wall. As Nine comes by it backs out across the lane with
// its reversing beep, stops, then pulls back in; while she is near it keeps doing it.
G.truck={
  make(d,K){ const L=d.len||150, w=(d.x1-d.x0), x0=d.x0, x1=d.x1;
    const g={d,L,zr:d.zIn||-6,st:'idle',t:0,beep:0};
    g.m=part(K,b=>{ const body=GX.plain('truck:'+(d.col||'#d8d4c8'),d.col||'#d8d4c8',{shiny:30,spec:0.2}), dark=GX.plain('truckdark','#2a2c32');
      b.box(body,0,10,-L,w,86,-L*0.32,{}); b.box(GX.mat('truckbox','vboards',[d.col||'#d8d4c8'],40,{}),0,10,-L*0.32-0.01,w,88,0,{});
      b.box(dark,4,0,-L+6,16,14,-L+30,{ao:1}); b.box(dark,w-16,0,-L+6,w-4,14,-L+30,{ao:1}); b.box(dark,4,0,-30,16,14,-8,{ao:1}); b.box(dark,w-16,0,-30,w-4,14,-8,{ao:1});
      b.box(GX.plain('bumper','#4a4c52',{shiny:40}),-1,8,-3,w+1,16,2,{ao:1});
      for(const lx of [6,w-14]) b.box(GX.plain('taillight','#ff3a2a',{glow:1.3}),lx,22,0,lx+8,30,0.8,{ao:1});
      b.box(GX.plain('stripe','#e8a030'),0,40,0.02,w,44,0.4,{ao:1});
    },{cast:true});
    g.m.position.set(x0,0,g.zr);
    g.rev=K.light(x0+w/2,24,40,'#fff4e0',0,260,{});
    return g; },
  reset(g){ Object.assign(g,{st:'idle',t:0,zr:g.d.zIn||-6,px:undefined,armed:false}); g.m.position.z=g.zr; },
  sim(g,dt){ const d=g.d, n=N(), out=d.zOut||220;
    if(!g.armed){ if(crossed(g,d.at)) g.armed=true; else { g.boxes=this.box(g); return; } }
    const nearby=n.x>d.at-120&&n.x<d.x1+260&&!n.dead;
    const backing=g.st==='out';
    g.t+=dt;
    if(g.st==='idle'&&g.t>(d.rest===undefined?0.6:d.rest)&&nearby){ g.st='warn'; g.t=0; }
    else if(g.st==='warn'&&g.t>(d.warn||0.8)){ g.st='out'; g.t=0; F().snd('door',0.3,g.d.x0); }
    else if(g.st==='out'){ g.zr=Math.min(out,g.zr+(d.speed||170)*dt); if(g.zr>=out){ g.st='hold'; g.t=0; F().shake(2); } }
    else if(g.st==='hold'&&g.t>(d.hold||1.1)){ g.st='in'; g.t=0; }
    else if(g.st==='in'){ g.zr=Math.max(d.zIn||-6,g.zr-(d.speedIn||130)*dt); if(g.zr<=(d.zIn||-6)){ g.st='idle'; g.t=0; } }
    if(g.st==='warn'||g.st==='out'){ g.beep-=dt; if(g.beep<=0){ g.beep=0.42; tone(1180,0.2,0.05,'square',0,(d.x0+d.x1)/2); } }
    if((backing||g.st==='out')&&hits(d.x0,d.x1,g.zr-g.L,g.zr+2,0,90,1)) NX.die('wall:truck',{vz:420,vy:260,shake:10});
    g.boxes=this.box(g);
  },
  box(g){ const d=g.d; return [{x0:d.x0,x1:d.x1,z0:g.zr-g.L,z1:g.zr,y0:0,y1:90,top:false,vz:g.st==='out'?(d.speed||170):0}]; },
  draw(g,dt,D,A,now){ const d=g.d, w=d.x1-d.x0, on=g.st==='warn'||g.st==='out'||g.st==='hold';
    g.m.position.z=g.zr; g.rev.z=g.zr+30; g.rev.i=on?700:0;
    D.fl(d.x0+w/2,0.6,g.zr-g.L/2,w*0.62,g.L*0.55,0.01,0.01,0.02,0.55);
    if(on){ for(const lx of [10,w-10]) { A.bb(d.x0+lx,26,g.zr+1,4,1.6,1.5,1.3,0.9); A.bb(d.x0+lx,26,g.zr+1,16,1.4,1.3,1.1,0.25); }
      const bl=Math.floor(now*4)%2; for(const lx of [2,w-2]) A.bb(d.x0+lx,46,g.zr-6,bl?5:3,1.8,1.0,0.2,bl?0.9:0.3);
      A.fl(d.x0+w/2,0.6,g.zr+34,w*0.6,34,1,0.95,0.85,0.14); }
  }
};

// ================================================================ trains through a crossing
// The tracks run across the strip (back to front). Bells and red lamps, the bars come down, a train;
// the bars lift a moment... and a second one from the other way.
G.train={
  make(d,K){ const w=d.x1-d.x0, Lc=230, cars=d.cars||3;
    const g={d,st:'quiet',t:0,z:-9999,dir:1,bars:0,bell:0,L:Lc*cars+20*(cars-1)};
    g.m=part(K,b=>{ const body=GX.plain('trainbody','#c8ccd4',{shiny:40,spec:0.3}), roof=GX.mat('trainroof','metal',['#8a9098'],80,{}), stripe=GX.plain('trainstripe','#3a8a5a');
      for(let i=0;i<cars;i++){ const z0=-(i*(Lc+20)), z1=z0-Lc;
        b.box(body,4,10,z1,w-4,92,z0,{skip:'t'}); b.box(roof,4,92,z1,w-4,98,z0,{ao:1});
        b.box(stripe,3.6,34,z1+2,4.2,42,z0-2,{ao:1}); b.box(stripe,w-4.2,34,z1+2,w-3.6,42,z0-2,{ao:1});
        b.box(GX.plain('trainwin','#cfe2ff',{glow:1.25}),3.4,50,z1+16,4.1,76,z0-16,{ao:1}); b.box(GX.plain('trainwin','#cfe2ff',{glow:1.25}),w-4.1,50,z1+16,w-3.4,76,z0-16,{ao:1});
        b.box(GX.plain('pantograph','#3a3c42'),w/2-14,98,z1+60,w/2+14,104,z1+70,{ao:1}); }
      b.box(GX.plain('trainface','#2a2e36',{shiny:60,spec:0.5}),6,40,-0.5,w-6,80,1,{ao:1});
      b.box(GX.plain('trainface','#2a2e36',{shiny:60,spec:0.5}),6,40,-g.L-1,w-6,80,-g.L+0.5,{ao:1});
    },{cast:true});
    g.m.visible=false;
    // the crossing: lamps on posts at both sides, bars
    g.post=[]; for(const px of [d.x0-26,d.x1+26]) for(const pz of [16,W().WZ-16]){
      K.box(GX.plain('xpost','#e8e4dc'),px-2,0,pz-2,px+2,70,pz+2,{solid:true});
      K.B.box(GX.plain('xsign','#2a2a2a'),px-9,72,pz-1,px+9,82,pz+1,{ao:1}); g.post.push([px,pz]); }
    g.barL=part(K,b=>{ for(let i=0;i<10;i++) b.box(GX.plain(i%2?'barY':'barK',i%2?'#f0c020':'#1a1a1a'),-2,-2,i*((W().WZ-40)/10),2,2,(i+1)*((W().WZ-40)/10),{ao:1}); },{cast:true});
    g.barR=part(K,b=>{ for(let i=0;i<10;i++) b.box(GX.plain(i%2?'barY':'barK',i%2?'#f0c020':'#1a1a1a'),-2,-2,-(i+1)*((W().WZ-40)/10),2,2,-i*((W().WZ-40)/10),{ao:1}); },{cast:true});
    g.barL.position.set(d.x0-26,40,20); g.barR.position.set(d.x1+26,40,W().WZ-20);
    g.red=[K.light(d.x0-26,76,40,'#ff2a1a',0,220,{}),K.light(d.x1+26,76,W().WZ-40,'#ff2a1a',0,220,{})];
    g.head=K.light((d.x0+d.x1)/2,40,0,'#fff2d8',0,420,{});
    // the rails
    const rail=GX.plain('railsteel','#8a8c92',{shiny:60,spec:0.4}), tie=GX.mat('ties','boards',['#4a3a2c',{h:10}],40,{});
    for(let z=-40;z<W().WZ+60;z+=22) K.S.box(tie,d.x0+6,-0.4,z,d.x1-6,0.6,z+9,{ao:1});
    for(const rx of [d.x0+w*0.26,d.x1-w*0.26]) K.S.box(rail,rx-2,0,-60,rx+2,3.4,W().WZ+60,{ao:1});
    return g; },
  reset(g){ Object.assign(g,{st:'quiet',t:0,z:-9999,bars:0,armed:false,px:undefined,run:0}); g.m.visible=false; },
  sim(g,dt){ const d=g.d, n=N(), WZ=W().WZ;
    if(!g.armed){ if(crossed(g,d.at)){ g.armed=true; g.st='bell'; g.t=0; g.run=0; } else return; }
    g.t+=dt; const sp=d.speed||1150;
    // the plan: bells, a train one way; a breath with the bars half up; bells, the other way; quiet
    if(g.st==='bell'&&g.t>(g.run===1?(d.warn2||0.5):(d.warn||1.8))){ g.st='pass'; g.t=0; g.dir=g.run===1?-1:1; g.z=g.dir>0?-260:WZ+g.L+260; g.m.visible=true; g.m.rotation.y=g.dir>0?0:Math.PI; F().snd('train',1,(d.x0+d.x1)/2); }
    else if(g.st==='pass'){ g.z+=g.dir*sp*dt; const done=g.dir>0?g.z-g.L>WZ+300:g.z+g.L<-300;
      if(done){ g.m.visible=false; g.run++; if(g.run===1){ g.st='breath'; g.t=0; } else { g.st='quiet'; g.t=0; } } }
    else if(g.st==='breath'&&(g.t>(d.breath||0.9)||(d.onStep&&n.x>d.x0-NX.K.CR&&n.x<d.x1+NX.K.CR&&!n.dead))){ g.st='bell'; g.t=g.t>(d.breath||0.9)?0:(d.warn2||0.5)-(d.onStep||0.2); }
    else if(g.st==='quiet'&&g.t>(d.quiet||3.2)&&n.x>d.at-160&&n.x<d.x1+420){ g.st='bell'; g.t=0; g.run=0; }
    // the train's body
    if(g.st==='pass'){ const zf=g.z, zb=g.dir>0?g.z-g.L:g.z+g.L; const z0=Math.min(zf,zb), z1=Math.max(zf,zb);
      if(hits(d.x0+4,d.x1-4,z0,z1,0,100,1)) NX.die('train',{vz:g.dir*700,vy:300,shake:12,flash:'#fff2e0'}); }
    const want=g.st==='bell'||g.st==='pass'?1:g.st==='breath'?0.35:0; g.bars+=(want-g.bars)*Math.min(1,dt*(want>g.bars?3:2));
    if(g.st==='bell'||g.st==='pass'){ g.bell-=dt; if(g.bell<=0){ g.bell=0.34; g.alt=!g.alt; tone(g.alt?760:640,0.28,0.05,'triangle',0,(d.x0+d.x1)/2); } }
    if(g.st==='pass'){ const S=SND(); if(S&&S.hum&&!R().msg) S.hum('train',0.5*Math.max(0,1-Math.abs((d.x0+d.x1)/2-n.x)/900),140,{type:'lowpass',osc:46,oscV:0.3}); }
  },
  draw(g,dt,D,A,now){ const d=g.d, w=d.x1-d.x0, on=g.st==='bell'||g.st==='pass';
    g.m.position.set(g.dir>0?d.x0:d.x1,0,g.z);
    g.barL.rotation.x=-(1-g.bars)*1.45; g.barR.rotation.x=(1-g.bars)*1.45;
    const bl=Math.floor(now*2.95)%2;
    for(let i=0;i<g.post.length;i++){ const [px,pz]=g.post[i], lit=on&&((i%2)===bl); A.bb(px+(i<2?-4:4),77,pz+2,lit?5:2.4,lit?2.4:0.4,lit?0.3:0.06,lit?0.2:0.05,lit?1:0.5); if(lit) A.bb(px,77,pz+2,22,1.6,0.2,0.1,0.22); }
    g.red[0].i=on&&bl?900:0; g.red[1].i=on&&!bl?900:0;
    if(g.st==='pass'){ const zf=g.z; g.head.z=zf+g.dir*30; g.head.i=2600; A.fl(d.x0+w/2,0.6,zf+g.dir*70,w*0.55,60,1.1,1.0,0.85,0.25);
      for(const lx of [12,w-12]) { A.bb(d.x0+lx,52,zf+g.dir*1.2,4,2,1.9,1.6,1); A.bb(d.x0+lx,52,zf+g.dir*1.2,18,1.4,1.3,1.1,0.3); }
      const zb=g.dir>0?zf-g.L:zf+g.L; D.fl(d.x0+w/2,0.5,(zf+zb)/2,w*0.6,g.L*0.5,0.01,0.01,0.02,0.5); }
    else g.head.i=0;
  }
};

// ================================================================ a press
// A steel head on pistons over a striped patch: it shudders, slams down, waits, rises.
G.press={
  make(d,K){ const w=d.w||40, z0=d.z0||0, z1=d.z1||W().WZ, top=d.top||118;
    const g={d,w,z0,z1,y:top,top,st:'up'};
    g.m=part(K,b=>{ const steel=GX.mat('presshead','metal',['#5a5e66'],80,{}), haz=GX.mat('hazard','hazard',[{}],40,{});
      b.box(steel,-w/2,0,z0,w/2,64,z1,{ao:1}); b.box(haz,-w/2-0.3,46,z0,w/2+0.3,58,z1,{ao:1,skip:'t'});
      for(const pz of [z0+(z1-z0)*0.25,z0+(z1-z0)*0.75]) b.cyl(GX.plain('piston','#c8ccd2',{shiny:80,spec:0.6}),0,64,pz,7,7,420,12,{}); },{cast:true});
    K.S.box(GX.mat('hazardfloor','hazard',[{c:'#b89020'}],40,{}),-w/2+d.x-6,0,z0,w/2+d.x+6,0.3,z1,{ao:1});
    g.m.position.set(d.x,g.y,0); return g; },
  reset(g){ g.armed=false; g.ct=undefined; g.px=undefined; g.y=g.top; g.st='up'; g.slam=0; },
  sim(g,dt){ const d=g.d, p=phase(g,d,dt), was=g.st;
    if(p==='idle'){ g.st='up'; g.y+=(g.top-g.y)*Math.min(1,dt*2.2); }
    else if(p==='warn'){ g.st='warn'; g.y+=(g.top-8-g.y)*Math.min(1,dt*6); if(was!=='warn') F().snd('hydraulic',0.7,d.x); }
    else { if(was!=='down'){ g.st='slam'; } if(g.st==='slam'){ g.y=Math.max(0,g.y-1500*dt); if(hits(d.x-g.w/2,d.x+g.w/2,g.z0,g.z1,g.y,g.y+64,1,1)) NX.die('press',{vy:0,shake:12,parts:'spark'});
        if(g.y<=0){ g.st='down'; F().snd('crusher',1,d.x); F().shake(near(d.x,500)?7:2); GX.emit('dust',d.x,2,(g.z0+g.z1)/2,18,200,40,true); GX.emit('spark',d.x,4,g.z1,8,160,120); } } }
    g.boxes=[{x0:d.x-g.w/2,x1:d.x+g.w/2,z0:g.z0,z1:g.z1,y0:g.y,y1:g.y+64,top:false}];
  },
  draw(g,dt,D,A,now){ const d=g.d, sh=g.st==='warn'?Math.sin(now*70)*1.2:0;
    g.m.position.set(d.x+sh,g.y,0);
    const k=1-g.y/g.top; D.fl(d.x,0.65,(g.z0+g.z1)/2,g.w*0.5*(0.8+0.4*k),(g.z1-g.z0)*0.5,0.01,0.01,0.02,0.25+0.5*k);
    if(g.st==='warn'){
      NX.warnFrame(D,A,d.x-g.w/2,g.z0,d.x+g.w/2,g.z1,0.84);
      A.fl(d.x,0.8,(g.z0+g.z1)/2,g.w*0.7,(g.z1-g.z0)*0.52,1.2,0.3,0.1,0.13+0.06*Math.sin(now*14));
    }
  }
};

// ================================================================ a jet from a grate (water, steam)
G.jet={
  make(d,K){ const r=d.r||16; const g={d,r,h:0};
    const grate=GX.mat('grate','grate',['#4a4e54'],40,{}); K.S.box(grate,d.x-r,-0.2,d.z-r,d.x+r,0.4,d.z+r,{ao:1});
    K.S.box(GX.plain('grateframe','#2a2c30'),d.x-r-2,-0.2,d.z-r-2,d.x+r+2,0.3,d.z+r+2,{ao:1});
    g.col=lin(d.kind==='steam'?'#e8ecf4':'#9cc8ff'); return g; },
  reset(g){ g.armed=false; g.ct=undefined; g.px=undefined; g.h=0; g.p='idle'; },
  sim(g,dt){ const d=g.d, p=phase(g,d,dt), was=g.p; g.p=p;
    if(p==='on'&&was!=='on') F().snd(d.kind==='steam'?'swoosh':'waterjet',0.9,d.x);
    if(p==='warn'&&was!=='warn') tone(d.kind==='steam'?2400:300,0.5,0.025,'sawtooth',d.kind==='steam'?3200:180,d.x);
    g.h+=((p==='on'?(d.H||150):0)-g.h)*Math.min(1,dt*(p==='on'?14:5));
    if(p==='on'&&g.h>20&&hits(d.x-g.r,d.x+g.r,d.z-g.r,d.z+g.r,0,g.h,2)) NX.die(d.kind==='steam'?'steam':'spike:jet',{vy:420,parts:d.kind==='steam'?'steam':'splash'});
    if(p==='warn'&&Math.random()<dt*20) GX.emit(d.kind==='steam'?'steam':'drop',d.x+(Math.random()-0.5)*g.r,1,d.z+(Math.random()-0.5)*g.r,1,30,80);
    if(p==='on'&&Math.random()<dt*50) GX.emit(d.kind==='steam'?'steam':'splash',d.x,g.h*0.8,d.z,2,80,60);
  },
  draw(g,dt,D,A,now){ const d=g.d, c=g.col;
    if(g.h>2){ for(let i=0;i<7;i++){ const y=g.h*(i/7), s=g.r*(0.8+0.25*Math.sin(now*20+i*1.7)); A.bb(d.x+Math.sin(now*13+i)*2,y+8,d.z+2,s,c[0],c[1],c[2],d.kind==='steam'?0.18:0.3); }
      A.beam(d.x,0,d.z+2,d.x,g.h,d.z+2,g.r*0.7,c[0]*1.2,c[1]*1.2,c[2]*1.3,0.45);
      A.fl(d.x,0.6,d.z,g.r*2.4,g.r*1.6,c[0],c[1],c[2],0.25); }
    if(g.p==='warn') A.fl(d.x,0.6,d.z,g.r*1.5,g.r*1.2,c[0],c[1],c[2],0.1+0.08*Math.sin(now*30));
  }
};

// ================================================================ spikes in the floor
G.spikes={
  make(d,K){ const g={d,u:0,st:'down',t:0};
    K.S.box(GX.mat('spikeplate','metal',['#5a5e64'],40,{}),d.x0,-0.2,d.z0,d.x1,0.5,d.z1,{ao:1});
    g.m=part(K,b=>{ const m=GX.plain('spike','#c8ccd4',{shiny:90,spec:0.7}); for(let x=d.x0+6;x<d.x1-2;x+=10) for(let z=d.z0+6;z<d.z1-2;z+=10) b.cyl(m,x,0,z,3,0.3,16,4,{}); },{cast:true});
    g.m.position.y=-17; return g; },
  reset(g){ g.armed=false; g.ct=undefined; g.px=undefined; g.u=0; g.st='down'; g.t=0; },
  sim(g,dt){ const d=g.d, n=N();
    let up=false;
    if(d.step){ const on=n.ground&&n.y<2&&n.x>d.x0&&n.x<d.x1&&n.z>d.z0&&n.z<d.z1&&!n.dead;
      if(g.st==='down'&&on){ g.st='armed'; g.t=0; tone(1600,0.06,0.04,'square',0,d.x0); }
      if(g.st==='armed'){ g.t+=dt; if(g.t>(d.delay||0.25)){ g.st='up'; g.t=0; F().snd('spike',1,d.x0); } }
      if(g.st==='up'){ g.t+=dt; up=true; if(g.t>(d.hold||1.1)){ g.st='down'; } } }
    else { const p=phase(g,d,dt); up=p==='on'; if(up&&g.st!=='up') F().snd('spike',0.9,(d.x0+d.x1)/2); g.st=up?'up':p==='warn'?'warn':'down'; }
    g.u+=((up?1:g.st==='warn'||g.st==='armed'?0.12:0)-g.u)*Math.min(1,dt*(up?30:8));
    if(g.u>0.5&&hits(d.x0,d.x1,d.z0,d.z1,0,14,2)) NX.die('spike',{vy:380,parts:'spark'});
  },
  draw(g,dt,D,A,now){
    g.m.position.y=-17+17*g.u;
    if(g.st==='warn'||g.st==='armed'){
      const d=g.d;
      NX.warnFrame(D,A,d.x0,d.z0,d.x1,d.z1,0.86);
      for(let z=d.z0+16;z<d.z1-8;z+=32) for(const x of [d.x0+5,d.x1-5]){
        D.fl(x,1,z,3.8,9,0.18,0.03,0.02,0.88,GX.FX.SQ);
        A.fl(x,1,z,1.7,6,1.6,0.47,0.08,0.65+0.2*Math.sin(now*11),GX.FX.SQ);
      }
    }
  }
};

// ================================================================ a laser across the floor
// Emitters at the back wall and the front edge; dashed as it warms, then continuous. Low:
// she can jump it.
G.laser={
  make(d,K){ const g={d,y:d.y||12};
    for(const z of [2,W().WZ-6]){ K.box(GX.plain('emitter','#3a3e48',{shiny:60,spec:0.4}),d.x-7,0,z-2,d.x+7,22,z+6,{solid:true}); K.B.box(GX.plain('emitlens','#ff4030',{glow:1.4}),d.x-3,g.y-3,z+(z<10?6:-2.6),d.x+3,g.y+3,z+(z<10?6.6:-2),{ao:1}); }
    g.l=K.light(d.x,g.y+6,W().WZ/2,'#ff3020',0,260,{}); return g; },
  reset(g){ g.armed=false; g.ct=undefined; g.px=undefined; g.p='idle'; },
  sim(g,dt){ const d=g.d, p=phase(g,d,dt), was=g.p; g.p=p;
    if(p==='warn'&&was!=='warn') F().snd('lasercharge',0.7,d.x);
    if(p==='on'&&was!=='on') F().snd('laser',0.9,d.x);
    if(p==='on'&&hits(d.x-3,d.x+3,0,W().WZ,0,g.y+3,3)) NX.die('laser',{vy:360,parts:'spark',flash:'#ff6040'});
  },
  draw(g,dt,D,A,now){ const d=g.d, z0=8, z1=W().WZ-8;
    if(g.p==='warn'){
      const f=0.78+0.22*Math.sin(now*12);
      for(let z=z0;z<z1;z+=22){
        const end=Math.min(z1,z+11);
        D.beam(d.x,g.y,z,d.x,g.y,end,3.1,0.11,0.006,0.024,0.97,GX.FX.SQ);
        A.beam(d.x,g.y,z,d.x,g.y,end,1.25,1.6,0.48,0.05,f,GX.FX.SQ);
      }
      g.l.i=150*f; for(const z of [z0,z1]) A.bb(d.x,g.y,z,9*f,2,0.4,0.2,0.6);
    }
    else if(g.p==='on'){
      // Pure additive white vanishes against the clinic floor. Lay an ink
      // rail first; the bright core is narrower than the 6-unit hitbox.
      D.beam(d.x,g.y,z0,d.x,g.y,z1,3.15,0.24,0.008,0.04,0.96,GX.FX.SQ);
      A.beam(d.x,g.y,z0,d.x,g.y,z1,1.3,2.6,0.56,0.25,1,GX.FX.SQ);
      A.beam(d.x,g.y,z0,d.x,g.y,z1,8,1.6,0.2,0.1,0.16); A.fl(d.x,0.6,(z0+z1)/2,10,(z1-z0)/2,1.4,0.2,0.1,0.22); g.l.i=1400;
      for(const z of [z0,z1]) A.bb(d.x,g.y,z,12,2.2,0.5,0.3,0.7); }
    else g.l.i=0;
  }
};

// ================================================================ arcs between two posts
G.arc={
  make(d,K){ const g={d};
    for(const z of [d.z0,d.z1]){ K.box(GX.plain('pylon','#4a4e58',{shiny:40}),d.x-6,0,z-6,d.x+6,30,z+6,{solid:true});
      K.B.cyl(GX.plain('insul','#c8d8e8',{shiny:80,spec:0.6}),d.x,30,z,4,3,10,8,{}); K.B.cyl(GX.plain('ballcap','#a8b0bc',{shiny:90,spec:0.8}),d.x,40,z,5,2,5,8,{}); }
    g.l=K.light(d.x,30,(d.z0+d.z1)/2,'#9ad8ff',0,300,{}); return g; },
  reset(g){ g.armed=false; g.ct=undefined; g.px=undefined; g.p='idle'; },
  sim(g,dt){ const d=g.d, p=phase(g,d,dt), was=g.p; g.p=p;
    if(p==='on'&&was!=='on') F().snd('electric',1,d.x);
    if(p==='warn'&&Math.random()<dt*14) GX.emit('spark',d.x,42,Math.random()<0.5?d.z0:d.z1,2,60,60);
    if(p==='on'&&hits(d.x-8,d.x+8,d.z0,d.z1,0,48,2)) NX.die('electric',{vy:400,parts:'spark',flash:'#b8e8ff'});
  },
  draw(g,dt,D,A,now){ const d=g.d;
    if(g.p==='on'){
      const cel=Math.floor(R().t*10)+d.x;
      g.l.i=1800*(0.74+0.26*GX.hsh(cel));
      let px=d.x, py=42, pz=d.z0;
      for(let i=1;i<=12;i++){
        const z=d.z0+(d.z1-d.z0)*i/12;
        const y=i===12?42:18+Math.floor(GX.hsh(cel*29+i)*26);
        const x=i===12?d.x:d.x+Math.round((GX.hsh(cel*31+i)-0.5)*12);
        D.beam(px,py,pz,x,y,z,3.6,0.025,0.09,0.38,0.92,GX.FX.SQ);
        A.beam(px,py,pz,x,y,z,1.5,0.78,1.6,2.4,0.98,GX.FX.SQ);
        px=x; py=y; pz=z;
      }
      A.fl(d.x,0.6,(d.z0+d.z1)/2,26,(d.z1-d.z0)/2,0.6,1.1,1.8,0.18); }
    else { const k=0.75+0.25*Math.sin(now*13); g.l.i=g.p==='warn'?300*k:0;
      if(g.p==='warn'){
        NX.warnFrame(D,A,d.x-8,d.z0+8,d.x+8,d.z1-8,k);
        for(const z of [d.z0,d.z1]) A.bb(d.x,42,z,12*k,1.2,1.8,2.4,0.7);
      }
    }
  }
};

// ================================================================ a shutter that drops as she comes
G.shutter={
  make(d,K){ const z0=d.z0||0, z1=d.z1||W().WZ, h=d.h||100; const g={d,z0,z1,h,y:h,st:'open',t:0};
    K.B.box(GX.plain('shutframe','#3a3e46',{shiny:30}),d.x-8,h,z0,d.x+8,h+18,z1,{ao:1});
    for(const z of [z0,z1-6]) K.box(GX.plain('shutpost','#3a3e46',{shiny:30}),d.x-8,0,z,d.x+8,h,z+6,{solid:true});
    g.m=part(K,b=>{ const sl=GX.mat('shutslat','vboards',['#8a9098'],20,{}); b.box(sl,-3,0,z0+6,3,h,z1-6,{}); for(let y=6;y<h;y+=8) b.box(GX.plain('slatline','#5a6068'),-3.3,y,z0+6,3.3,y+1,z1-6,{ao:1});
      b.box(GX.mat('hazard','hazard',[{}],40,{}),-3.4,0,z0+6,3.4,6,z1-6,{ao:1}); },{cast:true});
    g.m.position.set(d.x,h,0); return g; },
  reset(g){ g.st='open'; g.t=0; g.y=g.h; },
  sim(g,dt){ const d=g.d, n=N();
    if(g.st==='open'&&!n.dead&&n.x>d.x-(d.reach||80)&&n.x<d.x-10&&n.z>g.z0&&n.z<g.z1){ g.st='warn'; g.t=0; tone(900,0.08,0.04,'square',0,d.x); }
    if(g.st==='warn'){ g.t+=dt; if(g.t>(d.warn||0.12)){ g.st='drop'; } }
    if(g.st==='drop'){ g.y=Math.max(0,g.y-1300*dt); if(hits(d.x-4,d.x+4,g.z0,g.z1,g.y,g.y+g.h,1,1)) NX.die('shutter',{vy:0,shake:9});
      if(g.y<=0){ g.st='shut'; g.t=0; F().snd('shutter',1,d.x); F().shake(4); GX.emit('dust',d.x,2,(g.z0+g.z1)/2,14,120,30,true); } }
    if(g.st==='shut'){ g.t+=dt; if(g.t>(d.hold||1.4)){ g.st='rise'; } }
    if(g.st==='rise'){ g.y=Math.min(g.h,g.y+120*dt); if(g.y>=g.h) g.st='done'; }
    g.boxes=g.y<g.h-1?[{x0:d.x-3,x1:d.x+3,z0:g.z0,z1:g.z1,y0:g.y,y1:g.y+g.h,top:false}]:null;
  },
  draw(g,dt,D,A){
    g.m.position.y=g.y;
    if(g.st==='warn') NX.warnFrame(D,A,g.d.x-4,g.z0+8,g.d.x+4,g.z1-8,0.88);
  }
};

// ================================================================ things shot across
// bolts from the walls (hot, low: jump them), concrete blocks sliding, crows swooping
G.shots={
  make(d,K){ const g={d,list:[],t:0};
    const n=d.max||5;
    for(let i=0;i<n;i++){ const m=part(K,b=>SHOT[d.kind||'bolt'].build(b),{cast:d.kind!=='bolt'}); m.visible=false; g.list.push({m,on:false,x:0,z:0,y:0}); }
    if(d.kind==='bolt'||d.kind==='block') for(const f of d.from) if(f[3]) K.B.box(GX.plain('launcher','#2c2e34',{shiny:30}),f[0]-12,0,f[1]<W().WZ/2?-4:f[1]-6,f[0]+12,d.kind==='block'?34:30,f[1]<W().WZ/2?f[1]+6:W().WZ+4,{ao:1});
    return g; },
  reset(g){ g.armed=false; g.ct=undefined; g.px=undefined; g.t=0; g.k=0; for(const s of g.list){ s.on=false; s.m.visible=false; } },
  sim(g,dt){ const d=g.d, n=N(), K=SHOT[d.kind||'bolt'];
    if(!g.armed){ if(crossed(g,d.at)) { g.armed=true; g.t=(d.period||1.4)-(d.first||0.3); } else return; }
    if(d.until!==undefined&&n.x>d.until) { /* past: no more */ } else {
    g.t+=dt; if(g.t>=(d.period||1.4)){ g.t=0; const f=d.from[g.k++%d.from.length], s=g.list.find(q=>!q.on);
      if(s){ s.on=true; s.x=f[0]; s.z=f[1]; if(d.rel) s.x=n.x+f[0]; if(d.aim&&f[3]===0) s.z=clamp(n.z+(f[4]||0),14,W().WZ-14); if(d.aim&&f[2]===0) s.x=n.x+(f[4]||0); s.y=d.y||K.y; s.dx=f[2]; s.dz=f[3]; s.m.visible=true; s.ph=Math.random()*9; F().snd(K.snd,0.8,Math.min(W().WX,Math.max(0,s.x))); } } }
    for(const s of g.list){ if(!s.on) continue; const sp=d.speed||K.speed; s.x+=s.dx*sp*dt; s.z+=s.dz*sp*dt;
      if(s.z<-80||s.z>W().WZ+80||s.x<-100||s.x>W().WX+100){ s.on=false; s.m.visible=false; continue; }
      if(hits(s.x-K.r,s.x+K.r,s.z-K.r,s.z+K.r,s.y-K.h/2,s.y+K.h/2,2)) NX.die(K.key,{vx:s.dx*300,vz:s.dz*300,vy:300,parts:K.parts}); }
  },
  draw(g,dt,D,A,now){ const K=SHOT[g.d.kind||'bolt'];
    for(const s of g.list){ if(!s.on) continue; s.m.position.set(s.x,s.y-K.h/2,s.z); s.m.rotation.y=Math.atan2(s.dx,s.dz); if(K.anim) K.anim(s,now);
      D.fl(s.x,0.6,s.z,K.r*1.1,K.r*0.8,0.01,0.01,0.02,0.45);
      if(K.glow) { A.bb(s.x,s.y,s.z,K.r*1.8,2.2,1.0,0.35,0.6); A.beam(s.x,s.y,s.z,s.x-s.dx*40,s.y,s.z-s.dz*40,2,2,0.8,0.3,0.4); } }
  }
};
const SHOT={
  bolt:{y:16,r:6,h:8,speed:520,key:'shot:bolt',snd:'arrow',parts:'spark',glow:true,build(b){ b.cyl(GX.plain('hotbolt','#ffb060',{glow:1.6}),0,0,-6,3,3,8,8,{}); b.box(GX.plain('hotbolt','#ffb060',{glow:1.6}),-2,1,-8,2,7,8,{ao:1}); }},
  block:{y:13,r:16,h:26,speed:300,key:'shot:block',snd:'slide',parts:'stone',build(b){ b.box(GX.mat('concblock','concrete',['#8a8680'],40,{}),-16,0,-16,16,26,16,{}); }},
  crow:{y:22,r:10,h:16,speed:330,key:'shot:crow',snd:'crow',parts:'feather',build(b){ const k=GX.plain('crow','#16161c',{shiny:30,spec:0.2});
    b.box(k,-4,4,-10,4,11,8,{ao:1}); b.box(k,-3,7,8,3,12,13,{ao:1}); b.box(GX.plain('beak','#c8a040'),-1,8,13,1,10,17,{ao:1}); b.box(k,-2,6,-16,2,9,-10,{ao:1}); },
    anim(s,now){ if(!s.wing){ const k=GX.plain('crow','#16161c'); s.wing=[-1,1].map(sg=>{ const p=new T.Mesh(new T.BoxGeometry(16,1.4,10),k); p.position.set(sg*11,9,0); p.castShadow=true; s.m.add(p); return p; }); }
      const f=Math.sin(now*22+s.ph)*0.7; s.wing[0].rotation.z=f; s.wing[1].rotation.z=-f; }}
};

// ================================================================ floor that gives way
// tiles that crack after she steps on them and drop (crumble); glass that breaks (glass); rotten
// boards (rotten); or a whole patch at once (drop)
G.crumble={
  make(d,K){ const cells=d.cells||[]; if(d.rect){ const r=d.rect; for(let c=r.c;c<r.c+r.w;c++) for(let rr=r.r;rr<r.r+r.h;rr++) cells.push([c,rr]); }
    const kind=d.kind||'crumble', m=typeof d.mat==='function'?d.mat():d.mat;
    const g={d,kind,list:[]};
    for(const [c,r] of cells){ K.own(c,r); const x0=c*TILE, z0=r*TILE;
      const mesh=part(K,b=>{ if(kind==='glass'){ b.box(GX.plain('glassframe','#4a5058',{shiny:40}),0,-5,0,TILE,0,2,{ao:1}); b.box(GX.plain('glassframe','#4a5058',{shiny:40}),0,-5,0,2,0,TILE,{ao:1});
          b.box(GX.plain('glasspane','#5a7890',{shiny:120,spec:0.9,transparent:true,opacity:0.55}),2,-2,2,TILE,-0.6,TILE,{ao:1,skip:'B'}); }
        else b.box(m,0.3,-8,0.3,TILE-0.3,0,TILE-0.3,{ao:0.9,skip:'B'}); },{cast:false});
      mesh.position.set(x0,0,z0);
      if(!d.noWell) NX.well(K,x0,z0,x0+TILE,z0+TILE,d.depth||160);
      g.list.push({c,r,x0,z0,mesh,st:'ok',t:0,y:0,vy:0}); }
    return g; },
  reset(g){ for(const q of g.list){ q.st='ok'; q.t=0; q.y=0; q.vy=0; q.mesh.position.set(q.x0,0,q.z0); q.mesh.rotation.set(0,0,0); q.mesh.visible=true; } g.all=g.dropSound=false; },
  sim(g,dt){ const d=g.d, n=N(), delay=d.delay||(g.kind==='glass'?0.16:g.kind==='rotten'?0.2:0.34);
    const onGround=n.ground&&n.y<1&&!n.dead;
    // A 2 x 8 plate is one impact, not 16 simultaneous copies of the same sample.
    // Coalesce only tiles of this patch on this physics tick; successive steps still sound.
    let crackX,fallX;
    for(const q of g.list){
      if(q.st==='ok'&&onGround&&n.x>q.x0-2&&n.x<q.x0+TILE+2&&n.z>q.z0-2&&n.z<q.z0+TILE+2){
        if(g.kind==='drop'){ if(!g.all){ g.all=true; for(const o of g.list){ o.st='shake'; o.t=0; } crackX=q.x0; } }
        else { q.st='shake'; q.t=0; crackX=q.x0; if(g.kind==='glass') GX.emit('glass',q.x0+20,1,q.z0+20,3,40,30); } }
      if(q.st==='shake'){ q.t+=dt; if(q.t>=delay){ q.st='fall'; q.t=0; q.vy=0; NX.Kit.cutCell(q.c,q.r,true);
          if(fallX===undefined||Math.abs(n.x-q.x0)<Math.abs(n.x-fallX)) fallX=q.x0;
          GX.emit(g.kind==='glass'?'glass':'chip',q.x0+20,0,q.z0+20,g.kind==='glass'?14:g.kind==='drop'?3:8,90,60);
          GX.emit('dust',q.x0+20,0,q.z0+20,g.kind==='drop'?2:6,80,20,true);
          if(n.x>q.x0-NX.K.CR&&n.x<q.x0+TILE+NX.K.CR&&n.z>q.z0-NX.K.CR&&n.z<q.z0+TILE+NX.K.CR) n.pitKind=g.kind==='glass'?'dropfloor:glass':g.kind==='drop'?'dropfloor':'dropfloor:crumble'; } }
      if(q.st==='fall'){ q.t+=dt; q.vy-=1500*dt; q.y+=q.vy*dt; if(q.y<-260) { q.st='gone'; q.mesh.visible=false; } }
    }
    if(crackX!==undefined) F().snd(g.kind==='glass'?'glass':'crack',g.kind==='glass'?0.45:g.kind==='drop'?0.9:0.7,crackX);
    // A whole-patch trigger may straddle two ticks when the foot lands midway through list.
    if(fallX!==undefined&&!g.dropSound){
      F().snd(g.kind==='glass'?'glass':g.kind==='drop'?'dropfloor':'floorbreak',0.85,fallX);
      if(g.kind==='drop') g.dropSound=true;
    }
  },
  draw(g,dt,D,A,now){
    const rect=g.kind==='drop'&&g.d.rect;
    if(rect&&g.all&&g.list[0].st==='shake'){
      const x=rect.c*TILE, z=rect.r*TILE, end=x+rect.w*TILE;
      NX.warnFrame(D,A,x,z,end,z+rect.h*TILE,0.9);
      for(let i=0;i<rect.h;i++){
        const row=z+(i+0.5)*TILE;
        A.fl(x+3,1,row,1.6,9,1.5,0.45,0.09,0.74,GX.FX.SQ);
        A.fl(end-3,1,row,1.6,9,1.5,0.45,0.09,0.74,GX.FX.SQ);
      }
    }
    for(const q of g.list){
      if(q.st==='shake'){
        const a=0.8+q.t*6;
        q.mesh.position.set(q.x0+Math.sin(now*80+q.c)*a*0.5,Math.sin(now*61)*0.4,q.z0);
        if(!rect) NX.warnFrame(D,A,q.x0+2,q.z0+2,q.x0+TILE-2,q.z0+TILE-2,0.73);
      } else if(q.st==='fall'){
        q.mesh.position.set(q.x0,q.y,q.z0); q.mesh.rotation.x=q.t*(q.c%2?1.4:-1.2); q.mesh.rotation.z=q.t*(q.r%2?0.8:-0.9);
        if(g.kind==='glass') q.mesh.visible=false;
      }
    }
  }
};

// ================================================================ a platform that moves (over a drop)
G.platform={
  make(d,K){ const w=d.x1-d.x0, dp=d.z1-d.z0, kind=d.kind||'plank';
    const g={d,w,dp,x:d.x0,z:d.z0,i:0,t:0,wait:0,vx:0,vz:0};
    g.m=part(K,b=>{ if(kind==='lift'){ b.box(GX.mat('liftplate','metal',['#6a7078'],40,{}),0,-10,0,w,0,dp,{}); b.box(GX.mat('hazard','hazard',[{}],40,{}),0,-10,dp-0.2,w,0,dp+0.6,{ao:1}); b.box(GX.mat('hazard','hazard',[{}],40,{}),0,-10,-0.6,w,0,0.2,{ao:1}); }
      else { b.box(GX.mat('plank','boards',['#6a5038',{h:10}],40,{}),0,-7,0,w,0,dp,{}); b.box(GX.plain('rope','#8a7a5a'),-2,-4,dp*0.3,0,-2,dp*0.7,{ao:1}); } },{cast:true});
    g.pts=[[d.x0,d.z0]].concat(d.path||[]);
    // Keep the support identity stable: the rider uses this very tick's
    // displacement, including the short final tick before a stop or reversal.
    g.boxes=[{x0:g.x,x1:g.x+w,z0:g.z,z1:g.z+dp,y0:-10,y1:0,pass:true,vx:0,vz:0,sfc:kind==='lift'?'metal':'wood'}];
    return g; },
  reset(g){ g.x=g.d.x0; g.z=g.d.z0; g.i=0; g.t=0; g.wait=g.d.wait||0.6; g.dir=1; g.vx=g.vz=0; },
  sim(g,dt){ const d=g.d, P=g.pts, ox=g.x, oz=g.z;
    if(g.wait>0) g.wait-=dt;
    else { const j=g.i+g.dir, tgt=P[j]; const dx=tgt[0]-g.x, dz=tgt[1]-g.z, L=Math.hypot(dx,dz), sp=d.speed||70;
      if(L<=sp*dt){ g.x=tgt[0]; g.z=tgt[1]; g.i=j; g.wait=d.wait||0.6; if(g.i===P.length-1||g.i===0) g.dir=-g.dir; }
      else { g.x+=dx/L*sp*dt; g.z+=dz/L*sp*dt; } }
    g.vx=dt>0?(g.x-ox)/dt:0; g.vz=dt>0?(g.z-oz)/dt:0;
    Object.assign(g.boxes[0],{x0:g.x,x1:g.x+g.w,z0:g.z,z1:g.z+g.dp,vx:g.vx,vz:g.vz});
  },
  draw(g,dt,D){ g.m.position.set(g.x,0,g.z); D.fl(g.x+g.w/2,-60,g.z+g.dp/2,g.w*0.55,g.dp*0.55,0.01,0.01,0.02,0.3); }
};

// ================================================================ a moving belt (it may turn round)
G.belt={
  make(d,K){ const g={d,v:d.v,warn:0,flipped:false};
    const base=GX.mat('beltrubber','grate',['#2a2c30'],20,{}); const m=K.disposable(base.clone());
    m.map=K.disposable(base.map.clone()); m.map.needsUpdate=true; m.userData=Object.assign({},base.userData); g.mat=m;
    K.S.box(m,d.x0,-0.6,d.z0,d.x1,0.6,d.z1,{ao:1});
    for(const z of [d.z0-5,d.z1]) K.box(GX.plain('beltside','#8a8e96',{shiny:50}),d.x0,0,z,d.x1,8,z+5,{solid:true,sfc:'metal'});
    g.scroll=0;
    return g; },
  reset(g){ g.v=g.d.v; g.scroll=g.warn=0; g.flipped=false; g.px=undefined; },
  sim(g,dt){ const d=g.d, n=N();
    if(d.flipAt!==undefined&&!g.flipped&&g.warn<=0&&crossed(g,d.flipAt)){ g.warn=d.flipWarn||0.45; tone(500,0.4,0.05,'square',300,n.x); }
    if(g.warn>0){ g.warn-=dt; if(g.warn<=0){ g.flipped=true; g.v=d.v2===undefined?-d.v:d.v2; F().snd('gearshift',1,n.x); F().shake(3); } }
    g.scroll=(g.scroll+g.v*dt+60)%60;
    if((n.ground||n.y<0)&&n.y<2&&n.y>-40&&!n.dead&&n.x>d.x0&&n.x<d.x1&&n.z>d.z0&&n.z<d.z1){ n.push=[g.v,0]; n.belt=true; }
    const S=SND(); if(S&&S.hum&&!R().msg) S.hum('belt'+d.x0,0.12*Math.max(0,1-Math.abs((d.x0+d.x1)/2-n.x)/600),220,{type:'lowpass',osc:30,oscV:0.2});
  },
  draw(g,dt,D,A,now){
    // Scroll from simulation distance, not wall time multiplied by the new
    // velocity: the pattern keeps its place when the belt reverses.
    const d=g.d, z=(d.z0+d.z1)/2, dir=Math.sign(g.v);
    g.mat.map.offset.x=-g.scroll/20;
    const warn=g.warn>0, c=warn?[1.65,0.34,0.065]:[0.19,1.24,0.54], a=warn?0.68+0.22*Math.sin(now*16):0.65;
    for(let x=d.x0+g.scroll;x<d.x1;x+=60){
      for(let j=-3;j<=3;j++){
        const ax=x+dir*(6-Math.abs(j)*4);
        if(ax<d.x0+3||ax>d.x1-3) continue;
        A.fl(ax,1.1,z+5*j,3,2.6,c[0],c[1],c[2],a,GX.FX.SQ);
      }
    }
  }
};

// ================================================================ wind in gusts
G.wind={
  make(d,K){ return {d}; },
  reset(g){ g.armed=false; g.ct=undefined; g.px=undefined; g.p='idle'; },
  sim(g,dt){ const d=g.d, n=N(), p=phase(g,d,dt), was=g.p; g.p=p; const inZ=n.x>d.x0&&n.x<d.x1&&n.z>d.z0&&n.z<d.z1&&!n.dead;
    if(p==='warn'&&was!=='warn'&&inZ&&AU()) AU().whoosh(d.warn||0.6,0.05,700);
    if(p==='on'&&was!=='on'&&near((d.x0+d.x1)/2,500)&&AU()) AU().whoosh(d.on||1,0.12,500);
    if(p==='on'&&inZ){ const f=d.force||150; n.push=[(d.dir[0]||0)*f,(d.dir[1]||0)*f]; if(!n.ground) n.pitKind='wind'; n.windT=0.4; }
    if(p!=='idle'&&Math.random()<dt*(p==='on'?60:14)){ const x=d.x0+Math.random()*(d.x1-d.x0), z=d.z0+Math.random()*(d.z1-d.z0); GX.emit(p==='on'?'air':'leaf',x,4+Math.random()*30,z,1,20,10); }
    if(n.windT>0){ n.windT-=dt; if(n.y<-4&&!n.dead) n.pitKind='wind'; }
  },
  draw(g,dt,D,A,now){ const d=g.d; if(g.p!=='on'&&g.p!=='warn') return; const k=g.p==='on'?1:0.3;
    const dx=d.dir[0]||0, dz=d.dir[1]||0;
    for(let i=0;i<14;i++){
      const u=(R().t*(1.1+i%3*0.24)+i*0.137)%1, v=(i*37%100)/100;
      const x=d.x0+(dx?(dx<0?1-u:u):v)*(d.x1-d.x0);
      const z=d.z0+(dz?(dz<0?1-u:u):v)*(d.z1-d.z0), y=8+i*31%28;
      const len=Math.min(28+i%4*7,u*(dx?d.x1-d.x0:d.z1-d.z0)), a=k*Math.min(1,u*6,(1-u)*6);
      A.beam(x,y,z,x-dx*len,y,z-dz*len,1.2,0.66,0.84,1,0.25*a,GX.FX.SQ);
      A.beam(x,y,z,x-dx*len*0.25,y,z-dz*len*0.25,1.2,0.68,0.94,1,0.36*a,GX.FX.SQ);
    }
  }
};

// ================================================================ lightning that finds her
G.lightning={
  make(d,K){ return {d,st:'idle',t:0,x:0,z:0,rx:0,rz:0,scar:[]}; },
  reset(g){ g.st='idle'; g.t=(g.d.first||1.2); g.scar.length=0; },
  sim(g,dt){ const d=g.d, n=N(), inR=n.x>d.x0&&n.x<d.x1&&!n.dead;
    g.t-=dt;
    if(g.st==='idle'){ if(inR&&g.t<=0){ g.st='aim'; g.t=d.lock||1.4; g.x=n.x; g.z=n.z; tone(220,0.4,0.03,'sine',440,n.x); } }
    else if(g.st==='aim'){ const k=Math.min(1,dt*(d.follow||5)); g.x+=(n.x-g.x)*k; g.z+=(n.z-g.z)*k; if(g.t<=0){ g.st='lock'; g.t=d.hold||0.42; tone(880,0.12,0.05,'square',0,g.x); } }
    else if(g.st==='lock'){ if(g.t<=0){ g.st='strike'; g.t=0.22; F().flash('#dfe8ff',1.2); F().shake(8); if(AU()) { AU().thunder(); F().snd('thunder',1,g.x); }
        GX.emit('spark',g.x,4,g.z,16,220,200); GX.emit('dust',g.x,2,g.z,10,160,50,true); g.scar.push({x:g.x,z:g.z,t:3});
        if(Math.hypot(n.x-g.x,n.z-g.z)<(d.r||26)&&n.y<60) NX.die('lightning',{vy:420,flash:'#dfe8ff',parts:'spark'}); } }
    else if(g.st==='strike'){ if(g.t<=0){ g.st='idle'; g.t=d.every||1.6; } }
    for(const s of g.scar) s.t-=dt;
    while(g.scar.length&&g.scar[0].t<=0) g.scar.shift();
  },
  draw(g,dt,D,A,now){ const r=g.d.r||26;
    for(const s of g.scar) if(s.t>0) D.fl(s.x,0.6,s.z,r*0.9,r*0.6,0.02,0.02,0.03,0.6*Math.min(1,s.t));
    if(g.st==='aim'||g.st==='lock'){
      // RING's bright contour is at 78% of its quad. Projection, not a
      // second z scale here, foreshortens the circular damage footprint.
      const lk=g.st==='lock', rr=r/0.78;
      D.fl(g.x,0.9,g.z,rr,rr,0.2,0.018,0.02,0.88,GX.FX.RING);
      A.fl(g.x,0.9,g.z,rr,rr,1.8,lk?0.29:0.88,0.07,0.72,GX.FX.RING);
      const d=lk?r:r+Math.max(0,g.t)/(g.d.lock||1.4)*16;
      for(const side of [-1,1]){
        A.fl(g.x,0.9,g.z+side*d,1.7,7,1.8,1.1,0.5,0.86,GX.FX.SQ);
        A.fl(g.x+side*d,0.9,g.z,6,2.4,1.8,1.1,0.5,0.86,GX.FX.SQ);
      }
      if(lk) A.fl(g.x,0.9,g.z,r,r,1.3,0.24,0.07,0.22,GX.FX.DISC);
    }
    if(g.st==='strike'){ const cel=Math.floor(g.t*13);
      let px=g.x+(GX.hsh(cel)-0.5)*80, py=640, pz=g.z-160; for(let i=1;i<=9;i++){ const t=i/9, x=g.x+(i===9?0:(GX.hsh(cel*10+i)-0.5)*40*(1-t)), y=640*(1-t), z=g.z-160*(1-t);
        A.beam(px,py,pz,x,y,z,2.6,2.2,2.4,2.8,1); A.beam(px,py,pz,x,y,z,10,1.2,1.4,2,0.3); px=x; py=y; pz=z; }
      A.fl(g.x,0.8,g.z,r*3,r*2,1.6,1.7,2,0.6); }
  }
};

// ================================================================ a pendulum (a clock's weight, a hanging lamp)
G.pendulum={
  make(d,K){ const top=d.top||520, y=d.y||22, L=top-y, kind=d.kind||'weight';
    const g={d,top,L,y,kind,bz:d.zc,by:y};
    g.piv=new T.Group(); g.piv.position.set(d.x,top,d.zc); K.add(g.piv);
    const b=new GX.Builder();
    if(kind==='lamp'){ b.box(GX.plain('cord','#1a1a1a'),-0.6,-L+14,-0.6,0.6,0,0.6,{ao:1}); b.cyl(GX.plain('lampshade3','#c8b890'),0,-L-2,0,16,7,16,14,{open:true}); b.cyl(GX.plain('bulb','#fff0c8',{glow:2.4}),0,-L,0,4,4,6,8,{}); }
    else { const r=d.r||22; b.box(GX.plain('pendrod','#6a5a3a',{shiny:50}),-1.6,-L,-1.6,1.6,0,1.6,{ao:1}); b.cyl(GX.plain('brassbob','#b8923a',{shiny:90,spec:0.7}),0,-L-0.7*r,0,r,r,1.4*r,18,{}); }
    b.build(g.piv,{cast:true,moves:true});
    if(kind==='lamp') g.l=K.light(d.x,y,d.zc,'#ffcf8a',2200,360,{});
    return g; },
  reset(g){ g.t=0; },
  sim(g,dt){ const d=g.d; g.t=(g.t||0)+dt; const s=Math.sin(TAU*(R().t)/(d.period||2.4)+(d.phase||0)), off=(d.amp||120)*s, th=Math.asin(clamp(off/g.L,-0.95,0.95));
    g.th=-th; g.bz=d.zc+off; g.by=g.top-g.L*Math.cos(th);
    const r=(d.r||(g.kind==='lamp'?14:22));
    if(Math.hypot(N().x-d.x,N().z-g.bz)<r+NX.K.CR-4&&N().y<g.by+r*0.7&&N().y+NX.K.BODY*0.8>g.by-r*0.7&&!N().dead) NX.die(g.kind==='lamp'?'pendulum:lamp':'pendulum',{vz:Math.cos(TAU*R().t/(d.period||2.4))*500,vy:320,shake:8});
  },
  draw(g,dt,D,A,now){ const d=g.d; g.piv.rotation.x=g.th||0; const r=(d.r||(g.kind==='lamp'?14:22));
    D.fl(d.x,0.6,g.bz,r*1.1,r*0.75,0.01,0.01,0.02,0.45);
    if(g.kind==='lamp'){ g.l.x=d.x; g.l.z=g.bz; g.l.y=g.by+8; A.bb(d.x,g.by+4,g.bz,10,1.6,1.25,0.7,0.6); A.bb(d.x,g.by+4,g.bz,34,1.4,1.0,0.55,0.16); A.fl(d.x,0.6,g.bz,60,40,1.2,0.9,0.5,0.1); }
  }
};

// ================================================================ a spring pad (and spikes above it)
G.spring={
  make(d,K){ const g={d,sq:0};
    g.m=part(K,b=>{ b.cyl(GX.plain('springbase','#3a3c42'),0,0,0,15,15,2,12,{}); b.cyl(GX.plain('coil','#c8ccd4',{shiny:80,spec:0.6}),0,2,0,10,10,4,10,{open:true}); b.cyl(GX.plain('springtop','#e04030',{shiny:40}),0,6,0,15,15,2,12,{}); },{cast:true});
    g.m.position.set(d.x,0,d.z);
    if(d.ceil){ const c=d.ceil; K.B.box(GX.plain('ceilbeam','#3a2a1e'),c.x0,c.y,c.z0,c.x1,c.y+14,c.z1,{ao:1});
      for(let x=c.x0+6;x<c.x1;x+=12) for(let z=c.z0+6;z<c.z1;z+=12) K.B.cyl(GX.plain('spike','#c8ccd4',{shiny:90,spec:0.7}),x,c.y-14,z,0.3,4,14,4,{}); }
    return g; },
  reset(g){ g.sq=0; },
  sim(g,dt){ const d=g.d, n=N();
    if(n.ground&&!n.dead&&n.y>=-1&&Math.hypot(n.x-d.x,n.z-d.z)<16&&n.y<14){ n.vy=d.power||640; n.ground=false; n.on=null; n.cut=true; n.y+=1; g.sq=1; F().snd('spring',1,d.x); GX.emit('dust',d.x,2,d.z,6,60,20,true); }
    if(d.ceil){ const c=d.ceil; if(n.x>c.x0&&n.x<c.x1&&n.z>c.z0&&n.z<c.z1&&n.y+NX.K.BODY>c.y-14&&!n.dead) NX.die('spike',{vy:-200,parts:'spark'}); }
    g.sq=Math.max(0,g.sq-dt*4);
    g.boxes=[{x0:d.x-15,x1:d.x+15,z0:d.z-15,z1:d.z+15,y0:0,y1:3+5*(1-g.sq),sfc:'metal'}];
  },
  draw(g){ g.m.scale.y=1-0.5*Math.sin(g.sq*Math.PI)*g.sq; }
};

// ================================================================ spikes hanging from above (jump into them)
G.ceilspikes={
  make(d,K){ const bm=GX.plain('ceilbeam2','#4a4e58',{shiny:30});
    for(const z of [d.z0,d.z1-4]) K.B.box(bm,d.x0-6,d.y,z,d.x1+6,d.y+6,z+4,{ao:1});
    for(let x=d.x0+6;x<d.x1;x+=12) K.B.box(bm,x-1,d.y,d.z0,x+1,d.y+3,d.z1,{ao:1});
    for(const x of [d.x0-6,d.x1+2]) for(const z of [d.z0,d.z1-4]) K.B.box(bm,x,d.y,z,x+4,d.y+160,z+4,{ao:1});
    for(let x=d.x0+6;x<d.x1;x+=12) for(let z=d.z0+6;z<d.z1;z+=12) K.B.cyl(GX.plain('spike','#c8ccd4',{shiny:90,spec:0.7}),x,d.y-14,z,0.3,4,14,4,{});
    return {d}; },
  reset(){},
  sim(g){ const d=g.d, n=N(); if(n.x>d.x0-4&&n.x<d.x1+4&&n.z>d.z0-4&&n.z<d.z1+4&&n.y+NX.K.BODY>d.y-12&&!n.dead) NX.die('spike',{vy:-200,parts:'spark'}); },
  draw(g,dt,D){ const d=g.d; D.fl((d.x0+d.x1)/2,0.6,(d.z0+d.z1)/2,(d.x1-d.x0)*0.5,(d.z1-d.z0)*0.5,0.01,0.01,0.02,0.18); }
};

// ================================================================ the shadow that follows her
// From def.at, a dark Nine walks her way a little behind her. Stop, and it reaches you.
G.shadow={
  make(d,K){ const g={d,buf:[],head:0};
    g.cl=NX.catClone(0x07050a,W().root); g.cl.mesh.visible=false; return g; },
  reset(g){ g.armed=false; g.px=undefined; g.buf.length=0; g.cl.mesh.visible=false; g.on=g.gone=false; g.fade=0;
    g.sx=g.sy=g.sz=undefined; g.sp=0; },
  sim(g,dt){ const d=g.d, n=N();
    if(!g.armed){ if(crossed(g,d.at)){ g.armed=true; g.t=0; tone(110,1.2,0.05,'sine',70,n.x); } else return; }
    if(n.dead) return; g.t+=dt;
    g.buf.push([n.x,n.y,n.z,n.dir,R().t]); const lag=d.lag||1.6;
    while(g.buf.length>2&&R().t-g.buf[1][4]>lag) g.buf.shift();
    if(R().t-g.buf[0][4]>=lag*0.98){ const p=g.buf[0]; const ox=g.sx===undefined?p[0]:g.sx, oz=g.sz===undefined?p[2]:g.sz;
      g.sx=p[0]; g.sy=p[1]; g.sz=p[2]; g.dir=p[3]; g.sp=Math.hypot(g.sx-ox,g.sz-oz)/dt; g.on=true; }
    if(d.until!==undefined&&n.x>d.until) g.gone=true;
    g.fade=clamp((g.fade||0)+dt*(g.on&&!g.gone?1.5:-2),0,1);
    if(g.on&&g.fade>0.6&&Math.hypot(n.x-g.sx,n.z-g.sz)<NX.K.CR*1.4&&Math.abs(n.y-g.sy)<20) NX.die('shadow',{vy:300,parts:'shadow'});
  },
  draw(g,dt,D,A,now){ const c=g.cl; if(!g.on||g.fade<=0.01){ c.mesh.visible=false; return; }
    c.mesh.visible=true; const pose=g.sp>30?'walk'+(Math.floor(now*9)%4):'idle'; c.set('n'+g.dir+'_'+pose);
    const ct=Math.cos(c.tilt()); c.mesh.position.set(g.sx,g.sy,g.sz); c.mesh.scale.set(1,1/ct,1);
    c.mat.opacity=g.fade; c.mat.alphaTest=0.5*g.fade;
    if(Math.random()<dt*24) GX.emit('shadow',g.sx+(Math.random()-0.5)*20,g.sy+10+Math.random()*20,g.sz,1,20,30);
    D.fl(g.sx,0.6,g.sz+2,18,10,0.01,0,0.02,0.6*g.fade);
    const ey=c.eyes('n'+g.dir+'_'+pose); if(ey) for(const e of ey){ const ex=(e[0]-26)*c.k, ely=((40-e[1])*c.k-c.f)/ct; A.bb(g.sx+ex,g.sy+ely+1.6*Math.sin(c.tilt()),g.sz+ct*1.6,3.4,2.4,0.3,0.25,g.fade); A.bb(g.sx+ex,g.sy+ely,g.sz+2,10,1.4,0.1,0.1,0.25*g.fade); }
  }
};

// ================================================================ a lantern (lit as she passes; light in the dark)
G.lantern={
  make(d,K){ const g={d,k:d.lit?1:0};
    K.box(GX.plain('lanpost','#2a2420'),d.x-2,0,d.z-2,d.x+2,48,d.z+2,{solid:true});
    // The old closed box concealed all six faces of its emissive glass.
    const rim=GX.plain('lanframe','#594330'), b=K.B;
    b.box(rim,d.x-7,47,d.z-7,d.x+7,50,d.z+7,{ao:1});
    b.box(rim,d.x-9,62,d.z-9,d.x+9,65,d.z+9,{ao:1});
    b.box(rim,d.x-5,65,d.z-5,d.x+5,68,d.z+5,{ao:1});
    for(const i of [-6,6]) for(const j of [-6,6]){
      b.box(rim,d.x+i-1,50,d.z+j-1,d.x+i+1,62,d.z+j+1,{ao:1});
    }
    g.glass=GX.plain('langlass'+d.x,'#ffd080',{glow:1}); g.gc=GX.lin('#ffd080'); K.B.box(g.glass,d.x-5.5,50,d.z-5.5,d.x+5.5,62,d.z+5.5,{ao:1});
    g.l=K.light(d.x,56,d.z+10,d.col||'#ffb860',0,d.range||380,{flick:0.08}); return g; },
  reset(g){ g.k=g.d.lit||g.keep?1:g.k>0.99?1:0; },
  sim(g,dt){ const d=g.d, n=N(); if(g.k<1&&!n.dead&&Math.hypot(n.x-d.x,n.z-d.z)<(d.reach||90)){ if(g.k===0){ F().snd('lamp',0.8,d.x); GX.emit('ember',d.x,58,d.z,10,60,80); } g.k=Math.min(1,g.k+dt*1.6); if(g.k>=1) g.keep=true; } },
  draw(g,dt,D,A,now){ const d=g.d, f=0.85+0.15*Math.sin(now*9+d.x); g.l.i=(d.i||2600)*g.k; const gk=0.045+1.8*g.k*f; g.glass.color.setRGB(g.gc[0]*gk,g.gc[1]*gk,g.gc[2]*gk);
    if(g.k>0){ A.bb(d.x,57,d.z+1,12,1.8,1.2,0.5,0.5*g.k*f); A.bb(d.x,57,d.z+1,46,1.4,0.8,0.35,0.12*g.k); A.fl(d.x,0.6,d.z+20,90,60,1.2,0.7,0.3,0.09*g.k); } }
};
})();
