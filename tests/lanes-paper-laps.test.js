// Another Side, the dawn lap and the night before (the paper gimmicks): each stage can be cleared, from
// the start and from its checkpoint, by a recorded run (0.1 s per letter: r right, R jump, s change lanes,
// w wait); running straight on does not clear it; each stage is built from paper things only; and what
// the lap carries over (the last stage's dusk and memories, the kitten's rain and shelters) is still there.
require('../js/engine.js');
require('../js/stages.js');
const {World,G}=globalThis.NEKO_ENGINE;
const {LANES_DAWN,LANES_EXTRA}=globalThis.NEKO_STORY;
const DT=process.env.DT?1/+process.env.DT:1/120;
const ACT={r:[1,0,0,0],w:[0,0,0,0],l:[-1,0,0,0],R:[1,1,1,0],H:[1,0,1,0],W:[0,1,1,0],h:[0,0,1,0],s:[1,0,0,1],S:[0,0,0,1],T:[1,1,1,1]};
const RUNS=[
  ['dawn 1',LANES_DAWN[0],'rrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrsrrrrrrrrrrrrrrrrs','srrrrrrrrrsrrrrrrrsrrrrrrrrrrrrrrrrr'],
  ['dawn 2',LANES_DAWN[1],'rrrrrrrrrrrrrrsrrrslrsrrrrrrrrrrrrrrrrrrrrrrsrrrrrrRrrrrrrrrrrrrsrrrrrrrrrrrr','srrrrrrrrrrrrrrrrsrrrrrRrrrrrrrrrrrrsrrrrrrrrrrrr'],
  ['dawn 3',LANES_DAWN[2],'rrrrrrrrrrsrrrrrrrrrrrrrrrrrsrrrrrrrwWrrsrrrsrrrrrrrrrrrrsrrrrrrrrrrsrrrrrrrrrrrrr','rrrrrrrrrrsrrrrrrrrsrrrrrrrrrrrrr'],
  ['dawn 4',LANES_DAWN[3],'rrrrrrrrrrrrrrrrRRRrrrrrrrrrrrrrrrrrrsrrrrrrsrrrRrrrrrrsRrrrrrrrrrrrrrrrsrrrrrrrrrsr','rrrrrrrrsrrrrrrRRRrrrrrrTrRrrrrrrrrrrrrrrrrsrrrrrrrrrrrr'],
  ['dawn 5',LANES_DAWN[4],'rrrrrrrrrrrrrrrrrrrrrrrrrrrsrrrrrrsrrrrRsssrrrrrrrrrrrrrrrrrrrrrrrrsrrrrrRRRrrrrrrrrrrrrrr','rrrrrrrrrrrrrrrrrrrsrrRrrrrrrrrrrrrrr'],
  ['dawn 6',LANES_DAWN[5],'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrsrrssrrlwwrwlSwwrRRTRrrsrrsrrrRsRrrrssrlWrrrrrrsrrrRrrrrrrsrrrrrr','rrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrsr'],
  ['dawn 7',LANES_DAWN[6],'rrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrsrrrrrrrrrrrrrrrsrrrrrrrrsr','rsrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrr'],
  ['dawn 8',LANES_DAWN[7],'rrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrsrrrrrrrrrrrsrrrrrrrrrrrrrrsrrrrrrrrrrsrrrrrrrrrrrrrrrsrrr','rrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrrrsr'],
  ['dawn 9',LANES_DAWN[8],'rrrrrrrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrwlwRRRRrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrsr','rrrrrrsrrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrr'],
  ['dawn 10',LANES_DAWN[9],'rrrrrrrrrrrsrrrrsrrrrrrrrrrrrrrrsrrrrrrrrrrrrrsrwrrRrrrrrrrrrrrrrrsrrRRRrrrrrsrrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrs','rrrrrrrrrrrrrrsrrRrrrrrrsrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrs'],
  ['extra 1',LANES_EXTRA[0],'rrrrrrrrrrsrrrrrrrrRrrrrrwWrlrrrrrrrrrrrrrrrrrsrrrrrrrRRRrrrrrRrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrr','rrrrrrrrrrrrrrsrrrrrrRRrrrrrTRrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrr'],
  ['extra 2',LANES_EXTRA[1],'rrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrsrrrr','rrrrrrrrrsrrrrsrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr'],
  ['extra 3',LANES_EXTRA[2],'rrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrRRrrrrrwlrrrRrrrrrrrrrrrrrrrrrrsrr','rrrrrrrrrrrrrsrrrrrrrrrrrrrRrrrrrTrrrrlTRRrrrrrrrrrrrrrrrrrrsrr'],
];
function play(def,path,spawn){
  const w=new World(def,spawn?{spawn}:undefined);
  // each letter holds for 0.1 s of game time, whatever the step (DT=144 runs it at 144 Hz steps)
  let T=0;
  for(let c=0;c<path.length;c++){
    const [d,pr,hold,ln]=ACT[path[c]], inp={left:d<0,right:d>0,jump:!!hold,press:!!pr,lane:ln?2:0};
    while(T<(c+1)*0.1-1e-9){ w.step(DT,inp); T+=DT; inp.press=false; inp.lane=0; w.events.length=0; if(w.P.dead||w.cleared) break; }
    if(w.P.dead||w.cleared) break;
  }
  return w.cleared?'clear':w.P.dead?'dead '+w.P.cause+' at '+Math.round(w.P.x):'stopped at '+Math.round(w.P.x);
}
let bad=0;
const check=(name,ok,info)=>{ if(!ok) bad++; console.log((ok?'ok  ':'BAD ')+name.padEnd(44)+(info||'')); };
const PAPER=new Set(['paperplane','popup','flippage','stamp','boat','eraser','scissors','light']);
for(const [name,def,a,b] of RUNS){
  let r=play(def,a); check(name+': recorded run',r==='clear',r);
  r=play(def,b,{x:def.checkpoint.x,y:G}); check(name+': from the checkpoint',r==='clear',r);
  r=play(def,'r'.repeat(400)); check(name+': running straight on fails',r!=='clear',r);
  const kinds=new World(def).ents.map(e=>e.kind), odd=kinds.filter(k=>!PAPER.has(k));
  check(name+': paper things only',def.lanes===true&&!odd.length,odd.join(','));
}
{ // what the laps carry over
  const D10=LANES_DAWN[9];
  check('dawn 10 keeps the dusk and the memories',!!D10.dusk&&!!D10.memories&&D10.final===true,'');
  const kit=LANES_EXTRA.every(d=>d.kitten&&d.rain&&d.jump===600);
  check('the night before keeps the kitten and the rain',kit,'');
  check('the night before keeps its shelter and owner goals',LANES_EXTRA[0].goalStyle==='shelter'&&LANES_EXTRA[2].goalStyle==='owner'&&LANES_EXTRA[2].final===true,'');
}
{ // dawn 5: the two erasers take turns, the back lane first, so one lane is always there to run on
  const ers=new World(LANES_DAWN[4]).ents.filter(e=>e.kind==='eraser');
  check('dawn 5: erasers take turns, back lane first',ers.length===2&&ers[0].lane===1&&ers[1].lane===0&&ers[0].wake<ers[1].wake,'');
}
console.log(bad?bad+' FAILED':'ALL PASS');
process.exit(bad?1:0);
