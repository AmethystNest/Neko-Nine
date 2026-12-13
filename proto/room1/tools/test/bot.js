R.input.hold=true;
// plays stage 1 from the start to the door with a simple controller; prints events
const N=R.N, B=R.BRIDGES, TILE=40, log=(...a)=>console.log(...a);
const sideRemain=b=>{ const t=((R.t+b.ph)%5.8+5.8)%5.8; if(t<2.4) return [0,2.4-t]; if(t<2.9) return [-1,0]; if(t<5.3) return [1,5.3-t]; return [-1,0]; };
let phase=0, deaths=0, lastLives=R.lives, steps=0, wantZ=260, jumped={};
const ctl=()=>{
  const go=(tx,tz)=>{ const dx=tx-N.x, dz=tz-N.z, l=Math.hypot(dx,dz); if(l<3){ R.input.x=R.input.z=0; return true; } R.input.x=dx/l; R.input.z=dz/l; return false; };
  if(N.dead){ R.input.x=R.input.z=0; return; }
  if(N.x<530&&R.cp.x<800){ // to the edge of the first gap on the near rows
    if(go(530,260)) phase=1; else return; }
  if(N.x<790&&R.cp.x<800){ const [s,rem]=sideRemain(B[0]); if(R.t%0.5<1/120) log('wait x',N.x.toFixed(1),'s',s,rem.toFixed(2),'t',R.t.toFixed(2)); if(N.x<=556&&!(s===0&&rem>1.5)){ R.input.x=R.input.z=0; return; } go(800,260); return; }
  if(N.x<1160){ // the saw's corridor: run, slip round the second gate
    const g=R.GATES[1]; let tz=N.z;
    if(g.st==='up'){ tz=(g.zr>=120)?Math.max(20,g.zr-30):Math.min(300,g.zr+g.len+30); }
    if(g.st==='up'&&N.x>1060&&N.x<1130&&N.z+12>g.zr&&N.z-12<g.zr+g.len){ R.input.x=0; R.input.z=Math.sign(tz-N.z); return; }
    go(1165,tz); return; }
  if(N.x<1395){ // second bridge, whichever half it covers
    const [s,rem]=sideRemain(B[1]); const half=N.z>=160?0:1;
    if(N.x<1182){ if(s===half&&rem>1.1){ go(1420,N.z); } else if(s!==-1&&s!==half&&rem>1.4){ go(1165,s===0?240:80); } else { R.input.x=R.input.z=0; } return; }
    go(1420,N.z); if(N.x>1376&&!jumped.gap){ R.input.jump=true; jumped.gap=1; } return; }
  if(N.x<1700){ go(1720,120); if(N.x>1506&&N.x<1520&&N.ground&&!jumped.g3){ R.input.jump=true; jumped.g3=1; } return; }
  go(1740,20);
};
let lastCp=R.cp.x, wasDead=false;
for(let i=0;i<120*90;i++){
  ctl(); R.sim(1/120);
  if(R.lives!==lastLives){ log('death at',N.x.toFixed(0),N.z.toFixed(0),'why',N.why,'t',R.t.toFixed(1)); lastLives=R.lives; jumped={}; }
  if(N.dead&&!wasDead) log("dies at",N.x.toFixed(0),N.z.toFixed(0),N.why,"t",R.t.toFixed(2),"bridge0",JSON.stringify(sideRemain(B[0]))); wasDead=N.dead;
  if(R.cp.x!==lastCp){ log('checkpoint t',R.t.toFixed(1)); lastCp=R.cp.x; }
  if(R.N.clear&&R.clearT>1.6){ log('CLEAR t',R.t.toFixed(1),'lives',R.lives,'clearT',R.clearT.toFixed(2)); break; }
}
if(!R.N.clear) log('no clear; x',N.x.toFixed(0),'z',N.z.toFixed(0),'lives',R.lives);
console.log("MSG", R.msg, '| story', w.document.getElementById('story').textContent, '| hud', w.document.body.className, w.document.querySelectorAll('.lifeCat').length);
