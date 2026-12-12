// Stage 3 (the rusty factory) in two lanes: the presses in front, a belt in the back.
const {check,X,XL,GR,walk,jumpR,wait,World,G}=require('./lanesim.js');
const {LANES3}=globalThis.NEKO_STORY;
const E=i=>w=>w.ents[i];
// the front way, as in the usual stage
const PRESS=[walk(X(300)),wait(2.2),walk(X(390)),wait(0.4),{fn:(w,inp,st)=>{inp.right=(st%0.3)<0.08;},until:w=>w.ents[1].st!=='idle'},wait(0.1),
  {until:w=>w.ents[2].st==='fly'&&w.ents[2].x>w.P.x-140},{j:1,p:1,t:0.5},{until:GR},wait(1.2)];
const DROP=[walk(X(585)),...jumpR(0.6)];
const RIVET=[walk(X(812)),...jumpR(0.6),{l:1,until:XL(921)},wait(0.2)];
// the back way: onto the back lane before the presses, then hop along the belt
const HOP=[...jumpR(0.6)];
const BELT=[walk(X(230)),{r:1,ln:1,t:0.05},walk(X(240)),...HOP,...HOP,...HOP,walk(X(640))];
const RIVETB=[walk(X(812)),...jumpR(0.6),{ln:-1,t:0.05},{l:1,until:XL(921)},wait(0.2)];
const CP={spawn:{x:560,y:G}};
let bad=check(LANES3,[
  ['walk straight in front',     'dead', [walk(X(2000))]],
  ['wait for the first press',   'dead', [walk(X(300)),wait(2.2),walk(X(2000))]],
  ['into the back, walk on',     'dead', [walk(X(230)),{r:1,ln:1,t:0.05},walk(X(2000))]],
  ['into the back, jump on the belt and walk','dead',[walk(X(230)),{r:1,ln:1,t:0.05},walk(X(240)),...HOP,walk(X(2000))]],
  ['step into the back at the presses','dead',[walk(X(300)),wait(2.2),walk(X(390)),{ln:1,t:0.05},walk(X(2000))]],
  ['the bolt from the left',     'dead', [walk(X(300)),wait(2.2),walk(X(390)),wait(0.4),{fn:(w,inp,st)=>{inp.right=(st%0.3)<0.08;},until:w=>w.ents[1].st!=='idle'},wait(3)]],
  ['the rivet gun',              'dead', [...PRESS,...DROP,walk(X(2000))]],
  ['solution in front',          'clear',[...PRESS,...DROP,...RIVET]],
  // step aside onto the belt as the bolt comes, and back before it carries you to the gap
  ['dodge the bolt sideways',    'clear',[walk(X(300)),wait(2.2),walk(X(390)),wait(0.4),{fn:(w,inp,st)=>{inp.right=(st%0.3)<0.08;},until:w=>w.ents[1].st!=='idle'},wait(0.1),
                                          {until:w=>w.ents[2].st==='fly'&&w.ents[2].x>w.P.x-200},{ln:1,t:0.05},{until:w=>w.ents[2].x>w.P.x+60},{ln:-1,t:0.05},wait(1.2),...DROP,...RIVET]],
  ['dodge sideways, stay on the belt','dead',[walk(X(300)),wait(2.2),walk(X(390)),wait(0.4),{fn:(w,inp,st)=>{inp.right=(st%0.3)<0.08;},until:w=>w.ents[1].st!=='idle'},wait(0.1),
                                          {until:w=>w.ents[2].st==='fly'&&w.ents[2].x>w.P.x-200},{ln:1,t:0.05},wait(2)]],
  ['the back way, hopping the belt','clear',[...BELT,...RIVETB]],
  ['the rivet in the back lane', 'dead', [{ln:1,t:0.05},walk(X(2000))],{spawn:{x:700,y:G}}],
  ['from the checkpoint',        'clear',[...DROP,...RIVET],CP],
]);
if(bad){ console.log(bad+' FAILED'); process.exit(1); } else console.log('ALL PASS');
