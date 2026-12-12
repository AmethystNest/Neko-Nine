// Stage 5 (the white lab) in two lanes: two walls slide down the lanes one after the other.
const {check,X,XL,GR,walk,jumpR,wait,World,G}=require('./lanesim.js');
const {LANES5}=globalThis.NEKO_STORY;
const L=w=>w.ents[0], A=w=>w.ents[4], B=w=>w.ents[5], SH=w=>w.ents[6];
const LASER=[walk(X(150)),wait(0.05),{until:w=>L(w).st==='cycle'&&!L(w).on&&L(w).tm%1.34>0.72&&L(w).tm%1.34<0.8},walk(X(300)),...jumpR(0.6),{until:GR}];
const TOWALLS=[{until:w=>A(w).st==='fly'}];
const side=d=>({ln:d,t:0.05});
const DODGE=[{until:w=>A(w).x<w.P.x+150},side(1),{until:w=>A(w).x<w.P.x-60},side(-1),{until:w=>B(w).st==='fly'&&B(w).x<w.P.x-60}];
const SHUT=[walk(X(740)),{until:w=>SH(w).st==='done'},walk(X(890)),side(1),{l:1,until:XL(905)},wait(0.3)];
const CP={spawn:{x:505,y:G}};
let bad=check(LANES5,[
  ['walk straight in front',     'dead', [walk(X(2000))]],
  ['ride the lift',              'dead', [walk(X(150)),wait(0.05),{until:w=>L(w).st==='cycle'&&!L(w).on&&L(w).tm%1.34>0.72&&L(w).tm%1.34<0.8},walk(X(380)),wait(1.5)]],
  ['the lift in the back',       'dead', [side(1),walk(X(150)),wait(0.05),{until:w=>L(w).st==='cycle'&&!L(w).on&&L(w).tm%1.34>0.72&&L(w).tm%1.34<0.8},walk(X(380)),wait(1.5)]],
  ['jump the wall',              'dead', [...LASER,...TOWALLS,{until:w=>A(w).x<w.P.x+120},...jumpR(0.6),wait(2)]],
  ['step across and stay',       'dead', [...LASER,...TOWALLS,{until:w=>A(w).x<w.P.x+150},side(1),wait(3)]],
  ['under the shutter',          'dead', [...LASER,...TOWALLS,...DODGE,walk(X(2000))]],
  ['door is not in front',       'timeout',[...LASER,...TOWALLS,...DODGE,walk(X(740)),{until:w=>SH(w).st==='done'},walk(X(890)),{l:1,until:XL(905)},wait(2)]],
  ['solution',                   'clear',[...LASER,...TOWALLS,...DODGE,...SHUT]],
  ['solution, all the way in the back','clear',[side(1),...LASER,...TOWALLS,{until:w=>A(w).x<w.P.x+150},side(-1),{until:w=>A(w).x<w.P.x-60},side(1),{until:w=>B(w).st==='fly'&&B(w).x<w.P.x-60},walk(X(740)),{until:w=>SH(w).st==='done'},walk(X(920)),{l:1,until:XL(905)},wait(0.3)]],
  ['from the checkpoint',        'clear',[...TOWALLS,...DODGE,...SHUT],CP],
]);
if(bad){ console.log(bad+' FAILED'); process.exit(1); } else console.log('ALL PASS');
