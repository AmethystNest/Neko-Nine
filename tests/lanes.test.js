// Stage 1 in two lanes (preview, ?lanes): the first-time traps kill, and the stage can be cleared.
require('../js/engine.js');
require('../js/stages.js');
const {World,G}=globalThis.NEKO_ENGINE;
const {LANES1}=globalThis.NEKO_STORY;

// script steps: {r,l,j,p,ln,until|t}; ln changes lane once at the start of the step (+1 back, -1 front)
function run(script,opts={}){
  const w=new World(LANES1,opts.spawn?{spawn:opts.spawn}:undefined);
  const inp={left:false,right:false,jump:false,press:false,lane:0};
  const dt=process.env.DT?1/+process.env.DT:1/120;
  let si=0,st=0,T=0;
  while(T<40){
    const c=script[Math.min(si,script.length-1)];
    inp.left=!!c.l; inp.right=!!c.r; inp.jump=!!c.j;
    if(c.p&&st===0) inp.press=true;
    if(c.ln&&st===0) inp.lane=c.ln;
    w.step(dt,inp); w.events.length=0;
    st+=dt; T+=dt;
    if(w.P.dead) return {res:'dead',cause:w.P.cause,x:+w.P.x.toFixed(1),lane:w.P.lane,step:si};
    if(w.cleared) return {res:'clear',t:+T.toFixed(2)};
    const done=c.until?c.until(w):(st>=(c.t||0));
    if(done&&si<script.length-1){ si++; st=0; }
  }
  return {res:'timeout',x:+w.P.x.toFixed(1),lane:w.P.lane,step:si};
}
const X=v=>w=>w.P.x>=v, GR=w=>w.P.ground;
const walk=u=>({r:1,until:u}), jumpR=t=>[{r:1,j:1,p:1,t},{r:1,until:GR}];
const near=d=>w=>{ const r=w.ents[3]; return r.on&&Math.abs(r.x-w.P.x)<d; };
const BACK=[{ln:1,t:0.05},walk(X(330)),...jumpR(0.5),walk(X(560))];
const PIT=[walk(X(690)),{r:1,j:1,p:1,t:0.15},{r:1,j:1,ln:-1,t:0.3},{r:1,until:GR}];
const DODGE=[{r:1,until:near(80)},{r:1,ln:1,t:0.05},walk(X(2000))];
// from the back lane: step to the front as it comes, slip past it, then back to the door's lane
const DODGE2=[{r:1,until:near(80)},{r:1,ln:-1,t:0.05},{r:1,until:w=>w.P.x>w.ents[3].x+30},{r:1,ln:1,t:0.05},walk(X(2000))];
// from the front lane the plank is in the back: step onto it in mid-air
const PITF=[walk(X(690)),{r:1,j:1,p:1,t:0.15},{r:1,j:1,ln:1,t:0.3},{r:1,until:GR}];
// a step into the plank's lane close to the edge is too quick for it: the plank stays and holds you
const EDGE=[walk(X(600)),{r:1,ln:1,t:0.05},walk(X(1040))];
const CP={spawn:{x:560,y:G}};

const cases=[
  ['walk straight in front', 'dead', [walk(X(2000))]],
  ['back lane, then on',     'dead', [...BACK,walk(X(2000))]],
  ['jump the gap',           'dead', [...BACK,walk(X(690)),...jumpR(0.6),walk(X(2000))]],
  ['change lanes, then jump','dead', [...BACK,walk(X(600)),{r:1,ln:-1,t:0.4},walk(X(690)),...jumpR(0.6),walk(X(2000))]],
  ['run into the robot',     'dead', [...BACK,...PIT,walk(X(2000))]],
  ['door is not in front',   'timeout',[...BACK,...PIT,{r:1,until:near(70)},...jumpR(0.5),walk(X(1500)),{t:1}]],
  ['solution',               'clear',[...BACK,...PIT,...DODGE]],
  ['jump the trapdoor',      'clear',[walk(X(270)),...jumpR(0.5),...PITF,...DODGE2]],
  ['onto the plank at the edge','clear',[walk(X(270)),...jumpR(0.5),...EDGE,...DODGE2]],
  ['plank side, then wait',  'dead', [walk(X(270)),...jumpR(0.5),walk(X(500)),{ln:1,t:0.6},walk(X(1040))]],
  ['jump the robot',         'clear',[...BACK,...PIT,{r:1,until:near(70)},...jumpR(0.5),{r:1,ln:1,t:0.05},walk(X(2000))]],
  ['from the checkpoint',    'clear',[...PITF,...DODGE2],CP],
  ['checkpoint, plank side', 'clear',[...EDGE,...DODGE2],CP],
];
let bad=0;
for(const [name,want,script,opts] of cases){
  const r=run(script,opts);
  const ok=r.res===want;
  if(!ok) bad++;
  console.log((ok?'ok   ':'FAIL ')+name+' -> '+JSON.stringify(r));
}
// a box in the way: you can't step into a lane where something solid stands
{
  const w=new World(LANES1); w.P.x=370; w.probe();
  const ok=!w.switchLane(1)&&w.P.lane===0;
  if(!ok) bad++; console.log((ok?'ok   ':'FAIL ')+'blocked lane change');
}
// after a death the game builds a new world: the trapdoor, the plank and the robot are back in place
{
  const a=new World(LANES1), inp={left:false,right:true,jump:false,press:false,lane:0};
  for(let i=0;i<120*6&&!a.P.dead;i++){ a.step(1/120,inp); a.events.length=0; }
  const fired=a.P.dead&&a.ents[0].s.on===false;
  const b=new World(LANES1,{spawn:{x:520,y:G}}); b.switchLane(1);
  inp.right=false; for(let i=0;i<120;i++){ b.step(1/120,inp); b.events.length=0; }
  const moved=b.ents[2].gl===1;
  const n=new World(LANES1), np=n.ents[2], nt=n.ents[0], nr=n.ents[3];
  const ok=fired&&moved&&np.gl===0&&nt.s.on!==false&&nt.s.w===nt.w&&nt.s.x===nt.x&&!nr.on&&nr.x===nr.x0&&nr.rl===0;
  if(!ok) bad++; console.log((ok?'ok   ':'FAIL ')+'new world after a death: traps back in place '+JSON.stringify({fired,moved}));
}
console.log(bad?bad+' FAILED':'ALL PASS');
process.exit(bad?1:0);
