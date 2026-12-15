// nekoNine EXTRA: the stages' own sounds, on top of the game's (js/audio.js is used, not changed).
// Recordings rendered from Lumina SFX recipes (se/*.mp3; se/CREDITS.txt): Nine's paws and landings
// on each floor, the traps, the rain, the menus. Each has the loudness it should be heard at (LEVEL,
// dB over its loudest 0.3 s), measured once decoded, so a file's own level changes nothing.
// Loops (rain, motors, water) are asked for every frame by whatever makes them and fade out when
// nothing asks any more. Files are fetched as the page opens and decoded on the first tap.
(function(){
'use strict';
const AU=window.NEKO_AUDIO;
const S={ready:false};
const BASE=window.NX_SE||'./se/';
const LEVEL={
  'paw-wood-1':-40,'paw-wood-2':-40,'paw-wood-3':-40,'paw-wood-4':-40,
  'paw-stone-1':-40,'paw-stone-2':-40,'paw-stone-3':-40,'paw-paper-1':-40,'paw-paper-2':-40,
  'land-wood':-35,'land-stone':-36,'land-paper':-35,'respawn':-31,
  'page-shiver':-35,'page-turn':-28,'binder-up':-27,'umbrella-pop':-27,
  'vac-wake':-31,'vac-start':-34,'vac-loop':-35,'vac-stop':-28,
  'door-open':-27,'rain-window':-42,'rain-out':-33,
  'clock-tick':-43,'clock-tock':-43,'cushion':-29,
  'ui-tap':-33,'ui-open':-32,'ui-close':-32,'ui-page':-35,'ui-start':-29
};
const LOOP={'vac-loop':5.8,'rain-window':7.2,'rain-out':8.6}, PRE=0.5;
const FALL={'binder-up':'shutter','umbrella-pop':'umbrella','vac-wake':'notify','vac-stop':'alarm','door-open':'door','land-wood':'land','land-stone':'land','land-paper':'land','cushion':'checkpoint'};
let ctx=null, room=null, amb=null, B={}, wait={}, voices=0, paused=false;
const raw={};
if(window.fetch&&location.protocol!=='file:') for(const n in LEVEL)
  raw[n]=window.fetch(BASE+n+'.mp3').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
function prep(n,b){
  const d=b.getChannelData(0), sr=b.sampleRate, L=LOOP[n];
  let a=0, e=d.length;
  if(L){ a=Math.round(PRE*sr); e=Math.min(d.length,a+Math.round(L*sr)); }
  else { let pk=0; for(let i=0;i<d.length;i++){ const v=d[i]<0?-d[i]:d[i]; if(v>pk) pk=v; }
    let i=0; const th=pk*0.01; while(i<d.length&&Math.abs(d[i])<th) i++; a=Math.max(0,i-Math.round(0.001*sr)); }
  const w=Math.max(1,Math.round(0.005*sr)), K=60, env=[];
  for(let i=a;i+w<=e;i+=w){ let s=0; for(let j=i;j<i+w;j++) s+=d[j]*d[j]; env.push(s/w); }
  let best=0;
  if(env.length<K){ for(const v of env) best+=v; best/=Math.max(1,env.length); }
  else { let acc=0; for(let i=0;i<env.length;i++){ acc+=env[i]; if(i>=K) acc-=env[i-K]; if(i>=K-1&&acc/K>best) best=acc/K; } }
  const db=10*Math.log10(Math.max(best,1e-12));
  B[n]={b, a:a/sr, lo:L?PRE:0, hi:L?PRE+L:0, g:Math.pow(10,(LEVEL[n]-db)/20)};
  const q=wait[n]; if(q){ delete wait[n]; if(ctx.currentTime-q.t<0.25) one(n,q.v,q.dx,q.r,q.bus); }
}
function decode(n){
  return raw[n].then(ab=>ab&&new Promise(res=>{
    try{ const p=ctx.decodeAudioData(ab,res,()=>res(null)); if(p&&p.catch) p.catch(()=>res(null)); }catch(_){ res(null); } }))
    .then(b=>{ if(b) prep(n,b); }).catch(()=>{});
}
S.init=function(){
  if(S.ready||!AU||!AU.ctx||!AU.seBus) return; ctx=AU.ctx; S.ready=true;
  room=ctx.createGain(); room.connect(AU.seBus);
  amb=ctx.createGain(); amb.connect(AU.seBus);
  if(AU.setRain) AU.setRain(0);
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
function one(n,vol,dx,rate,bus){
  if(!ctx||!(vol>0.002)) return null;
  if(S.trace) S.trace.push([n,+vol.toFixed(2),Math.round(ctx.currentTime*100)/100]);
  const x=B[n];
  if(!x){ if(raw[n]&&!wait[n]) wait[n]={t:ctx.currentTime,v:vol,dx,r:rate,bus};
    else if(!raw[n]&&FALL[n]&&AU.play) AU.play(FALL[n],vol);
    return null; }
  if(voices>=16&&!bus) return null;
  try{
    const s=ctx.createBufferSource(); s.buffer=x.b; if(rate&&rate!==1) s.playbackRate.value=rate;
    const g=ctx.createGain(); g.gain.value=x.g*vol; s.connect(g);
    const p=panner(dx); if(p){ g.connect(p); p.connect(bus||room); } else g.connect(bus||room);
    voices++; s.onended=()=>{ voices--; try{ s.disconnect(); g.disconnect(); if(p) p.disconnect(); }catch(_){} };
    s.start(0,x.a); return s;
  }catch(_){ return null; }
}
S.sfx=function(n,vol,dx,rate){ if(!S.ready||paused) return; one(n,vol===undefined?1:vol,dx,rate); };
S.ui=function(n,vol){ if(!S.ready||!AU.seBus) return; one(n,vol===undefined?1:vol,null,1,AU.seBus); };
// Trim only the shared *recordings* in EXTRA. The synth fallback has a different mix.
// Loudest 300 ms RMS before distance falloff: train/jet/press ~ -24 dBFS, paws ~ -40.
const TRIM={train:0.63,waterjet:0.62,crusher:0.7,bellslam:0.75,lasercharge:0.78,
  thunder:0.72,electric:0.8,spike:0.8,floorbreak:0.8,pot:0.85,lamp:1.35};
S.play=function(name,vol=1){
  if(!AU||!AU.play||paused||vol<=0) return;
  const k=AU.fileBuf&&AU.fileBuf[name]?TRIM[name]||1:1;
  AU.play(name,vol*k);
};

// Nine's paws: each floor its own; the floors without their own recordings borrow the nearest,
// a little higher (metal, tiles) or softer (cloth, grass)
const PAWS={wood:['paw-wood-1','paw-wood-2','paw-wood-3','paw-wood-4'],stone:['paw-stone-1','paw-stone-2','paw-stone-3'],paper:['paw-paper-1','paw-paper-2']};
const LIKE={wood:['wood',1,1],stone:['stone',1,1],paper:['paper',1,1],cloth:['paper',0.82,0.6],metal:['stone',1.28,0.9],tile:['stone',1.12,0.95],wet:['stone',0.92,1],grass:['paper',0.7,0.7],glass:['stone',1.4,0.85],water:['stone',0.8,1]};
let lastPaw='';
S.paw=function(kind,k){
  if(!S.ready||paused) return; const lk=LIKE[kind]||LIKE.wood, L=PAWS[lk[0]];
  let n=L[Math.floor(Math.random()*L.length)]; if(n===lastPaw) n=L[(L.indexOf(n)+1)%L.length]; lastPaw=n;
  one(n,(0.6+0.4*(k||0))*lk[2],null,lk[1]*(0.95+Math.random()*0.1));
  if(kind==='wet'&&AU&&AU.play&&Math.random()<0.5) AU.play('splash',0.08);
};
S.land=function(kind,hit){ if(!S.ready||paused) return; const lk=LIKE[kind]||LIKE.wood; one('land-'+lk[0],(0.45+0.55*(hit||0))*lk[2],null,lk[1]*(0.97+Math.random()*0.06)); };
S.bump=function(kind){ if(!S.ready||paused) return; const lk=LIKE[kind]||LIKE.wood; one('land-'+lk[0],0.34,null,lk[1]*(1.16+Math.random()*0.08)); };

// ---------------------------------------------------------------- loops
// asked for each frame: id (who), the file, how loud, where (dx from the screen's middle), rate
const LOOPS={};
function bed(n,filter){
  const x=B[n]; if(!x) return null;
  try{
    const s=ctx.createBufferSource(); s.buffer=x.b; s.loop=true; s.loopStart=x.lo; s.loopEnd=x.hi;
    const g=ctx.createGain(); g.gain.value=0.0001; let f=null;
    if(filter){ f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=filter; f.Q.value=0.4; s.connect(f); f.connect(g); } else s.connect(g);
    const p=panner(0); if(p){ g.connect(p); p.connect(amb); } else g.connect(amb);
    s.start(0,x.lo+Math.random()*(x.hi-x.lo)*0.9);
    return {s,g,f,p,x,seen:0};
  }catch(_){ return null; }
}
S.loop=function(id,n,vol,dx,rate,filter){
  if(!S.ready||ctx.state!=='running') return;
  let o=LOOPS[id]; if(!o){ if(!B[n]) return; o=LOOPS[id]=bed(n,filter); if(!o) return; }
  o.seen=ctx.currentTime;
  o.g.gain.setTargetAtTime(Math.max(0.0001,o.x.g*(paused?vol*0.4:vol)),ctx.currentTime,0.12);
  if(o.p&&dx!==undefined&&dx!==null) o.p.pan.setTargetAtTime(clamp(dx/420,-0.75,0.75),ctx.currentTime,0.1);
  if(rate) o.s.playbackRate.setTargetAtTime(rate,ctx.currentTime,0.1);
  if(o.f&&filter) o.f.frequency.setTargetAtTime(filter,ctx.currentTime,0.2);
};
// made sounds: a beep (a reversing truck, a crossing's bell, a timer), and noise beds (a machine's
// hum, running water, wind), asked for each frame like the loops
S.tone=function(f,dur,vol,type,f2,dx){
  if(!S.ready||ctx.state!=='running'||paused) return;
  const level=(vol===undefined?0.04:vol)*Math.max(0,1-Math.abs(dx||0)/840);
  if(level<0.001) return;
  try{ const t=ctx.currentTime, o=ctx.createOscillator(), g=ctx.createGain(); o.type=type||'square'; o.frequency.setValueAtTime(f,t);
    if(f2) o.frequency.exponentialRampToValueAtTime(f2,t+dur);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(level,t+0.006); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    const p=panner(0); o.connect(g); if(p){ p.pan.value=clamp((dx||0)/420,-0.75,0.75); g.connect(p); p.connect(room); } else g.connect(room);
    o.start(t); o.stop(t+dur+0.03); }catch(_){}
};
let NB=null;
function noiseBuffer(){ if(NB) return NB; const n=ctx.sampleRate*2, b=ctx.createBuffer(1,n,ctx.sampleRate), d=b.getChannelData(0); let last=0;
  for(let i=0;i<n;i++){ const w=Math.random()*2-1; last=(last+0.02*w)/1.02; d[i]=w*0.6+last*3.2; } return NB=b; }
S.hum=function(id,vol,f,o){
  if(!S.ready||ctx.state!=='running'||vol<=0.001) return; o=o||{};
  let L=LOOPS[id];
  if(!L){ try{ const s=ctx.createBufferSource(); s.buffer=noiseBuffer(); s.loop=true; const fl=ctx.createBiquadFilter(); fl.type=o.type||'bandpass'; fl.frequency.value=f; fl.Q.value=o.q||0.9;
      const g=ctx.createGain(); g.gain.value=0.0001; s.connect(fl); fl.connect(g); g.connect(amb); let osc=null;
      if(o.osc){ osc=ctx.createOscillator(); osc.type='sawtooth'; osc.frequency.value=o.osc; const og=ctx.createGain(); og.gain.value=o.oscV||0.12; const of=ctx.createBiquadFilter(); of.type='lowpass'; of.frequency.value=o.osc*4; osc.connect(of); of.connect(og); og.connect(g); osc.start(); }
      s.start(0,Math.random()*1.5); L=LOOPS[id]={s,g,f:fl,p:null,x:{g:1},seen:0,osc}; }catch(_){ return; } }
  L.seen=ctx.currentTime;
  L.g.gain.setTargetAtTime(Math.max(0.0001,paused?vol*0.4:vol),ctx.currentTime,o.k||0.15);
  if(f) L.f.frequency.setTargetAtTime(f,ctx.currentTime,0.2);
};
function sweep(){ const t=ctx.currentTime;
  for(const id in LOOPS){ const o=LOOPS[id]; if(t-o.seen>0.25){ try{ o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0.0001,t,0.12); o.s.stop(t+0.8); if(o.osc) o.osc.stop(t+0.8); }catch(_){} delete LOOPS[id]; } } }
// the stage's own sounds that go on: rain at the window or all round, as its look says
let stageDef=null;
S.stage=function(def){ stageDef=def; };
let upd=0;
S.frame=function(R,N,W,dt){
  if(!S.ready||ctx.state!=='running') return;
  upd+=dt; if(upd<0.05) return; upd=0;
  const d=stageDef; if(!d) { sweep(); return; }
  const playing=!R.msg||R.msg==='title'||R.msg==='clear';
  const rain=d.look.rain||0;
  if(rain>0) S.loop('rain','rain-out',(playing?0.35+0.3*Math.min(1,rain):0.1),0,1,rain>1?9000:5200);
  if(d.ambience) d.ambience(S,R,N,W);
  sweep();
};
S.duck=function(){
  if(!S.ready||!AU.musicBus) return; const t=ctx.currentTime, mv=0.55*(AU.musicVol===undefined?1:AU.musicVol), g=AU.musicBus.gain;
  try{ g.cancelScheduledValues(t); g.setTargetAtTime(mv*0.35,t,0.04); g.setTargetAtTime(mv,t+0.9,0.45); }catch(_){}
};
S.pause=function(on){
  paused=on; if(!S.ready) return; const t=ctx.currentTime, mv=0.55*(AU.musicVol===undefined?1:AU.musicVol);
  try{ room.gain.setTargetAtTime(on?0.25:1,t,0.06); amb.gain.setTargetAtTime(on?0.45:1,t,0.15);
    // Cancel the death duck's scheduled restore, or it can unmute after the player sets BGM to 0.
    if(AU.musicBus){ AU.musicBus.gain.cancelScheduledValues(t); AU.musicBus.gain.setTargetAtTime(on?mv*0.3:mv,t,0.12); } }catch(_){}
};
S.loaded=()=>Object.keys(B);
window.NX_SOUND=S;
})();
