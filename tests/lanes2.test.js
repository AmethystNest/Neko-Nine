// Stage 2 (the rainy alley) in two lanes: the pot follows your lane, the truck fills the alley.
const {check,X,XL,GR,walk,jumpR,wait,World,G}=require('./lanesim.js');
const {LANES2}=globalThis.NEKO_STORY;
const truck=w=>w.ents[2];
const OPEN=[walk(X(215)),wait(0.7),walk(X(335)),...jumpR(0.6),walk(X(600)),wait(0.05),walk(X(645))];
const RIDE=[{until:w=>truck(w).st==='move'&&truck(w).x<w.P.x+150},{j:1,p:1,t:0.5},{until:GR},{until:w=>truck(w).st==='stop'}];
// dodge the pot by stepping into the other lane as it falls
const POTDODGE=[walk(X(214)),{r:1,ln:1,t:0.05},walk(X(335)),...jumpR(0.6),walk(X(600)),wait(0.05),walk(X(645))];
const END=[walk(X(725)),...jumpR(0.6),{ln:1,t:0.05},{l:1,until:XL(905)},wait(0.3)];
const ENDB=[{ln:1,t:0.05},walk(X(725)),...jumpR(0.6),{l:1,until:XL(905)},wait(0.3)];
const CP={spawn:{x:590,y:G}};
let bad=check(LANES2,[
  ['walk straight in front',     'dead', [walk(X(2000))]],
  ['walk straight in the back',  'dead', [{ln:1,t:0.05},walk(X(2000))]],
  ['change lanes before the pot','dead', [walk(X(150)),{r:1,ln:1,t:0.05},walk(X(2000))]],
  ['stop for the pot, walk on',  'dead', [walk(X(215)),wait(0.7),walk(X(335)),...jumpR(0.6),walk(X(2000))]],
  ['let the truck push you',     'dead', [...OPEN,wait(3)]],
  ['step aside from the truck',  'dead', [...OPEN,{ln:1,t:0.05},wait(3)]],
  ['step down onto the plate',   'dead', [...OPEN,...RIDE,walk(X(2000))]],
  ['into the back lane hole',    'dead', [...OPEN,...RIDE,{ln:1,t:0.05},walk(X(2000))]],
  ['door is not in front',       'timeout',[...OPEN,...RIDE,walk(X(725)),...jumpR(0.6),{l:1,until:XL(905)},wait(2)]],
  ['solution',                   'clear',[...OPEN,...RIDE,...END]],
  ['solution, from the back of the roof','clear',[...OPEN,...RIDE,...ENDB]],
  ['dodge the pot sideways',     'clear',[...POTDODGE,...RIDE,...END]],
  ['from the checkpoint',        'clear',[walk(X(645)),...RIDE,...END],CP],
]);
// a new world after a death: the pot, the truck and the plate are back in place
{
  const a=new World(LANES2), inp={left:false,right:true,jump:false,press:false,lane:0};
  for(let i=0;i<120*6&&!a.P.dead;i++){ a.step(1/120,inp); a.events.length=0; }
  const n=new World(LANES2);
  const ok=a.P.dead&&n.ents[1].st==='idle'&&n.ents[1].lane===1&&n.ents[2].st==='idle'&&n.ents[3].s.on!==false;
  if(!ok) bad++; console.log((ok?'ok   ':'FAIL ')+'new world after a death');
}
if(bad){ console.log(bad+' FAILED'); process.exit(1); } else console.log('ALL PASS');
