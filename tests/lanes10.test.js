// Stage 10 (the way home) in two lanes: only the gap in the lane you jump from moves to where you land.
const {check,X,XL,GR,walk,jumpR,wait,World,G}=require('./lanesim.js');
const {LANES10}=globalThis.NEKO_STORY;
const side=d=>({ln:d,t:0.05});
const S10_START=[walk(X(455)),...jumpR(0.6),walk(X(670)),{r:1,j:1,p:1,t:0.14},{l:1,j:1,until:GR},wait(0.2),
  {r:1,until:w=>w.P.x>=w.ents[1].px-70},wait(0.3),{r:1,until:w=>w.P.x>=w.ents[1].px-14},...jumpR(0.6),{until:GR}];
const TRAP=[walk(X(455)),...jumpR(0.6),walk(X(690))];
const SWITCH=[{r:1,j:1,p:1,until:X(725)},{r:1,j:1,ln:1,t:0.3},{r:1,until:GR}];
const S10_CALM=w=>{ const ph=w.ents[4].tm%2.8; return ph>1.6&&ph<1.7; };
const MID=[walk(X(1455)),{until:S10_CALM},{r:1,j:1,p:1,t:0.18},{r:1,until:X(1600)},{until:GR},{until:w=>['landed','broken','done'].includes(w.ents[6].st)},walk(X(1880)),...jumpR(0.6)];
const LAMPS=[walk(X(1440))];
const CP={spawn:{x:1430,y:G}};
let bad=check(LANES10,[
  ['stage1 habit jump',             'dead', [walk(X(285)),...jumpR(0.6),walk(X(4000))]],
  ['jump the gap',                  'dead', [...TRAP,...jumpR(0.6),walk(X(4000))]],
  ['step across, then jump',        'dead', [...TRAP,side(1),...jumpR(0.6),walk(X(4000))]],
  ['change lanes in the air',       'clear',[...TRAP,...SWITCH,...LAMPS,...MID,walk(X(4000))]],
  ['change lanes too early',        'dead', [...TRAP,{r:1,j:1,p:1,until:X(700)},{r:1,j:1,ln:1,t:0.3},{r:1,until:GR},walk(X(4000))]],
  ['the old way, door at the back', 'clear',[...S10_START,...LAMPS,...MID,walk(X(3000)),side(1),walk(X(4000))]],
  ['the door is not in front',      'dead', [...S10_START,...LAMPS,...MID,walk(X(3100)),wait(4)]],
  ['jump under the lamps',          'dead', [...TRAP,...SWITCH,walk(X(1180)),{until:w=>Math.abs(w.ents[2].ang)<0.05},{j:1,p:1,t:0.5},{until:GR},wait(1)]],
  ['long jump onto the pot',        'dead', [walk(X(1455)),{until:S10_CALM},...jumpR(0.6),walk(X(4000))],CP],
  ['long jump onto the pot, back lane','dead',[side(1),walk(X(1455)),{until:S10_CALM},...jumpR(0.6),walk(X(4000))],CP],
  ['jump into the wind',            'dead', [walk(X(1455)),{until:w=>w.ents[4].tm%2.8<0.1},{r:1,j:1,p:1,t:0.18},{r:1,until:GR},walk(X(4000))],CP],
  ['stop in the dark',              'dead', [...MID,walk(X(2300)),wait(3)],CP],
  ['from the checkpoint',           'clear',[...MID,side(1),walk(X(4000))],CP],
]);
if(bad){ console.log(bad+' FAILED'); process.exit(1); } else console.log('ALL PASS');
