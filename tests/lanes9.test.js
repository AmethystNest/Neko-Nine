// Stage 9 (the dark) in two lanes: a plank swinging in each lane over the wide pit; the shadow changes lanes where you did.
const {check,X,XL,GR,walk,jumpR,wait,World,G}=require('./lanesim.js');
const {LANES9}=globalThis.NEKO_STORY;
const PF=w=>w.ents[2].s, PB=w=>w.ents[3].s;
const side=d=>({ln:d,t:0.05});
const TOPIT=[walk(X(405)),...jumpR(0.6),walk(X(690)),...jumpR(0.6),walk(X(985))];
const ONFRONT=[{until:w=>PF(w).x<1045&&w.ents[2].tm%2.4<1.2},{r:1,j:1,p:1,t:0.3},{r:1,until:GR},{l:1,r:1,until:w=>w.P.x>=PF(w).x+60},{fn:(w,inp)=>{ inp.right=w.P.x<PF(w).x+70; inp.left=w.P.x>PF(w).x+80; },until:w=>PF(w).x>1100}];
const ACROSS=[side(1),{fn:(w,inp)=>{ inp.right=w.P.x<PB(w).x+80; inp.left=w.P.x>PB(w).x+90; },until:w=>PB(w).x>1232},{r:1,j:1,p:1,t:0.6},{r:1,until:GR}];
const REST=[wait(0.45),walk(X(1885)),...jumpR(0.6),walk(X(2040)),...jumpR(0.6),walk(X(2640)),side(1),walk(X(2660)),wait(0.3)];
const CP={spawn:{x:1510,y:G}};
let bad=check(LANES9,[
  ['walk straight in',              'dead', [walk(X(4000))]],
  ['stop to look around',           'dead', [walk(X(300)),wait(2.5),walk(X(4000))]],
  ['jump the pit from the edge',    'dead', [...TOPIT,...jumpR(0.6),walk(X(4000))]],
  ['ride the front plank and jump', 'dead', [...TOPIT,...ONFRONT,{r:1,j:1,p:1,t:0.6},{r:1,until:GR},walk(X(4000))]],
  ['ride the front plank and stay', 'dead', [...TOPIT,...ONFRONT,wait(3)]],
  ['step across to the back plank', 'clear',[...TOPIT,...ONFRONT,...ACROSS,...REST]],
  ['walk on after landing',         'dead', [...TOPIT,...ONFRONT,...ACROSS,walk(X(4000))]],
  ['the door is not in front',      'dead',[{until:GR},wait(0.45),walk(X(1885)),...jumpR(0.6),walk(X(2040)),...jumpR(0.6),walk(X(2660)),wait(3)],CP],
  ['the trapdoor in front',        'dead', [{until:GR},wait(0.45),walk(X(1885)),...jumpR(0.6),walk(X(4000))],CP],
  ['from the checkpoint',           'clear',[{until:GR},...REST],CP],
]);
if(bad){ console.log(bad+' FAILED'); process.exit(1); } else console.log('ALL PASS');
