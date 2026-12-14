// nekoNine prototype: the screens round play, made for a phone. Pause (the button, the back gesture,
// leaving the app), settings kept on this device, a buzz in the hand (Android), the screen kept awake
// while playing, full screen on Android, the stage-clear card with the time and the best time.
// Words on screen: no 「、」「。」 (as in the game).
(function(){
'use strict';
const R=window.NEKO_ROOM, AU=window.NEKO_AUDIO, $=id=>document.getElementById(id);
// the menus' sounds (sound.js: a wooden detent, a spring catch, cloth and catch, a page)
const ui=n=>{ const S=window.NEKO_ROOM_SOUND; if(S&&S.ui) S.ui(n); };
if(!R) return;
const KEY='nekonine.room1.settings', BEST='nekonine.room1.best';
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const CAN_VIB=!!navigator.vibrate&&!IOS;
const CAN_FULL=!IOS&&!!(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen);
// the screen's shaking and flashes: on, unless the phone is set to reduce motion
const CALM=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const DEF={music:80,se:90,swap:false,vib:true,shake:!CALM};

// ---- settings: kept here; on the first visit the flat game's sound levels are taken if it has them
function load(){
  let o={}; try{ o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}; }catch(_){ o={}; }
  if(o.music===undefined){ try{ const m=JSON.parse(localStorage.getItem('nekonine.settings')||localStorage.getItem('nekonine.preview.settings')||'{}')||{};
    if(m.music!==undefined) o.music=m.music; if(m.se!==undefined) o.se=m.se; if(m.swapControls!==undefined) o.swap=m.swapControls; }catch(_){} }
  return Object.assign({},DEF,o);
}
const S=load();
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(_){} }
function apply(){
  if(AU){ if(AU.setVolumes) AU.setVolumes(S.music/100,S.se/100); else { AU.musicVol=S.music/100; AU.seVol=S.se/100; } }
  R.swap=!!S.swap; document.body.classList.toggle('swap',R.swap); R.calm=!S.shake;
  const h=$('hint'); if(h) h.textContent=R.swap?'右側を押して歩く':'左側を押して歩く';
}
function fillSettings(){
  $('volMusic').value=S.music; $('volMusicV').textContent=S.music;
  $('volSe').value=S.se; $('volSeV').textContent=S.se;
  $('swapControls').checked=!!S.swap; $('vibrate').checked=!!S.vib; $('shakeOn').checked=!!S.shake; $('iosNote').hidden=!IOS;
  $('vibrateRow').hidden=!CAN_VIB; $('vibrateRow').style.display=CAN_VIB?'':'none';
  $('btnFull').hidden=!CAN_FULL||isFull();
}
$('volMusic').addEventListener('input',e=>{ S.music=+e.target.value; $('volMusicV').textContent=S.music; apply(); save(); });
$('volSe').addEventListener('input',e=>{ S.se=+e.target.value; $('volSeV').textContent=S.se; apply(); save(); });
$('swapControls').addEventListener('change',e=>{ S.swap=e.target.checked; apply(); save(); ui('ui-tap'); });
$('vibrate').addEventListener('change',e=>{ S.vib=e.target.checked; save(); ui('ui-tap'); if(S.vib) buzz(20); });
$('shakeOn').addEventListener('change',e=>{ S.shake=e.target.checked; apply(); save(); ui('ui-tap'); });
// the sound slider: one tick when let go, at the new level
$('volSe').addEventListener('change',()=>ui('ui-tap'));
apply();

// ---- a buzz in the hand (Android Chrome; iPhone has no way for a page to do it)
function buzz(p){ if(!S.vib||!CAN_VIB||!document.body.classList.contains('touch')) return; try{ navigator.vibrate(p); }catch(_){} }

// ---- full screen (Android): asked for on the tap that starts the game, and from the settings
function isFull(){ return !!(document.fullscreenElement||document.webkitFullscreenElement); }
function goFull(){
  if(!CAN_FULL||isFull()) return;
  const el=document.documentElement, rq=el.requestFullscreen||el.webkitRequestFullscreen;
  try{ const p=rq.call(el,{navigationUI:'hide'}); if(p&&p.then) p.then(()=>{ try{ const o=screen.orientation; if(o&&o.lock) o.lock('landscape').catch(()=>{}); }catch(_){} }).catch(()=>{}); }catch(_){}
}
$('btnFull').addEventListener('click',()=>{ goFull(); $('btnFull').hidden=true; });

// ---- the screen stays awake while playing
let lock=null;
function wake(on){
  if(!('wakeLock' in navigator)) return;
  if(on){ if(lock||document.hidden) return; navigator.wakeLock.request('screen').then(l=>{ lock=l; l.addEventListener('release',()=>{ if(lock===l) lock=null; }); }).catch(()=>{}); }
  else if(lock){ const l=lock; lock=null; l.release().catch(()=>{}); }
}

// ---- the sound: a call, the lock screen or leaving the page can stop it; browsers only let a touch,
// a click or a key start it again, so every one of those tries (it costs nothing when it is running)
function wakeSound(){ const c=AU&&AU.ctx; if(!c||c.state==='running'||c.state==='closed'||document.hidden) return; try{ const p=c.resume(); if(p&&p.catch) p.catch(()=>{}); }catch(_){} }
for(const ev of ['touchend','pointerup','click','keydown']) window.addEventListener(ev,wakeSound,true);
window.addEventListener('pageshow',wakeSound);

// ---- pause
function sheet(id,on){ const el=$(id); el.classList.toggle('show',on); el.setAttribute('aria-hidden',on?'false':'true'); }
function playing(){ return R.ready&&!R.msg; }
// the pause sheet says where you are: the stage, the time so far, the misses
function openPause(){ if(!playing()||R.paused) return; R.setPaused(true);
  const pi=$('pauseInfo'); if(pi) pi.textContent='STAGE 1　はじまりの廊下　'+fmt(R.playT||0)+'　'+(R.miss?'ミス '+R.miss:'ノーミス');
  sheet('pause',true); if(!document.hidden) ui('ui-open'); }
function resume(){ sheet('settings',false); sheet('pause',false); R.setPaused(false); ui('ui-close'); wakeSound(); }
const tap=(id,fn)=>$(id).addEventListener('click',e=>{ e.preventDefault(); e.stopPropagation(); fn(); });
tap('pauseBtn',()=>{ if(R.paused) resume(); else openPause(); });
tap('btnResume',resume);
tap('btnPauseSettings',()=>{ fillSettings(); sheet('pause',false); sheet('settings',true); ui('ui-tap'); });
tap('btnSettingsClose',()=>{ sheet('settings',false); if(R.paused) sheet('pause',true); ui('ui-close'); });
tap('btnQuit',()=>{ sheet('settings',false); sheet('pause',false); wake(false); ui('ui-close'); R.toTitle(); });
// tapping the dark round a sheet does nothing (no accidental resume); keys: Escape or P
window.addEventListener('keydown',e=>{ if(e.code==='Escape'||e.code==='KeyP'){ if(R.paused) resume(); else openPause(); } });
// leaving the app (home, a call, the notification shade) pauses; so does the back gesture on Android
document.addEventListener('visibilitychange',()=>{ if(document.hidden){ openPause(); wake(false); } else if(playing()&&!R.paused) wake(true); });
// turning the phone upright (the "turn it sideways" screen) pauses too
window.addEventListener('resize',()=>{ if(document.body.classList.contains('touch')&&window.innerHeight>window.innerWidth) openPause(); });
let guarded=false;
function guard(){ if(guarded) return; try{ history.pushState({room1:1},''); guarded=true; }catch(_){} }
window.addEventListener('popstate',()=>{ guarded=false; if(playing()){ if(R.paused) resume(); else openPause(); guard(); } });

// ---- best time, on the title and on the clear card
function fmt(t){ const m=Math.floor(t/60), s=t-m*60; return m+':'+(s<10?'0':'')+s.toFixed(1); }
function best(){ try{ return JSON.parse(localStorage.getItem(BEST)||'null'); }catch(_){ return null; } }
function showBest(){ const b=best(), el=$('titleBest'); if(el) el.textContent=b?'ベスト '+fmt(b.time)+(b.miss?'　ミス '+b.miss:'　ノーミス'):''; }
showBest();
// the clear card: time, misses, the best; a tap (after a moment) or a few seconds moves on
function result(r,then){
  const b=best(), isNew=!b||r.time<b.time-0.05||(Math.abs(r.time-b.time)<=0.05&&r.miss<b.miss);
  if(isNew){ try{ localStorage.setItem(BEST,JSON.stringify({time:r.time,miss:r.miss})); }catch(_){} }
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

// ---- how it runs (add ?fps to the address): frames a second, pixel ratio, draw calls
if(/[?&]fps\b/.test(location.search)){
  const el=$('fps'); el.style.display='block'; let n=0, t0=performance.now(), last=t0, worst=0;
  const tick=now=>{ requestAnimationFrame(tick); n++; worst=Math.max(worst,now-last); last=now;
    if(now-t0>=500){ const p=R.pace||{}, i=R.info?R.info():null;
    el.textContent=Math.round(n*1000/(now-t0))+'fps  '+((now-t0)/n).toFixed(1)+'ms (max '+worst.toFixed(0)+')  dpr '+(p.dpr||'-')+(p.skip?' (120Hz:1/2)':'')+'  calls '+(i&&i.r&&i.r.render?i.r.render.calls:'-');
    n=0; t0=now; worst=0; } };
  requestAnimationFrame(tick);
}

window.NEKO_ROOM_UI={
  buzz, result,
  onStart(){ apply(); if(document.body.classList.contains('touch')) goFull(); },
  onPlay(){ wake(true); guard();
    if(IOS){ try{ if(!localStorage.getItem('nekonine.room1.iosNote')){ localStorage.setItem('nekonine.room1.iosNote','1'); setTimeout(()=>window.NEKO_PRESENT.toast('消音モードのときは音が出ません'),3400); } }catch(_){} } },
  onTitle(){ wake(false); showBest(); }
};
})();
