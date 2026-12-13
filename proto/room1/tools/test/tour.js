R.input.hold=true;
const put=(x,z,t)=>{ R.reset(false); R.input.hold=true; R.N.x=x; R.N.z=z; if(t!==undefined) R.t=t; R.input.x=R.input.z=0; R.camX=Math.max(330,Math.min(1840-330,x+20)); };
put(100,180,0.3); shot('t1-start');
put(520,240,0.3); R.camX=640; shot('t2-cal');
R.cp={x:820,z:180}; put(820,180,0); R.input.x=1; run(1.0); R.input.x=0.4; R.input.z=1; run(0.3); R.camX=R.N.x+30; shot('t3-vac');
put(1300,160,0.3); R.camX=1280; shot('t4-cal2');
put(1700,120,0); R.camX=1510; shot('t5-genkan');
R.cp={x:820,z:180}; put(1740,40,0); R.input.z=-1; run(0.3); R.input.x=R.input.z=0; run(1.2); R.camX=1510; shot('t6-door');
