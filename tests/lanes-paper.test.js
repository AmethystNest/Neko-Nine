// Another Side, stages 2 to 10 (the paper gimmicks): each stage can be cleared, from the start and from
// its checkpoint, by a recorded run (0.1 s per letter: r right, R jump, s change lanes, w wait); running
// straight on does not clear it; and each new paper thing does what it should.
require('../js/engine.js');
require('../js/stages.js');
const {World,G}=globalThis.NEKO_ENGINE;
const {LANES}=globalThis.NEKO_STORY;
const DT=process.env.DT?1/+process.env.DT:1/120;
const ACT={r:[1,0,0,0],w:[0,0,0,0],l:[-1,0,0,0],R:[1,1,1,0],H:[1,0,1,0],W:[0,1,1,0],h:[0,0,1,0],s:[1,0,0,1],S:[0,0,0,1],T:[1,1,1,1]};
const RUNS={
  2:['rrrrrrrrrrrrrsrrrrrrRrrrrrrrrrrrrrrrsrrrrrsrrrrrrrrrrrrrrrrrrrrrsrrrrsrr','srrrrrrrrrrsrrrrrsrrsrrrrrrrrrrrrrrrrrrsrrrrsr'],
  3:['rrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrrrrrrsrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr','rrrrrrrrrrsrRRrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrr'],
  4:['rrrrrrrrrrrrrrrrRrrrrrrrrrRrrrrrrrrrsrrrrrrrrsrrRrrrrrrsrRrrrrrrrrrrrrrrsrrrrrrrrrrr','rrrrrrrsrrrrrrrwWRRrrrrrrTRRrrrrrrrrrrrrrrrrrsrrrrrrrrrsrr'],
  5:['rrrrrrrrrrrrrrrrrrrrrrrrrrrsrrrrrrsrrrrrTrrrrrrsrrrrrrrrrrsrrrrrrrrrrrsrrrrWrrrrrrrrrrrrr','rrrrrrsrrsrrrrrrrrrrrrrrsrrrrrrrrrrrsrrrrRrrrrrrrrrrrr'],
  6:['rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrsrwwwrRRRRrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrsr','rsrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrsr'],
  7:['rrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrsr','rsrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrr'],
  8:['rrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrsrrrrrrrrrrrrrrrsrrr','rrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrrsr'],
  9:['rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrRrrrrrrrrrrrsrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrrrrrr','rrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr'],
  10:['rrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrRRTlrrrrrsrrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrrr','rrrrrrrrrrrrrrrrrsRrrrrrrsrrrrrrrrrrrrrrrrrrrrsrrrrrrrrrrrrrrrr'],
};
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
const check=(name,ok,info)=>{ if(!ok) bad++; console.log((ok?'ok  ':'BAD ')+name.padEnd(40)+(info||'')); };
for(const n in RUNS){
  const def=LANES[n-1], [a,b]=RUNS[n];
  let r=play(def,a); check('stage '+n+': recorded run',r==='clear',r);
  r=play(def,b,{x:def.checkpoint.x,y:G}); check('stage '+n+': from the checkpoint',r==='clear',r);
  r=play(def,'r'.repeat(400)); check('stage '+n+': running straight on fails',r!=='clear',r);
}
// the gimmicks one by one
const blank=()=>({left:false,right:false,jump:false,press:false,lane:0});
function world(n,x,lane){ const w=new World(LANES[n-1],{spawn:{x,y:G}}); if(lane) w.switchLane(2); return w; }
{ // a plane takes your lane, follows you across a little late, and hurts only in its lane
  const w=world(2,240); const pl=w.ents[0]; w.step(DT,blank());
  const l0=pl.lane; w.switchLane(2); let t=0; while(pl.lane===l0&&t<2){ w.step(DT,blank()); t+=DT; }
  check('plane follows you to the other lane',pl.st==='fly'&&pl.lane===w.P.lane&&t>0.4&&t<0.6,'after '+t.toFixed(2)+' s');
}
{ // a stamp stops ahead of a running cat and comes down; stepping aside once it stops is safe
  const w=world(3,120); const st=w.ents[0], inp=blank(); inp.right=true; let aimX=null, catX=null, t=0;
  while(t<4&&!w.P.dead){ w.step(DT,inp); t+=DT; if(st.st==='aim'&&aimX===null){ aimX=st.x; catX=w.P.x; } }
  check('stamp aims ahead of a running cat',aimX!==null&&aimX>catX+40,'aim '+Math.round(aimX)+' cat '+Math.round(catX));
  check('running straight under it is stamped',w.P.dead&&w.P.cause==='stamp',w.P.cause);
  const w2=world(3,120); const s2=w2.ents[0]; let t2=0, sw=false;
  while(t2<3&&!w2.P.dead){ const i=blank(); i.right=w2.P.x<640; if(s2.st==='aim'&&!sw){ i.lane=2; sw=true; } w2.step(DT,i); t2+=DT; }
  check('stepping aside once it stops is safe',!w2.P.dead&&sw,w2.P.dead?w2.P.cause:'');
}
{ // a boat soaks through and sinks if you stand on it, and comes back later
  const w=world(4,520); const bt=w.ents[0]; let t=0, sank=false, back=false;
  w.P.x=bt.s.x+bt.s.w/2; w.P.y=bt.s.y; w.probe(); 
  while(t<6){ w.step(DT,blank()); t+=DT; if(bt.st==='gone') sank=true; if(sank&&bt.st==='float') back=true; if(w.P.dead) break; }
  check('a boat sinks under a cat who stays on it',sank&&w.P.dead,'');
  const w2=world(4,300); const b2=w2.ents[0]; b2.wet=b2.soak+1; let t2=0, sank2=false, back2=false;
  while(t2<6){ w2.step(DT,blank()); t2+=DT; if(b2.st==='gone') sank2=true; if(sank2&&b2.st==='float'&&b2.s.on!==false) back2=true; }
  check('it floats up again',sank2&&back2,'');
}
{ // an eraser rubs out the floor behind it as it comes
  const w=world(5,430); const er=w.ents[0], f=er.F[0]; const before=f.w; let t=0;
  while(t<2){ w.step(DT,blank()); t+=DT; }
  check('the eraser rubs out the floor behind it',er.st==='go'&&f.w<before-200&&f.x+f.w<=er.x+er.w/2,'floor '+Math.round(before)+' -> '+Math.round(f.w));
}
{ // the train is a paper plane in style train, and it hurts
  const t=LANES[6].ents(globalThis.NEKO_ENGINE.F)[0];
  check('stage 7 has a paper train',t.style==='train','');
}
console.log(bad?bad+' FAILED':'ALL PASS');
process.exit(bad?1:0);
