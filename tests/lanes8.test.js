// Stage 8 (the clock tower) in two lanes: a spring in each lane, the gentle one in the back.
const {check,X,XL,GR,walk,jumpR,wait,World,G}=require('./lanesim.js');
const {LANES8}=globalThis.NEKO_STORY;
const side=d=>({ln:d,t:0.05});
const dodge=(w,inp)=>{
  inp.right=true;
  if(w._jt>0){ w._jt-=1/120; inp.jump=w._jt>0; return; }
  if(!w.P.ground) return;
  for(const e of w.ents){ if(e.kind!=='pendulum') continue;
    const dx=e.bx()-w.P.x; if(e.by()>320 && dx>-10 && dx<130){ inp.press=true; inp.jump=true; w._jt=0.6; } }
};
const PEND=[{fn:dodge,until:X(570)},{until:GR}];
const LEDGE=[{l:1,until:XL(640)},wait(0.3),{until:w=>w.ents[1].ang<-0.3},walk(X(655)),{r:1,j:1,p:1,until:X(840)},{j:1,until:GR}];
const BELL=[walk(X(870)),...jumpR(0.6),{until:GR},wait(0.1),{l:1,until:XL(1360)},{until:w=>w.ents[7].st==='rise'}];
const CP={spawn:{x:648,y:G}};
let bad=check(LANES8,[
  ['walk straight in',              'dead', [walk(X(2000))]],
  ['the front spring',              'dead', [...PEND,{until:w=>w.ents[1].ang<-0.3},walk(X(705)),wait(1)]],
  ['the back spring, into the fake door','dead',[...PEND,side(1),{until:w=>w.ents[1].ang<-0.3},walk(X(705)),{r:1,until:GR},walk(X(2000))]],
  ['run and jump to the ledge, into the fake door','dead',[...PEND,...LEDGE,walk(X(2000))]],
  ['rush under the bell',           'dead', [...PEND,...LEDGE,walk(X(870)),...jumpR(0.6),walk(X(2000))]],
  ['run and jump, wait for the bell','clear',[...PEND,...LEDGE,...BELL,walk(X(1380)),side(1),{l:1,until:XL(1300)},wait(0.3)]],
  ['the back spring, wait for the bell','clear',[...PEND,side(1),{until:w=>w.ents[1].ang<-0.3},walk(X(705)),{r:1,until:GR},walk(X(870)),...jumpR(0.6),{until:GR},wait(0.1),{l:1,until:XL(1360)},{until:w=>w.ents[7].st==='rise'},walk(X(2000)),{l:1,until:XL(1300)},wait(0.3)]],
  ['the door is not in front',      'timeout',[...PEND,...LEDGE,...BELL,walk(X(1380)),{l:1,until:XL(1300)},wait(2)]],
  ['from the checkpoint',           'clear',[side(1),walk(X(705)),{r:1,until:GR},walk(X(870)),...jumpR(0.6),{until:GR},wait(0.1),{l:1,until:XL(1360)},{until:w=>w.ents[7].st==='rise'},walk(X(2000)),{l:1,until:XL(1300)},wait(0.3)],CP],
]);
if(bad){ console.log(bad+' FAILED'); process.exit(1); } else console.log('ALL PASS');
