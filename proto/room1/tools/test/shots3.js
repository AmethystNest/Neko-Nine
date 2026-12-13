R.input.hold=true;
const put=(x,z)=>{ R.reset(false); R.input.hold=true; R.N.x=x; R.N.z=z; R.input.x=R.input.z=0; R.camX=Math.max(330,Math.min(1840-330,x+20)); };
R.cp={x:200,z:220}; put(200,220); R.input.x=1; run(0.6); R.input.jump=true; R.input.hold=true; run(0.27); R.camX=R.N.x+60; console.log('jump y',R.N.y.toFixed(1),'x',R.N.x.toFixed(0),'z',R.N.z.toFixed(0)); shot('r1-jump');
put(330,160); R.input.x=1; run(0.5); R.input.x=0; run(0.3); R.camX=420; console.log('gate',R.N.x.toFixed(0),R.N.dead); shot('r2-binder');
put(1540,120); R.camX=1500; shot('r3-kasa');
