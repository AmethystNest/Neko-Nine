// nekoNine EXTRA: Nine's words and the screens round play: the story screens (Nine's lines, and
// yours in blue), the stage card, the line after a miss, the life count, the toast, the game over.
// This telling is written for EXTRA. The trap names are the keys passed to NX.die.
(function(){
'use strict';
const DEATH_QUOTES=[
  '上から見てたなら教えてよ','いまの　肉球の差です','四本も足があるのにね',
  '今のは作戦　作戦が悪い','ぼくも今「わっ」って言った','しっぽは越えてたよね？',
  '待って　かっこよくやり直す','猫って着地が得意って誰が言ったの','さっきのぼくには内緒ね',
  '今の顔　保存しないで','次は逆の逆　……同じだ','ぼくの九つ　減るの早くない？',
  '一回　座ろっか','いま押した？　ぼくも押したつもり','ひげの幅でいけると思った',
  'そこだけ見てなかった','前足も後ろ足も　異議あり','一度　毛並みを整えます',
  'よし　ここは危ない','今度こそって　さっきも言ったね','うまいのは出だしだけだった',
  '見下ろしても先は読めないね','着地の練習からお願いします','君の指もひと休みする？',
  '助走だけなら満点','そこ　通れそうな顔してた','残機じゃないよ　命だよ',
  'ちょっと地面と相談してくる','ぼくの反射神経　まだ寝てる','よそ見したの　ぼくだけ？',
  '新しい足あと　つけに行こう','次のぼくに伝えとく','一緒にびっくりしたね',
  'いまのは　なかったことにしよう','まあ　猫だし','もう一回　付き合ってくれる？'
];
const COUNT_QUOTES={
  3:['みっつ　まだ跳べる','あと三つ　右から数えても三つ','みっつか　ひげがぴんとした','三つとも　帰り道に使おう'],
  2:['あとふたつ　耳と同じだ','ふたつ　今度はそっと行こう','ふたつ　……数え直しても？','あとふたつ　君の指を信じるよ'],
  1:['ひとつ　君とおそろいだ','最後のひとつ　大事に歩く','あとひとつ　……声が聞きたい','ひとつあれば　まだ帰れる']
};
const RETRY_QUOTES=[
  'もう一回って言ってくれた？\nうん　今度もぼくが先に行く',
  'ここで丸くなってもいい？\n君も少し休もうよ',
  'あの角まで行けたこと\nぼくはちゃんと覚えてるよ',
  '道がわからなくなったら\nぼくの足あとを探してね',
  '今日のぶんは　もう歩いたよ\n続きは明日のぼくらに頼もう',
  '君が転んだときは\nぼくが先にそばに行くよ',
  '九つも使ったね\nでも君と歩くのはやっぱり好きだ',
  'ぼくは猫だからね\n待つときは寝ててもいいんだ',
  'おいで　って呼んでみて\n今度はそっちを目指してみる',
  '手が冷たくなってるよ\nぼくのおなか　ちょっと貸そうか',
  '間違えたところまで戻ろう\nそこから先は　まだ選べるよ',
  '何度でも呼んでよ\n返事はしっぽだけかもしれないけど',
  '君の「ただいま」が聞けるなら\n遠回りも　きらいじゃない',
  '急がなくていいよ\n置いていくほど足は長くないし',
  '強がらなくていいよ\nぼくもさっき　けっこう怖かった',
  'できなかった日は\nできなかったねって並んで寝よう',
  '帰り道のことなら任せて\n君の上着のにおいを知ってる',
  '暗いところは　ぼくの番\n明るいところは君の番ね',
  'きょうも君の指が動いた\nそれがぼくの一歩になった',
  'また会えたね\nそれだけで　もう一回がうれしい',
  'ぼくが膝に乗ってるあいだは\n何もしなくていい決まりだよ',
  '今夜じゅうに着かなくても\n帰る場所はなくならないよ',
  '立てないときは　ここにいよう\nぼくも同じ高さで君を見るよ',
  '君の命はひとつだね\nねえ　そのそばを歩かせて'
];
// A running joke across falls rather than six unrelated random lines.
const FALL_GAG=['次は鳥に生まれます','また猫だ','羽　申請したのに','耳がふたつ届いた','試しに耳で飛んでみる','……猫でいいです'];
const TRAP_QUOTES={
  'trapdoor':['床にまばたきされた','開くのはドアだけにして','床下に招かれた'],
  'pit':['穴があったら　入っちゃった','一歩ぶんの空白が大きい','足　もう少し長ければ'],
  'shift':['穴のほうから来た','そこへ動くのはぼくの予定','着地点　引っ越してた'],
  'dropfloor':['先に降りるなら言ってよ','床と一緒に退勤しました','ぼくの足より床が速い'],
  'dropfloor:crumble':['みしって言ったの　床か','ぼく　そんなに重い？','抜き足でも抜けるんだ'],
  'dropfloor:glass':['足もとに空　きれいだった','天窓からおじゃまします','肉球のあと　残せなかった'],
  'dropfloor:ledge':['一歩めで二階から一階','出口は足もとでした','そっちに開くの？'],
  'dropfloor:grate':['網目よりぼくのほうが大きいよ','金網ごとは聞いてない','網にすくってほしかった'],
  'crush':['薄くなったぶん　長くなる？','ぼくは本のしおりじゃない','縦が足りない'],
  'fallblock:pot':['花に水を　猫に屋根を','植木鉢のほうが着地うまい','どうして狙えるの　根っこで？'],
  'fallblock:rock':['石に見初められた','石ころって大きさじゃない','上から来るのは雨だけでいい'],
  'fallblock:sign':['看板の裏　初めて見た','読める距離こえてる','広告　近すぎます'],
  'spike':['針が多い　裁縫箱なの？','トゲのない道をお願いします','毛皮じゃ足りなかった'],
  'shot:block':['四角いのに曲がってきた','壁のほうが足が速い','箱には入りたい　逆は困る'],
  'shot:crow':['黒いほうが勝つと思った','カラスさん　通行料は煮干しで','そっちは羽があるもんなあ'],
  'shot:bolt':['そのネジ　どこから抜けたの','ぼくを締めても直らないよ','部品が家出してる'],
  'spike:jet':['水って下に流れるんじゃないの','下からの雨は反則','鼻の奥まで水路だ'],
  'steam':['ひげのカールが強すぎる','蒸しタオルのほうでお願い','毛づくろい　やり直し'],
  'water':['四本でかいてもだめでした','川下に用はないです','犬かき　猫でも習える？'],
  'wall:truck':['荷物は玄関に置いといて','そこ　車も出るの？','受け取りのハンコ　肉球でいい？'],
  'trapfloor:plate':['鉄って丈夫だと思うでしょ','工事中　下から確認しました','留め具忘れてますよ'],
  'pendulum:lamp':['明かりのほうから会いに来た','ぼくで電気を消さないで','揺れると　つい追っちゃう'],
  'laser':['赤いの　追いかけちゃった','線一本に負けた','その光で遊んじゃだめなの？'],
  'electric':['今の　ひげまで光った？','毛が全部立った','充電はもう十分です'],
  'shutter':['閉める前にひと声ください','定休日　いま決まった？','猫の通り道だけ開けといて'],
  'lightning':['避雷針じゃないよ　耳だよ','ぼくのとこだけ晴れてほしい','いま写真撮ったの　空？'],
  'wind':['風上に苦情を言いに行く','しっぽが帆になった','もう少し食べとけばよかった'],
  'train':['二本目まで律儀に来た','ご乗車じゃなくて通過です','電車　近くで見ると長いね'],
  'belt':['床と意見が合わない','戻るのはまだ早いよ','この歩道　気が変わったって'],
  'pendulum':['じっと見てたら　こっち来た','猫じゃらしにしては重い','次は目だけで追います'],
  'gear':['歯が多すぎる','かじるのはぼくの役だよ','時計の中は狭いね'],
  'bell':['鳴らしたの　ぼくの頭で？','耳をふさぐ手が足りない','音より先に鐘が来た'],
  'clock':['あと五分って言ったのに','起こし方が強引','寝過ごしたのは一回だよ'],
  'fakedoor':['扉の手前で床が開いた','にせものに律儀にノックした','行き先　地下だった'],
  'dark':['黒猫でも見えない黒だった','まばたきしてた？','ひげの先から夜だった'],
  'shadow':['ぼくがぼくに追いついた','影まで猫なの忘れてた','今はかくれんぼじゃないよ'],
  'collapse':['あとに道が残らない','足あと　どこに返せばいい？','道まで走り出した'],
  'robo':['ぼくまできれいにしないで','抜け毛だけでお願いします','乗せてくれると思ったのに'],
  'press':['肉球スタンプ　押す側がいい','押すとこ　そこじゃない','おせんべいになるところだった'],
  'saw':['爪なら自分で研げます','しっぽ　数え直していい？','その音だけで降参']
};
const PROLOGUE=['「猫にはね　命が九つあるんだって」','「じゃあ　ナインだね」って君は笑った','「長生きしてね」って　ぼくの前足を包んだ'];
const TRAP_QUOTE_RATE=0.55, COUNT_QUOTE_RATE=0.5, STORY_SKIP_GUARD=700, LIVES=9;

const $=id=>document.getElementById(id);
const IS_TOUCH=()=>document.body.classList.contains('touch');
// Don't draw the same line twice even when a bag turns over on a repeated trap.
function bag(list){
  let b=[], last;
  return ()=>{
    if(!b.length){
      b=list.slice();
      for(let i=b.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [b[i],b[j]]=[b[j],b[i]]; }
      const n=b.length-1;
      if(n>0&&b[n]===last) [b[n],b[0]]=[b[0],b[n]];
    }
    last=b.pop(); return last;
  };
}
const nextDeathQuote=bag(DEATH_QUOTES), nextRetryQuote=bag(RETRY_QUOTES), trapBags={}, countBags={};
let fallGag=0;
let ICON='';
function icon(){ if(!ICON&&window.NEKO_SPRITES){ try{ ICON=window.NEKO_SPRITES.build().icon; }catch(_){ ICON=''; } } return ICON; }
// 'shot:crow' falls back to 'shot' if it has no lines of its own
function trapKey(k){ if(!k) return null; if(TRAP_QUOTES[k]) return k; const b=k.split(':')[0]; return TRAP_QUOTES[b]?b:null; }
function deathQuote(lives,key){
  const c=COUNT_QUOTES[lives];
  if(c&&Math.random()<COUNT_QUOTE_RATE) return (countBags[lives]||(countBags[lives]=bag(c)))();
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
function setStageLabel(t){ if(window.NX_UI?.stageLabel) return window.NX_UI.stageLabel(t); const el=$('msg'); if(el) el.textContent=t; }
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
