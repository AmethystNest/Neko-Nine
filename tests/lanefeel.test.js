// How the lane button feels (preview, ?lanes): a tap while the other lane is blocked is kept for a
// moment and counts once the way clears; the switch has its own sounds; a trap's sounds carry its lane.
require('../js/engine.js');
require('../js/stages.js');
const {World,F,G,CFG}=globalThis.NEKO_ENGINE;
const S=globalThis.NEKO_STORY;
let bad=0;
const ok=(name,c,info)=>{ if(!c) bad++; console.log((c?'ok   ':'FAIL ')+name+(info!==undefined?' -> '+JSON.stringify(info):'')); };
const DT=process.env.DT?1/+process.env.DT:1/120;
const idle=()=>({left:false,right:false,jump:false,press:false,lane:0});
// a flat two-lane test ground with a crate in the back lane at x 200 that goes away after `clear` seconds
function ground(clear){
  const def={name:'test',theme:'hall',lanes:true,floors:[[0,1000]],floorsBack:[[0,1000]],goal:{x:950},spawn:{x:200},
    ents:F=>[F.Block({x:180,y:G-60,w:40,h:60,style:'box'})]};
  const w=new World(def,{spawn:{x:200,y:G}}), box=w.ents[0];
  box.solids[0].lane=1; box.lane=1;
  const ev=[]; let t=0;
  const step=inp=>{ if(t>=clear) box.solids.forEach(s=>s.on=false); w.step(DT,inp||idle()); ev.push(...w.events); w.events.length=0; t+=DT; };
  return {w,ev,step};
}
{ // blocked now, clear 0.06 s later: the tap still counts
  const g=ground(0.06); g.step(); const i=idle(); i.lane=2; g.step(i);
  ok('blocked tap does not switch at once',g.w.P.lane===0);
  for(let k=0;k<Math.round(0.1/DT);k++) g.step();
  ok('kept tap switches once the way clears',g.w.P.lane===1,{lane:g.w.P.lane});
  ok('no bump when it went through',!g.ev.some(e=>e.type==='se'&&e.name==='bonk'));
  ok('the switch to the back has its sound',g.ev.some(e=>e.type==='se'&&e.name==='laneback'));
}
{ // still blocked after the buffer: it bumps, once
  const g=ground(9); g.step(); const i=idle(); i.lane=2; g.step(i);
  for(let k=0;k<Math.round(0.3/DT);k++) g.step();
  const bumps=g.ev.filter(e=>e.type==='se'&&e.name==='bonk').length;
  ok('blocked for good: stays in front',g.w.P.lane===0);
  ok('blocked for good: one bump after the wait',bumps===1&&g.ev.some(e=>e.type==='laneBlock'),{bumps});
  ok('the wish is dropped after the wait',g.w.P.lbuf===0);
}
{ // a tap with the way open is instant, and back to the front has the other sound
  const g=ground(0); g.step(); let i=idle(); i.lane=2; g.step(i);
  ok('open way: switches in the same frame',g.w.P.lane===1);
  i=idle(); i.lane=2; g.step(i);
  ok('back to the front',g.w.P.lane===0&&g.ev.some(e=>e.type==='se'&&e.name==='lanefront'));
}
ok('lane buffer is short',CFG.laneBuffer>0&&CFG.laneBuffer<=0.15,CFG.laneBuffer);
{ // stage 4: the two jets by the exit each carry their own lane on their sound
  const w=new World(S.LANES4,{spawn:{x:740,y:G}}); const ev=[];
  for(let k=0;k<Math.round(2.2/DT);k++){ w.step(DT,idle()); ev.push(...w.events); w.events.length=0; }
  const jets=ev.filter(e=>e.type==='se'&&e.name==='waterjet').map(e=>e.lane);
  ok('jet sounds carry their lane',jets.includes(0)&&jets.includes(1),jets);
  const any=ev.filter(e=>e.type==='se'&&!('lane' in e)&&e.name!=='waterjet');
  ok('sounds of the cat or the whole stage carry none',any.every(e=>e.lane===undefined));
}
{ // a trap filling both lanes is heard in both: no lane on its sound (stage 5, the laser)
  const w=new World(S.LANES5,{spawn:{x:150,y:G}}); const ev=[];
  for(let k=0;k<Math.round(3/DT);k++){ w.step(DT,idle()); ev.push(...w.events); w.events.length=0; }
  const las=ev.filter(e=>e.type==='se'&&/laser/.test(e.name));
  ok('both-lane trap sound has no lane',las.length>0&&las.every(e=>e.lane===undefined),las.length);
}
if(bad){ console.log(bad+' FAILED'); process.exit(1); } else console.log('ALL PASS');
