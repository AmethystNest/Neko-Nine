// Stage 4 (the sewer) in two lanes: things come up in your lane, two jets by the exit take turns.
const {check,X,XL,GR,walk,jumpR,wait,World,G}=require('./lanesim.js');
const {LANES4}=globalThis.NEKO_STORY;
const ph=w=>w.flags.jetT===undefined?-1:(w.t-w.flags.jetT)%2.0;
const START=[walk(X(268)),...jumpR(0.6),walk(X(560)),wait(1.2),walk(X(596)),{r:1,j:1,p:1,until:X(660)},{j:1,until:GR}];
// down off the stone, up to the jets (this sets them off: the front one goes first)
const TOJETS=[walk(X(745)),{until:w=>w.P.ground}];
const PASS_WAIT=[{until:w=>ph(w)>0.97&&ph(w)<1.05},walk(X(890)),{ln:1,t:0.05},{l:1,until:XL(905)},wait(0.3)];
const PASS_SIDE=[{until:w=>ph(w)>0.12},{ln:1,t:0.05},walk(X(895)),{l:1,until:XL(905)},wait(0.3)];
const CP={spawn:{x:555,y:G}};
let bad=check(LANES4,[
  ['walk straight in front',     'dead', [walk(X(2000))]],
  ['walk straight in the back',  'dead', [{ln:1,t:0.05},walk(X(2000))]],
  ['jump the first jet, walk on','dead', [walk(X(268)),...jumpR(0.6),walk(X(2000))]],
  ['change lanes under the stone','dead',[walk(X(268)),...jumpR(0.6),walk(X(560)),{ln:1,t:0.05},walk(X(2000))]],
  ['walk on into the jet',       'dead', [...START,walk(X(2000))]],
  ['jump the jet from the stone','dead', [...START,walk(X(718)),...jumpR(0.7),walk(X(2000))]],
  ['step across as it fires',    'dead', [...START,...TOJETS,{until:w=>ph(w)>0.98},{ln:1,t:0.05},walk(X(2000))]],
  ['wait for your jet to drop',  'clear',[...START,...TOJETS,...PASS_WAIT]],
  ['step across to the one down','clear',[...START,...TOJETS,...PASS_SIDE]],
  ['door is not in front',       'timeout',[...START,...TOJETS,{until:w=>ph(w)>0.97&&ph(w)<1.05},walk(X(890)),{l:1,until:XL(905)},wait(2)]],
  ['from the checkpoint',        'clear',[walk(X(570)),wait(1.2),walk(X(596)),{r:1,j:1,p:1,until:X(660)},{j:1,until:GR},...TOJETS,...PASS_SIDE],CP],
  // the back lane has open water past the first jet: jump it in the back and you land in the water
  ['jump the first jet in the back','dead',[{ln:1,t:0.05},walk(X(268)),...jumpR(0.6),walk(X(2000))]],
  ['jump it in the back, land in front','clear',[{ln:1,t:0.05},walk(X(268)),{r:1,j:1,p:1,t:0.3},{r:1,j:1,ln:-1,t:0.3},{r:1,until:GR},walk(X(570)),wait(1.2),walk(X(596)),{r:1,j:1,p:1,until:X(660)},{j:1,until:GR},...TOJETS,...PASS_SIDE]],
]);
if(bad){ console.log(bad+' FAILED'); process.exit(1); } else console.log('ALL PASS');
