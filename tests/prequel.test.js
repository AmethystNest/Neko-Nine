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

// extra 2: the crow, the tiles and the wind
const P2_CROW=[walk(X(352)),{until:w=>E(0)(w).st==='fly'&&E(0)(w).x<w.P.x-40},...jumpR(0.6)];
const P2_TILE=[walk(X(560)),...jumpR(0.6)];
const calm=w=>{ const e=E(2)(w), ph=e.tm%(e.onT+e.offT); return ph>e.onT+0.25&&ph<e.onT+0.35; };
// extra 3: hop each umbrella as it comes
const hopCrowd=(w,inp)=>{
  inp.right=w.P.x<1180;
  if(w._jt>0){ w._jt-=1/120; inp.jump=w._jt>0; return; }
  if(!w.P.ground) return;
  for(const p of E(0)(w).people){ if(!p.s.on) continue; const dx=p.s.x-(w.P.x+9); if(dx>-4&&dx<60){ inp.press=true; inp.jump=true; w._jt=0.6; inp.right=true; } }
};
const pourOff=k=>w=>E(k)(w).st==='rest'&&E(k)(w).tm<0.15;

const cases={
1:[
  ['the box stops a walker',        'timeout',[walk(X(2000))],{maxT:4}],
  ['jump the box, walk on',         'dead', [walk(X(240)),...jumpR(0.6),walk(X(2000))]],
  ['stop on the soggy box',         'dead', [walk(X(240)),...jumpR(0.6),walk(X(560)),wait(2)]],
  ['hop the ditch, walk under the gutter','dead',[walk(X(240)),...jumpR(0.6),walk(X(500)),...jumpR(0.6),walk(X(2000))]],
  ['hop off the box at the crack, wait for the gutter','clear',[walk(X(240)),...jumpR(0.6),walk(X(545)),...jumpR(0.4),walk(X(800)),{until:pourOff(2)},walk(X(2000))]],
  ['jump the ditch, wait for the gutter','clear',[walk(X(240)),...jumpR(0.6),walk(X(500)),...jumpR(0.6),walk(X(800)),{until:pourOff(2)},walk(X(2000))]],
],
2:[
  ['naive walk',                    'dead', [walk(X(2000))]],
  ['jump at the caw',               'dead', [walk(X(352)),...jumpR(0.6),walk(X(2000))]],
  ['walk over the tiles',           'dead', [...P2_CROW,walk(X(2000))]],
  ['jump into the wind',            'dead', [...P2_CROW,...P2_TILE,walk(X(765)),{until:w=>E(2)(w).active&&E(2)(w).level>0.9},...jumpR(0.7),walk(X(2000))]],
  ['solution',                      'clear',[...P2_CROW,...P2_TILE,walk(X(765)),{until:calm},...jumpR(0.7),walk(X(2000))]],
],
3:[
  ['naive walk',                    'dead', [walk(X(2000))]],
  ['stand still in the crowd',      'dead', [walk(X(410)),...jumpR(0.6),walk(X(600)),wait(8)]],
  ['hop the crowd, walk under the gutter','dead',[walk(X(410)),...jumpR(0.6),{fn:hopCrowd,until:w=>E(0)(w).n>=4&&E(0)(w).people.every(p=>!p.s.on||p.s.x<w.P.x-40)},walk(X(2000))]],
  ['solution',                      'clear',[walk(X(410)),...jumpR(0.6),{fn:hopCrowd,until:w=>E(0)(w).n>=4&&E(0)(w).people.every(p=>!p.s.on||p.s.x<w.P.x-40)},
      walk(X(1240)),{until:pourOff(1)},walk(X(2000))]],
],
};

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
    const tail=cases[k].filter(c=>c[1]==='clear').slice(-1)[0];
    const script={1:[walk(X(800)),{until:pourOff(2)},walk(X(2000))],2:[walk(X(765)),{until:calm},...jumpR(0.7),walk(X(2000))],
      3:[{fn:hopCrowd,until:w=>E(0)(w).n>=4&&E(0)(w).people.every(p=>!p.s.on||p.s.x<w.P.x-40)},walk(X(1240)),{until:pourOff(1)},walk(X(2000))]}[k];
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
