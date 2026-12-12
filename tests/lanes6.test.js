// Stage 6 (the rainy rooftops) in two lanes: each gust blows down the lane you are in when it starts.
const {check,X,XL,GR,walk,jumpR,wait,World,G}=require('./lanesim.js');
const {LANES6}=globalThis.NEKO_STORY;
const WI=w=>w.ents[2], C1=w=>w.ents[3];
const side=d=>({ln:d,t:0.05});
const TO_ROOF=[walk(X(152)),{r:1,t:0.45},wait(0.85),walk(X(348)),{r:1,j:1,p:1,t:0.12},{r:1,until:GR},walk(X(515)),{r:1,j:1,p:1,t:0.15},{r:1,until:X(603)},{until:GR},wait(0.1),walk(X(625)),{until:w=>WI(w).blowing(w)}];
const CALM=w=>!WI(w).blowing(w);
const IN=[walk(X(890)),side(1),{l:1,until:XL(915)},wait(0.3)];
const CP={spawn:{x:612,y:400}};
let bad=check(LANES6,[
  ['walk straight in',              'dead', [walk(X(2000))]],
  ['step on the glass',             'dead', [walk(X(152)),{r:1,t:0.45},wait(0.85),walk(X(348)),{r:1,j:1,p:1,t:0.12},{r:1,until:GR},walk(X(2000))]],
  ['jump into the wind',            'dead', [...TO_ROOF,{t:0.2},...jumpR(0.6),walk(X(2000))]],
  ['jump as the wind drops',        'dead', [...TO_ROOF,{until:CALM},...jumpR(0.6),walk(X(2000))]],
  ['wait out the wind, then jump',  'clear',[...TO_ROOF,{until:CALM},wait(0.45),...jumpR(0.6),...IN]],
  ['step out of the gust, jump at once','dead',[...TO_ROOF,{t:0.1},side(1),...jumpR(0.6),walk(X(2000))]],
  ['step out of the gust, let the crow by, jump','clear',[...TO_ROOF,{t:0.1},side(1),{until:w=>C1(w).st==='fly'&&C1(w).x<w.P.x-40},...jumpR(0.6),walk(X(890)),{l:1,until:XL(915)},wait(0.3)]],
  ['linger after landing',          'dead', [...TO_ROOF,{until:CALM},wait(0.45),...jumpR(0.6),wait(1.5)]],
  ['the door is not in front',      'dead',[...TO_ROOF,{until:CALM},wait(0.45),...jumpR(0.6),walk(X(890)),{l:1,until:XL(915)},wait(2)]],
  ['from the checkpoint',           'clear',[{until:w=>WI(w).blowing(w)},{t:0.1},side(1),{until:w=>C1(w).st==='fly'&&C1(w).x<w.P.x-40},...jumpR(0.6),walk(X(890)),{l:1,until:XL(915)},wait(0.3)],CP],
]);
if(bad){ console.log(bad+' FAILED'); process.exit(1); } else console.log('ALL PASS');
