R.input.hold=true;
const log=(...a)=>console.log(...a);
const st=()=>`x=${R.N.x.toFixed(0)} z=${R.N.z.toFixed(0)} y=${R.N.y.toFixed(0)} dead=${R.N.dead?R.N.why:'-'} lives=${R.lives} cp=${R.cp.x} t=${R.t.toFixed(2)}`;
const put=(x,z,t)=>{ R.reset(false); R.input.hold=true; R.N.x=x; R.N.z=z; if(t!==undefined) R.t=t; R.input.x=R.input.z=0; };
// bridge holds on its covered half, drops on the other
put(600,240,0.2); run(0.5); log('bridge near half, side0:',st());
put(600,80,0.2); run(0.5); log('bridge far half, side0 (should fall):',st());
put(600,80,3.3); run(0.5); log('bridge far half, side1:',st());
put(600,240,2.4); run(0.35); log('bridge while turning (should fall):',st());
// saw chase from the checkpoint
R.reset(false); R.cp={x:820,z:180}; put(820,180,0); R.input.x=1; let gate2=null;
run(1.2,()=>{}); log('chase 1.2s:',st(),'saw',R.SAW.st,R.SAW.x.toFixed(0),R.SAW.z.toFixed(0),'gate2',R.GATES[1].st,R.GATES[1].zr);
R.input.x=0.3; R.input.z=1; run(0.6); R.input.x=1; R.input.z=0; run(0.8); log('after sidestep:',st(),'saw',R.SAW.st,R.SAW.x.toFixed(0));
R.input.x=0; run(1.5); log('waiting:',st(),'saw',R.SAW.st,R.SAW.x.toFixed(0),R.SAW.sink.toFixed(2));
// standing still in front of the saw kills
put(900,180,0); R.input.x=0; R.SAW.st='idle'; R.N.x=860; run(1.8); log('stand still by saw (should die):',st());
// gate 3: walk over the slot / jump over it
put(1460,160,0); R.input.x=1; run(0.8); log('walk over gate3 slot (should die):',st());
put(1460,160,0); R.input.x=1; run(0.32); R.input.jump=true; run(0.8); log('jump over gate3:',st(),'gate3',R.GATES[2].st,R.GATES[2].k.toFixed(2));
// hop gap col 35
put(1350,160,0); R.input.x=1; run(0.3); R.input.jump=true; run(0.5); log('hop gap:',st());
put(1350,160,0); R.input.x=1; run(1.0); log('walk into gap (should fall):',st());
// door
put(1740,100,0); R.input.x=0; R.input.z=-1; run(0.8); log('door:',st(),'clear',R.N.clear,R.msg);
