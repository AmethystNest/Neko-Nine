// nekoNine prototype: the room's own sounds, on top of the game's (js/audio.js is used, not changed).
// All of them are recordings rendered from Lumina SFX recipes (se/*.mp3, made by
// tools/make_sounds.py; se/CREDITS.txt): Nine's paws on wood, stone and paper and her landings, the
// calendar pages, your binders, the umbrellas, the robot vacuum, the front door, the rain on the
// window and in the corridor outside, the clock, the cushion and the menus.
// Each sound has the loudness it should be heard at (LEVEL, dB over its loudest 0.3 s). Every file
// is measured once it is decoded, so making a file louder or quieter changes nothing in the game.
// The files are fetched as the page opens and decoded on the first tap (iPhone allows sound only
// from a tap).
(function(){
'use strict';
const AU=window.NEKO_AUDIO;
const S={ready:false};
const BASE=window.NEKO_ROOM_SE||'./se/';
// The game's own sounds sit at about: jump -34, land -38, the hit -27, the meow -21 (same scale)
const LEVEL={
  'paw-wood-1':-41,'paw-wood-2':-41,'paw-wood-3':-41,'paw-wood-4':-41,
  'paw-stone-1':-42,'paw-stone-2':-42,'paw-stone-3':-42,'paw-paper-1':-41,'paw-paper-2':-41,
  'land-wood':-35,'land-stone':-36,'land-paper':-35,'respawn':-31,
  'page-shiver':-35,'page-turn':-28,'binder-up':-27,'umbrella-pop':-27,
  'vac-wake':-31,'vac-start':-34,'vac-loop':-35,'vac-stop':-28,
  'door-open':-25,'rain-window':-42,'rain-out':-30,
  'clock-tick':-43,'clock-tock':-43,'cushion':-29,
  'ui-tap':-33,'ui-open':-32,'ui-close':-32,'ui-page':-35,'ui-start':-29
};
// loops: their length (the file has half a second of the loop before and after it, for clean joins)
const LOOP={'vac-loop':5.8,'rain-window':7.2,'rain-out':8.6}, PRE=0.5;
// until (or unless) a file is here, the nearest of the game's own sounds
const FALL={'binder-up':'shutter','umbrella-pop':'umbrella','vac-wake':'notify','vac-stop':'alarm','door-open':'door','land-wood':'land','land-stone':'land','land-paper':'land','cushion':'checkpoint'};
let ctx=null, room=null, amb=null, B={}, wait={}, voices=0, paused=false;

// fetch every file now (no sound is needed for that), decode them on the first tap
const raw={};
if(window.fetch&&location.protocol!=='file:') for(const n in LEVEL)
  raw[n]=window.fetch(BASE+n+'.mp3').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);

// where the sound starts in the decoded file (an MP3 decoder can put a little silence first),
// the loop's ends, and the gain that brings it to its LEVEL
function prep(n,b){
  const d=b.getChannelData(0), sr=b.sampleRate, L=LOOP[n];
  let a=0, e=d.length;
  if(L){ a=Math.round(PRE*sr); e=Math.min(d.length,a+Math.round(L*sr)); }
  else { let pk=0; for(let i=0;i<d.length;i++){ const v=d[i]<0?-d[i]:d[i]; if(v>pk) pk=v; }
    let i=0; const th=pk*0.01; while(i<d.length&&Math.abs(d[i])<th) i++; a=Math.max(0,i-Math.round(0.001*sr)); }
  // loudness: the loudest 0.3 s (all of it when shorter), as 5 ms slices
  const w=Math.max(1,Math.round(0.005*sr)), K=60, env=[];
  for(let i=a;i+w<=e;i+=w){ let s=0; for(let j=i;j<i+w;j++) s+=d[j]*d[j]; env.push(s/w); }
  let best=0;
  if(env.length<K){ for(const v of env) best+=v; best/=Math.max(1,env.length); }
  else { let acc=0; for(let i=0;i<env.length;i++){ acc+=env[i]; if(i>=K) acc-=env[i-K]; if(i>=K-1&&acc/K>best) best=acc/K; } }
  const db=10*Math.log10(Math.max(best,1e-12));
  B[n]={b, a:a/sr, lo:L?PRE:0, hi:L?PRE+L:0, g:Math.pow(10,(LEVEL[n]-db)/20)};
  // a sound asked for while its file was still being decoded (the first tap's) plays now if it is
  // still in time
  const q=wait[n]; if(q){ delete wait[n]; if(ctx.currentTime-q.t<0.25) one(n,q.v,q.dx,q.r,q.bus); }
}
function decode(n){
  return raw[n].then(ab=>ab&&new Promise(res=>{
    try{ const p=ctx.decodeAudioData(ab,res,()=>res(null)); if(p&&p.catch) p.catch(()=>res(null)); }catch(_){ res(null); } }))
    .then(b=>{ if(b) prep(n,b); }).catch(()=>{});
}

S.init=function(){
  if(S.ready||!AU||!AU.ctx||!AU.seBus) return; ctx=AU.ctx; S.ready=true;
  // two groups under the game's sound volume: things that happen (quieter while paused) and the
  // sounds that go on (the rain, the vacuum's motor)
  room=ctx.createGain(); room.connect(AU.seBus);
  amb=ctx.createGain(); amb.connect(AU.seBus);
  // the game's synth rain is not used here (the room has its own)
  if(AU.rainNode&&AU.setRain) AU.setRain(0);
  // the ones the first moments need go first
  const first=['ui-start','ui-page','rain-out','rain-window'];
  let chain=Promise.resolve();
  for(const n of first) if(raw[n]) chain=chain.then(()=>decode(n));
  chain.then(()=>{ for(const n in raw) if(!first.includes(n)) decode(n); });
};

const clamp=(v,a,b)=>v<a?a:v>b?b:v;
function panner(dx){
  if(dx===null||dx===undefined||!ctx.createStereoPanner) return null;
  try{ const p=ctx.createStereoPanner(); p.pan.value=clamp(dx/420,-0.75,0.75); return p; }catch(_){ return null; }
}
// one sound: vol (0..1 on top of its LEVEL), dx (room units right of the screen's middle, for
// left and right), rate (faster and higher), bus (UI sounds skip the pause's quiet)
function one(n,vol,dx,rate,bus){
  if(!ctx||!(vol>0.002)) return null;
  if(S.trace) S.trace.push([n,+vol.toFixed(2),Math.round(ctx.currentTime*100)/100]);   // tests: what played
  const x=B[n];
  if(!x){ if(raw[n]&&!wait[n]) wait[n]={t:ctx.currentTime,v:vol,dx,r:rate,bus};
    else if(!raw[n]&&FALL[n]&&AU.play) AU.play(FALL[n],vol);
    return null; }
  if(voices>=16&&!bus) return null;   // a busy moment on a slow phone: the small sounds give way
  try{
    const s=ctx.createBufferSource(); s.buffer=x.b; if(rate&&rate!==1) s.playbackRate.value=rate;
    const g=ctx.createGain(); g.gain.value=x.g*vol; s.connect(g);
    const p=panner(dx); if(p){ g.connect(p); p.connect(bus||room); } else g.connect(bus||room);
    voices++; s.onended=()=>{ voices--; try{ s.disconnect(); g.disconnect(); if(p) p.disconnect(); }catch(_){} };
    s.start(0,x.a); return s;
  }catch(_){ return null; }
}
S.sfx=function(n,vol,dx){ if(!S.ready||paused) return; one(n,vol===undefined?1:vol,dx); };
S.ui=function(n,vol){ if(!S.ready||!AU.seBus) return; one(n,vol===undefined?1:vol,null,1,AU.seBus); };
// the game's own sounds (audio.js), quieter the further they are
S.play=function(name,vol){ if(AU&&AU.play) AU.play(name,vol); };

// Nine's paws: never the same take twice running, each a little higher or lower
const PAWS={wood:['paw-wood-1','paw-wood-2','paw-wood-3','paw-wood-4'],stone:['paw-stone-1','paw-stone-2','paw-stone-3'],paper:['paw-paper-1','paw-paper-2']};
let lastPaw='';
S.paw=function(kind,k){
  if(!S.ready||paused) return; const L=PAWS[kind]||PAWS.wood;
  let n=L[Math.floor(Math.random()*L.length)]; if(n===lastPaw) n=L[(L.indexOf(n)+1)%L.length]; lastPaw=n;
  one(n,0.6+0.4*(k||0),null,0.95+Math.random()*0.1);
};
S.land=function(kind,hit){ if(!S.ready||paused) return; one('land-'+(kind||'wood'),0.45+0.55*(hit||0),null,0.97+Math.random()*0.06); };
// a knock: walking into something (the landing thud, smaller and quieter)
S.bump=function(kind){ if(!S.ready||paused) return; one('land-'+(kind||'wood'),0.34,null,1.16+Math.random()*0.08); };
S.flip=function(dx,v){ S.sfx('page-turn',v,dx); };
S.rustle=function(dx,v){ S.sfx('page-shiver',Math.max(0.25,v),dx); };

// ---------------------------------------------------------------- the sounds that go on
// a loop: one source playing all the time it is wanted, its gain (and filter) following the game
function bed(n,filter){
  const x=B[n]; if(!x) return null;
  try{
    const s=ctx.createBufferSource(); s.buffer=x.b; s.loop=true; s.loopStart=x.lo; s.loopEnd=x.hi;
    const g=ctx.createGain(); g.gain.value=0.0001; let f=null;
    if(filter){ f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=filter; f.Q.value=0.4; s.connect(f); f.connect(g); } else s.connect(g);
    const p=panner(0); if(p){ g.connect(p); p.connect(amb); } else g.connect(amb);
    // each starts somewhere else in its loop, so the two rains never line up
    s.start(0,x.lo+Math.random()*(x.hi-x.lo)*0.9);
    return {s,g,f,p,x,on:false};
  }catch(_){ return null; }
}
function level(o,v,t,tc){ if(!o) return; o.g.gain.setTargetAtTime(Math.max(0.0001,o.x.g*v),ctx.currentTime,tc||0.25); }
function pan(o,dx){ if(o&&o.p) o.p.pan.setTargetAtTime(clamp(dx/420,-0.75,0.75),ctx.currentTime,0.1); }
let rainW=null, rainO=null, vac=null, vacSt='idle', clockT=0, tock=false, doorOpen=false;

// every frame: the rain on the window grows near it; the corridor's rain grows toward the front door
// (muffled until it opens); the vacuum's motor follows the vacuum; the clock ticks near the clock
// (the slow changes are set 20 times a second, not every frame)
let upd=1;
S.frame=function(R,N,SAW,dt){
  if(!S.ready||ctx.state!=='running') return;
  const playing=!R.msg&&!R.paused, title=R.msg==='title';
  upd+=dt; const slow=upd>=0.05; if(slow) upd=0;
  if(!rainW) rainW=bed('rain-window');
  if(!rainO) rainO=bed('rain-out',1100);
  // where the listener is: Nine in play and on the title; between scenes, a quiet room
  const x=(playing||title||R.paused)?N.x:-1;
  if(rainW&&slow){
    const near=x<0?0:Math.max(0,1-Math.abs(x-640)/520);
    let v=x<0?0.3:(0.42+0.58*near)*(x>1500?Math.max(0.3,1-(x-1500)/400):1);
    level(rainW,v,0,0.5); pan(rainW,640-R.camX);
  }
  if(rainO){
    const open=!!N.clear;
    if(open!==doorOpen){ doorOpen=open; if(rainO.f) rainO.f.frequency.setTargetAtTime(open?9000:1100,ctx.currentTime,open?0.35:0.1); }
    const k=x<0?0:Math.max(0,Math.min(1,(x-1100)/640));
    if(slow) level(rainO,open?1:(x<0?0.08:0.12+0.6*k*k),0,open?0.3:0.5);
    if(slow) pan(rainO,1740-R.camX);
  }
  // the vacuum: its timer beeps and the motor starts; it runs; its battery dies
  const st=SAW.st;
  if(st!==vacSt){
    if(st==='rise'&&vacSt==='idle'){ one('vac-wake',0.9,SAW.x-R.camX); one('vac-start',0.85,SAW.x-R.camX); }
    if(st==='stop'&&(vacSt==='run'||vacSt==='rise')) one('vac-stop',1,SAW.x-R.camX);
    vacSt=st;
  }
  const run=(st==='run'||st==='rise')&&playing;
  if(run&&!vac){ vac=bed('vac-loop'); }
  if(vac){
    if(run){
      if(slow){ const near=Math.max(0,1-Math.abs(SAW.x-N.x)/650), up=st==='rise'?SAW.up:1;
        level(vac,(0.2+0.8*near*near)*up,0,0.08); pan(vac,SAW.x-R.camX);
        vac.s.playbackRate.setTargetAtTime((0.9+0.12*up)*(1+0.025*Math.sin(R.t*3.1)),ctx.currentTime,0.1); }
    } else {
      // stopped (its battery: the motor winds down) or gone (Nine started again; the game paused)
      const o=vac, t=ctx.currentTime, wind=st==='stop'&&!R.paused; vac=null;
      try{ if(wind) o.s.playbackRate.setTargetAtTime(0.55,t,0.25);
        o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0.0001,t,wind?0.2:0.05); o.s.stop(t+(wind?1.2:0.3)); }catch(_){}
    }
  }
  // the clock on the wall above the shelf (x 300)
  if(playing){ clockT+=dt; if(clockT>=1){ clockT-=1; const d=Math.abs(N.x-300); if(d<320){ tock=!tock; one(tock?'clock-tock':'clock-tick',1-d/320,300-R.camX,0.98+Math.random()*0.04); } } }
};
// a miss: the music dips for a moment
S.duck=function(){
  if(!S.ready||!AU.musicBus) return; const t=ctx.currentTime, mv=0.55*(AU.musicVol===undefined?1:AU.musicVol), g=AU.musicBus.gain;
  try{ g.cancelScheduledValues(t); g.setTargetAtTime(mv*0.35,t,0.04); g.setTargetAtTime(mv,t+0.9,0.45); }catch(_){}
};
// paused: the room's sounds and the music quieter, the rain still there, the motor still
S.pause=function(on){
  paused=on; if(!S.ready) return; const t=ctx.currentTime, mv=0.55*(AU.musicVol===undefined?1:AU.musicVol);
  // (the game does not step while paused, so the motor is let go here; it starts again with play)
  if(on&&vac){ const o=vac; vac=null; try{ o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0.0001,t,0.05); o.s.stop(t+0.3); }catch(_){} }
  try{ room.gain.setTargetAtTime(on?0.25:1,t,0.06); amb.gain.setTargetAtTime(on?0.45:1,t,0.15);
    if(AU.musicBus) AU.musicBus.gain.setTargetAtTime(on?mv*0.3:mv,t,0.12); }catch(_){}
};
S.loaded=()=>Object.keys(B);
S.levels=()=>{ const o={}; for(const n in B) o[n]={gain:B[n].g,start:B[n].a}; return o; };
window.NEKO_ROOM_SOUND=S;
})();
