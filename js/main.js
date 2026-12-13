// Neko Nine: game flow, input, audio, story, game over and ending.
(function(){
'use strict';
const E=window.NEKO_ENGINE, R=window.NEKO_RENDER;
const {PROLOGUE,PROLOGUE2,STAGES,PREQUEL,PREQUEL_PROLOGUE,PREQUEL_EPILOGUE}=window.NEKO_STORY;
const $=id=>document.getElementById(id);

// Game over sends you back to the start of the stage you reached (9 lives restored).
// Set to true to restore the old "back to Stage 1" rule.
const RESTART_FROM_STAGE1=false;
const LIVES=9;
// Test mode (index.html?test): everything is unlocked and progress goes to a save of its own,
// so the real save is never read or written. Add &god to make traps harmless (falls still count).
// Settings then also offer an invincible switch, a progress preset and the update notice.
// Preview build (the site's /preview/ folder, built from main before it is published): every key
// it stores gets its own name, so trying a new version never touches the real save or settings,
// and it is always in test mode, so no URL has to be typed on a phone.
const QS=new URLSearchParams(location.search);
const PREVIEW=/\/preview\/(index\.html)?$/.test(location.pathname);
const TEST=PREVIEW||QS.has('test'), GOD_URL=TEST&&QS.has('god');
const KEY=k=>PREVIEW?k.replace(/^nekonine\./,'nekonine.preview.'):k;
const SAVE_KEY=KEY(TEST?'nekonine.save.test':'nekonine.save.v2');

// Said by Nine right after losing a life. Light-hearted on purpose: the game is cruel, the cat is not.
const DEATH_QUOTES=[
  "猫を大事にするゲームって聞いてたんだけど","残機って言うな　命だぞ","命の在庫確認してきます",
  "転生ヨシ","四足歩行を過信した","予備のぼく　出番です",
  "画面の前で「あっ」って言ったでしょ","指滑ったよね？ そういうことにしとこう",
  "知ってた　知らなかったけど","これは経験値　ぼくの経験値","今の避けれる猫いる？",
  "転生RTA更新","避けたよ？ 気持ちでは","猫背が敗因","リスポーンって便利",
  "鑑識呼んで","初見を狙った犯行ですね",
  "世界線間違えた","学びがありました","動物病院行きます","新しいぼくにご期待ください",
  "これで厄がひとつ減った","ぼくらは命に嫌われている","ちゅ〜るで治ります","労災おります？",
  "次はちゃんと操作してね","手汗拭いてからやろう","ぼくの命　君の指にかかってるんだ",
  "タップ軽いね　命は重いよ","代わろうか？","ねえ　まだやめないよね？"
];
// Lines for the trap that got you. Key: trap kind (or kind:style). Edit freely.
const TRAP_QUOTES={
  'trapdoor':     ["床が裏切った","その床さっきまで床だったのに"],
  'pit':          ["おまえが避けるんかい","そこは受け止めてよ","床にも回避性能あるの？"],
  'dropfloor':    ["床ごと落ちるのはずるい","床に置いていかれた"],
  'dropfloor:crumble':["ヒビには気づいてた　気づいてただけ"],
  'dropfloor:glass':  ["ガラスの上に乗る猫いる？ いた"],
  'dropfloor:ledge':  ["扉だと思った？ ぼくも"],
  'crush':        ["薄型モデルじゃないです","猫って液体だよね？","圧縮に失敗しました","ねこふんじゃった"],
  'fallblock:pot':["植木鉢狙ってたよね？"],
  'fallblock:rock':["落石注意の看板出しといて"],
  'spike':        ["トゲって生えるんだ","針治療にしては刺しすぎ"],
  'shot:arrow':   ["矢って猫にも当たるんだ","背中から撃つのは卑怯"],
  'shot:block':   ["壁が走ってきた"],
  'shot:crow':    ["カラスとは分かり合えない"],
  'shot:bolt':    ["ボルト締まった　ぼくに","工場は猫に厳しい"],
  'spike:jet':    ["下水　元気すぎる","噴き上がるのは気持ちだけでよかった"],
  'wall:truck':   ["バックしますって言ってた","配達先　ぼくじゃないです"],
  'trapfloor:plate':["工事中の札出しといて"],
  'pendulum:lamp':["照明揺れすぎ","明かりに殴られた"],
  'laser':        ["しびれた　物理的に"],
  'electric':     ["しびれた　物理的に"],
  'shutter':      ["シャッター　閉店ガラガラ"],
  'wall':         ["壁ドンされた　物理的に"],
  'lightning':    ["これが10まんボルト"],
  'plane:train':  ["終電乗れなかった　轢かれた","踏切では止まりましょう"],
  'pendulum':     ["振り子を見てたら吸い込まれた"],
  'dark':         ["暗闇に食べられた"],
  'clock':        ["目覚ましに起こされた　永遠に","スヌーズは効きません"],
  'crowd':        ["満員電車は猫にはきつい","押さないでください　押されました"],
  'scan':         ["「動かないでください」って言われてた","じっとしてるの苦手なんだ"],
  'shadow':       ["自分の影に追いつかれた","立ち止まったら昨日に捕まる"],
  'collapse':     ["足元から世界が崩れた","振り返ったら床がなかった"],
  // the extra stages
  'spike:pour':   ["雨どい　仕事しすぎ","滝に打たれるにはまだ早い"],
  'dropfloor:box':["段ボールは濡れると弱い","箱入り猫になりそこねた"],
  'dropfloor:tile':["瓦も滑る","屋根の上は猫の領分のはずなのに"],
  // stage 1 in two lanes (preview)
  'robo':         ["ゴミじゃないです　猫です","お掃除ロボに吸われかけた"],
  'scissors':     ["切り取り線じゃないです","しっぽだけは切らないで"],
  'scissors:saw': ["丸ノコは待ってくれない","しっぽだけは切らないで"],
  'paperplane':   ["紙飛行機に撃墜された","よく飛ぶなあ　感心してる場合じゃない"],
  'paperplane:train':["紙の電車でもちゃんと痛い","駆け込み乗車はおやめください"],
  'stamp':        ["肉球のハンコ　押されたのはこっち","確認済みにされた"],
  'eraser':       ["消されかけた","ここに猫はいませんでした"],
  'lanepit':      ["穴がついてきた","逃げた先に穴が先回りしてた"]
};
// Falling into any pit, trapdoor or moving floor runs this gag in order (once per playthrough).
const FALL_GAG=["次回作　鳥で","まだ猫です","鳥の企画通った？","羽だけでも先に実装して","もう飛べる気がしてきた","飛べませんでした"];
const FALL_KEYS=new Set(['trapdoor','pit','dropfloor','dropfloor:crumble','dropfloor:glass','dropfloor:ledge','dropfloor:box','dropfloor:tile','lanepit','fall']);
// How often a trap line wins over the random pool.
const TRAP_QUOTE_RATE=0.5;
// How often the "lives left" line is used when there is one for this count.
const COUNT_QUOTE_RATE=0.5;
// Lines tied to how many lives are left (after this death).
const COUNT_QUOTES={
  3:["あと三つ……急がなきゃ","すでに満身創痍だ"],
  2:["あとふたつ","すでに満身創痍だ"],
  1:["あとひとつ","これが最後の命","……まだ終われない"]
};
const RETRY_QUOTES=[
  "ぼくには九つある\nそれでも君のひとつのほうがずっと大切だよ",
  "うまく生きられなくてもいい\n今日まで来たことはなくならないから",
  "立ち止まってもいいよ\n生きていれば続きはいつか選べるから",
  "何もできない日だって君の一日だよ",
  "答えが見つからなくても　君までいなくなる必要はないよ",
  "明日を好きになれなくてもいい\n今日を終えた君はそれだけで十分だよ",
  "遠回りでもいい\n君の人生に決められた攻略法なんてないから",
  "何度つまずいたっていい\n君まで失敗になったわけじゃない",
  "先が見えないなら今日はここまででもいい\nまた歩ける日に続きをしよう",
  "この先に何があるか　もう少しだけ一緒に見にいかない？",
  "ぼくの続きを見届けなくてもいい\nでも君の続きは見てほしいな",
  "クリアできなくてもいいよ\n君が明日もいてくれたらぼくはうれしい",
  "九つ使い切ってもぼくはまた歩けるよ\n君が「もう一回」って言ってくれるなら",
  "転んだ場所はちゃんと覚えてる\nだから次は少しだけ遠くまで行ける",
  "急がなくていい\nぼくはここで待っていられるから",
  "できなかったことより\n今日も続けようとした君は偉いよ",
  "休むこともちゃんと前に進む方法のひとつだよ",
  "明日終わりを迎えるとしても\n今日から幸福になったって遅くないんだよ",
  "君のいない天国よりも君のいる地獄を選ぶよ",
  "涙で目が洗えるほどたくさん泣いたひとは\n視野が広くなるんだ",
  "止まりさえしなければ\nどんなにゆっくりでも進めばいいんだ"
];
function bag(list){ let b=[]; return ()=>{ if(!b.length){ b=list.slice(); for(let i=b.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [b[i],b[j]]=[b[j],b[i]]; } } return b.pop(); }; }
const nextDeathQuote=bag(DEATH_QUOTES), nextRetryQuote=bag(RETRY_QUOTES);
const trapBags={};
function trapKeyOf(ev){
  if(ev.cause==='crush') return 'crush';
  const e=S.world&&ev.killer>=0?S.world.ents[ev.killer]:null;
  if(!e) return ev.cause==='fall'?'fall':null;
  // Another Side stage 1 is drawn as a wooden hallway: its scissors are a saw blade there
  const withStyle=e.kind+':'+(e.kind==='scissors'&&S.world.def.ink1?'saw':(e.style||''));
  if(TRAP_QUOTES[withStyle]) return withStyle;
  if(TRAP_QUOTES[e.kind]) return e.kind;
  return ev.cause==='fall'?'fall':null;
}
function trapLine(key){
  if(S.world&&S.world.flap&&FALL_KEYS.has(key)) return '羽　生えた気がしたのに';
  // pits and floors: the running bird gag comes first (the moving floor also has its own lines)
  if(FALL_KEYS.has(key) && S.fallGag<FALL_GAG.length && !(key==='pit' && Math.random()<0.5)){
    return FALL_GAG[S.fallGag++];
  }
  if(!TRAP_QUOTES[key]) return nextDeathQuote();
  return (trapBags[key]||(trapBags[key]=bag(TRAP_QUOTES[key])))();
}
function deathQuoteFor(lives,ev){
  const c=COUNT_QUOTES[lives];
  if(c && Math.random()<COUNT_QUOTE_RATE) return c[Math.floor(Math.random()*c.length)];
  const key=ev&&trapKeyOf(ev);
  const gagLeft=key && FALL_KEYS.has(key) && S.fallGag<FALL_GAG.length;
  if(key && (TRAP_QUOTES[key]||gagLeft) && Math.random()<TRAP_QUOTE_RATE) return trapLine(key);
  return nextDeathQuote();
}
const KANA_NUM=['ひとつ','ふたつ','みっつ','よっつ','いつつ','むっつ','ななつ','やっつ','ここのつ'];

// ---------------------------------------------------------------------------
// Save data
// ---------------------------------------------------------------------------
// Laps: the first clear unlocks the second lap (the dawn), with remixed traps.
function clearsOf(sv){ return sv.clears||(sv.cleared?1:0); }
// the dawn is only reached by clearing the second lap (older saves: judged by the lap last cleared)
function dawnOf(sv){ return sv.dawnDone!==undefined?!!sv.dawnDone:(clearsOf(sv)>=2&&sv.loop===2); }
// A chapter opens in two lanes once it has been cleared the usual way (?lanes opens them all).
function lanesOpen(sv,lap){ return lap===3?!!sv.preDone:lap===2?dawnOf(sv):clearsOf(sv)>=1; }
function lanesFor(lap){ return LANES_ON&&(LANES_FORCED||lanesOpen(loadSave(),lap||S.loop)); }
// The recorded song (4.5MB) is only heard after the first clear (second lap's ending, the title after
// the dawn). Until then nothing of it is downloaded; after it, the offline cache picks it up too.
function wantTheme(){
  AU.wantTheme=true;
  try{ const c=navigator.serviceWorker&&navigator.serviceWorker.controller; if(c) c.postMessage('warm-theme'); }catch(_){}
}
// Memoized per stage+loop: a fresh object every call broke reference-equality checks
// elsewhere (e.g. the dusk reveal surviving a death) for every lap-2 stage.
const _stageDefCache={};
// Lap 3 is the extra: the night before the first one, when Nine had no name yet.
// It opens once the dawn (the second lap) has been walked.
function lapStages(lap){ return lap===3?PREQUEL:STAGES; }
function stageNo(i,lap){ return ((lap||S.loop)===3?'EXTRA ':'STAGE ')+(i+1); }
function stageDef(i){
  // preview with ?lanes: every lap in two lanes (the first lap, the dawn, the extra)
  if(lanesFor(S.loop)){ const NS=window.NEKO_STORY, LN=S.loop===3?NS.LANES_EXTRA:S.loop===2?NS.LANES_DAWN:NS.LANES; if(LN&&LN[i]) return LN[i]; }
  if(S.loop===3) return PREQUEL[i];
  const d=STAGES[i];
  if(!(S.loop===2&&d.loop2)) return d;
  return _stageDefCache[i]||(_stageDefCache[i]=Object.assign({},d,d.loop2));
}
function loadSave(){ try{ return JSON.parse(localStorage.getItem(SAVE_KEY)||'null')||{}; }catch(_){ return {}; } }
function writeSave(o){ if(S.noSave) return; try{ localStorage.setItem(SAVE_KEY,JSON.stringify(Object.assign(loadSave(),o))); }catch(_){} }

// ---------------------------------------------------------------------------
// Audio: WebAudio bank decoded from the original SE, HTMLAudio fallback.
// ---------------------------------------------------------------------------
const AU=window.NEKO_AUDIO;

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
const S={
  mode:'boot', stage:0, lives:LIVES, deaths:0, retires:0, world:null,
  ui:{deathQuote:'',snapCam:true,lastLife:false,thunder:()=>AU.thunder()},
  respawnAt:0, diedAt:0, clearAt:0, playTime:0, clock:0, paused:false, fallGag:0, loop:1
};
const input={left:false,right:false,jump:false,press:false,lane:0};
let imgs=null, ICON='', kittenImgs=null;
// in the extra stages Nine is a kitten with nothing around its neck yet
function useLook(lap){
  if(!imgs) return;
  const k=lap===3;
  if(k&&!kittenImgs) kittenImgs=window.NEKO_SPRITES.build('stray');
  const ink=k&&INK_ON&&window.NEKO_INK&&window.NEKO_INK.ready?window.NEKO_INK.cat:null;
  const want=ink||(k?kittenImgs:imgs);
  if(R.imgs!==want){ R.imgs=want; ICON=want.icon; }
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------
function updateLifeUI(lost){
  const cats=$('lifeCats'), hud=$('lifeHud');
  cats.replaceChildren();
  for(let i=0;i<S.lives+(lost?1:0);i++){
    const img=document.createElement('img'); img.className='lifeCat'; img.alt=''; img.draggable=false; img.src=ICON;
    if(lost && i===S.lives){ img.classList.add('lost'); img.addEventListener('animationend',()=>img.remove(),{once:true}); }
    cats.appendChild(img);
  }
  hud.setAttribute('aria-label','残機 '+S.lives);
  hud.classList.toggle('last',S.lives===1);
  S.ui.lastLife=S.lives===1;
}
function setHud(on){ document.body.classList.toggle('nohud',!on); }

// ---------------------------------------------------------------------------
// Story overlay
// ---------------------------------------------------------------------------
let storyDone=null, storyTimers=[], storyStage=0, storyOpenedAt=0, storyInstant=false;
// a press right as the story opens (a jump still held from play, a tap on the retry button) is not a skip
const STORY_SKIP_GUARD=700;
function skipStory(){ if(storyDone && performance.now()-storyOpenedAt>=STORY_SKIP_GUARD) storyDone(); }
function clearStoryTimers(){ storyTimers.forEach(clearTimeout); storyTimers=[]; }
function showStory(lines,card,then,you){
  const el=$('story');
  clearStoryTimers();
  el.replaceChildren();
  el.classList.toggle('you',!!you);
  const box=document.createElement('div');
  el.appendChild(box);
  const skip=document.createElement('div'); skip.className='skip'; skip.textContent=(IS_TOUCH()?'TAP':'CLICK')+' ▶'; el.appendChild(skip);
  // coming from an opaque screen (title, game over), cover at once so nothing old shows through
  el.classList.toggle('instant',storyInstant); storyInstant=false;
  el.classList.add('show');
  storyStage=0; storyOpenedAt=performance.now();
  const nodes=lines.map(t=>{ const d=document.createElement('div'); d.className='line'; d.textContent=t; box.appendChild(d); return d; });
  let i=0;
  const showNext=()=>{ if(i<nodes.length){ nodes[i++].classList.add('on'); storyTimers.push(setTimeout(showNext,1500)); } else storyTimers.push(setTimeout(toCard,2200)); };
  const toCard=()=>{
    clearStoryTimers();
    storyStage=1;
    if(!card){ finish(); return; }
    box.style.transition='opacity .5s'; box.style.opacity='0';
    storyTimers.push(setTimeout(()=>{
      box.replaceChildren(); box.style.opacity='1';
      const c=document.createElement('div'); c.className='card';
      c.innerHTML='<div class="no"></div><div class="rule"></div><div class="nm line"></div>';
      c.querySelector('.no').textContent=card.no; c.querySelector('.nm').textContent=card.name;
      box.appendChild(c);
      requestAnimationFrame(()=>c.querySelector('.nm').classList.add('on'));
      storyTimers.push(setTimeout(finish,1700));
    },500));
  };
  const finish=()=>{ clearStoryTimers(); storyDone=null; el.classList.remove('show'); then&&then(); };
  storyDone=()=>{
    if(storyStage===0){
      // first press shows every line at once and leaves them up briefly; the next press moves on
      if(i<nodes.length){ clearStoryTimers(); nodes.forEach(n=>n.classList.add('on')); i=nodes.length; storyTimers.push(setTimeout(toCard,1800)); }
      else toCard();
    } else finish();
  };
  if(nodes.length) storyTimers.push(setTimeout(showNext,500)); else toCard();
}
$('story').addEventListener('pointerdown',e=>{ e.preventDefault(); skipStory(); });

// ---------------------------------------------------------------------------
// Depth view (prototype): the prequel's rainy alley drawn in 3D. Only in the preview build, or with
// ?3d in the address; ?2d always keeps the flat view. three.js and the 3D renderer are fetched only
// when that stage comes up, and any failure (no WebGL, no network) quietly keeps the 2D view.
// ---------------------------------------------------------------------------
const R3_ON=!QS.has('2d') && (PREVIEW||QS.has('3d'));
// Ink Studio art (prototype): with ?ink on the preview build, the prequel's kitten, the alley's props
// and its floor are pixel sprites baked from Ink Studio models (tools/ink). Physics stays as it is.
const INK_ON=PREVIEW && QS.has('ink');
// Two lanes is its own mode (LANES_NAME on the title screen). A chapter opens in it once that
// chapter has been cleared the usual way. A run remembers which mode it was started in (save.lanes),
// so つづきから carries on in it. ?lanes on the preview build turns it on for every chapter.
const LANES_NAME='Another Side';
const LANES_FORCED=PREVIEW && QS.has('lanes');
let LANES_ON=LANES_FORCED || !!loadSave().lanes;
const INK={state:0}; // 0 not loaded, 1 loading, 2 ready, -1 unavailable
// Two lanes (prototype): with ?lanes on the preview build, stage 1 has a front lane and a back lane
// along the wall (one tap on the lane button, or the S / down key). Drawn by js/lanes.js; the physics is the
// usual engine. Every lap has its two-lane version (js/stages.js LANES, LANES_DAWN, LANES_EXTRA).
const LANES={state:0,r3:0}; // state as INK; r3: 0 none, 2 three.js ready, -1 flat only
const R3={state:0}; // 0 not loaded, 1 loading, 2 ready, -1 unavailable
function loadScript(src){ return new Promise((ok,no)=>{ const s=document.createElement('script'); s.src=src; s.async=true; s.onload=ok; s.onerror=no; document.head.appendChild(s); }); }
function want3D(def){ return R3_ON && R3.state>=0 && def && !def.lanes && def.theme==='alleyEve' && INK.state!==1; }
function loadInk(){
  if(!INK_ON||INK.state) return;
  INK.state=1;
  loadScript('js/ink-art.js').then(()=>loadScript('js/ink.js')).then(()=>window.NEKO_INK.load())
    .then(()=>{ INK.state=2; useLook(S.loop); R.cacheKey=''; if(window.NEKO_R3) window.NEKO_R3.key=null; })
    .catch(()=>{ INK.state=-1; });
}
loadInk();
function load3D(){
  if(R3.state) return;
  R3.state=1;
  loadScript('js/vendor/three.min.js').then(()=>loadScript('js/render3d.js'))
    .then(()=>{ const r=window.NEKO_R3; R3.state=(r&&r.init(R))?2:-1; })
    .catch(()=>{ R3.state=-1; });
}
function setLanesRun(on){
  LANES_ON=LANES_FORCED||!!on;
  if(LANES_ON){ makeLaneBtn(); loadLanes(); }
}
function loadLanes(){
  if(!LANES_ON||LANES.state) return;
  LANES.state=1;
  loadScript('js/ink-hall.js').then(()=>loadScript('js/ink-kitten.js').catch(()=>{})).then(()=>loadScript('js/ink-things.js').catch(()=>{})).then(()=>loadScript('js/ink-stage1.js').catch(()=>{})).then(()=>loadScript('js/lanes.js')).then(()=>loadScript('js/lanes-blocks.js').catch(()=>{})).then(()=>window.NEKO_LANES.load())
    .then(()=>{
      LANES.state=2;
      if(!R3_ON){ LANES.r3=-1; return; }
      const t=window.THREE?Promise.resolve():loadScript('js/vendor/three.min.js');
      return t.then(()=>{ LANES.r3=window.NEKO_LANES.init3d(R)?2:-1; }).catch(()=>{ LANES.r3=-1; });
    })
    .catch(()=>{ LANES.state=-1; });
}
// the two-lane stage needs its renderer; until it has loaded the usual view draws it (flat, one lane)
function frameLanes(w,ui,dt){
  if(!w.def.lanes||LANES.state!==2) return false;
  const L=window.NEKO_LANES, keep=R.imgs;
  // the extra: the kitten with nothing round its neck yet (until its sheet is in, the usual one)
  R.imgs=w.def.kitten?(L.kitten||keep):L.cat;
  try{
    if(LANES.r3===2&&L.frame3d(R,w,ui,dt)) return true;
    if(LANES.r3===2) LANES.r3=-1;
    return L.frame2d(R,w,ui,dt);
  }finally{ R.imgs=keep; }
}
function frame3D(w,ui,dt){
  if(R3.state!==2||!want3D(w.def)) return false;
  const r=window.NEKO_R3;
  if(r.frame(w,ui,dt)) return true;
  R3.state=-1; R.cacheKey='';
  return false;
}

// ---------------------------------------------------------------------------
// Stage flow
// ---------------------------------------------------------------------------
function enterStage(i,withStory){
  storyInstant=withStory==='retry'||S.mode==='title';
  S.mode='story';
  setHud(false);
  AU.setRain(0);
  const def=stageDef(i);
  if(want3D(def)) load3D();
  if(def.lanes) loadLanes();
  // a retry keeps this stage's mercy (checkpoint, trap hints); a new stage starts fresh
  const go=()=>startStage(i,withStory==='retry'?false:!!withStory);
  const card={no:stageNo(i)+(S.loop===2?'　·　夜明け':''),name:def.name};
  // after the ending, the same nights are told from your side
  const you=S.loop===2 && def.storyYou;
  const story=you?def.storyYou:def.story;
  // chain straight into the stage story so the screen never drops to the old stage in between
  if(withStory==='prologue') showStory(S.loop===3?PREQUEL_PROLOGUE:S.loop===2?PROLOGUE2:PROLOGUE,null,()=>showStory(story,card,go,you),S.loop===2);
  else if(withStory) showStory(story,card,go,you);
  else showStory([],card,go);
}
// Mercy (only after a game over in this stage): a checkpoint appears, and traps
// that killed you twice start showing a faint outline before they trigger.
const HINT_AFTER=2;
const M={deaths:0,known:new Map(),cpOn:false,cpReached:false,wingMode:false,t0:0,gameOvers:0};
// Rescue: in any stage, the retry after that stage's 2nd game over brings Nine back in wing
// form — a double jump, and one trap hit forgiven. It stays until the stage is cleared, and
// the count starts again in the next stage, so every stage can call on it once.
const WING_AT_GAMEOVERS=2;
function spawnOpts(){
  const cp=stageDef(S.stage).checkpoint;
  const o={};
  if(M.cpReached&&cp) o.spawn={x:cp.x,y:cp.y===undefined?E.G:cp.y};
  if(M.wingMode) o.wingMode=true;
  if(isGod()) o.god=true;
  return Object.keys(o).length?o:undefined;
}
function syncMercyUI(){
  const cp=stageDef(S.stage).checkpoint;
  S.ui.cp=M.cpOn&&cp?{x:cp.x,y:cp.y===undefined?E.G:cp.y,reached:M.cpReached}:null;
  const k=new Set(); for(const [i,n] of M.known) if(n>=HINT_AFTER) k.add(i);
  S.ui.known=k;
}
function startStage(i,fresh){
  if(fresh!==false && (fresh || S.stage!==i)){ M.deaths=0; M.known=new Map(); M.cpOn=false; M.cpReached=false; R.trail=null; M.t0=S.playTime; M.gameOvers=0; M.wingMode=false; }
  S.stage=i;
  useLook(S.loop);
  if(want3D(stageDef(i))) load3D();
  if(stageDef(i).lanes) loadLanes();
  S.world=new E.World(stageDef(i),spawnOpts());
  rollFlap(S.world);
  R.ghosts=[]; R.parts=[];
  S.ui.snapCam=true; S.ui.deathQuote=''; input.press=false;
  $('msg').textContent=stageNo(i);
  updateLifeUI();
  setHud(true);
  syncMercyUI();
  AU.setRain(stageDef(i).rain||0);
  AU.music(stageDef(i).music||stageDef(i).theme);
  writeSave({stage:i,deaths:S.deaths,playTime:Math.round(S.playTime),loop:S.loop,['seen'+S.loop]:Math.max(loadSave()['seen'+S.loop]||0,i+1)});
  S.mode='play';
  if(M.toastOnStart){ const t=M.toastOnStart; M.toastOnStart=null; setTimeout(()=>toast(t),600); }
}
function onDeath(ev){
  S.lives=Math.max(0,S.lives-1);
  S.deaths++;
  M.deaths++;
  if(ev.killer>=0) M.known.set(ev.killer,(M.known.get(ev.killer)||0)+1);
  syncMercyUI();
  writeSave({deaths:S.deaths,fallGag:S.fallGag,playTime:Math.round(S.playTime)});
  updateLifeUI(true);
  if(S.lives<=0){
    S.ui.deathQuote='';
    S.mode='dying';
    setTimeout(showGameOver,900);
  }else{
    S.ui.deathQuote=deathQuoteFor(S.lives,ev);
    writeSave({fallGag:S.fallGag});
    S.respawnAt=S.clock+RESPAWN_WAIT; S.diedAt=S.clock;
  }
}
// After the bird gag has run its course, now and then the cat tries to flap over a pit.
function rollFlap(w){ w.flap=S.fallGag>=FALL_GAG.length && Math.random()<0.15; }
const RESPAWN_WAIT=1.05;   // seconds between a miss and the next try
const SKIP_AFTER=0.35;     // the miss always shows for at least this long before a skip
// A jump or a tap during the wait after a miss starts the next try now (setting: すぐ復活).
function skipRespawnWait(){
  if(!SET.quickRespawn || !S.respawnAt || S.paused || S.mode!=='play') return false;
  if(S.clock-S.diedAt<SKIP_AFTER) return false;
  S.respawnAt=S.clock;
  return true;
}
function respawn(){
  S.world=new E.World(stageDef(S.stage),spawnOpts());
  rollFlap(S.world);
  AU.play('meow',0.45);
  S.ui.deathQuote='';
  S.ui.snapCam=!!M.cpReached;
  input.press=false;
}
function checkMercy(){
  const cp=S.ui.cp, P=S.world.P;
  if(cp && !cp.reached && !P.dead && P.ground && P.x>=cp.x-6){
    M.cpReached=true; syncMercyUI();
    AU.play('checkpoint');
    R.onEvent({type:'checkpoint',x:cp.x,y:cp.y},S.world);
    toast('ここからまた歩ける');
  }
}
let toastT=0;
function toast(text){
  const el=$('toast'); el.textContent=text; el.classList.add('on');
  clearTimeout(toastT); toastT=setTimeout(()=>el.classList.remove('on'),2600);
}
// Per-stage records, kept per lap in the save as rec['<lap>-<stage>']={d,t}: the fewest misses and
// the shortest play time for one clear. A run counts from entering the stage until its door,
// game overs and retries included, so the record is what it really took.
// the two-lane stages are new stages: their records are kept apart (rec['L<lap>-<stage>']) so they
// never overwrite or hide the flat game's
function recKey(lap,stage,lanes){ return ((lanes===undefined?lanesFor(lap):lanes)?'L':'')+lap+'-'+stage; }
function fmtTime(t){ const m=Math.floor(t/60), s=t-m*60; return m+':'+(s<10?'0':'')+s.toFixed(1); }
function recordClear(){
  if(S.noSave) return;
  const key=recKey(S.loop,S.stage+1), d=M.deaths, t=Math.round((S.playTime-(M.t0||0))*10)/10;
  const rec=Object.assign({},loadSave().rec), old=rec[key];
  const better=[];
  if(old && d<old.d) better.push('ミス '+d);
  if(old && t<old.t) better.push(fmtTime(t));
  if(old && !better.length) return;
  rec[key]=old?{d:Math.min(d,old.d),t:Math.min(t,old.t)}:{d,t};
  writeSave({rec});
  if(better.length && !stageDef(S.stage).final) toast('記録更新 ・ '+better.join(' ・ '));
}
function onClear(){
  recordClear();
  M.wingMode=false;
  const last=!!stageDef(S.stage).final;
  // the last door opens onto light: give it time, and let the music and rain go quiet
  S.clearAt=S.clock+(last?3.2:1.7);
  if(last){ AU.stopMusic(2.4); AU.setRain(0); setHud(false); }
}

// ---------------------------------------------------------------------------
// Game over (v148 presentation, now continuing from the reached stage)
// ---------------------------------------------------------------------------
let goTimers=[];
function showGameOver(){
  S.mode='gameover';
  S.retires++;
  M.gameOvers++;
  writeSave({retires:S.retires});
  setHud(false);
  AU.setRain(0);
  AU.play('gameover'); AU.stopMusic(2.5);
  const over=$('gameOverScreen'), quote=over.querySelector('.gameOverQuote'), icons=[...over.querySelectorAll('.gameOverLives img')];
  goTimers.forEach(clearTimeout); goTimers=[];
  quote.textContent='';
  icons.forEach(el=>{ el.src=ICON; el.classList.remove('vanish'); });
  over.querySelector('.retryNote').textContent=RESTART_FROM_STAGE1?stageNo(0)+' から':(stageNo(S.stage)+(M.cpReached?' の道しるべから':' から'));
  over.classList.remove('retryMoment');
  over.classList.add('show','lifeCount'); over.setAttribute('aria-hidden','false');
  $('retryBtn').disabled=false;
  const settle=300, step=260;
  icons.forEach((el,i)=>goTimers.push(setTimeout(()=>{ el.classList.add('vanish'); AU.play('life'); },settle+i*step)));
  goTimers.push(setTimeout(()=>{
    over.classList.remove('lifeCount');
    const text=quote.dataset.text||''; let i=0;
    goTimers.push(setTimeout(function type(){ i++; quote.textContent=text.slice(0,i); if(i<text.length) goTimers.push(setTimeout(type,95)); },360));
  },settle+icons.length*step+420));
}
$('retryBtn').addEventListener('pointerdown',e=>e.stopPropagation(),true);
$('retryBtn').addEventListener('click',e=>{
  e.preventDefault(); e.stopPropagation();
  const btn=$('retryBtn'); if(btn.disabled) return; btn.disabled=true;
  AU.play('retry');
  const over=$('gameOverScreen'), msg=$('retryMessage');
  msg.querySelector('.first').innerHTML=nextRetryQuote().split('\n').map(l=>l.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))).join('<br>');
  over.classList.add('retryMoment'); msg.classList.add('show'); msg.setAttribute('aria-hidden','false');
  goTimers.push(setTimeout(()=>{
    S.lives=LIVES;
    if(RESTART_FROM_STAGE1){ S.stage=0; }
    const firstMercy=!M.cpOn && !!stageDef(S.stage).checkpoint;
    M.cpOn=true;
    const wingUp=M.gameOvers===WING_AT_GAMEOVERS;
    if(wingUp) M.wingMode=true;
    if(wingUp) M.toastOnStart='羽が応えた　二段ジャンプ＋罠1回無効';
    else if(firstMercy) M.toastOnStart='失くした命が道しるべを残していった';
    enterStage(S.stage,'retry');
    // the story screen is already fully up, so nothing of the old stage shows through
    over.classList.remove('show','lifeCount','retryMoment'); over.setAttribute('aria-hidden','true');
    msg.classList.remove('show'); msg.setAttribute('aria-hidden','true');
  },3900));
});

// ---------------------------------------------------------------------------
// Ending
// ---------------------------------------------------------------------------
const END={t:0,catX:110,catWalking:true,door:0,light:0,lookUp:0,rainStop:0,fade:1,lines:[],idx:-1,lineAt:0,phase:'enter'};
function endingLines(dawn,d,left){
  // d===null: the archive's telling, without a death count
  const died=d===null?'ここに来るまでにぼくは何度も死んだ':(d>0?`ここに来るまでにぼくは ${d} 回死んだ`:'ここに来るまでぼくは一度も死ななかった');
  if(!dawn) return [
    ['you','……ナイン？',()=>END.lookUp=1],
    ['you','どこに行ってたの……ずっと探してたんだよ'],
    ['cat','ぼくも君を探してた'],
    ['cat',died],
    ['cat',d!==0?'そのたびに君が「もう一回」ってぼくを立たせてくれた':'君がずっとぼくを前へ進ませてくれた'],
    ['you','……ずっと「大丈夫」って言ってたけど'],
    ['you','ほんとはぜんぜん大丈夫じゃなかった'],
    ['cat','知ってたよ'],
    ['cat','だから今度はぼくが言う番'],
    ['cat','もうひとりで頑張らなくていい'],
    ['cat','君の命はひとつだけ'],
    ['cat','うまく生きられない日があっても'],
    ['cat','そのひとつをどうか手放さないで'],
    ['cat',`残った${KANA_NUM[left-1]}の命はぜんぶ君のそばで使うよ`],
    // a few words more, depending on how many lives Nine brought home
    ...(left>=LIVES?[['you','……九つともちゃんと持って帰ってきたんだね'],['cat','うん　ぜんぶ君に会うためにとっておいた']]:
        left===1?[['you','……たったひとつしか残ってないの？'],['cat','うん　最後のひとつで間に合った']]:[]),
    ['you','……おかえり　ナイン',()=>{ END.lightOn=true; }],
    ['cat','ただいま']
  ];
  return [
    ['you','……ナイン',()=>END.lookUp=1],
    ['you','おかえり……ずっと待ってた'],
    ['cat','ただいま'],
    ['you','夜のあいだずっと考えてた'],
    ['you','明日もまた「大丈夫」って言って出かけるのかなって'],
    ['cat','君がいない朝はもういやだよ'],
    ['you','……うん　だから会社に電話した'],
    ['you','しばらく休むことにしたよ'],
    ['you','来週病院にも行ってみる'],
    ['cat','うん　ぼくもついていく'],
    ['cat','ぼくはひとりじゃない　だから君もひとりじゃないんだよ'],
    ['you','……うん　ありがとう'],
    ['you','見て　ナイン……朝だ',()=>{ END.sunUp=true; END.lightOn=true; END.turnTo=1; }],
    ['you','……ずっとどこか遠くにいた気がする'],
    // Nine said 「ただいま」 first; now it's your turn to come home
    ['you','ただいま　ナイン',()=>{ END.turnTo=0; }],
    ['cat','おかえり']
  ];
}
const PREQUEL_END_CARD={no:'EXTRA　·　END',name:'そしてはじまりの夜へ'};
function startPrequelEnd(){
  S.mode='story';
  setHud(false);
  writeSave({preDone:true,stage:0,deaths:0,playTime:0,loop:2,seen3:PREQUEL.length});
  AU.setRain(0.35);
  AU.music('home');
  AU.play('mew',0.6);
  const parts=PREQUEL_EPILOGUE;
  const next=k=>{
    if(k>=parts.length){ toTitle(); return; }
    const [who,lines]=parts[k], last=k===parts.length-1;
    showStory(lines,last?PREQUEL_END_CARD:null,()=>next(k+1),who==='you');
  };
  next(0);
}
function startEnding(){
  const fromDoor=S.mode==='play';
  S.mode='ending';
  setHud(false);
  AU.setRain(0.6);
  const dawn=S.loop===2;
  const prev=loadSave();
  writeSave({cleared:true,clears:clearsOf(prev)+1,dawnDone:dawnOf(prev)||dawn,stage:0,deaths:0,playTime:0});
  wantTheme();
  Object.assign(END,{t:0,catX:40,catWalking:true,door:0,light:0,lookUp:0,rainStop:dawn?1:0,fade:1,white:fromDoor?1:0,idx:-1,lineAt:0,phase:'enter',dawn,sun:0,sunUp:false,turn:0,turnTo:0});
  if(dawn) AU.setRain(0);
  END.lines=endingLines(dawn,S.deaths,Math.max(1,S.lives));
  AU.play('door');
  if(dawn) AU.music('dawn'); else AU.musicBox();
}
function endingStep(dt){
  const e=END; e.t+=dt;
  e.fade=Math.max(0,e.fade-dt*0.7);
  e.white=Math.max(0,(e.white||0)-dt*0.9);
  if(e.phase==='enter'){
    e.door=Math.min(1,e.t/1.0);
    if(e.t>1.1){ e.catX+=dt*110; }
    if(e.catX>=482){ e.catX=482; e.catWalking=false; e.phase='talk'; e.lineAt=e.t+1.0; }
  }
  if(e.lightOn){ e.light=Math.min(1,e.light+dt*0.35); e.rainStop=Math.min(1,e.rainStop+dt*0.3); AU.setRain(0.6*(1-e.rainStop)); }
  // second lap: the window stays night until "見て　ナイン……朝だ", then the sun comes up
  if(e.dawn) e.sun=e.sunUp?Math.min(1,e.sun+dt*0.18):0;
  // at dawn you turn from Nine to the window, and back again for the last words
  if(e.turn!==e.turnTo) e.turn=e.turn<e.turnTo?Math.min(e.turnTo,e.turn+dt*1.4):Math.max(e.turnTo,e.turn-dt*1.4);
  if(e.phase==='talk' && e.t>=e.lineAt) advanceLine();
  if(e.phase==='outro' && e.t>=e.lineAt){ e.phase='credits'; showCredits(); }
}
function advanceLine(){
  const e=END, el=$('endingText');
  if(e.idx>=0){ el.classList.remove('on'); }
  e.idx++;
  if(e.idx>=e.lines.length){ e.phase='outro'; e.lineAt=e.t+3.2; return; }
  const [who,text,fx]=e.lines[e.idx];
  setTimeout(()=>{ el.textContent=text; el.className=who==='you'?'you on':'on'; },e.idx?450:0);
  if(fx) fx();
  e.lineAt=e.t+Math.max(2.8,1.4+text.length*0.12);
}
function showCredits(){
  $('endingText').className='';
  const c=$('credits'); const lv=c.querySelector('.lives'); lv.replaceChildren();
  for(let i=0;i<LIVES;i++){ const im=document.createElement('img'); im.src=ICON; if(i>=S.lives) im.classList.add('used'); lv.appendChild(im); }
  const m=Math.floor(S.playTime/60), s=Math.floor(S.playTime%60);
  c.querySelector('.stats').innerHTML=`死んだ回数　${S.deaths}<br>残った命　${S.lives} / ${LIVES}<br>プレイ時間　${m}:${String(s).padStart(2,'0')}`;
  c.classList.add('show');
  S.mode='credits';
  AU.setRain(0);
}
$('credits').addEventListener('pointerdown',e=>{ if(S.mode!=='credits') return; e.preventDefault(); $('credits').classList.remove('show'); toTitle(); });
// Tap to advance the ending dialogue.
document.addEventListener('pointerdown',()=>{ if(S.mode==='ending' && END.phase==='talk' && END.idx>=0) END.lineAt=Math.min(END.lineAt,END.t+0.05); });

// ---------------------------------------------------------------------------
// What's new: shown once on the title after the game was updated. A first-time
// player (nothing saved yet) never sees it; the version is just noted.
// ---------------------------------------------------------------------------
const GAME_VERSION='1.4';
// Written for players: what they can now play or notice, never the tweaks behind it, and no
// spoilers (the story's later nights are hinted at, not named).
const WHATS_NEW=[
  'タイトル画面で　次に遊べる夜がわかるようになりました',
  '物語を最後まで見たあとに　もうひとつの夜が待っています',
  '音と景色を作り直しました　罠ごとに鳴る音がちがいます',
  '指をすべらせて◀▶を切り替え　ミスしてもタップですぐ再開できます',
  '羽の助けはステージごとに1回呼べます',
  '歩く速さが少し上がりました',
  'ステージ選択で　ステージごとの記録が見られます',
];
const NEWS_KEY=KEY('nekonine.seenVersion');
let newsChecked=false;
function maybeShowNews(){
  if(newsChecked||S.noSave||(TEST&&!PREVIEW)) return; newsChecked=true;
  let seen=null, played=false;
  try{ seen=localStorage.getItem(NEWS_KEY); played=!!(localStorage.getItem(SAVE_KEY)||localStorage.getItem(SETTINGS_KEY)); }catch(_){ return; }
  if(seen===GAME_VERSION) return;
  if(!played){ try{ localStorage.setItem(NEWS_KEY,GAME_VERSION); }catch(_){} return; }
  $('newsVer').textContent='ver '+GAME_VERSION;
  const ul=$('newsList'); ul.textContent='';
  for(const t of WHATS_NEW){ const li=document.createElement('li'); li.textContent=t; ul.appendChild(li); }
  // let the title come up first, and only open if we are still on it
  setTimeout(()=>{ if(S.mode==='title' && !document.querySelector('.sheet.show')) sheet('news',true); else newsChecked=false; },900);
}
function closeNews(){ sheet('news',false); try{ localStorage.setItem(NEWS_KEY,GAME_VERSION); }catch(_){} }
// A newer version has been fetched: offer the reload on the title only, so a night is never interrupted.
window.nekoOfferUpdate=()=>{ const b=$('updateBtn'); if(b) b.hidden=!(window.__nekoUpdateReady && S.mode==='title'); };

// ---------------------------------------------------------------------------
// Title
// ---------------------------------------------------------------------------
function toTitle(){
  S.mode='title';
  setHud(false);
  const t=$('titleScreen');
  const sv=loadSave();
  const has=sv.stage>0;
  $('btnStart').hidden=has; $('btnContinue').hidden=!has; $('btnNew').hidden=!has;
  $('btnContinue').innerHTML='つづきから<small>'+stageNo(sv.stage||0,sv.loop)+(sv.lanes&&lanesOpen(sv,sv.loop||1)?' ・ '+LANES_NAME:'')+'</small>';
  t.classList.toggle('cleared',!!sv.cleared);
  $('btnSelect').hidden=!sv.cleared;
  $('btnArchive').hidden=!((sv.seen1||0)>0||clearsOf(sv)>0);
  $('lapTabs').hidden=clearsOf(sv)<1;
  $('btnLanes').hidden=!(LANES_FORCED||lanesOpen(sv,1));
  $('btnLanes').textContent=LANES_NAME;
  $('lapTab3').hidden=!dawnOf(sv);
  useLook(1);
  window.NEKO_TITLE.cleared=!!sv.cleared;
  window.NEKO_TITLE.dawn=dawnOf(sv);
  window.NEKO_TITLE.clears=clearsOf(sv);
  // what the clear line says depends on how far the story has been seen, so a first clear never
  // reads as the end: the next night gets a hint and a glowing dot on the button that leads there
  const dawn=dawnOf(sv), all=dawn&&!!sv.preDone;
  t.querySelector('.titleClear').textContent=all?'♡ ALL CLEAR ×'+clearsOf(sv):dawn?'♡ 夜明け CLEAR':'♡ はじまりの夜 CLEAR';
  const hint=t.querySelector('.titleHint');
  hint.hidden=!sv.cleared||all||has;
  hint.textContent=dawn?'まだ見ていない夜が　ステージ選択にあります':'物語には　まだつづきがあります';
  $('btnStart').textContent=sv.cleared&&!dawn?'つづきの夜へ':'はじめる';
  $('btnStart').classList.toggle('next',!!sv.cleared&&!dawn&&!has);
  $('btnSelect').classList.toggle('next',dawn&&!all);
  t.style.display='';
  t.classList.remove('play'); void t.offsetWidth;
  requestAnimationFrame(()=>{ t.classList.remove('hide'); t.classList.add('play'); });
  window.nekoOfferUpdate(); maybeShowNews();
  if(AU.ready){ AU.music(dawnOf(sv)?'dawn':'title'); AU.setRain(sv.cleared?0:0.45); }
}
function beginGame(fromStage,picked,lap){
  const sv=loadSave();
  // a run in progress without a saved lap comes from before laps existed: that was the first night
  S.loop=lap||sv.loop||(fromStage>0?1:(clearsOf(sv)>=1?2:1));
  if(S.loop===2) wantTheme();
  S.lives=LIVES;
  // a stage picked from the select menu starts a fresh run from there
  S.deaths=fromStage>0&&!picked?(sv.deaths||0):0;
  S.retires=fromStage>0&&!picked?(sv.retires||0):0;
  S.fallGag=fromStage>0?(sv.fallGag||0):0;
  // a continued run keeps its clock, so the credits show the whole run's play time
  S.playTime=fromStage>0&&!picked?(sv.playTime||0):0;
  M.wingMode=false;
  $('updateBtn').hidden=true;
  const t=$('titleScreen'); t.classList.add('hide'); setTimeout(()=>{ if(t.classList.contains('hide')) t.style.display='none'; },700);
  enterStage(fromStage,fromStage===0?'prologue':true);
}
function requestFs(){
  document.documentElement.classList.add('fullscreen-fallback');
  try{ const r=document.documentElement; if(r.requestFullscreen&&!document.fullscreenElement){ const p=r.requestFullscreen({navigationUI:'hide'}); if(p&&p.catch)p.catch(()=>{}); } else if(r.webkitRequestFullscreen&&!document.webkitFullscreenElement) r.webkitRequestFullscreen(); }catch(_){}
  try{ if(screen.orientation&&screen.orientation.lock){ const p=screen.orientation.lock('landscape'); if(p&&p.catch)p.catch(()=>{}); } }catch(_){}
}
function titleTap(e,fromStage,picked,lap){
  if(S.mode!=='title') return;
  e.preventDefault(); e.stopPropagation();
  AU.unlock(); AU.play('start');
  requestFs();
  beginGame(fromStage,picked,lap);
}
// After the first ending, a new game asks which night to walk: the first, or the dawn.
function newGame(e){
  setLanesRun(false);
  if(clearsOf(loadSave())>=1){ e.stopPropagation(); AU.unlock(); $('btnLap3').hidden=!dawnOf(loadSave()); sheet('lap',true); return; }
  writeSave({stage:0,deaths:0,lanes:false}); titleTap(e,0,false,1);
}
for(const n of [1,2,3]) $('btnLap'+n).addEventListener('click',e=>{ sheet('lap',false); setLanesRun(false); writeSave({stage:0,deaths:0,loop:n,lanes:false}); titleTap(e,0,false,n); });
$('btnLapClose').addEventListener('click',()=>sheet('lap',false));
// Stage select (unlocked after the ending): only stages you've actually reached that lap, spoiler-free otherwise.
STAGES.forEach((d,i)=>{
  const b=document.createElement('button'); b.type='button';
  b.innerHTML='<small>STAGE '+(i+1)+'</small><span></span><em class="rec"></em>';
  b.addEventListener('click',e=>{ if(b.disabled) return; sheet('select',false); setLanesRun(selLanes); writeSave({stage:i,deaths:0,loop:selLap,lanes:selLanes}); titleTap(e,i,true,selLap); });
  $('stageGrid').appendChild(b);
});
function seenOf(sv,lap){
  if(lap===3) return dawnOf(sv)?Math.max(sv.seen3||0,sv.preDone?PREQUEL.length:0):0;
  return lap===2?Math.max(sv.seen2||0,dawnOf(sv)?10:0):Math.max(sv.seen1||0,clearsOf(sv)>=1?10:0);
}
function updateStageGrid(){
  const sv=loadSave(), seen=seenOf(sv,selLap), recs=sv.rec||{}, list=lapStages(selLap);
  document.querySelectorAll('#stageGrid button').forEach((b,i)=>{
    b.hidden=i>=list.length; if(b.hidden) return;
    b.querySelector('small').textContent=stageNo(i,selLap);
    const open=seen>=i+1, r=recs[recKey(selLap,i+1,selLanes)];
    b.disabled=!open; b.querySelector('span').textContent=open?list[i].name:'？？？';
    b.querySelector('.rec').textContent=open&&r?'最少ミス '+r.d+' ・ '+fmtTime(r.t):'';
  });
}
// which lap the stage select starts
let selLap=1, selLanes=false;
function setSelLap(n){
  const sv=loadSave(), L=selLanes&&!LANES_FORCED;
  if(L){ $('lapTabs').querySelector('[data-lap="2"]').hidden=!lanesOpen(sv,2); $('lapTab3').hidden=!lanesOpen(sv,3); if(!lanesOpen(sv,n)) n=1; }
  else { $('lapTabs').querySelector('[data-lap="2"]').hidden=false; $('lapTab3').hidden=!dawnOf(sv); }
  selLap=n; document.querySelectorAll('#lapTabs button').forEach(b=>b.classList.toggle('on',+b.dataset.lap===n)); updateStageGrid(); }
document.querySelectorAll('#lapTabs button').forEach(b=>b.addEventListener('click',()=>setSelLap(+b.dataset.lap)));
$('btnSelect').addEventListener('click',e=>{ e.stopPropagation(); AU.unlock(); selLanes=false; $('selectHead').textContent='Stages'; const sv=loadSave(); const l=sv.loop||(clearsOf(sv)>=1?2:1); setSelLap(l===3&&!dawnOf(sv)?2:l); sheet('select',true); });
// the two-lane mode: the same stage select, with only the chapters cleared so far
$('btnLanes').addEventListener('click',e=>{ e.stopPropagation(); AU.unlock(); selLanes=true; $('selectHead').textContent=LANES_NAME; $('lapTabs').hidden=false; setSelLap(1); sheet('select',true); });
$('btnSelectClose').addEventListener('click',()=>sheet('select',false));
$('btnStart').addEventListener('click',newGame);
$('btnContinue').addEventListener('click',e=>{ setLanesRun(!!loadSave().lanes); titleTap(e,loadSave().stage||0); });
$('btnNew').addEventListener('click',newGame);
// ---------------------------------------------------------------------------
// Archive: every story line read so far, to read again at your own pace
// ---------------------------------------------------------------------------
function archiveEntries(){
  const sv=loadSave(), c=clearsOf(sv), dawn=dawnOf(sv);
  const seen1=Math.max(sv.seen1||0,c>=1?10:0), seen2=Math.max(sv.seen2||0,dawn?10:0);
  const L2=STAGES.map(d=>d.loop2||{});
  const mem=m=>m.map(x=>['you',x.text]);
  const out=[{grp:'はじまりの夜'}];
  out.push({no:'PROLOGUE',name:'九つの命',open:seen1>=1,lines:PROLOGUE.map(t=>['cat',t])});
  STAGES.forEach((d,i)=>out.push({no:'STAGE '+(i+1),name:d.name,open:seen1>=i+1,lines:d.story.map(t=>['cat',t]).concat(d.memories?[['note','— 廊下の壁に浮かんだ声 —']].concat(mem(d.memories)):[])}));
  out.push({no:'ENDING',name:'おかえり',open:c>=1,lines:endingLines(false,null,3).map(([w,t])=>[w,t])});
  if(c>=1){
    out.push({grp:'夜明け'});
    out.push({no:'PROLOGUE',name:'同じ夜をもう一度',open:true,lines:PROLOGUE2.map(t=>['you',t])});
    STAGES.forEach((d,i)=>out.push({no:'STAGE '+(i+1),name:d.name,open:seen2>=i+1,lines:(d.storyYou||[]).map(t=>['you',t]).concat(L2[i].memories?[['note','— 廊下の壁に浮かんだ声 —']].concat(mem(L2[i].memories)):[])}));
    out.push({no:'ENDING',name:'朝',open:dawn,lines:endingLines(true,null,3)});
  }
  if(dawn){
    const seen3=seenOf(sv,3);
    out.push({grp:'なまえのない夜'});
    out.push({no:'PROLOGUE',name:'雨のにおい',open:seen3>=1,lines:PREQUEL_PROLOGUE.map(t=>['cat',t])});
    PREQUEL.forEach((d,i)=>out.push({no:'EXTRA '+(i+1),name:d.name,open:seen3>=i+1,lines:d.story.map(t=>['cat',t])}));
    out.push({no:'EPILOGUE',name:'名前',open:!!sv.preDone,lines:[].concat(...PREQUEL_EPILOGUE.map(([w,ls])=>ls.map(t=>[w,t])))});
  }
  if(dawn) out.push({grp:'窓辺'},{no:'FLOWER',name:'ブルースター',open:true,lines:[
    ['note','ブルースター　星のかたちをした淡い青の花'],['note','花言葉は「信じあう心」'],
    ['you','はじめて病院に行った帰りに一鉢だけ買ってきた'],['you','ナインのマフラーと同じ色だったから'],
    ['note','夜を歩き終えるたびに花はひとつずつ増えていく']]});
  return out;
}
function openArchive(){
  const list=$('archiveList'); list.replaceChildren(); $('archiveRead').hidden=true; list.hidden=false;
  $('btnArchiveBack').textContent='とじる';
  for(const e of archiveEntries()){
    if(e.grp){ const h=document.createElement('div'); h.className='grp'; h.textContent=e.grp; list.appendChild(h); continue; }
    const b=document.createElement('button'); b.type='button'; b.disabled=!e.open;
    b.innerHTML='<small></small><span></span>'; b.querySelector('small').textContent=e.no; b.querySelector('span').textContent=e.open?e.name:'？？？';
    if(e.open) b.addEventListener('click',()=>readArchive(e));
    list.appendChild(b);
  }
  sheet('archive',true);
}
function readArchive(e){
  const r=$('archiveRead'), body=r.querySelector('.archBody');
  r.querySelector('.archTitle').textContent=e.no+'　'+e.name;
  body.replaceChildren();
  for(const [who,t] of e.lines){ const p=document.createElement('p'); p.className=who==='you'?'you':who==='note'?'note':''; p.textContent=t; body.appendChild(p); }
  $('archiveList').hidden=true; r.hidden=false; r.scrollTop=0;
  $('btnArchiveBack').textContent='もどる';
}
$('btnArchive').addEventListener('click',e=>{ e.stopPropagation(); AU.unlock(); openArchive(); });
$('btnArchiveBack').addEventListener('click',()=>{ if(!$('archiveRead').hidden){ $('archiveRead').hidden=true; $('archiveList').hidden=false; $('btnArchiveBack').textContent='とじる'; } else sheet('archive',false); });
// Splash: the first tap unlocks sound, so the title can greet you with music.
$('splash').addEventListener('pointerup',e=>{
  e.preventDefault();
  if(S.mode!=='splash') return;
  AU.unlock();
  requestFs();
  $('splash').classList.add('hide');
  AU.music(dawnOf(loadSave())?'dawn':'title'); AU.setRain(loadSave().cleared?0:0.45);
  toTitle();
});

// ---------------------------------------------------------------------------
// Test mode helpers (never used in the published game without ?test)
// ---------------------------------------------------------------------------
const TEST_PRESETS={
  all:{clears:2,cleared:true,dawnDone:true,preDone:true,seen1:10,seen2:10,seen3:PREQUEL.length,loop:2},
  dawn:{clears:2,cleared:true,dawnDone:true,seen1:10,seen2:10,loop:2},
  lap1:{clears:1,cleared:true,seen1:10,loop:1},
  new:{},
};
function setTestPreset(name){
  if(!TEST) return;
  const o=Object.assign({testPreset:name,stage:0,deaths:0},TEST_PRESETS[name]||TEST_PRESETS.all);
  try{ localStorage.setItem(SAVE_KEY,JSON.stringify(o)); }catch(_){}
}
function isGod(){ return TEST&&(GOD_URL||!!SET.god); }
function updateTestBadge(){
  const b=$('testBadge'); if(!b) return;
  b.textContent=[PREVIEW?'確認用':'TEST',isGod()&&'無敵',SET.fps&&perf.text].filter(Boolean).join(' ・ ');
}
// Test mode: how smoothly this phone runs it, shown in the badge every half second (frames per second,
// the slowest frame, the game's own work per frame and the canvas sharpness the governor settled on)
const perf={n:0,worst:0,work:0,t0:0,text:''};
function perfFrame(now,dtms,workms){
  if(!TEST||!SET.fps) return;
  if(!perf.t0) perf.t0=now;
  perf.n++; if(dtms<250) perf.worst=Math.max(perf.worst,dtms); perf.work=Math.max(perf.work,workms);
  if(now-perf.t0>=500){
    const fps=Math.round(perf.n*1000/(now-perf.t0));
    perf.text=fps+'fps 最遅'+Math.round(perf.worst)+'ms 処理'+perf.work.toFixed(1)+'ms '+(R.dpr||1).toFixed(1)+'x';
    perf.n=0; perf.worst=0; perf.work=0; perf.t0=now; updateTestBadge();
  }
}

// ---------------------------------------------------------------------------
// Pause and settings
// ---------------------------------------------------------------------------
const SETTINGS_KEY=KEY('nekonine.settings');
// quickRespawn: after a miss, a jump or a tap on the screen skips the rest of the wait.
// btnSize: touch button size in percent. swapControls: JUMP on the left, the arrows on the right.
const SETTINGS_DEFAULT={music:80,se:90,quickRespawn:true,btnSize:100,swapControls:false};

function loadSettings(){ try{ return Object.assign({},SETTINGS_DEFAULT,JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}')); }catch(_){ return Object.assign({},SETTINGS_DEFAULT); } }
let SET=loadSettings();
function saveSettings(o){ try{ localStorage.setItem(SETTINGS_KEY,JSON.stringify(o)); }catch(_){} }
function applySettings(o){
  SET=o;
  AU.setVolumes(o.music/100,o.se/100);
  $('volMusic').value=o.music; $('volSe').value=o.se;
  $('volMusicV').textContent=o.music; $('volSeV').textContent=o.se;
  $('quickRespawn').checked=!!o.quickRespawn; $('quickRespawnV').textContent=o.quickRespawn?'オン':'オフ';
  const bs=Math.min(130,Math.max(80,+o.btnSize||100));
  $('btnSize').value=bs; $('btnSizeV').textContent=bs+'%';
  document.documentElement.style.setProperty('--bs',String(bs/100));
  $('swapControls').checked=!!o.swapControls; $('swapControlsV').textContent=o.swapControls?'オン':'オフ';
  document.body.classList.toggle('swapControls',!!o.swapControls);
  if(TEST){
    const g=isGod(); $('godMode').checked=g; $('godMode').disabled=GOD_URL; $('godModeV').textContent=g?'オン':'オフ';
    $('fpsShow').checked=!!o.fps; $('fpsShowV').textContent=o.fps?'オン':'オフ'; if(!o.fps) perf.text='';
    const sv=loadSave(); $('testProgress').value=sv.testPreset&&TEST_PRESETS[sv.testPreset]?sv.testPreset:'all';
    if(S.world&&S.world.opts) S.world.opts.god=g;
    updateTestBadge();
  }
}
function sheet(id,on){
  const el=$(id); const was=el.classList.contains('show');
  el.classList.toggle('show',on); el.setAttribute('aria-hidden',on?'false':'true');
  // keep keyboard focus inside the open sheet, and drop it on close so Enter/Space
  // cannot re-press the menu button that opened it
  if(on) el.querySelector('button').focus({preventScroll:true});
  else if(was && document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
function pauseGame(){
  if(S.paused || !(S.mode==='play'||S.mode==='dying')) return;
  S.paused=true; resetPad(); input.jump=false; input.press=false;
  document.querySelectorAll('.controls button').forEach(b=>b.classList.remove('active'));
  sheet('pause',true);
  writeSave({playTime:Math.round(S.playTime)});
  AU.held=true;
  if(AU.ctx) AU.ctx.suspend();
}
function resumeGame(){
  if(!S.paused) return;
  S.paused=false; sheet('pause',false); sheet('settings',false); sheet('help',false);
  pacer.reset(performance.now());
  AU.held=false;
  if(AU.ctx && AU.ready) AU.ctx.resume();
}
$('pauseBtn').addEventListener('click',e=>{ e.preventDefault(); pauseGame(); });
$('btnResume').addEventListener('click',resumeGame);
$('btnPauseSettings').addEventListener('click',()=>{ sheet('settings',true); });
$('btnSettings').addEventListener('click',e=>{ e.stopPropagation(); AU.unlock(); sheet('settings',true); });
$('btnSettingsClose').addEventListener('click',()=>sheet('settings',false));
$('btnPauseHelp').addEventListener('click',()=>{ sheet('help',true); });
$('btnHelp').addEventListener('click',e=>{ e.stopPropagation(); AU.unlock(); sheet('help',true); });
$('btnHelpClose').addEventListener('click',()=>sheet('help',false));
$('btnNewsClose').addEventListener('click',e=>{ e.stopPropagation(); closeNews(); });
$('btnQuit').addEventListener('click',()=>{
  S.paused=false; sheet('pause',false); sheet('settings',false); sheet('help',false);
  S.respawnAt=0; S.clearAt=0;
  AU.held=false;
  if(AU.ctx && AU.ready) AU.ctx.resume();
  toTitle();
});
// Keep the keys this sheet does not show, so a newer setting is never wiped by an older control.
function setSetting(patch){ const o=Object.assign({},loadSettings(),patch); saveSettings(o); applySettings(o); }
for(const id of ['volMusic','volSe']){
  $(id).addEventListener('input',()=>setSetting({music:+$('volMusic').value,se:+$('volSe').value}));
}
$('quickRespawn').addEventListener('change',()=>setSetting({quickRespawn:$('quickRespawn').checked}));
$('btnSize').addEventListener('input',()=>setSetting({btnSize:+$('btnSize').value}));
$('swapControls').addEventListener('change',()=>setSetting({swapControls:$('swapControls').checked}));
$('godMode').addEventListener('change',()=>setSetting({god:$('godMode').checked}));
$('fpsShow').addEventListener('change',()=>setSetting({fps:$('fpsShow').checked}));
// a progress preset replaces the test save; it shows on the title right away
$('testProgress').addEventListener('change',()=>{ setTestPreset($('testProgress').value); if(S.mode==='title') toTitle(); });
$('btnShowNews').addEventListener('click',()=>{ sheet('settings',false); newsChecked=false; try{ localStorage.removeItem(NEWS_KEY); }catch(_){} maybeShowNews(); });
// Leaving the app or tab pauses the game.
document.addEventListener('visibilitychange',()=>{ if(document.hidden) pauseGame(); });
addEventListener('blur',()=>pauseGame());

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------
function bindHold(id,key){
  const b=$(id);
  b.addEventListener('pointerdown',e=>{ e.preventDefault(); AU.unlock(); input[key]=true; if(key==='jump'){ input.press=true; skipRespawnWait(); } b.classList.add('active'); try{ b.setPointerCapture(e.pointerId); }catch(_){} });
  const up=e=>{ e.preventDefault(); input[key]=false; b.classList.remove('active'); };
  b.addEventListener('pointerup',up); b.addEventListener('pointercancel',up); b.addEventListener('lostpointercapture',up);
}
// Touch devices get on-screen buttons and the landscape lock; PCs play with the keyboard.
// A touch on a hybrid laptop switches the buttons on as well.
if(matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
addEventListener('pointerdown',e=>{ if(e.pointerType==='touch' && !IS_TOUCH()){ document.body.classList.add('touch'); syncTapWords(); } },{capture:true,passive:true});
function IS_TOUCH(){ return document.body.classList.contains('touch'); }
// iPhone can leave the audio stopped (not unlocked by the first tap, or interrupted by a call or
// another app): any later touch or key starts it again, unless the game is paused.
for(const t of ['touchend','pointerdown','keydown']) addEventListener(t,()=>{
  if(AU.ctx && !AU.held && (!AU.ready || AU.ctx.state!=='running')) AU.unlock();
},{capture:true,passive:true});
// iOS Safari ignores user-scalable=no: block pinch zoom and the long-press menu directly.
for(const t of ['gesturestart','gesturechange','gestureend']) document.addEventListener(t,e=>e.preventDefault(),{passive:false});
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('dblclick',e=>e.preventDefault(),{passive:false});
function syncTapWords(){
  const w=IS_TOUCH()?'TAP':'CLICK';
  document.querySelector('#splash .sp2').textContent=w+' TO BEGIN';
  document.querySelector('#credits .back').textContent=w+' TO TITLE';
}
syncTapWords();
// ◀ ▶ work as one pad: a thumb held down can roll from one arrow to the other without lifting.
// Each finger on the pad steers by which half of the pad it is over (it keeps steering if it
// slides a little past the pad's edge); the last finger to move wins if two are down.
const padTouch=new Map();
// In the two-lane stage one tap on the lane button (or S / the down key) steps into the other lane.
// The button is made when two lanes is picked, and only shows in a two-lane stage.
let laneBtn=null;
function makeLaneBtn(){
  if(laneBtn) return;
  laneBtn=(()=>{
  const jump=$('jump'), col=document.createElement('div'), b=document.createElement('button');
  col.className='jumpcol'; b.id='laneBtn'; b.type='button'; b.textContent='奥へ'; b.setAttribute('aria-label','奥と手前を切り替え');
  jump.parentNode.insertBefore(col,jump); col.appendChild(b); col.appendChild(jump);
  const st=document.createElement('style');
  st.textContent='.jumpcol{display:flex;flex-direction:column;align-items:center;gap:10px;pointer-events:none}'+
    '#laneBtn{width:calc(86px*var(--bs,1));height:calc(46px*var(--bs,1));border-radius:23px;font-size:16px;font-weight:700;letter-spacing:.05em}'+
    '#laneBtn[hidden]{display:none}'+
    '#laneBtn.hint{animation:laneHint 1.1s ease-in-out infinite}'+
    '@keyframes laneHint{0%,100%{box-shadow:0 0 0 0 rgba(159,220,255,0)}50%{box-shadow:0 0 0 7px rgba(159,220,255,.45)}}'+
    '@media (orientation:landscape) and (max-height:600px){#laneBtn{width:calc(78px*var(--bs,1));height:calc(40px*var(--bs,1))}}';
  document.head.appendChild(st);
  b.hidden=true;
  b.addEventListener('pointerdown',e=>{ e.preventDefault(); AU.unlock(); if(S.mode==='play'&&S.world&&S.world.def.lanes) input.lane=2; b.classList.add('active'); });
  const up=()=>b.classList.remove('active');
  b.addEventListener('pointerup',up); b.addEventListener('pointercancel',up); b.addEventListener('pointerleave',up);
  return b;
  })();
}
if(LANES_ON) makeLaneBtn();
function syncLaneBtn(w){
  if(!laneBtn) return;
  const on=!!(w&&w.def.lanes&&S.mode==='play'&&IS_TOUCH());
  if(laneBtn.hidden===on) laneBtn.hidden=!on;
  if(on){ const t=w.P.lane?'手前へ':'奥へ'; if(laneBtn.textContent!==t) laneBtn.textContent=t; }
  laneTip(w,on);
}
// Until someone has used the lane button once, it glows (the line at the top of the screen in
// js/lanes.js says what it does). Remembered in the save, so it glows only for a new player.
let laneUsed=null;
function laneTip(w,btnOn){
  if(!laneBtn||!w||!w.def.lanes) return;
  if(laneUsed===null) laneUsed=!!loadSave().laneUsed;
  const want=btnOn&&!laneUsed;
  if(laneBtn.classList.contains('hint')!==want) laneBtn.classList.toggle('hint',want);
}
function onLaneUsed(){
  if(laneUsed===true) return; laneUsed=true;
  if(laneBtn) laneBtn.classList.remove('hint');
  writeSave({laneUsed:true});
}
function syncPad(){
  let dir=0; for(const d of padTouch.values()) dir=d;
  input.left=dir<0; input.right=dir>0;
  $('left').classList.toggle('active',dir<0); $('right').classList.toggle('active',dir>0);
}
function resetPad(){ padTouch.clear(); syncPad(); }
(function(){
  const pad=document.querySelector('.controls .pad');
  const dirAt=x=>{ const r=pad.getBoundingClientRect(); return x<r.left+r.width/2?-1:1; };
  pad.addEventListener('pointerdown',e=>{
    e.preventDefault(); AU.unlock();
    padTouch.delete(e.pointerId); padTouch.set(e.pointerId,dirAt(e.clientX)); syncPad();
    try{ pad.setPointerCapture(e.pointerId); }catch(_){}
  });
  pad.addEventListener('pointermove',e=>{
    if(!padTouch.has(e.pointerId)) return;
    const d=dirAt(e.clientX);
    if(padTouch.get(e.pointerId)!==d){ padTouch.delete(e.pointerId); padTouch.set(e.pointerId,d); syncPad(); }
  });
  const up=e=>{ if(padTouch.delete(e.pointerId)){ e.preventDefault(); syncPad(); } };
  pad.addEventListener('pointerup',up); pad.addEventListener('pointercancel',up); pad.addEventListener('lostpointercapture',up);
})();
bindHold('jump','jump');
// Keys are matched by position (e.code) and by letter in any case (e.key), so Shift, Caps Lock
// or a Japanese IME can't leave a direction held after the key is let go.
const keyIs=(e,codes,keys)=>codes.includes(e.code)||keys.includes(String(e.key||'').toLowerCase());
const isLeft=e=>keyIs(e,['ArrowLeft','KeyA'],['arrowleft','a']);
const isRight=e=>keyIs(e,['ArrowRight','KeyD'],['arrowright','d']);
const isJump=e=>keyIs(e,['Space','ArrowUp','KeyW','KeyZ'],['arrowup','w','z']);
const isLane=e=>keyIs(e,['ArrowDown','KeyS'],['arrowdown','s']);
addEventListener('keydown',e=>{
  if(e.repeat && (e.code==='Space'||e.key==='ArrowUp')) { e.preventDefault(); return; }
  if(isLeft(e)) input.left=true;
  if(isRight(e)) input.right=true;
  if(isJump(e)){ if(!input.jump){ input.press=true; skipRespawnWait(); } input.jump=true; e.preventDefault(); }
  if(isLane(e)&&!e.repeat&&S.mode==='play'&&S.world&&S.world.def.lanes){ input.lane=2; e.preventDefault(); }
  // a help/settings sheet opened from the title: Esc closes it, other keys are ignored
  const sub=['news','archive','lap','select','help','settings'].find(id=>$(id).classList.contains('show'));
  if(sub && !S.paused){ if(e.key==='Escape'){ if(sub==='news') closeNews(); else sheet(sub,false); } return; }
  if(e.key==='Escape'||keyIs(e,['KeyP'],['p'])){ if(sub){ sheet(sub,false); return; } if(S.paused) resumeGame(); else pauseGame(); return; }
  if(S.paused){ if(e.key==='Enter') resumeGame(); return; }
  if(e.key==='Enter'||e.code==='Space'){
    if(S.mode==='splash'){ $('splash').dispatchEvent(new PointerEvent('pointerup')); }
    else if(S.mode==='title'){ const sv=loadSave(); AU.unlock(); AU.play('start'); beginGame(sv.stage>0?sv.stage:0); }
    else if(S.mode==='story') skipStory();
    else if(S.mode==='credits'){ $('credits').classList.remove('show'); toTitle(); }
  }
});
$('game').addEventListener('pointerdown',()=>skipRespawnWait());
addEventListener('keyup',e=>{
  if(isLeft(e)) input.left=false;
  if(isRight(e)) input.right=false;
  if(isJump(e)) input.jump=false;
});
addEventListener('blur',()=>{ resetPad(); input.jump=false; });

// ---------------------------------------------------------------------------
// Keep the screen on while a night is being played (Screen Wake Lock: Android Chrome 84+,
// iPhone Safari 16.4+; elsewhere nothing happens). Off on the title and while paused, and the
// browser drops it by itself when the app is hidden; it is asked for again on return.
// ---------------------------------------------------------------------------
const WAKE_MODES=['story','play','dying','gameover','ending','credits'];
const wake={lock:null,asking:false,refused:false};
function wantWake(){ return WAKE_MODES.includes(S.mode) && !S.paused && !document.hidden; }
function syncWake(){
  if(!('wakeLock' in navigator)) return;
  if(wantWake()){
    if(wake.lock||wake.asking) return;
    wake.asking=true;
    navigator.wakeLock.request('screen').then(l=>{
      wake.asking=false;
      if(!wantWake()){ l.release().catch(()=>{}); return; }
      wake.lock=l; l.addEventListener('release',()=>{ if(wake.lock===l) wake.lock=null; });
    },()=>{ wake.asking=false; wake.refused=true; });   // refused: wait for the next tap or key
  }else if(wake.lock){
    const l=wake.lock; wake.lock=null; l.release().catch(()=>{});
  }
}
// some browsers only grant it from a tap or a key, so ask again then
for(const t of ['pointerdown','keydown']) addEventListener(t,()=>{ wake.refused=false; syncWake(); },{capture:true,passive:true});
document.addEventListener('visibilitychange',syncWake);

// ---------------------------------------------------------------------------
// Main loop (fixed 120 Hz simulation)
// ---------------------------------------------------------------------------
// Frame pacing: one smooth update per displayed frame at any refresh rate (js/loop.js).
const pacer=new window.NEKO_LOOP.FramePacer(1/120,0.05);
let last=performance.now();
function stepWorld(w,h){
  w.step(h,input);
  for(const ev of w.events){
    if(ev.type==='se') AU.play(ev.name,1,ev.lane!==undefined&&!!w.def.lanes&&ev.lane!==w.P.lane);
    else if(ev.type==='death') onDeath(ev);
    else if(ev.type==='clear') onClear();
    else if(ev.type==='gust') AU.whoosh(1.2,0.07,380);
    else if(ev.type==='whoosh') AU.whoosh(0.35,0.035,900);
    else if(ev.type==='lane') onLaneUsed();
    R.onEvent(ev,w);
  }
  w.events.length=0;
}
// Frame governor: a phone that can't draw every frame at full sharpness gets a lighter canvas.
// Every 2 seconds of play it looks at the frame times (two such windows in a row must agree). Frames that came late (well over the usual
// frame time of this screen), or the game's own work taking most of a frame, mean the phone is
// struggling, and the canvas drops a step in sharpness (2x, 1.5x, 1x pixels), never back up in that
// session, so it can't flicker between the two. A steady 30 fps (iPhone Low Power Mode) has no late
// frames and changes nothing.
const gov={frames:[],work:[]};
function govern(dtms,workms,active){
  if(!active||document.hidden||!(dtms>0)||dtms>100){ if(!active) gov.frames.length=gov.work.length=0; return; }
  gov.frames.push(dtms); gov.work.push(workms);
  if(gov.frames.length<120) return;
  const f=gov.frames.slice().sort((a,b)=>a-b), base=f[Math.floor(f.length*0.1)];
  const late=gov.frames.filter(x=>x>base*1.6).length/gov.frames.length;
  const wk=gov.work.slice().sort((a,b)=>a-b)[Math.floor(gov.work.length/2)];
  gov.last={late,wk,base}; gov.frames.length=gov.work.length=0;
  // two struggling windows in a row, so a screen that just changed its refresh rate doesn't count
  gov.bad=(late>0.2||wk>12)?(gov.bad||0)+1:0;
  if(gov.bad>=2 && R.dpr>1){ gov.bad=0; R.dprCap=R.dpr>1.5?1.5:1; R.resize(); gov.lowered=(gov.lowered||0)+1; }
}
function loop(now){
  const t0=performance.now(), dtms=now-last;
  const steps=pacer.frame(now);
  if(!wake.refused && wantWake()!==!!(wake.lock||wake.asking)) syncWake();
  const dt=Math.min(0.05,(now-last)/1000); last=now;
  const w=S.world;
  const portrait=IS_TOUCH() && window.innerHeight>window.innerWidth;
  if(portrait){ input.left=input.right=input.jump=false; input.press=false; }
  const active=(S.mode==='play'||S.mode==='dying') && !portrait && !S.paused;
  if(active){
    for(const h of steps){ S.playTime+=h; S.clock+=h; stepWorld(w,h); }
    if(S.mode==='play') checkMercy();
    if(S.respawnAt && S.clock>=S.respawnAt){ S.respawnAt=0; respawn(); }
    if(S.clearAt && S.clock>=S.clearAt){
      S.clearAt=0;
      if(stageDef(S.stage).final){ if(S.loop===3) startPrequelEnd(); else startEnding(); }
      else enterStage(S.stage+1,true);
    }
  }
  const rdt=active?dt:0;
  // idle grooming / sleeping during pause
  const busy=input.left||input.right||input.jump;
  S.ui.idleT=(active&&!busy&&w&&!w.P.dead)?(S.ui.idleT||0)+dt:0;
  S.ui.sleep=!!S.paused;
  try{
    syncLaneBtn(w);
    if(w && (S.mode==='play'||S.mode==='dying'||S.mode==='story'||S.mode==='gameover')){
      if(!frameLanes(w,S.ui,rdt) && !frame3D(w,S.ui,rdt)) R.frame(w,S.ui,rdt);
      R.overlay(w,S.ui,now);
      if(R.debug) R.drawDebug(w,S.ui,steps);
    }
    if($('titleScreen').style.display!=='none' && window.NEKO_TITLE.cv) window.NEKO_TITLE.frame(dt);
    if(S.mode==='ending'||S.mode==='credits'){
      endingStep(dt);
      R.ending(END,dt);
    }
  }catch(err){ if(!loop.warned){ loop.warned=true; console.error(err); } }
  const workms=performance.now()-t0;
  govern(dtms,workms,active&&S.mode==='play');
  perfFrame(now,dtms,workms);
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------------------
// Fullscreen button (v103+ behaviour kept)
// ---------------------------------------------------------------------------
(function(){
  const btn=$('fullscreenBtn');
  const isFs=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
  // iPhone Safari has no page fullscreen: from the home screen the app already is; otherwise say how
  const canFs=!!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
  const standalone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
  if(!canFs && standalone) btn.hidden=true;
  const upd=()=>{ btn.textContent=isFs()?'×':'⛶'; btn.setAttribute('aria-label',isFs()?'フルスクリーン終了':'フルスクリーン'); };
  btn.addEventListener('pointerdown',e=>e.stopPropagation(),true);
  btn.addEventListener('click',async e=>{
    e.preventDefault(); e.stopPropagation();
    if(!canFs){ toast('共有 → ホーム画面に追加 で全画面で遊べます'); return; }
    if(isFs()){ try{ if(document.exitFullscreen) await document.exitFullscreen(); else if(document.webkitExitFullscreen) document.webkitExitFullscreen(); }catch(_){} try{ screen.orientation&&screen.orientation.unlock&&screen.orientation.unlock(); }catch(_){} }
    else requestFs();
    upd();
  },true);
  document.addEventListener('fullscreenchange',upd); document.addEventListener('webkitfullscreenchange',upd);
  const refresh=()=>{ document.documentElement.style.setProperty('--app-vh',innerHeight+'px'); window.scrollTo(0,0); R.cv&&R.resize(); window.NEKO_TITLE.cv&&window.NEKO_TITLE.resize(); };
  addEventListener('resize',refresh,{passive:true});
  addEventListener('orientationchange',()=>{ setTimeout(refresh,120); setTimeout(refresh,420); },{passive:true});
  if(window.visualViewport) visualViewport.addEventListener('resize',refresh,{passive:true});
})();

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
const load=src=>new Promise(res=>{ const im=new Image(); im.onload=()=>res(im); im.onerror=()=>res(im); im.src=src; });
(async()=>{
    AU.init();
  applySettings(loadSettings());
  imgs=window.NEKO_SPRITES.build();
  ICON=imgs.icon;

  R.init($('game'),imgs);
  window.NEKO_TITLE.init($('titleCv'),imgs);
  S.mode='splash';
  if(TEST){
    // the first time, every night is open in the test save; after that it stays as played
    // or as last set with the progress preset in Settings
    if(!loadSave().testPreset) setTestPreset('all');
    const b=document.createElement('div'); b.id='testBadge'; document.body.appendChild(b);
    $('testRows').hidden=false;
    updateTestBadge();
  }
  if(clearsOf(loadSave())>=1) wantTheme();
  // Debug / test hook: ?stage=N starts directly at stage N.
  const q=new URLSearchParams(location.search);
  R.debug=q.has('debug')||location.hash==='#debug';
  // ?stage= / ?ending= are for testing: they must not overwrite the player's real progress
  if(q.has('stage')||q.has('ending')) S.noSave=true;
  if(q.has('title')){ $('splash').classList.add('hide'); toTitle(); }
  if(q.has('loop')) S.loop=+q.get('loop')||1;
  if(q.has('stage')){ $('splash').classList.add('hide'); const n=Math.max(1,Math.min(lapStages(S.loop).length,+q.get('stage')||1))-1; $('titleScreen').classList.add('hide'); $('titleScreen').style.display='none'; startStage(n); }
  if(q.has('ending')){ $('splash').classList.add('hide'); $('titleScreen').classList.add('hide'); $('titleScreen').style.display='none'; S.deaths=+q.get('ending')||37; S.lives=3; startEnding(); }
  window.__neko={S,input,R,R3,INK,LANES,useLook,END,startStage,startEnding,gov};
  requestAnimationFrame(loop);
})();
})();
