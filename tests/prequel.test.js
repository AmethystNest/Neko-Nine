// The extra stages ("なまえのない夜"): every one is clearable with the kitten's lower jump,
// and the traps meant to catch a first try really do.
require('../js/engine.js');
require('../js/stages.js');
const {World,CFG}=globalThis.NEKO_ENGINE;
const {PREQUEL,PREQUEL_PROLOGUE,PREQUEL_EPILOGUE,PROLOGUE}=globalThis.NEKO_STORY;

function run(idx,script,opts={}){
  const w=new World(PREQUEL[idx],opts.spawn?{spawn:opts.spawn}:undefined);
  const inp={left:false,right:false,jump:false,press:false};
  const dt=process.env.DT?1/+process.env.DT:1/120;
  let si=0, st=0, T=0;
  while(T<(opts.maxT||40)){
    const cur=script[Math.min(si,script.length-1)];
    inp.left=!!cur.l; inp.right=!!cur.r; inp.jump=!!cur.j;
    if(cur.p && st===0) inp.press=true;
    if(cur.fn) cur.fn(w,inp,st);
    w.step(dt,inp);
    w.events.length=0;
    st+=dt; T+=dt;
    if(w.P.dead) return {res:'dead',cause:w.P.cause,x:+w.P.x.toFixed(1),y:+w.P.y.toFixed(1),t:+T.toFixed(2),step:si};
    if(w.cleared) return {res:'clear',t:+T.toFixed(2)};
    const done=cur.until?cur.until(w):(st>=(cur.t||0));
    if(done && si<script.length-1){ si++; st=0; }
  }
  return {res:'timeout',x:+w.P.x.toFixed(1),y:+w.P.y.toFixed(1),step:si};
}
const X=v=>w=>w.P.x>=v, XL=v=>w=>w.P.x<=v, GR=w=>w.P.ground;
const walk=until=>({r:1,until});
const wait=t=>({t});
const jumpR=(hold=0.6)=>[{r:1,j:1,p:1,t:hold},{r:1,until:GR}];
const E=k=>w=>w.ents[k];

// extra 1: the box, the soggy crate over the ditch, a car's splash, the gutter
const pourOff=k=>w=>E(k)(w).st==='rest'&&E(k)(w).tm<0.15;
const waveNear=w=>E(2)(w).st==='fly'&&E(2)(w).x-w.P.x<110;
const P1_PRE=[walk(X(240)),...jumpR(0.6),walk(X(500)),...jumpR(0.6)];
const P1_WAVE=[walk(X(780)),{r:1,until:waveNear},...jumpR(0.6)];
const P1_GUTTER=[walk(X(1200)),{until:pourOff(3)},walk(X(3000))];
// extra 2: the crow, the tiles, the board on the washing line, the futon, the gust
const P2_CROW=[walk(X(352)),{until:w=>E(0)(w).st==='fly'&&E(0)(w).x<w.P.x-40},...jumpR(0.6)];
const P2_TILE=[walk(X(560)),...jumpR(0.6)];
const P2_RIDE=[walk(X(770)),{until:w=>E(2)(w).s.x<=792},{r:1,until:w=>w.P.ground&&w.P.x>=E(2)(w).s.x+24&&w.P.x<E(2)(w).s.x+E(2)(w).s.w},
  {until:w=>E(2)(w).s.x>=930},walk(X(1060))];
const P2_UP=[{r:1,until:w=>w.P.y<300&&w.P.ground},walk(X(1380))];
const calm=w=>{ const e=E(4)(w), ph=e.tm%(e.onT+e.offT); return ph>e.onT+0.25&&ph<e.onT+0.35; };
const gust=w=>{ const e=E(4)(w); return e.active&&e.level>0.9; };
// extra 3: hop each umbrella as it comes, then cross the flood on the stones as each lamp comes on
const hopCrowd=(w,inp)=>{
  inp.right=w.P.x<1180;
  if(w._jt>0){ w._jt-=1/120; inp.jump=w._jt>0; return; }
  if(!w.P.ground) return;
  for(const p of E(0)(w).people){ if(!p.s.on) continue; const dx=p.s.x-(w.P.x+9); if(dx>-4&&dx<60){ inp.press=true; inp.jump=true; w._jt=0.6; inp.right=true; } }
};
const P3_CROWD=[walk(X(410)),...jumpR(0.6),{fn:hopCrowd,until:w=>E(0)(w).n>=4&&E(0)(w).people.every(p=>!p.s.on||p.s.x<w.P.x-40)}];
const justLit=k=>w=>{ const e=w.ents[k]; const r=e.lit&&e._prev===false; e._prev=e.lit; return r; };
const P3_STONES=[walk(X(1480)),{until:justLit(1)},walk(X(1580)),{until:justLit(2)},...jumpR(0.5),walk(X(1700)),{until:justLit(3)},...jumpR(0.5),walk(X(3000))];

const cases={
1:[
  ['the box stops a walker',        'timeout',[walk(X(3000))],{maxT:4}],
  ['jump the box, walk on',         'dead', [walk(X(240)),...jumpR(0.6),walk(X(3000))]],
  ['walk into the splash',          'dead', [...P1_PRE,walk(X(3000))]],
  ['clear the splash, walk under the gutter','dead',[...P1_PRE,...P1_WAVE,walk(X(3000))]],
  ['solution',                      'clear',[...P1_PRE,...P1_WAVE,...P1_GUTTER]],
],
2:[
  ['naive walk',                    'dead', [walk(X(3000))]],
  ['walk over the tiles',           'dead', [...P2_CROW,walk(X(3000))]],
  ['the wall is too high without the futon','timeout',[...P2_CROW,...P2_TILE,...P2_RIDE,{until:w=>true},walk(X(1060)),...jumpR(0.6),{r:1,t:1},walk(X(3000))],{maxT:30}],
  ['jump in the gust',              'dead', [...P2_CROW,...P2_TILE,...P2_RIDE,...P2_UP,{until:gust},...jumpR(0.6),walk(X(3000))]],
  ['solution',                      'clear',[...P2_CROW,...P2_TILE,...P2_RIDE,...P2_UP,{until:calm},...jumpR(0.6),walk(X(3000))]],
],
3:[
  ['naive walk',                    'dead', [walk(X(3000))]],
  ['stand still in the crowd',      'dead', [walk(X(410)),...jumpR(0.6),walk(X(600)),wait(8)]],
  ['hop the crowd, walk into the dark','dead',[...P3_CROWD,walk(X(3000))]],
  ['solution',                      'clear',[...P3_CROWD,...P3_STONES],{maxT:60}],
],
};
const fromCheckpoint={1:[...P1_WAVE,...P1_GUTTER],2:[walk(X(1060)),...P2_UP,{until:calm},...jumpR(0.6),walk(X(3000))],3:P3_STONES};

let fail=0;
for(const k in cases){
  for(const [name,want,script,o] of cases[k]){
    const r=run(k-1,script,o);
    const ok=r.res===want;
    if(!ok) fail++;
    console.log(`${ok?'ok  ':'FAIL'} extra ${k} ${name}: ${r.res}${r.cause?' ('+r.cause+' @'+r.x+','+r.y+' t'+r.t+')':''}${r.res==='timeout'?' @'+r.x+','+r.y+' step'+r.step:''}`);
  }
  // from the checkpoint too
  const d=PREQUEL[k-1];
  if(d.checkpoint){
    const sp={x:d.checkpoint.x,y:d.checkpoint.y===undefined?globalThis.NEKO_ENGINE.G:d.checkpoint.y};
    const script=fromCheckpoint[k];
    const r=run(k-1,script,{spawn:sp});
    if(r.res!=='clear') fail++;
    console.log(`${r.res==='clear'?'ok  ':'FAIL'} extra ${k} from the checkpoint: ${r.res}${r.cause?' ('+r.cause+' @'+r.x+')':''}`);
  }
}
// story checks: the kitten jumps lower than Nine, no stage text uses 、 or 。, and it ends on the first prologue
const txt=[...PREQUEL_PROLOGUE,...PREQUEL.flatMap(d=>[d.name,...d.story]),...PREQUEL_EPILOGUE.flatMap(([,l])=>l)];
const punct=txt.filter(t=>/[、。]/.test(t));
if(punct.length){ fail++; console.log('FAIL punctuation in',punct); } else console.log('ok   no 、 or 。 in the extra story');
if(!PREQUEL.every(d=>d.jump<CFG.jump)){ fail++; console.log('FAIL the kitten should jump lower than Nine'); } else console.log('ok   the kitten jumps lower');
const last=PREQUEL_EPILOGUE[PREQUEL_EPILOGUE.length-1][1];
if(last!==PROLOGUE){ fail++; console.log('FAIL the extra should end on the first prologue'); } else console.log('ok   ends on the first prologue');
if(!PREQUEL[PREQUEL.length-1].final||PREQUEL.slice(0,-1).some(d=>d.final)){ fail++; console.log('FAIL only the last extra stage is final'); } else console.log('ok   only the last extra stage is final');
console.log(fail?`${fail} failed`:'all extra-stage cases pass');
process.exit(fail?1:0);
