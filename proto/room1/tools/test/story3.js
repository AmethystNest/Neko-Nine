R.input.hold=true;
const put=(x,z,t)=>{ R.reset(false); R.input.hold=true; R.N.x=x; R.N.z=z; if(t!==undefined) R.t=t; R.input.x=R.input.z=0; R.camX=Math.max(330,Math.min(1840-330,x+40)); };
R.cp={x:1400,z:200}; put(1500,200,0); R.input.x=0.5; run(0.35); R.input.x=0; run(0.8); R.camX=1520; shot('st4-umbrella');
