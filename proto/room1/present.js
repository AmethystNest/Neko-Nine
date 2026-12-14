// Nine's words and the screens around play, the same as the flat game's (js/main.js, js/stages.js,
// index.html). The lines are copied from there; keep them in step if the flat game changes them.
(function(){
'use strict';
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
const FALL_GAG=["次回作　鳥で","まだ猫です","鳥の企画通った？","羽だけでも先に実装して","もう飛べる気がしてきた","飛べませんでした"];
// robo and pit are the flat game's; the room's own traps have their own (binders, umbrellas, a page
// that turned away under her)
const TRAP_QUOTES={robo:["ゴミじゃないです　猫です","お掃除ロボに吸われかけた"], pit:["おまえが避けるんかい","そこは受け止めてよ","床にも回避性能あるの？"],
  binder:["君の仕事　ぼくより重い？","書類の角は凶器","締め切りに轢かれた"],
  umbrella:["家の中で傘を開くと縁起が悪いんだよ","傘立てが反抗期"],
  page:["めくるの早いって","カレンダーに置いていかれた","おまえが避けるんかい"]};
// js/stages.js: the prologue, stage 1 and the stage that follows it
const PROLOGUE=['猫には九つの命があるという','だから君はぼくを「ナイン」と呼んだ','「長生きしてね」って笑いながら'];
const STAGE1={no:'STAGE 1',name:'はじまりの廊下',story:['君が帰ってこない夜が三日つづいた','だから今度はぼくが君を探しにいく']};
const STAGE2={no:'STAGE 2',name:'雨の路地',story:['外の世界はつめたくてうるさい','君はいつもこんな雨の中を帰ってきていたんだね']};
const TRAP_QUOTE_RATE=0.5, COUNT_QUOTE_RATE=0.5, STORY_SKIP_GUARD=700, LIVES=9;

const $=id=>document.getElementById(id);
const IS_TOUCH=()=>document.body.classList.contains('touch');
function bag(list){ let b=[]; return ()=>{ if(!b.length){ b=list.slice(); for(let i=b.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [b[i],b[j]]=[b[j],b[i]]; } } return b.pop(); }; }
const nextDeathQuote=bag(DEATH_QUOTES), nextRetryQuote=bag(RETRY_QUOTES), trapBags={};
let fallGag=0;
// the cat icon of the life count: the flat game's own Nine (js/sprites.js), whitened by CSS
let ICON='';
function icon(){ if(!ICON&&window.NEKO_SPRITES){ try{ ICON=window.NEKO_SPRITES.build().icon; }catch(_){ ICON=''; } } return ICON; }

// what Nine says right after a miss (key: 'robo' the vacuum, 'pit' a fall, 'page' a fall where a
// calendar page turned away, 'binder', 'umbrella'; null otherwise). Falls also get the bird gags, in order.
function deathQuote(lives,key){
  const c=COUNT_QUOTES[lives];
  if(c&&Math.random()<COUNT_QUOTE_RATE) return c[Math.floor(Math.random()*c.length)];
  const gagLeft=(key==='pit'||key==='page')&&fallGag<FALL_GAG.length;
  if(key&&(TRAP_QUOTES[key]||gagLeft)&&Math.random()<TRAP_QUOTE_RATE){
    if(gagLeft&&Math.random()>=0.5) return FALL_GAG[fallGag++];
    return (trapBags[key]||(trapBags[key]=bag(TRAP_QUOTES[key])))();
  }
  return nextDeathQuote();
}
function showQuote(text){ const el=$('quote'); if(!el) return; el.querySelector('span').textContent=text; el.classList.add('on'); }
function hideQuote(){ const el=$('quote'); if(el) el.classList.remove('on'); }

function updateLifeUI(lives,lost){
  const cats=$('lifeCats'), hud=$('lifeHud'); if(!cats) return;
  cats.replaceChildren();
  for(let i=0;i<lives+(lost?1:0);i++){
    const img=document.createElement('img'); img.className='lifeCat'; img.alt=''; img.draggable=false; img.src=icon();
    if(lost&&i===lives){ img.classList.add('lost'); img.addEventListener('animationend',()=>img.remove(),{once:true}); }
    cats.appendChild(img);
  }
  hud.setAttribute('aria-label','残機 '+lives);
  hud.classList.toggle('last',lives===1);
}
function setHud(on){ document.body.classList.toggle('nohud',!on); }
let toastT=0;
function toast(text){ const el=$('toast'); if(!el) return; el.textContent=text; el.classList.add('on'); clearTimeout(toastT); toastT=setTimeout(()=>el.classList.remove('on'),2600); }

// the story screen: lines one by one, then the stage card (js/main.js showStory)
let storyDone=null, storyTimers=[], storyStage=0, storyOpenedAt=0, storyInstant=false;
function skipStory(){ if(storyDone&&performance.now()-storyOpenedAt>=STORY_SKIP_GUARD) storyDone(); }
function clearStoryTimers(){ storyTimers.forEach(clearTimeout); storyTimers=[]; }
function showStory(lines,card,then){
  const el=$('story');
  clearStoryTimers(); el.replaceChildren();
  const box=document.createElement('div'); el.appendChild(box);
  const skip=document.createElement('div'); skip.className='skip'; skip.textContent=(IS_TOUCH()?'TAP':'CLICK')+' ▶'; el.appendChild(skip);
  el.classList.toggle('instant',storyInstant); storyInstant=false;
  el.classList.add('show');
  storyStage=0; storyOpenedAt=performance.now();
  const nodes=lines.map(t=>{ const d=document.createElement('div'); d.className='line'; d.textContent=t; box.appendChild(d); return d; });
  let i=0;
  const showNext=()=>{ if(i<nodes.length){ nodes[i++].classList.add('on'); storyTimers.push(setTimeout(showNext,1500)); } else storyTimers.push(setTimeout(toCard,2200)); };
  const toCard=()=>{
    clearStoryTimers(); storyStage=1;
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
      if(i<nodes.length){ clearStoryTimers(); nodes.forEach(n=>n.classList.add('on')); i=nodes.length; storyTimers.push(setTimeout(toCard,1800)); }
      else toCard();
    } else finish();
  };
  if(nodes.length) storyTimers.push(setTimeout(showNext,500)); else toCard();
}

// game over: the nine cats go out one by one, the line types itself, RETRY (js/main.js showGameOver)
let goTimers=[], onRetry=null;
function showGameOver(retryNote,retry,au){
  onRetry=retry;
  setHud(false); hideQuote();
  const over=$('gameOverScreen'), quote=over.querySelector('.gameOverQuote'), icons=[...over.querySelectorAll('.gameOverLives img')];
  goTimers.forEach(clearTimeout); goTimers=[];
  quote.textContent='';
  icons.forEach(el=>{ el.src=icon(); el.classList.remove('vanish'); });
  over.querySelector('.retryNote').textContent=retryNote;
  over.classList.remove('retryMoment');
  over.classList.add('show','lifeCount'); over.setAttribute('aria-hidden','false');
  $('retryBtn').disabled=false;
  const settle=300, step=260;
  icons.forEach((el,i)=>goTimers.push(setTimeout(()=>{ el.classList.add('vanish'); au&&au('life'); },settle+i*step)));
  goTimers.push(setTimeout(()=>{
    over.classList.remove('lifeCount');
    const text=quote.dataset.text||''; let i=0;
    goTimers.push(setTimeout(function type(){ i++; quote.textContent=text.slice(0,i); if(i<text.length) goTimers.push(setTimeout(type,95)); },360));
  },settle+icons.length*step+420));
}
function retryPressed(au){
  const btn=$('retryBtn'); if(btn.disabled) return; btn.disabled=true;
  au&&au('retry');
  const over=$('gameOverScreen'), msg=$('retryMessage');
  msg.querySelector('.first').innerHTML=nextRetryQuote().split('\n').map(l=>l.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))).join('<br>');
  over.classList.add('retryMoment'); msg.classList.add('show'); msg.setAttribute('aria-hidden','false');
  goTimers.push(setTimeout(()=>{
    storyInstant=true;
    onRetry&&onRetry();
    over.classList.remove('show','lifeCount','retryMoment'); over.setAttribute('aria-hidden','true');
    msg.classList.remove('show'); msg.setAttribute('aria-hidden','true');
  },3900));
}
function wire(au){
  const st=$('story'); if(st) st.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); au&&au('page'); skipStory(); });
  const rb=$('retryBtn');
  if(rb){ rb.addEventListener('pointerdown',e=>e.stopPropagation(),true); rb.addEventListener('click',e=>{ e.preventDefault(); e.stopPropagation(); retryPressed(au); }); }
}
window.NEKO_PRESENT={PROLOGUE,STAGE1,STAGE2,LIVES,deathQuote,showQuote,hideQuote,updateLifeUI,setHud,toast,showStory,skipStory,
  showGameOver,retryPressed,wire,get storyOpen(){ return !!storyDone; },set instant(v){ storyInstant=v; }};
})();
