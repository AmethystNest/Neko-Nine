// Stage 7 (the last train) in two lanes: two walkways side by side; when the front one turns round, so does the back one.
const {check,X,XL,GR,walk,jumpR,wait,World,G}=require('./lanesim.js');
const {LANES7}=globalThis.NEKO_STORY;
const CR=w=>w.ents[1], FR=w=>w.ents[3], BK=w=>w.ents[4];
const side=d=>({ln:d,t:0.05});
const hop=[{r:1,j:1,p:1,t:0.02},{r:1,until:GR}];
const CROSS=[walk(X(270)),...jumpR(0.6),walk(X(555)),{until:w=>CR(w).tm>2.2},walk(X(602)),{l:1,until:XL(560)},{until:w=>CR(w).st==='done'}];
const PIT=[walk(X(990)),...hop];
const CP={spawn:{x:900,y:G}};
let bad=check(LANES7,[
  ['round the machine in the back, straight on','dead',[side(1),walk(X(2000))]],
  ['cross when the gates lift',     'dead', [walk(X(270)),...jumpR(0.6),walk(X(555)),{until:w=>CR(w).tm>2.2},walk(X(2000))]],
  ['full jump over the pit',        'dead', [...CROSS,walk(X(975)),...jumpR(0.6),walk(X(2000))]],
  ['ride the front walkway',        'dead', [...CROSS,...PIT,walk(X(2000))]],
  ['full jump off the walkway',     'dead', [...CROSS,...PIT,walk(X(1300)),...jumpR(0.6),walk(X(2000))]],
  ['walk up the back walkway',      'dead', [...CROSS,...PIT,side(1),walk(X(2000))]],
  ['hop along the front walkway',   'clear',[...CROSS,...PIT,walk(X(1300)),...hop,walk(X(2000)),{l:1,until:XL(1520)}]],
  ['step across when it turns',     'clear',[...CROSS,...PIT,walk(X(1292)),{until:w=>FR(w).reversed},side(1),walk(X(1460)),side(-1),walk(X(1520)),wait(0.3)]],
  ['the door is not in the back',   'timeout',[...CROSS,...PIT,walk(X(1292)),{until:w=>FR(w).reversed},side(1),walk(X(1520)),wait(2)]],
  ['from the checkpoint',           'clear',[...PIT,walk(X(1292)),{until:w=>FR(w).reversed},side(1),walk(X(1460)),side(-1),walk(X(1520)),wait(0.3)],CP],
]);
if(bad){ console.log(bad+' FAILED'); process.exit(1); } else console.log('ALL PASS');
