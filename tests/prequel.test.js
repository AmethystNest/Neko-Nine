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

const XG=v=>w=>w.P.x>=v&&w.P.ground;
const hop=h=>[{r:1,j:1,p:1,t:h},{r:1,until:GR}];
const pourOff=k=>w=>E(k)(w).st==='rest'&&E(k)(w).tm<0.15;
const landed=k=>w=>['landed','broken'].includes(E(k)(w).st);

// extra 1: a box, a flowerpot, a soggy crate, a car's splash, two swinging lanterns, runoff, a gutter,
// a crate floating in the flooded ditch, a manhole, a splash from behind, one more gutter
const waveNear=k=>w=>{const e=E(k)(w); return e.st==='fly'&&Math.abs(e.x-w.P.x)<95;};
const P1_A=[walk(X(140)),...jumpR(0.6),{until:landed(1)},walk(X(530)),...jumpR(0.6)];
const P1_B=[walk(X(800)),{until:waveNear(3)},...hop(0.05)];
const P1_C=[walk(X(1150)),{until:pourOff(7)},walk(X(1360)),...hop(0.1),walk(X(1490)),...jumpR(0.6)];
const P1_D=[walk(X(1700)),...jumpR(0.6),walk(X(1905)),{r:1,until:w=>{const e=E(10)(w); return e.st==='fly'&&w.P.x-e.x<70;}},...hop(0.15)];
const P1_Z=[walk(X(2360)),{until:pourOff(11)},walk(X(3000))];

// extra 2: the crow, loose tiles, the board on the washing line, the futon, an umbrella across the gusts,
// thunder that aims ahead of you, a skylight, a balcony's flowerpot
const M=E(2);
const P2_CROW=[walk(X(352)),{until:w=>E(0)(w).st==='fly'&&E(0)(w).x<w.P.x-40},...jumpR(0.6)];
const P2_TILE=[walk(X(560)),...jumpR(0.6)];
const P2_RIDE=[walk(X(765)),{until:w=>{const p=M(w).tm%M(w).period; return p>M(w).period-0.12;}},{r:1,until:w=>w.P.ground&&w.P.ref===M(w).s&&w.P.x>=M(w).s.x+30},{until:w=>M(w).s.x>=938},walk(X(1060))];
const P2_UP=[{r:1,until:w=>w.P.y<300&&w.P.ground}];
const windPh=w=>{ const e=E(5)(w); return e.tm%(e.onT+e.offT); };
const calm=w=>{ const e=E(5)(w), ph=windPh(w); return ph>e.onT+0.05&&ph<e.onT+0.15; };
const gust=w=>{ const ph=windPh(w); return ph>0.02&&ph<0.1; };
const P2_GLIDE=[walk(X(1405)),{until:calm},walk(X(1430)),...jumpR(0.6),{r:1,until:GR}];
const P2_DODGE=[walk(X(2065)),{r:1,t:0.5},{until:w=>E(6)(w).st==='done'},walk(X(2280)),...jumpR(0.6)];
const P2_SKY=[walk(X(2440)),...jumpR(0.6),{until:landed(8)},walk(X(3200))];

// extra 3: the umbrella crowd, a shop's shutter, a bicycle with no light, the level crossing, the flooded road
const hopCrowd=(w,inp)=>{
  inp.right=w.P.x<1180;
  if(w._jt>0){ w._jt-=1/120; inp.jump=w._jt>0; return; }
  if(!w.P.ground) return;
  for(const p of E(0)(w).people){ if(!p.s.on) continue; const dx=p.s.x-(w.P.x+9); if(dx>-4&&dx<60){ inp.press=true; inp.jump=true; w._jt=0.6; inp.right=true; } }
};
const P3_CROWD=[walk(X(410)),...jumpR(0.6),{fn:hopCrowd,until:w=>E(0)(w).n>=4&&E(0)(w).people.every(p=>!p.s.on||p.s.x<w.P.x-40)}];
const P3_SHUT=[walk(X(1290)),{until:w=>E(1)(w).st==='done'}];
const P3_BIKE=[walk(X(1450)),{until:w=>E(2)(w).st==='fly'&&E(2)(w).x<w.P.x+90},...jumpR(0.4)];
const P3_CROSS=[walk(X(1625)),{until:w=>E(3)(w).st==='done'}];
const justLit=k=>w=>{ const e=w.ents[k]; const r=e.lit&&e._prev===false; e._prev=e.lit; return r; };
const P3_STONES=[walk(X(2180)),{until:justLit(4)},walk(X(2300)),{until:justLit(5)},...jumpR(0.1),walk(X(2490)),{until:justLit(6)},...jumpR(0.1),walk(X(2665)),...jumpR(0.3),walk(X(3200))];

const cases={
1:[
  ['the box stops a walker',        'timeout',[walk(X(3000))],{maxT:4}],
  ['jump the box, walk under the pot','dead',[walk(X(140)),...jumpR(0.6),walk(X(3000))]],
  ['stand on the soggy crate',      'dead', [walk(X(140)),...jumpR(0.6),{until:landed(1)},walk(X(600)),wait(2)]],
  ['walk into the splash',          'dead', [...P1_A,walk(X(3000))]],
  ['jump high between the lanterns','dead', [...P1_A,...P1_B,walk(X(1040)),...jumpR(0.6),walk(X(1130)),...jumpR(0.6),walk(X(3000))]],
  ['walk under the gutter',         'dead', [...P1_A,...P1_B,walk(X(3000))]],
  ['jump the flooded ditch without the crate','dead',[...P1_A,...P1_B,...P1_C.slice(0,2),walk(X(1360)),...jumpR(0.6),walk(X(3000))]],
  ['walk onto the manhole',         'dead', [...P1_A,...P1_B,...P1_C,walk(X(3000))]],
  ['ignore the splash from behind', 'dead', [...P1_A,...P1_B,...P1_C,walk(X(1700)),...jumpR(0.6),walk(X(3000))]],
  ['walk under the last gutter',    'dead', [...P1_A,...P1_B,...P1_C,...P1_D,walk(X(3000))]],
  ['solution',                      'clear',[...P1_A,...P1_B,...P1_C,...P1_D,...P1_Z]],
],
2:[
  ['naive walk',                    'dead', [walk(X(3000))]],
  ['jump the wide gap without the umbrella','dead',[...P2_CROW,...P2_TILE,...P2_RIDE,...P2_UP,walk(X(1380)),...jumpR(0.6),walk(X(3000))],{maxT:60}],
  ['float off in a gust',           'dead', [...P2_CROW,...P2_TILE,...P2_RIDE,...P2_UP,walk(X(1405)),{until:gust},walk(X(1430)),...jumpR(0.6),walk(X(3000))],{maxT:60}],
  ['keep walking into the thunder', 'dead', [...P2_CROW,...P2_TILE,...P2_RIDE,...P2_UP,...P2_GLIDE,walk(X(3000))],{maxT:60}],
  ['walk over the skylight',        'dead', [...P2_CROW,...P2_TILE,...P2_RIDE,...P2_UP,...P2_GLIDE,...P2_DODGE,walk(X(3000))],{maxT:60}],
  ['walk on under the balcony',     'dead', [...P2_CROW,...P2_TILE,...P2_RIDE,...P2_UP,...P2_GLIDE,...P2_DODGE,walk(X(2430)),...jumpR(0.6),walk(X(3000))],{maxT:60}],
  ['solution',                      'clear',[...P2_CROW,...P2_TILE,...P2_RIDE,...P2_UP,...P2_GLIDE,...P2_DODGE,...P2_SKY],{maxT:60}],
],
3:[
  ['naive walk',                    'dead', [walk(X(3000))]],
  ['stand still in the crowd',      'dead', [walk(X(410)),...jumpR(0.6),walk(X(600)),wait(8)]],
  ['hurry under the shutter',       'dead', [...P3_CROWD,walk(X(3200))],{maxT:60}],
  ['ignore the bicycle',            'dead', [...P3_CROWD,...P3_SHUT,walk(X(3200))],{maxT:60}],
  ['cross with the bell ringing',   'dead', [...P3_CROWD,...P3_SHUT,...P3_BIKE,walk(X(3200))],{maxT:60}],
  ['walk into the dark water',      'dead', [...P3_CROWD,...P3_SHUT,...P3_BIKE,...P3_CROSS,walk(X(3200))],{maxT:60}],
  ['solution',                      'clear',[...P3_CROWD,...P3_SHUT,...P3_BIKE,...P3_CROSS,...P3_STONES],{maxT:60}],
],
};
const fromCheckpoint={1:[...P1_D,...P1_Z],2:[walk(X(1060)),...P2_UP,...P2_GLIDE,...P2_DODGE,...P2_SKY],3:P3_STONES};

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
    const r=run(k-1,script,{spawn:sp,maxT:60});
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
