// The night before (extra stages) in two lanes (preview, ?lanes): the kitten's lower jump, the obvious
// way dies, a way that reads the stage clears.
const {check,X,XL,GR,walk,jumpR,wait,G}=require('./lanesim.js');
const S=globalThis.NEKO_STORY;
const only=process.argv[2]?+process.argv[2]:0;
let bad=0;
const stage=(n,cases)=>{ if(only&&only!==n) return; console.log('-- extra '+n); bad+=check(S.LANES_EXTRA[n-1],cases); };
const E=k=>w=>w.ents[k];
const hop=h=>[{r:1,j:1,p:1,t:h},{r:1,until:GR}];
const landed=k=>w=>['landed','broken'].includes(E(k)(w).st);
const DOOR=x=>({fn:(w,i)=>{ i.right=w.P.x<x-6; i.left=w.P.x>x+6; },until:w=>w.cleared});
const toBack={fn:(w,i)=>{ if(w.P.lane===0) i.lane=1; },t:0.05};

// 1: the alley
const waveNear=k=>w=>{const e=E(k)(w); return e.st==='fly'&&Math.abs(e.x-w.P.x)<95;};
const pourOff=k=>w=>E(k)(w).st==='rest'&&E(k)(w).tm<0.15;
const A1=[walk(X(140)),...jumpR(0.6),{until:landed(1)},walk(X(530)),...jumpR(0.6)];
const B1=[walk(X(800)),{until:waveNear(3)},...hop(0.05)];
const C1=[walk(X(1150)),toBack,{until:pourOff(12)},walk(X(1360)),...hop(0.1),walk(X(1490)),...jumpR(0.6)];
const D1=[walk(X(1700)),...jumpR(0.6),walk(X(1905)),{r:1,until:w=>{const e=E(10)(w); return e.st==='fly'&&w.P.x-e.x<90;}},{r:1,ln:2,t:0.05},{r:1,until:w=>E(10)(w).st==='done'||E(10)(w).x>w.P.x+40}];
const Z1=[walk(X(2360)),{until:pourOff(11)},toBack,walk(X(2540)),DOOR(2550)];
stage(1,[
  ['walk under the pot',     'dead', [walk(X(140)),...jumpR(0.6),walk(X(3000))],{by:1}],
  ['wait for the front gutter','dead',[...A1,...B1,walk(X(1150)),{t:3},walk(X(3000))],{by:7}],
  ['hop the splash from behind','dead',[...A1,...B1,...C1,walk(X(1700)),...jumpR(0.6),walk(X(1905)),{r:1,until:w=>{const e=E(10)(w); return e.st==='fly'&&w.P.x-e.x<70;}},...hop(0.15),walk(X(3000))],{by:10}],
  ['solution',               'clear',[...A1,...B1,...C1,...D1,...Z1],{maxT:60}],
  ['shelter is at the back', 'timeout',[...A1,...B1,...C1,...D1,walk(X(2360)),{until:pourOff(11)},{fn:(w,i)=>{ if(w.P.lane===1) i.lane=2; },t:0.05},walk(X(2540)),DOOR(2550)],{maxT:40}],
  ['from the checkpoint',    'clear',[...D1,...Z1],{spawn:{x:1650,y:G}}],
]);

// 2: the roofs
const M2=E(2);
const CROW2=[walk(X(352)),{until:w=>E(0)(w).st==='fly'&&E(0)(w).x<w.P.x-40},...jumpR(0.6)];
const TILE2=[walk(X(560)),...jumpR(0.6)];
const RIDE2=[walk(X(765)),{until:w=>{const p=M2(w).tm%M2(w).period; return p>M2(w).period-0.12;}},{r:1,until:w=>w.P.ground&&w.P.ref===M2(w).s&&w.P.x>=M2(w).s.x+30},{until:w=>M2(w).s.x>=938},walk(X(1060))];
const UP2=[{r:1,until:w=>w.P.y<300&&w.P.ground}];
const windPh=w=>{ const e=E(5)(w); return e.tm%(e.onT+e.offT); };
const calm=w=>{ const e=E(5)(w), ph=windPh(w); return ph>e.onT+0.05&&ph<e.onT+0.15; };
const gust=w=>{ const ph=windPh(w); return ph>0.02&&ph<0.1; };
const GLIDE2=[walk(X(1405)),{until:calm},walk(X(1430)),...jumpR(0.6),{r:1,until:GR}];
const GUSTGLIDE=[walk(X(1405)),{until:gust},walk(X(1430)),{r:1,j:1,p:1,t:0.2},{r:1,ln:2,t:0.05},{r:1,j:1,t:0.35},{r:1,until:GR}];
const DODGE2=[walk(X(2065)),{r:1,t:0.5},{until:w=>E(6)(w).st==='done'},walk(X(2280)),...jumpR(0.6)];
const SKY2=[walk(X(2440)),...jumpR(0.6),{until:landed(8)},walk(X(2760)),toBack,DOOR(2780)];
const P2=[...CROW2,...TILE2,...RIDE2,...UP2];
stage(2,[
  ['float off in a gust',    'dead', [...P2,walk(X(1405)),{until:gust},walk(X(1430)),...jumpR(0.6),walk(X(3000))],{maxT:60}],
  ['float across in the calm','clear',[...P2,...GLIDE2,...DODGE2,...SKY2],{maxT:60}],
  ['step out of the gust',   'clear',[...P2,...GUSTGLIDE,...DODGE2,...SKY2],{maxT:60}],
  ['walk on under the balcony','dead',[...P2,...GLIDE2,...DODGE2,walk(X(2430)),...jumpR(0.6),walk(X(3000))],{maxT:60,by:8}],
  ['from the checkpoint',    'clear',[walk(X(1060)),...UP2,...GLIDE2,...DODGE2,...SKY2],{spawn:{x:1050,y:420},maxT:60}],
]);

// 3: the night street
const CR3=E(0);
const near3=(w,lane)=>CR3(w).people.some(p=>p.s.on&&p.s.lane===lane&&p.s.x<w.P.x+46&&p.s.x+30>w.P.x-10);
const WEAVE3={fn:(w,i)=>{ i.right=w.P.x<900; if(near3(w,w.P.lane)){ i.right=false; if(!near3(w,1-w.P.lane)) i.lane=2; } },
  until:w=>CR3(w).n>=4&&CR3(w).people.every(p=>!p.s.on||p.s.x+30<w.P.x-12)};
const START3=[walk(X(410)),...jumpR(0.6),walk(X(560))];
const SHUT3=[walk(X(1290)),{until:w=>E(1)(w).st==='done'}];
const BIKE3=[walk(X(1450)),{until:w=>E(2)(w).st==='fly'&&E(2)(w).x<w.P.x+90},...jumpR(0.4)];
const CROSS3=[walk(X(1625)),{until:w=>E(3)(w).st==='done'}];
const justLit=k=>w=>{ const e=w.ents[k]; const r=e.lit&&e._prev===false; e._prev=e.lit; return r; };
const STONES3=[walk(X(2180)),{until:justLit(4)},walk(X(2300)),toBack,{until:justLit(5)},...jumpR(0.1),walk(X(2490)),{until:justLit(6)},...jumpR(0.1),walk(X(2665)),...jumpR(0.3),{fn:(w,i)=>{ if(w.P.lane===1) i.lane=2; },t:0.05},DOOR(3000)];
stage(3,[
  ['stand still in the crowd','dead', [...START3,wait(8)]],
  ['weave past the umbrellas','clear',[...START3,WEAVE3,...SHUT3,...BIKE3,...CROSS3,...STONES3],{maxT:60}],
  ['the front lane over the water','dead',[...START3,WEAVE3,...SHUT3,...BIKE3,...CROSS3,walk(X(2180)),{fn:(w,i)=>{ if(w.P.lane===1) i.lane=2; },t:0.05},{until:justLit(4)},walk(X(2300)),{until:justLit(6)},...jumpR(0.1),walk(X(3200))],{maxT:60}],
  ['from the checkpoint',    'clear',STONES3,{spawn:{x:1850,y:G}}],
]);

if(bad){ console.log(bad+' FAILED'); process.exit(1); } else console.log('all ok');
