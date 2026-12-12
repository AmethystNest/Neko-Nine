// The dawn lap in two lanes (preview, ?lanes): the obvious way dies, a way that reads the stage clears.
const {check,X,XL,GR,walk,jumpR,wait,G}=require('./lanesim.js');
const S=globalThis.NEKO_STORY;
const only=process.argv[2]?+process.argv[2]:0;
let bad=0;
const stage=(n,cases)=>{ if(only&&only!==n) return; console.log('-- dawn '+n); bad+=check(S.LANES_DAWN[n-1],cases); };

// 1: the clocks
const c=(w,k)=>w.ents[k];
const passed=k=>w=>c(w,k).st==='done'||(c(w,k).st==='run'&&c(w,k).x<w.P.x-30);
const UNDER=k=>[{until:w=>c(w,k).st==='run'&&c(w,k).ph>0.05&&c(w,k).ph<0.1&&c(w,k).x-w.P.x<230&&c(w,k).x-w.P.x>150},walk(passed(k))];
stage(1,[
  ['walk straight',        'dead',   [walk(X(2000))]],
  ['jump the clock',       'dead',   [walk(w=>c(w,0).st==='run'&&c(w,0).x-w.P.x<120),...jumpR(0.5),walk(X(2000))]],
  // it steps across after you: dodging sideways only works if it is already on top of you
  ['step aside',           'dead',   [walk(X(250)),...UNDER(0),walk(X(560)),{until:w=>c(w,1).st==='run'},walk(w=>c(w,1).x-w.P.x<130),{r:1,ln:1,t:0.05},walk(X(2000))],{by:1}],
  ['under both, front door','timeout',[walk(X(250)),...UNDER(0),walk(X(560)),...UNDER(1),walk(X(905)),{t:1}],{maxT:20}],
  ['under both, then back','clear',  [walk(X(250)),...UNDER(0),walk(X(560)),...UNDER(1),{r:1,ln:1,t:0.05},walk(X(2000))]],
  ['checkpoint',           'clear',  [walk(X(560)),...UNDER(1),{r:1,ln:1,t:0.05},walk(X(2000))],{spawn:{x:520,y:G}}],
]);

// 2: the notifications
const DOOR=x=>({fn:(w,i)=>{ i.right=w.P.x<x-6; i.left=w.P.x>x+6; },until:w=>w.cleared});
const hop=(x0,t,x1)=>[walk(X(x0)),{r:1,j:1,p:1,t},{r:1,until:X(x1)},{until:GR}];
const B0=[...hop(235,0.2,300)];
const B2=[{ln:1,t:0.1},...hop(350,0.15,450)];
const B3=[...hop(470,0.5,590)];
const B5=[{ln:-1,t:0.1},...hop(630,0.45,750)];
const END=[...hop(820,0.55,965),{ln:1,t:0.1},DOOR(975)];
stage(2,[
  ['walk off',              'dead', [walk(X(2000))]],
  ['onto the one beside you','dead', [...B0,...hop(350,0.15,450),walk(X(2000))]],
  ['second one beside you', 'dead', [...B0,...B2,...B3,...hop(630,0.45,750),walk(X(2000))]],
  ['wait on the first',     'dead', [...B0,{t:6.5}]],
  ['across both times',     'clear',[...B0,...B2,...B3,...B5,...END]],
  ['door is at the back',   'timeout',[...B0,...B2,...B3,...B5,...hop(820,0.55,965),DOOR(975)],{maxT:20}],
]);

// 3: the presses, the crate and the bolt
const PRESS=[walk(X(240)),wait(0.45),walk(X(252)),{l:1,until:X(546)},walk(X(590)),...jumpR(0.6),walk(X(790))];
const crate=w=>w.ents[4], bolt=w=>w.ents[5];
const ASIDE=[{until:w=>crate(w).st==='fly'&&crate(w).x-w.P.x<160},{ln:1,t:0.05},{until:w=>crate(w).st==='done'||crate(w).x<w.P.x-60}];
const JUMPB=[{until:w=>bolt(w).st==='fly'&&bolt(w).x-w.P.x<150},{j:1,p:1,t:0.4},{until:GR},{until:w=>bolt(w).st==='done'||bolt(w).x<w.P.x-40}];
stage(3,[
  ['press on at the wrong beat','dead',[walk(X(240)),wait(0.95),walk(X(252)),{l:1,until:X(588)}],{by:1}],
  ['jump the crate',        'dead', [...PRESS,{until:w=>crate(w).st==='fly'&&crate(w).x-w.P.x<130},{j:1,p:1,t:0.6},{until:GR},walk(X(2000))],{by:4}],
  ['step across, then walk','dead', [...PRESS,...ASIDE,walk(X(2000))],{by:5}],
  ['across, then jump the bolt','clear',[...PRESS,...ASIDE,...JUMPB,DOOR(920)]],
  ['the crate comes down the back too','dead',[walk(X(590)),...jumpR(0.6),walk(X(790)),walk(X(2000))],{spawn:{x:560,y:G,lane:1},by:4}],
  ['checkpoint',            'clear',[walk(X(590)),...jumpR(0.6),walk(X(790)),...ASIDE,...JUMPB,DOOR(920)],{spawn:{x:560,y:G}}],
]);

// 4: the lamps. Smart: on the walkway, step across when yours flickers and the other one is lit.
const T4=(w,k)=>w.ents[k];
const TUBES={fn:(w,i)=>{ const P=w.P; i.right=true; i.lane=0;
  if(!P.ground||P.x<480||P.x>=900) return; const mine=T4(w,1+P.lane), other=T4(w,2-P.lane);
  if((!mine.lit||mine.flicker)&&other.lit&&!other.flicker) i.lane=2; },until:X(905)};
const STONE=[{until:w=>T4(w,0).tm%2.8<0.05},walk(X(445)),{until:w=>T4(w,1).lit&&T4(w,1).tm%2<0.1}];
stage(4,[
  ['walk straight across',  'dead', [walk(X(2000))]],
  ['front walkway only',    'dead', [...STONE,walk(X(2000))]],
  ['back walkway only',     'dead', [...STONE,{ln:1,t:0.05},{until:w=>T4(w,2).lit&&T4(w,2).tm%2<0.1},walk(X(2000))]],
  ['take turns',            'clear',[...STONE,TUBES,{until:GR},{fn:(w,i)=>{ if(w.P.lane===0) i.lane=1; },t:0.1},DOOR(905)]],
  ['checkpoint',            'clear',[{until:w=>T4(w,1).lit&&T4(w,1).tm%2<0.1},TUBES,{until:GR},{fn:(w,i)=>{ if(w.P.lane===0) i.lane=1; },t:0.1},DOOR(905)],{spawn:{x:445,y:G}}],
]);

// 5: the lab. The two-lane lab's route, freezing whenever the scan comes through your lane.
const SC=w=>w.ents[0], L5=w=>w.ents[1], A5=w=>w.ents[5], B5w=w=>w.ents[6], SH5=w=>w.ents[7];
const scanned=w=>{ const sc=SC(w); if(sc.lane!==undefined&&sc.lane!==w.P.lane&&sc.phase_==='sweep') return false;
  if(sc.phase_==='warn') return true; if(sc.bx===null) return false; const d=sc.bx-w.P.x; return sc.rev?(d>-40&&d<260):(d<40&&d>-260); };
// hold still whenever the pass is (or is about to be) in your lane; wait on the ground before a jump
const still=steps=>steps.map(c=>Object.assign({},c,{fn:(w,i,st)=>{ if(c.fn) c.fn(w,i,st); if(w.P.ground&&scanned(w)){ i.right=i.left=i.jump=false; i.press=false; } }}));
const side5=d=>({ln:d,t:0.05});
const LASER5=[walk(X(150)),wait(0.05),{until:w=>L5(w).st==='cycle'&&!L5(w).on&&L5(w).tm%1.34>0.72&&L5(w).tm%1.34<0.8&&SC(w).phase_==='rest'},walk(X(300)),{until:w=>SC(w).phase_==='rest'},...jumpR(0.6),{until:GR}];
const DODGE5=[{until:w=>A5(w).st==='fly'},{until:w=>A5(w).x<w.P.x+150},side5(1),{until:w=>A5(w).x<w.P.x-60},side5(-1),{until:w=>B5w(w).st==='fly'&&B5w(w).x<w.P.x-60}];
const SHUT5=[walk(X(740)),{until:w=>SH5(w).st==='done'},walk(X(890)),side5(1),{l:1,until:XL(905)},wait(0.3)];
stage(5,[
  ['the two-lane lab, not stopping','dead',[walk(X(150)),wait(0.05),{until:w=>L5(w).st==='cycle'&&!L5(w).on&&L5(w).tm%1.34>0.72&&L5(w).tm%1.34<0.8},walk(X(300)),...jumpR(0.6),{until:GR},...DODGE5,...SHUT5],{by:0}],
  ['step into the lane being scanned','dead',[walk(X(140)),{until:w=>SC(w).phase_==='sweep'&&SC(w).lane===0&&Math.abs(SC(w).bx-w.P.x)<200},side5(1),{until:w=>SC(w).phase_==='sweep'&&SC(w).lane===1},{until:w=>SC(w).phase_==='sweep'&&SC(w).lane===0&&Math.abs(SC(w).bx-w.P.x)<20},side5(-1),{t:2}],{by:0}],
  ['step out of the lane being scanned','clear',[walk(X(140)),{until:w=>SC(w).phase_==='sweep'&&SC(w).lane===0&&Math.abs(SC(w).bx-w.P.x)<60},side5(1),{until:w=>SC(w).phase_==='rest'},side5(-1),...still([...LASER5.slice(1),...DODGE5,...SHUT5])]],
  ['freeze as the scan comes','clear',still([...LASER5,...DODGE5,...SHUT5])],
]);

// 6: the roof
const GUSTK=k=>w=>{ const t=w.ents[1].tm; return t>=0.1+4.8*k&&t<0.15+4.8*k; };
const GLIDE=[walk(X(150)),{until:GUSTK(2)},walk(X(248)),{r:1,j:1,p:1,t:0.6},{r:1,until:GR}];
const C1=w=>w.ents[4];
const HOP1=[{until:w=>C1(w).st==='fly'&&C1(w).x>w.P.x-110},{j:1,p:1,t:0.08},{until:w=>C1(w).st==='fly'&&C1(w).x>w.P.x+40},{until:GR}];
stage(6,[
  ['run and jump at once', 'dead',  [walk(X(248)),...jumpR(0.6),DOOR(945)],{by:-1}],
  ['change lanes mid-glide','dead', [walk(X(150)),{until:GUSTK(2)},walk(X(248)),{r:1,j:1,p:1,t:0.15,ln:1},{r:1,j:1,t:0.45},{r:1,until:GR}]],
  ['stand when you land',  'dead',  [...GLIDE,wait(3)]],
  ['front door',           'timeout',[...GLIDE,...HOP1,DOOR(945)],{maxT:25}],
  ['hop the crow, then the back','clear',[...GLIDE,...HOP1,{ln:1,t:0.05},DOOR(945)]],
  ['step across from the crow','clear',[...GLIDE,{until:w=>C1(w).st==='fly'&&C1(w).x>w.P.x-110},{ln:1,t:0.05},{until:w=>C1(w).st==='fly'&&C1(w).x>w.P.x+40},DOOR(945)]],
]);

// 7: rush hour
const CR7=w=>w.ents[2], C71=w=>w.ents[3], C72=w=>w.ents[4], FR7=w=>w.ents[6];
const near7=(w,c,lane,ahead)=>c.people.some(p=>p.s.on&&p.s.lane===lane&&(ahead?(p.s.x<w.P.x+40&&p.s.x+26>w.P.x-10):(p.s.x+26>w.P.x-40&&p.s.x<w.P.x+10)));
// weave: whenever someone in your lane is about to reach you, step to the other lane if it is clear
const WEAVE={fn:(w,i)=>{ i.right=false; const c=C71(w); if(near7(w,c,w.P.lane,true)&&!near7(w,c,1-w.P.lane,true)) i.lane=2; },
  until:w=>C71(w).n>=6&&C71(w).people.every(p=>!p.s.on||p.s.x+26<w.P.x-12)};
const TO7=[walk(X(270)),...jumpR(0.6),walk(X(430))];
const CROSS7=[walk(X(555)),{until:w=>CR7(w).tm>2.2},walk(X(602)),{l:1,until:XL(560)},{until:w=>CR7(w).st==='done'}];
// behind you: step across as the first one gets close, and let them all go by
const LETPASS={fn:(w,i)=>{ const c=C72(w); if(c.people.some(p=>p.s.on&&p.s.lane===w.P.lane&&p.s.x+26>w.P.x-60&&p.s.x<w.P.x)) i.lane=2; },
  until:w=>C72(w).n>=4&&C72(w).people.every(p=>!p.s.on||p.s.x>w.P.x+30)};
const BELT7=[walk(X(990)),{r:1,j:1,p:1,t:0.02},{r:1,until:GR},walk(X(1292)),{until:w=>FR7(w).reversed},{fn:(w,i)=>{ if(w.P.lane===0) i.lane=1; },t:0.05},walk(X(1460)),{fn:(w,i)=>{ if(w.P.lane===1) i.lane=2; },t:0.05},walk(X(1520)),wait(0.3)];
stage(7,[
  ['stand in the crowd',    'dead', [...TO7,wait(8)]],
  ['stand in the back',     'dead', [...TO7,{ln:1,t:0.05},wait(8)]],
  ['weave through',         'clear',[...TO7,WEAVE,...CROSS7,walk(X(885)),LETPASS,...BELT7]],
  ['stand as they come from behind','dead',[...TO7,WEAVE,...CROSS7,walk(X(960)),wait(5)]],
]);

// 8: the clock tower, where time runs only while you walk
const dodge8=(w,inp)=>{ inp.right=true;
  if(w._jt>0){ w._jt-=1/120; inp.jump=w._jt>0; return; }
  if(!w.P.ground) return;
  for(const e of w.ents){ if(e.kind!=='pendulum'||e.px>700) continue;
    const dx=e.bx()-w.P.x; if(e.by()>300 && dx>-10 && dx<130){ inp.press=true; inp.jump=true; w._jt=0.6; } } };
const LEDGE8=[{fn:dodge8,until:X(570)},{until:GR},{l:1,until:XL(640)},wait(0.3),{until:w=>w.ents[1].ang<-0.3},walk(X(655)),{r:1,j:1,p:1,until:X(840)},{j:1,until:GR}];
// time stands still unless you move: pace the ledge until the far blade is out of the way
const PACE8={fn:(w,i)=>{ if(w.P.x>=868) w._pd=-1; if(w.P.x<=812) w._pd=1; w._pd=w._pd||-1; i.left=w._pd<0; i.right=w._pd>0; },until:w=>w.P.x>=866&&w._pd>0&&w.ents[10].ang>0.4};
const BELL8=[{until:GR},wait(0.1),{l:1,until:XL(1360)},{until:w=>w.ents[7].st==='rise'},walk(X(1380))];
const BACK8={fn:(w,i)=>{ if(w.P.lane===0) i.lane=1; },t:0.05};
stage(8,[
  ['wait for the blade',    'dead', [walk(X(120)),wait(3),walk(X(640))]],
  ['leap without pacing',   'dead', [...LEDGE8,walk(X(870)),...jumpR(0.6),...BELL8,walk(X(2000))],{by:10}],
  ['pace, then leap',       'clear',[...LEDGE8,PACE8,walk(X(870)),...jumpR(0.6),...BELL8,BACK8,{l:1,until:XL(1300)},wait(0.3)]],
  ['leap into the back lane','clear',[...LEDGE8,walk(X(870)),{r:1,j:1,p:1,t:0.1},{r:1,j:1,ln:1,t:0.5},{r:1,until:GR},...BELL8,{l:1,until:XL(1300)},wait(0.3)]],
]);

// 9: the dark, from both sides (the two-lane dark room's route; the shadow is gone, so index 0 is the dark)
const PF9=w=>w.ents[2].s, PB9=w=>w.ents[3].s;
const TOPIT9=[walk(X(405)),...jumpR(0.6),walk(X(690)),...jumpR(0.6),walk(X(985))];
const ONFRONT9=[{until:w=>PF9(w).x<1045&&w.ents[2].tm%2.4<1.2},{r:1,j:1,p:1,t:0.3},{r:1,until:GR},{l:1,r:1,until:w=>w.P.x>=PF9(w).x+60},{fn:(w,inp)=>{ inp.right=w.P.x<PF9(w).x+70; inp.left=w.P.x>PF9(w).x+80; },until:w=>PF9(w).x>1100}];
const ACROSS9=[{ln:1,t:0.05},{fn:(w,inp)=>{ inp.right=w.P.x<PB9(w).x+80; inp.left=w.P.x>PB9(w).x+90; },until:w=>PB9(w).x>1232},{r:1,j:1,p:1,t:0.6},{r:1,until:GR}];
const REST9=[wait(0.45),walk(X(1885)),...jumpR(0.6),walk(X(2040)),...jumpR(0.6),walk(X(2640)),{ln:1,t:0.05},walk(X(2660)),wait(0.3)];
stage(9,[
  ['stop to look around',   'dead', [walk(X(300)),wait(3),walk(X(4000))],{by:0}],
  ['miss the first plank',  'dead', [...TOPIT9,wait(2.4),...ONFRONT9,...ACROSS9,...REST9],{by:0}],
  ['keep moving',           'clear',[...TOPIT9,...ONFRONT9,...ACROSS9,...REST9]],
  ['from the checkpoint',   'clear',[{until:GR},...REST9],{spawn:{x:1510,y:G}}],
  ['wait at the door',      'dead', [{until:GR},wait(0.45),walk(X(1885)),...jumpR(0.6),walk(X(2040)),...jumpR(0.6),walk(X(2640)),wait(12)],{spawn:{x:1510,y:G}}],
]);

// 10: the way home
const E10=(w,k)=>w.ents[k];
const H1=[walk(X(250)),wait(1.0),walk(w=>E10(w,0).st!=='run'||E10(w,0).x<w.P.x-30),walk(X(685))];
const H2=[...hop(690,0.05,725),{ln:1,t:0.1},...hop(790,0.02,830),...hop(880,0.5,1000)];
const H3=[walk(X(1045)),{l:1,until:X(1168)},{l:1,j:1,p:1,t:0.25},{l:1,until:GR},{until:GR},wait(0.1),walk(X(1360))];
// the walkways: step across when yours flickers; then the last tube: jump when it is dark ahead
const H4={fn:(w,i)=>{ const P=w.P; i.right=true; i.press=false;
  if(w._j>0){ w._j-=1/120; i.jump=true; return; } i.jump=false; if(!P.ground) return;
  if(P.x>=1400&&P.x<1720){ const mine=E10(w,3+P.lane), other=E10(w,4-P.lane); if((!mine.lit||mine.flicker)&&other.lit&&!other.flicker) i.lane=2; return; }
 },until:X(1735)};
// the last tube: wait on the stone for its long lit spell, then walk straight across
const H4T=[{until:w=>w.P.x>=1735&&w.P.ground},{until:w=>{ const p=E10(w,5).tm%3.9; return p>=2.2&&p<2.25; }},walk(X(2045))];
const H4W=[{until:w=>{ const L=w.P.lane, t=E10(w,3+L); return t.lit&&t.tm%1.6<0.05; }}];
const HDOOR={fn:(w,i)=>{ i.right=w.P.x<3044; i.left=w.P.x>3056; if(w.P.x>=2980&&w.P.lane===0) i.lane=1; },until:w=>w.cleared};
const CP10={spawn:{x:1330,y:G}};
stage(10,[
  ['the way home',          'clear',[...H1,...H2,...H3,...H4W,H4,...H4T,HDOOR]],
  ['the banner beside you', 'dead', [...H1,...hop(690,0.05,725),...hop(790,0.02,830),walk(X(2000))],{by:1}],
  ['from the checkpoint',   'clear',[walk(X(1360)),...H4W,H4,...H4T,HDOOR],CP10],
  ['one walkway only',      'dead', [walk(X(1360)),...H4W,walk(X(4000))],Object.assign({by:3},CP10)],
  ['the back walkway only', 'dead', [walk(X(1360)),{ln:1,t:0.05},{until:w=>E10(w,4).lit&&E10(w,4).tm%1.6<0.05},walk(X(4000))],Object.assign({by:4},CP10)],
  ['front door',            'dead', [walk(X(1360)),...H4W,H4,...H4T,{fn:(w,i)=>{ i.right=w.P.x<3044; i.left=w.P.x>3056; if(w.P.x>=2980&&w.P.lane===1) i.lane=2; },until:w=>w.cleared}],CP10],
  ['ease off in the collapse','dead',[walk(X(1360)),...H4W,H4,...H4T,walk(X(2300)),wait(0.2),HDOOR],CP10],
]);

if(bad){ console.log(bad+' FAILED'); process.exit(1); } else console.log('all ok');
