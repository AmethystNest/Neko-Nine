// nekoNine EXTRA: Nine's words and the screens round play: the story screens (Nine's lines, and
// yours in blue), the stage card, the line after a miss, the life count, the toast, the game over.
// The lines come from the flat game (js/main.js, js/stages.js); the remake's own traps add a few.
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
// what Nine says about the thing that got her (the flat game's, and the remake's own traps)
const TRAP_QUOTES={
  'trapdoor':["床が裏切った","その床さっきまで床だったのに","床下収納に収納された"],
  'pit':["おまえが避けるんかい","そこは受け止めてよ","床にも回避性能あるの？"],
  'shift':["床がずれた　ぼくのせいじゃない","着地点に穴が先回りしてた","おまえが避けるんかい"],
  'dropfloor':["床ごと落ちるのはずるい","床に置いていかれた"],
  'dropfloor:crumble':["ヒビには気づいてた　気づいてただけ","この床　ぼくより年上"],
  'dropfloor:glass':["ガラスの上に乗る猫いる？ いた"],
  'dropfloor:ledge':["扉だと思った？ ぼくも"],
  'dropfloor:grate':["網目から世界が見えた","金網は信用しちゃだめ"],
  'crush':["薄型モデルじゃないです","猫って液体だよね？","圧縮に失敗しました","ねこふんじゃった"],
  'fallblock:pot':["植木鉢狙ってたよね？","上から植物は聞いてない"],
  'fallblock:rock':["落石注意の看板出しといて"],
  'fallblock:sign':["広告に殴られた","看板娘ならぬ看板猫"],
  'spike':["トゲって生えるんだ","針治療にしては刺しすぎ"],
  'shot:block':["壁が走ってきた"],
  'shot:crow':["カラスとは分かり合えない","黒い鳥と黒い猫　負けたのはこっち"],
  'shot:bolt':["ボルト締まった　ぼくに","工場は猫に厳しい"],
  'spike:jet':["下水　元気すぎる","噴き上がるのは気持ちだけでよかった"],
  'steam':["猫の蒸し焼き　未遂","スチーム美顔器にしては強い"],
  'water':["猫は水が苦手です","泳げないの知ってて作ったでしょ","水路の流れ　はやすぎ"],
  'wall:truck':["バックしますって言ってた","配達先　ぼくじゃないです"],
  'trapfloor:plate':["工事中の札出しといて","鉄板　固定してなかった"],
  'pendulum:lamp':["照明揺れすぎ","明かりに殴られた"],
  'laser':["しびれた　物理的に","赤い線は踏んじゃだめなやつ"],
  'electric':["しびれた　物理的に","静電気どころじゃない"],
  'shutter':["シャッター　閉店ガラガラ","まだ営業時間内です"],
  'lightning':["これが10まんボルト","雷　ぼくを選ばなくても"],
  'wind':["風に持っていかれた","猫は凧じゃないです"],
  'train':["終電乗れなかった　轢かれた","踏切では止まりましょう"],
  'belt':["動く歩道　逆走は禁止です","流された　人生みたいに"],
  'pendulum':["振り子を見てたら吸い込まれた"],
  'gear':["歯車に噛まれた","時間に噛まれた"],
  'bell':["鐘の中で聞く鐘の音　最悪","ゴーンって言った　ぼくが"],
  'clock':["目覚ましに起こされた　永遠に","スヌーズは効きません"],
  'fakedoor':["扉だと思った？ ぼくも","出口詐欺"],
  'dark':["暗闇に食べられた"],
  'shadow':["自分の影に追いつかれた","立ち止まったら昨日に捕まる"],
  'collapse':["足元から世界が崩れた","振り返ったら床がなかった"],
  'robo':["ゴミじゃないです　猫です","お掃除ロボに吸われかけた"],
  'press':["プレス機は猫を待たない","型抜きされた"],
  'saw':["丸ノコは待ってくれない","しっぽだけは切らないで"]
};
const PROLOGUE=['猫には九つの命があるという','だから君はぼくを「ナイン」と呼んだ','「長生きしてね」って笑いながら'];
const TRAP_QUOTE_RATE=0.55, COUNT_QUOTE_RATE=0.5, STORY_SKIP_GUARD=700, LIVES=9;

const $=id=>document.getElementById(id);
const IS_TOUCH=()=>document.body.classList.contains('touch');
function bag(list){ let b=[]; return ()=>{ if(!b.length){ b=list.slice(); for(let i=b.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [b[i],b[j]]=[b[j],b[i]]; } } return b.pop(); }; }
const nextDeathQuote=bag(DEATH_QUOTES), nextRetryQuote=bag(RETRY_QUOTES), trapBags={};
let fallGag=0;
let ICON='';
function icon(){ if(!ICON&&window.NEKO_SPRITES){ try{ ICON=window.NEKO_SPRITES.build().icon; }catch(_){ ICON=''; } } return ICON; }
// 'shot:crow' falls back to 'shot' if it has no lines of its own
function trapKey(k){ if(!k) return null; if(TRAP_QUOTES[k]) return k; const b=k.split(':')[0]; return TRAP_QUOTES[b]?b:null; }
function deathQuote(lives,key){
  const c=COUNT_QUOTES[lives];
  if(c&&Math.random()<COUNT_QUOTE_RATE) return c[Math.floor(Math.random()*c.length)];
  const k=trapKey(key), falls=key==='pit'||key==='shift'||key==='collapse', gagLeft=falls&&fallGag<FALL_GAG.length;
  if((k||gagLeft)&&Math.random()<TRAP_QUOTE_RATE){
    if(gagLeft&&(!k||Math.random()>=0.5)) return FALL_GAG[fallGag++];
    return (trapBags[k]||(trapBags[k]=bag(TRAP_QUOTES[k])))();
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
function setStageLabel(t){ const el=$('msg'); if(el) el.textContent=t; }
let toastT=0;
// a toast: Nine's word about a thing (or, you=true, your voice remembered, in blue)
function toast(text,you){ const el=$('toast'); if(!el) return; el.textContent=text; el.classList.toggle('you',!!you); el.classList.add('on'); clearTimeout(toastT); toastT=setTimeout(()=>el.classList.remove('on'),you?3600:2600); }

// the story screen: lines one by one, then the stage card. you: your side of the night (blue)
let storyDone=null, storyTimers=[], storyStage=0, storyOpenedAt=0, storyInstant=false;
function skipStory(){ if(storyDone&&performance.now()-storyOpenedAt>=STORY_SKIP_GUARD) storyDone(); }
function clearStoryTimers(){ storyTimers.forEach(clearTimeout); storyTimers=[]; }
function showStory(lines,card,then,you){
  const el=$('story');
  clearStoryTimers(); el.replaceChildren();
  el.classList.toggle('you',!!you);
  const box=document.createElement('div'); el.appendChild(box);
  if(you){ const h=document.createElement('div'); h.className='who'; h.textContent='その夜　君は'; box.appendChild(h); requestAnimationFrame(()=>h.classList.add('on')); }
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
      box.replaceChildren(); box.style.opacity='1'; el.classList.remove('you');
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

// game over: the nine cats go out one by one, the line types itself, RETRY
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
window.NX_PRESENT={PROLOGUE,LIVES,TRAP_QUOTES,deathQuote,showQuote,hideQuote,updateLifeUI,setHud,setStageLabel,toast,showStory,skipStory,
  showGameOver,retryPressed,wire,icon,get storyOpen(){ return !!storyDone; },set instant(v){ storyInstant=v; }};
})();
