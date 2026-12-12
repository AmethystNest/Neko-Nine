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
const CP={spawn:{x:560,y:G}};

const cases=[
  ['walk straight in front', 'dead', [walk(X(2000))]],
  ['back lane, then on',     'dead', [...BACK,walk(X(2000))]],
  ['jump the gap',           'dead', [...BACK,walk(X(690)),...jumpR(0.6),walk(X(2000))]],
  ['change lanes, then jump','dead', [...BACK,walk(X(600)),{r:1,ln:-1,t:0.4},walk(X(690)),...jumpR(0.6),walk(X(2000))]],
  ['run into the robot',     'dead', [...BACK,...PIT,walk(X(2000))]],
  ['door is not in front',   'timeout',[...BACK,...PIT,{r:1,until:near(70)},...jumpR(0.5),walk(X(1500)),{t:1}]],
  ['solution',               'clear',[...BACK,...PIT,...DODGE]],
  ['jump the trapdoor',      'clear',[walk(X(270)),...jumpR(0.5),walk(X(560)),{ln:1,t:0.05},...PIT,...DODGE]],
  ['jump the robot',         'clear',[...BACK,...PIT,{r:1,until:near(70)},...jumpR(0.5),{r:1,ln:1,t:0.05},walk(X(2000))]],
  ['from the checkpoint',    'clear',[{ln:1,t:0.05},...PIT,...DODGE],CP],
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
console.log(bad?bad+' FAILED':'ALL PASS');
process.exit(bad?1:0);
