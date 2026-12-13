// nekoNine prototype: the room's own sounds, on top of the game's (js/audio.js is used, not changed).
// Paws on wood, stone and paper, a calendar page turning and the rustle just before it, the robot
// vacuum's motor, rain behind the front door, the clock on the wall, and which side of the screen a
// sound comes from. Made with Web Audio once play starts (inside the first tap, so iPhone allows it).
(function(){
'use strict';
const AU=window.NEKO_AUDIO;
const S={ready:false};
let ctx=null, pans=[], buf={}, motor=null, paused=false, rainLv=-1, clockT=0, noiseB=null;

function noise(c){ const n=c.createBuffer(1,Math.floor(c.sampleRate*0.6),c.sampleRate), d=n.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; return n; }
// a burst of filtered noise: quick attack, exponential fall
function burst(c,dst,t,dur,vol,type,f0,f1,q){
  const s=c.createBufferSource(); s.buffer=noiseB||(noiseB=noise(c));
  const f=c.createBiquadFilter(); f.type=type; f.frequency.setValueAtTime(f0,t); if(f1) f.frequency.exponentialRampToValueAtTime(f1,t+dur); f.Q.value=q||0.9;
  const g=c.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+Math.min(0.006,dur*0.25)); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  s.connect(f); f.connect(g); g.connect(dst); s.start(t,Math.random()*0.3); s.stop(t+dur+0.02);
}
// a short falling tone: the body of a step or a slap
function thump(c,dst,t,f,dur,vol){
  const o=c.createOscillator(); o.frequency.setValueAtTime(f,t); o.frequency.exponentialRampToValueAtTime(f*0.55,t+dur);
  const g=c.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+0.004); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g); g.connect(dst); o.start(t); o.stop(t+dur+0.02);
}
// each sound is drawn once into a buffer (OfflineAudioContext), then played as often as needed
const DEFS={
  pawWood0:[0.12,(c,d)=>{ thump(c,d,0,150,0.06,0.55); burst(c,d,0,0.05,0.22,'lowpass',950); }],
  pawWood1:[0.12,(c,d)=>{ thump(c,d,0,128,0.07,0.5); burst(c,d,0,0.055,0.2,'lowpass',800); }],
  pawStone0:[0.1,(c,d)=>{ burst(c,d,0,0.03,0.34,'bandpass',2700,null,1.5); thump(c,d,0,240,0.035,0.24); }],
  pawStone1:[0.1,(c,d)=>{ burst(c,d,0,0.026,0.3,'bandpass',3200,null,1.5); thump(c,d,0,270,0.03,0.2); }],
  pawPaper0:[0.12,(c,d)=>{ burst(c,d,0,0.07,0.3,'bandpass',3900,2500,0.9); }],
  pawPaper1:[0.12,(c,d)=>{ burst(c,d,0,0.06,0.27,'bandpass',4300,2900,0.9); }],
  // a big page turning over on its rings: a swish sweeping up, the paper's flutter, a soft slap as it lands
  flip:[0.62,(c,d)=>{ burst(c,d,0,0.34,0.5,'bandpass',800,3600,0.8);
    for(let i=0;i<5;i++) burst(c,d,0.03+i*0.055,0.045,0.2,'bandpass',2700+i*320,null,2);
    burst(c,d,0.43,0.13,0.42,'lowpass',1300); thump(c,d,0.43,105,0.11,0.32); }],
  // the page shivering just before it goes
  rustle:[0.42,(c,d)=>{ for(let i=0;i<6;i++) burst(c,d,i*0.058,0.05,0.1+0.035*i,'bandpass',3100+i*170,null,2.2); }],
  tick:[0.05,(c,d)=>{ burst(c,d,0,0.016,0.4,'highpass',3600); thump(c,d,0,1900,0.012,0.12); }],
  tock:[0.05,(c,d)=>{ burst(c,d,0,0.016,0.34,'highpass',2900); thump(c,d,0,1500,0.012,0.1); }],
};
function render(dur,fn){
  const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext; if(!OAC) return Promise.resolve(null);
  try{
    const sr=44100, oc=new OAC(1,Math.ceil(sr*dur),sr); fn(oc,oc.destination);
    return new Promise(res=>{ oc.oncomplete=e=>res(e.renderedBuffer); const p=oc.startRendering(); if(p&&p.then) p.then(res,()=>res(null)); });
  }catch(_){ return Promise.resolve(null); }
}

S.init=function(){
  if(S.ready||!AU||!AU.ctx||!AU.seBus) return; ctx=AU.ctx; S.ready=true;
  // five places across the screen, left to right; a sound goes to the nearest
  const mk=v=>{ let n=null; try{ if(ctx.createStereoPanner){ n=ctx.createStereoPanner(); n.pan.value=v; } }catch(_){ n=null; } if(!n) n=ctx.createGain(); n.connect(AU.seBus); return n; };
  pans=[-0.7,-0.35,0,0.35,0.7].map(v=>({v,n:mk(v)}));
  for(const k in DEFS){ const [dur,fn]=DEFS[k]; render(dur,fn).then(b=>{ if(b) buf[k]=b; }); }
};
function panNode(dx){ // dx: room units from the middle of the screen
  if(dx===null||dx===undefined||!pans.length) return null;
  const p=Math.max(-0.7,Math.min(0.7,dx/420)); let best=pans[2]; for(const q of pans) if(Math.abs(q.v-p)<Math.abs(best.v-p)) best=q; return best.n;
}
// the game's own sounds (audio.js), sent through a panner for the moment of the call
S.play=function(name,vol,dx){
  if(!AU) return; const n=panNode(dx);
  if(n&&AU.seBus){ const keep=AU.seBus; AU.seBus=n; try{ AU.play(name,vol); }finally{ AU.seBus=keep; } }
  else AU.play(name,vol);
};
function own(name,vol,dx,rate){
  const b=buf[name]; if(!b||!ctx||paused||!AU.ready) return;
  try{ const s=ctx.createBufferSource(); s.buffer=b; if(rate) s.playbackRate.value=rate;
    const g=ctx.createGain(); g.gain.value=vol; s.connect(g); g.connect(panNode(dx)||AU.seBus); s.start(); }catch(_){}
}
let pawI=0;
S.paw=function(kind,k){ pawI^=1; own({wood:'pawWood',stone:'pawStone',paper:'pawPaper'}[kind]+pawI,(kind==='stone'?0.17:0.14)*(0.55+0.45*k),null,0.93+Math.random()*0.14); };
S.flip=function(dx,v){ own('flip',0.6*v,dx); };
S.rustle=function(dx,v){ own('rustle',0.34*Math.max(0.25,v),dx); };

// the vacuum's motor: a low hum and a soft hiss, made while it runs and stopped when it is done
function motorOn(){
  if(motor||!ctx) return;
  const t=ctx.currentTime, o1=ctx.createOscillator(), o2=ctx.createOscillator(), lp=ctx.createBiquadFilter(), ns=ctx.createBufferSource(), bp=ctx.createBiquadFilter(), hg=ctx.createGain(), g=ctx.createGain();
  o1.type='sawtooth'; o2.type='sawtooth'; o1.frequency.value=70; o2.frequency.value=71.3;
  lp.type='lowpass'; lp.frequency.value=380; lp.Q.value=2.5;
  ns.buffer=noiseB||(noiseB=noise(ctx)); ns.loop=true; bp.type='bandpass'; bp.frequency.value=2300; bp.Q.value=0.8; hg.gain.value=0.35;
  g.gain.setValueAtTime(0.0001,t);
  let pn=null; try{ if(ctx.createStereoPanner) pn=ctx.createStereoPanner(); }catch(_){ pn=null; }
  o1.connect(lp); o2.connect(lp); lp.connect(g); ns.connect(bp); bp.connect(hg); hg.connect(g);
  if(pn){ g.connect(pn); pn.connect(AU.seBus); } else g.connect(AU.seBus);
  o1.start(t); o2.start(t); ns.start(t);
  motor={g,pn,o1,o2,ns,lp,off:0};
}
function motorOff(fall){
  if(!motor) return; const m=motor, t=ctx.currentTime; motor=null;
  try{ if(fall){ m.o1.frequency.setTargetAtTime(30,t,0.25); m.o2.frequency.setTargetAtTime(31,t,0.25); }
    m.g.gain.cancelScheduledValues(t); m.g.gain.setTargetAtTime(0.0001,t,fall?0.22:0.05);
    const end=t+(fall?1.2:0.3); m.o1.stop(end); m.o2.stop(end); m.ns.stop(end); }catch(_){}
}

// every frame: the motor follows the vacuum, the rain grows toward the front door, the clock ticks
// near the wall clock
S.frame=function(R,N,SAW,dt){
  if(!S.ready||!AU.ready) return;
  const t=ctx.currentTime, playing=!R.msg&&!R.paused;
  const run=playing&&(SAW.st==='run'||SAW.st==='rise');
  if(run){ motorOn();
    const near=Math.max(0,1-Math.abs(SAW.x-N.x)/650), v=0.07*(0.25+0.75*near)*(SAW.st==='rise'?SAW.up:1);
    motor.g.gain.setTargetAtTime(Math.max(0.0001,v),t,0.08);
    const f=58+14*(SAW.st==='rise'?SAW.up:1)+4*Math.sin(R.t*3.1);
    motor.o1.frequency.setTargetAtTime(f,t,0.1); motor.o2.frequency.setTargetAtTime(f*1.019,t,0.1);
    if(motor.pn) motor.pn.pan.setTargetAtTime(Math.max(-0.7,Math.min(0.7,(SAW.x-R.camX)/420)),t,0.08);
  } else if(motor) motorOff(SAW.st==='stop'&&!R.paused);
  // rain on the corridor outside: faint in the hall, plain in the entrance; on the title too (Nine sits by the door)
  const x=R.msg==='title'?N.x:(R.msg?-1:N.x);
  let lv=x<0?0:Math.max(0,Math.min(1,(x-1150)/500)); lv=Math.round((0.12+0.88*lv)*20)/20; if(R.paused) lv*=0.4;
  if(x>=0&&lv!==rainLv&&AU.setRain){ rainLv=lv; AU.setRain(lv); }
  if(x<0&&rainLv>0&&AU.setRain){ rainLv=0; AU.setRain(0); }
  // the clock on the wall above the shelf (x 300)
  if(playing){ clockT+=dt; if(clockT>=1){ clockT-=1; const d=Math.abs(N.x-300); if(d<300){ S.tock=!S.tock; own(S.tock?'tock':'tick',0.16*(1-d/300),300-R.camX); } } }
};
// a miss: the music dips for a moment
S.duck=function(){
  if(!S.ready||!AU.musicBus) return; const t=ctx.currentTime, mv=0.55*(AU.musicVol===undefined?1:AU.musicVol), g=AU.musicBus.gain;
  try{ g.cancelScheduledValues(t); g.setTargetAtTime(mv*0.35,t,0.04); g.setTargetAtTime(mv,t+0.9,0.45); }catch(_){}
};
// paused: everything quieter, the motor still
S.pause=function(on){
  paused=on; if(!S.ready||!AU.master) return; const t=ctx.currentTime;
  try{ AU.master.gain.cancelScheduledValues(t); AU.master.gain.setTargetAtTime(on?0.28:0.9,t,0.08); }catch(_){}
  if(on&&motor) motorOff(false);
};
S.loaded=()=>Object.keys(buf);
window.NEKO_ROOM_SOUND=S;
})();
