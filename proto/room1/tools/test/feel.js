const put=(x,z,t)=>{ R.reset(false); R.input.hold=true; R.N.x=x; R.N.z=z; if(t!==undefined) R.t=t; R.input.x=R.input.z=0; };
const N=R.N;
// coyote: run off the edge before the last gap (col 35 = x 1400..1440), press jump a moment late
put(1300,160,0); R.input.x=1; let off=-1;
for(let i=0;i<200;i++){ R.sim(1/120); if(!N.ground&&off<0){ off=i; } if(off>=0&&i===off+6){ R.input.jump=true; } if(N.x>1480) break; }
console.log('coyote jump 50ms after leaving edge: x',N.x.toFixed(0),'y',N.y.toFixed(1),'dead',N.dead>0);
// turn back: time from full speed right to full speed left
put(300,160,0); R.input.x=1; run(0.6); R.input.x=-1; let t=0; while(N.vx>-189&&t<1){ R.sim(1/120); t+=1/120; } console.log('turn time',t.toFixed(3),'s');
// tap vs hold jump height
put(300,160,0); R.input.jump=true; R.input.hold=true; let h=0; for(let i=0;i<120;i++){ R.sim(1/120); h=Math.max(h,N.y); } console.log('hold height',h.toFixed(1));
put(300,160,0); R.input.jump=true; R.input.hold=true; R.sim(1/120); for(let i=0;i<9;i++) R.sim(1/120); R.input.hold=false; h=0; let air=0; for(let i=0;i<120;i++){ R.sim(1/120); h=Math.max(h,N.y); if(!N.ground) air++; } console.log('tap(80ms) height',h.toFixed(1),'air',(air/120+0.083).toFixed(2));
put(100,280,0); R.input.x=1; run(0.5); R.input.jump=true; let x0=N.x; air=0; for(let i=0;i<120;i++){ R.sim(1/120); if(!N.ground) air++; else if(air) break; } console.log('full jump distance',(N.x-x0).toFixed(0),'air',(air/120).toFixed(2));
