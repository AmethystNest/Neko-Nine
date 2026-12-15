// nekoNine EXTRA: the screens round play, made for a phone. The title's menu (continue, from the
// start, a stage, settings), pause (the button, the back gesture, leaving the app), settings kept on
// this device (sound, controls, shaking, picture quality), a buzz in the hand (Android), the screen
// kept awake while playing, full screen on Android, the stage-clear card with the best time.
// Words on screen: no 「、」「。」 (as in the game).
(function(){
'use strict';
const NX=window.NX, R=NX.R, AU=window.NEKO_AUDIO, $=id=>document.getElementById(id);
const ui=n=>{ const S=window.NX_SOUND; if(S&&S.ui) S.ui(n); };
const KEY='nekonine.extra.settings', BEST='nekonine.extra.best';
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const CAN_VIB=!!navigator.vibrate&&!IOS;
const CAN_FULL=!IOS&&!!(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen);
const CALM=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const DEF={music:80,se:90,swap:false,vib:true,shake:!CALM,quality:3};
const QN=['軽い','標準','きれい','自動'];

function load(){
  let o={}; try{ o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}; }catch(_){ o={}; }
  if(o.music===undefined){ try{ const m=JSON.parse(localStorage.getItem('nekonine.settings')||localStorage.getItem('nekonine.room1.settings')||'{}')||{};
    if(m.music!==undefined) o.music=m.music; if(m.se!==undefined) o.se=m.se; if(m.swapControls!==undefined) o.swap=m.swapControls; if(m.swap!==undefined) o.swap=m.swap; }catch(_){} }
  return Object.assign({},DEF,o);
}
const S=load();
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(_){} }
function applyQuality(){ NX.setQuality(S.quality); }
function apply(){
  if(AU){ if(AU.setVolumes) AU.setVolumes(S.music/100,S.se/100); else { AU.musicVol=S.music/100; AU.seVol=S.se/100; } }
  R.swap=!!S.swap; document.body.classList.toggle('swap',R.swap); R.calm=!S.shake;
  const h=$('hint'); if(h) h.textContent=R.swap?'右側を押して歩く':'左側を押して歩く';
}
function fillSettings(){
  $('volMusic').value=S.music; $('volMusicV').textContent=S.music;
  $('volSe').value=S.se; $('volSeV').textContent=S.se;
  $('swapControls').checked=!!S.swap; $('vibrate').checked=!!S.vib; $('shakeOn').checked=!!S.shake; $('iosNote').hidden=!IOS;
  $('quality').value=S.quality; $('qualityV').textContent=QN[S.quality];
  $('vibrateRow').hidden=!CAN_VIB; $('vibrateRow').style.display=CAN_VIB?'':'none';
  $('btnFull').hidden=!CAN_FULL||isFull();
}
$('volMusic').addEventListener('input',e=>{ S.music=+e.target.value; $('volMusicV').textContent=S.music; apply(); save(); });
$('volSe').addEventListener('input',e=>{ S.se=+e.target.value; $('volSeV').textContent=S.se; apply(); save(); });
$('swapControls').addEventListener('change',e=>{ S.swap=e.target.checked; apply(); save(); ui('ui-tap'); });
$('vibrate').addEventListener('change',e=>{ S.vib=e.target.checked; save(); ui('ui-tap'); if(S.vib) buzz(20); });
$('shakeOn').addEventListener('change',e=>{ S.shake=e.target.checked; apply(); save(); ui('ui-tap'); });
$('quality').addEventListener('input',e=>{ S.quality=+e.target.value; $('qualityV').textContent=QN[S.quality]; save(); applyQuality(); });
$('quality').addEventListener('change',()=>ui('ui-tap'));
$('volSe').addEventListener('change',()=>ui('ui-tap'));
apply();

function buzz(p){ if(!S.vib||!CAN_VIB||!document.body.classList.contains('touch')) return; try{ navigator.vibrate(p); }catch(_){} }
function isFull(){ return !!(document.fullscreenElement||document.webkitFullscreenElement); }
function goFull(){
  if(!CAN_FULL||isFull()) return;
  const el=document.documentElement, rq=el.requestFullscreen||el.webkitRequestFullscreen;
  try{ const p=rq.call(el,{navigationUI:'hide'}); if(p&&p.then) p.then(()=>{ try{ const o=screen.orientation; if(o&&o.lock) o.lock('landscape').catch(()=>{}); }catch(_){} }).catch(()=>{}); }catch(_){}
}
$('btnFull').addEventListener('click',()=>{ goFull(); $('btnFull').hidden=true; });
let lock=null;
function wake(on){
  if(!('wakeLock' in navigator)) return;
  if(on){ if(lock||document.hidden) return; navigator.wakeLock.request('screen').then(l=>{ lock=l; l.addEventListener('release',()=>{ if(lock===l) lock=null; }); }).catch(()=>{}); }
  else if(lock){ const l=lock; lock=null; l.release().catch(()=>{}); }
}
function wakeSound(){ const c=AU&&AU.ctx; if(!c||c.state==='running'||c.state==='closed'||document.hidden) return; try{ const p=c.resume(); if(p&&p.catch) p.catch(()=>{}); }catch(_){} }
for(const ev of ['touchend','pointerup','click','keydown']) window.addEventListener(ev,wakeSound,true);
window.addEventListener('pageshow',wakeSound);

// ---- the sheets
function sheet(id,on){
  const el=$(id);
  if(!on&&el.contains(document.activeElement)) document.activeElement.blur();
  el.classList.toggle('show',on);
  el.setAttribute('aria-hidden',on?'false':'true');
  $('titleScreen').inert=$('pauseBtn').inert=!!document.querySelector('.sheet.show');
  if(on) el.querySelector('button:not(:disabled),input')?.focus({preventScroll:true});
  else if(R.msg==='title') $(id==='stageSel'?'selBtn':'setBtn').focus({preventScroll:true});
}
function playing(){ return R.ready&&!R.msg; }
function openPause(){ if(!playing()||R.paused) return; R.setPaused(true);
  const d=NX.W.def, pi=$('pauseInfo'); if(pi) pi.textContent='STAGE '+(NX.W.idx+1)+'　'+(d?d.name:'')+'　'+fmt(R.stageT||0)+'　'+(R.miss?'ミス '+R.miss:'ノーミス');
  sheet('pause',true); if(!document.hidden) ui('ui-open'); }
function resume(){ sheet('settings',false); sheet('pause',false); R.setPaused(false); ui('ui-close'); wakeSound(); }
const tap=(id,fn)=>$(id).addEventListener('click',e=>{ e.preventDefault(); e.stopPropagation(); fn(); });
tap('pauseBtn',()=>{ if(R.paused) resume(); else openPause(); });
tap('btnResume',resume);
tap('btnRestart',()=>{ sheet('pause',false); R.setPaused(false); ui('ui-start'); NX.respawn(); NX.N.spawn=1; });
tap('btnPauseSettings',()=>{ fillSettings(); sheet('pause',false); sheet('settings',true); ui('ui-tap'); });
tap('btnSettingsClose',()=>{ sheet('settings',false); if(R.paused) sheet('pause',true); ui('ui-close'); });
tap('btnQuit',()=>{ sheet('settings',false); sheet('pause',false); wake(false); ui('ui-close'); R.toTitle(); });
window.addEventListener('keydown',e=>{
  if(e.repeat) return;
  if(e.code==='Escape'){
    if($('settings').classList.contains('show')) return $('btnSettingsClose').click();
    if($('stageSel').classList.contains('show')) return $('btnSelClose').click();
  }
  if(e.code==='Escape'||e.code==='KeyP'){ if(R.paused) resume(); else openPause(); }
});
document.addEventListener('visibilitychange',()=>{ if(document.hidden){ openPause(); wake(false); } else if(playing()&&!R.paused) wake(true); });
window.addEventListener('resize',()=>{ if(document.body.classList.contains('touch')&&window.innerHeight>window.innerWidth) openPause(); });
let guarded=false;
function guard(){ if(guarded) return; try{ history.pushState({extra:1},''); guarded=true; }catch(_){} }
window.addEventListener('popstate',()=>{ guarded=false; if(playing()){ if(R.paused) resume(); else openPause(); guard(); } });

// ---- the title's menu
function refreshTitle(){
  const run=NX.loadRun(), prog=NX.loadProgress();
  $('contBtn').hidden=!run||run.stage<=0&&run.cp<0&&!run.time;
  $('contBtn').classList.toggle('primary',!$('contBtn').hidden); $('startBtn').classList.toggle('primary',$('contBtn').hidden);
  $('selBtn').hidden=!((prog.reached||0)>0);
  const el=$('titleBest'); if(el){ el.textContent=run&&!$('contBtn').hidden?'STAGE '+Math.min(NX.STAGES.length,run.stage+1)+' から　残り '+run.lives:(prog.cleared?'クリア '+prog.cleared+' 回':''); }
}
tap('startBtn',()=>{ NX.newGame(); });
tap('contBtn',()=>{ NX.continueGame(); });
tap('setBtn',()=>{ fillSettings(); sheet('settings',true); ui('ui-open'); });
tap('selBtn',()=>{ const L=$('stageList'), prog=NX.loadProgress(), best=bests(); L.replaceChildren();
  NX.STAGES.forEach((d,i)=>{ const b=document.createElement('button'); b.className='item'; b.type='button';
    const open=i<=(prog.reached||0)&&i<NX.STAGES.length; b.disabled=!open;
    b.innerHTML='<small></small><span></span>'; b.querySelector('small').textContent='STAGE '+(i+1)+(best[i]?'　'+fmt(best[i].time):''); b.querySelector('span').textContent=open?d.name:'？？？';
    b.addEventListener('click',e=>{ e.preventDefault(); sheet('stageSel',false); NX.selectStage(i); }); L.appendChild(b); });
  sheet('stageSel',true); ui('ui-open'); });
tap('btnSelClose',()=>{ sheet('stageSel',false); ui('ui-close'); });

// ---- best times, per stage
function fmt(t){ const m=Math.floor(t/60), s=t-m*60; return m+':'+(s<10?'0':'')+s.toFixed(1); }
function bests(){ try{ return JSON.parse(localStorage.getItem(BEST)||'{}')||{}; }catch(_){ return {}; } }
function result(r,then){
  const all=bests(), b=all[r.stage], isNew=!b||r.time<b.time-0.05||(Math.abs(r.time-b.time)<=0.05&&r.miss<b.miss);
  if(isNew){ all[r.stage]={time:r.time,miss:r.miss}; try{ localStorage.setItem(BEST,JSON.stringify(all)); }catch(_){} }
  $('rNo').textContent='STAGE '+(r.stage+1); $('rName').textContent=r.name;
  $('rTime').textContent=fmt(r.time); $('rMiss').textContent=r.miss?String(r.miss):'ノーミス';
  const rb=$('rBest'); rb.textContent=isNew?(b?'ベスト更新':''):'ベスト '+fmt(b.time); rb.classList.toggle('new',isNew&&!!b);
  const el=$('result'); el.classList.add('show'); el.setAttribute('aria-hidden','false');
  const t0=performance.now(); let done=false, timer=0;
  const go=()=>{ if(done) return; done=true; clearTimeout(timer); el.removeEventListener('pointerdown',onTap); window.removeEventListener('keydown',onKey);
    el.classList.remove('show'); el.setAttribute('aria-hidden','true'); setTimeout(then,350); };
  const onTap=e=>{ e.preventDefault(); if(performance.now()-t0>900){ ui('ui-page'); go(); } };
  const onKey=e=>{ if((e.code==='Space'||e.code==='Enter')&&performance.now()-t0>900){ ui('ui-page'); go(); } };
  el.addEventListener('pointerdown',onTap); window.addEventListener('keydown',onKey);
  timer=setTimeout(go,7000);
  buzz([12,60,12]);
}

// ---- how it runs (add ?fps to the address)
if(/[?&]fps\b/.test(location.search)){
  const el=$('fps'); el.style.display='block'; let n=0, t0=performance.now(), last=t0, worst=0;
  const tick=now=>{ requestAnimationFrame(tick); n++; worst=Math.max(worst,now-last); last=now;
    if(now-t0>=500){ const Q=NX.Q, i=NX.info?NX.info():null;
    const pixel=i&&i.pixel;
    el.textContent=Math.round(n*1000/(now-t0))+' rAF/s  '+((now-t0)/n).toFixed(1)+'ms (max '+worst.toFixed(0)+') Q'+Q.level+
      (pixel?'  '+pixel.w+'×'+pixel.h+' @'+pixel.scale+'x  '+i.r.render.calls+' calls':'');
    n=0; t0=now; worst=0; } };
  requestAnimationFrame(tick);
}
applyQuality();

window.NX_UI={
  buzz, result, fmt, applyQuality,
  onStart(){ apply(); if(document.body.classList.contains('touch')) goFull(); },
  onPlay(){ wake(true); guard();
    if(IOS){ try{ if(!localStorage.getItem('nekonine.extra.iosNote')){ localStorage.setItem('nekonine.extra.iosNote','1'); setTimeout(()=>window.NX_PRESENT.toast('消音モードのときは音が出ません'),3400); } }catch(_){} } },
  onTitle(){ wake(false); refreshTitle(); }
};
})();
