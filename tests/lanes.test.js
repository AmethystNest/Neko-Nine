// Another Side, stage 1 (the paper hallway): the paper things work, a careless run fails, and the stage
// can be cleared, from the start and from the checkpoint.
require('../js/engine.js');
require('../js/stages.js');
const {World,G}=globalThis.NEKO_ENGINE;
const {LANES1}=globalThis.NEKO_STORY;

// a policy sets the input each frame; it may change lanes by returning {ln}
function run(policy,opts={}){
  const w=new World(LANES1,opts.spawn?{spawn:opts.spawn}:undefined);
  const inp={left:false,right:false,jump:false,press:false,lane:0};
  const dt=process.env.DT?1/+process.env.DT:1/120;
  const mem={};
  let T=0;
  while(T<40){
    inp.left=inp.right=inp.jump=false; inp.press=false; inp.lane=0;
    policy(w,inp,mem);
    w.step(dt,inp); w.events.length=0; T+=dt;
    const c=w.ents[2]; if(c.st==='go'&&c.rl===w.P.lane) mem.gap=Math.min(mem.gap===undefined?1e9:mem.gap,w.P.x-c.x);
    if(w.P.dead) return {res:'dead',cause:w.P.cause,x:+w.P.x.toFixed(1),lane:w.P.lane};
    if(w.cleared) return {res:'clear',t:+T.toFixed(2),closest:Math.round(mem.gap)};
  }
  return {res:'timeout',x:+w.P.x.toFixed(1),lane:w.P.lane};
}
const E=w=>({pop1:w.ents[0],pageA:w.ents[1],cut:w.ents[2],pop2:w.ents[3],pageB:w.ents[4],pop3:w.ents[5]});
const other=w=>w.P.lane?-1:1;
// step onto a page only when it lies in your lane and has just turned (or turn to its lane)
function onPage(w,inp,m,page,x0){
  const P=w.P;
  if(P.x<x0-12){ inp.right=true; return; }
  if(P.x>page.x+page.w){ inp.right=true; return; }
  if(P.x>=page.x){ inp.right=true; return; }        // on it: keep going (a turn carries you along)
  const ready=page.st==='idle'&&page.side===P.lane&&page.tm<page.period-page.flip-0.85;
  if(ready) inp.right=true;
}
// stand up a card in your lane, then step to the other lane once it is up
function dodge(w,inp,m,card,key){
  const P=w.P;
  if(card.st!=='idle'&&card.up===P.lane&&P.x<card.x+card.w&&!m[key]){ inp.lane=other(w); m[key]=1; }
}
const SOLVE=(w,inp,m)=>{
  const P=w.P, e=E(w);
  if(P.x<240&&P.lane===0){ inp.lane=1; inp.right=true; return; }           // the first card is in front
  if(P.x<900){ onPage(w,inp,m,e.pageA,700); return; }
  if(P.x<1490){ dodge(w,inp,m,e.pop2,'d2'); inp.right=true; return; }
  if(P.x<1680){
    if(P.x<1500&&e.pageB.side!==P.lane&&e.pageB.st==='idle'&&!m.sw){ inp.lane=other(w); m.sw=1; }
    if(e.pageB.side===P.lane||P.x>=1500) inp.right=true; return;
  }
  if(P.x<1905){ dodge(w,inp,m,e.pop3,'d3'); inp.right=true; return; }
  if(P.lane===0&&!m.door){ inp.lane=1; m.door=1; }
  inp.right=true;
};
const cases=[
  ['run straight in front',        'timeout',(w,inp)=>{ inp.right=true; }],
  ['walk into the gap',            'fall',(w,inp,m)=>{ const P=w.P, pg=w.ents[1]; if(P.x<240&&P.lane===0) inp.lane=1; if(P.x<640||m.go){ inp.right=true; return; } if(pg.st==='idle'&&pg.side!==P.lane&&pg.tm<0.2){ m.go=1; inp.right=true; } }],
  ['stop for the scissors',        'dead',(w,inp,m)=>{ if(w.P.x<1100) SOLVE(w,inp,m); }],
  ['the card in your lane',        'timeout',(w,inp,m)=>{ if(w.P.x<1100) SOLVE(w,inp,m); else inp.right=true; }],
  ['solution',                     'clear',SOLVE],
  ['from the checkpoint',          'clear',SOLVE,{spawn:{x:960,y:G}}],
];
let bad=0;
for(const [name,want,pol,opts] of cases){
  const r=run(pol,opts);
  const ok=r.res===want||(want==='fall'&&r.cause==='fall')||(want==='dead'&&r.res==='dead')||(want==='timeout'&&r.res==='dead');
  if(!ok) bad++;
  console.log((ok?'ok  ':'BAD ')+name.padEnd(32)+JSON.stringify(r));
}
// the page carries you: stand on it and you end up in the other lane
{
  const w=new World(LANES1,{spawn:{x:780,y:G}}); const inp={left:false,right:false,jump:false,press:false,lane:0};
  const page=w.ents[1]; let lane0=w.P.lane, moved=false;
  for(let i=0;i<120*4;i++){ w.step(1/120,inp); w.events.length=0; if(w.P.lane!==lane0) moved=true; if(w.P.dead) break; }
  const ok=moved&&!w.P.dead; if(!ok) bad++;
  console.log((ok?'ok  ':'BAD ')+'the page carries you'.padEnd(32)+JSON.stringify({moved,dead:w.P.dead,lane:w.P.lane}));
}
console.log(bad?bad+' FAILED':'ALL PASS');
process.exit(bad?1:0);
