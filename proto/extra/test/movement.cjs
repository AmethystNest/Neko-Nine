// From repository root, with Playwright + Chromium:
//   node proto/extra/test/movement.cjs
// Boundary injections in the actual EXTRA page, in addition to the unmodified-
// player keyboard clears in pixel-browser.cjs. No test hooks in the shipped JS.
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {serve, open, log} = require('./pixel-browser.cjs');

function checkStage(stage) {
  const {N,W,R,K:{CR,STEP,TILE,BODY,SPEED}} = NX;
  NX.enterStage(stage-1);
  const g = type => W.gims.find(o=>o.type===type);
  let ticks=0, corners=0, probes=0, ledges=0, trial='';
  function check(ok, message) {
    if (!ok) throw Error('Stage '+stage+' '+trial+': '+message+' @ '+[N.x,N.y,N.z,N.why].join(','));
  }
  function place(label,x,z,props={}) {
    trial=label; R.msg=null; R.lives=9; R.cp=null;
    NX.respawn();
    Object.assign(R.input,{x:0,z:0,jump:false,hold:false});
    Object.assign(N,{x,z},props);
  }
  function run(count,dx=0,dz=0,death=null) {
    R.input.x=dx; R.input.z=dz;
    for (let i=0;i<count&&!N.dead;i++) {
      NX.sim(1/120); ticks++;
      if (!N.dead) {
        check(!NX.blockAt(N.x,N.z,N.y),'stuck in a solid');
        check(N.x>=CR+2&&N.x<=W.WX-CR-2&&N.z>=CR+2&&N.z<=W.WZ-CR-2,'out of bounds');
        check(N.y>=-34,'fall without end');
      }
    }
    if (Array.isArray(death)) check(!N.dead||death.includes(N.why),'unexpected death on walk-off');
    else check((N.why||null)===death && !!N.dead===!!death, 'expected '+(death||'survival'));
  }
  // No automatic exit during geometry probes (7/9 finish along an entire edge).
  const exit=W.goal; W.goal=null;
  // Each map's limits, including the four diagonals. Push into each corner
  // and release it; a hard stop must not consume tangential/reverse input.
  for (const dx of [-1,1]) for (const dz of [-1,1]) {
    const x=dx<0?CR+2:W.WX-CR-2, z=dz<0?CR+2:W.WZ-CR-2;
    place('map corner '+dx+','+dz,x,z);
    run(2,dx,dz);
    const x0=N.x, z0=N.z;
    run(8,-dx,-dz);
    check(Math.hypot(N.x-x0,N.z-z0)>1,'cannot leave corner');
    corners++;
  }
  // Perturb each accessible exterior corner of the actual map solids.
  // Use a known free point just outside to check the correction is local.
  for (const s of W.solids) for (const dx of [-1,1]) for (const dz of [-1,1]) {
    if (s.y1<=STEP || s.y0>=BODY) continue;
    const x=(dx<0?s.x0:s.x1)+dx*CR, z=(dz<0?s.z0:s.z1)+dz*CR;
    if (x<CR+5 || x>W.WX-CR-5 || z<CR+5 || z>W.WZ-CR-5) continue;
    place('object corner '+x+','+z,x-dx*.5,z-dz*.5);
    if (NX.blockAt(x,z,0) || NX.baseFloor(x,z)!==1) continue;
    check(NX.blockAt(N.x,N.z,0),'expected overlap');
    run(1);
    check(Math.hypot(N.x-x,N.z-z)<=1,'nonlocal correction');
    run(6,dx,dz);
    check((N.x-x)*dx+(N.z-z)*dz>1,'wedged at object corner');
    probes++;
  }
  // Drop from reachable surfaces at five points along each side and three
  // offsets between paw support and body radius. Some lead into real traps;
  // none should pin Nine or count as a crush against static scenery.
  const traps=['pit','trapfloor:plate','spike','dropfloor:glass'];
  for (const s of W.solids) {
    if (s.top===false||s.y1<=STEP||s.y1>80) continue;
    for (const sideX of [false,true]) for (const sign of [-1,1])
    for (const t of [0,.25,.5,.75,1]) for (const lip of [3.25,7,CR-.25]) {
      const x=sideX?(sign===1?s.x1:s.x0)+sign*lip:s.x0+(s.x1-s.x0)*t;
      const z=sideX?s.z0+(s.z1-s.z0)*t:(sign===1?s.z1:s.z0)+sign*lip;
      if (x<CR+2||z<CR+2||x>W.WX-CR-2||z>W.WZ-CR-2) continue;
      place('walk-off '+x+','+z,x,z,{y:s.y1,ground:false,vy:-20});
      if (NX.blockAt(x,z,N.y)) continue;
      run(60,0,0,traps);
      ledges++;
    }
  }
  W.goal=exit;
  // Identical boundary controls at each stage start, including stages
  // with no native high step. Keep that stage's actual floor and traps.
  const {x,z}=W.start;
  const step={x0:x+24,x1:x+48,z0:z-12,z1:z+12,y0:0,y1:STEP};
  W.solids.push(step);
  place('step up',x,z,{vx:SPEED}); run(20,1);
  check(N.ground&&N.y===STEP,'missed step');
  run(18,1);
  check(N.ground&&N.y===0,'missed step down');
  step.y1=STEP+1;
  place('high step',x,z,{vx:SPEED}); run(20,1);
  check(N.x===step.x0-CR&&N.y===0,'missed high step blocking face');
  run(16,1,1);
  check(N.z>z+8,'no wall slide');
  W.solids.pop();

  // Each checkpoint really spawns the player on a free, walkable surface.
  const c=W.cps[0];
  place('checkpoint',c.x+1,c.z); run(1);
  check(R.cp?.i===0,'checkpoint not armed');
  NX.respawn(); run(6,1);
  check(N.ground&&N.x>R.cp.x,'invalid respawn');

  if (stage===1) {
    place('table side',282,135,{vx:SPEED}); run(30,1);
    check(N.x>315,'table side lock');
    place('walk off table',281,135,{y:24,ground:false}); run(45);
    check(N.ground&&N.y===0&&N.x>=288,'stuck after dropping off');
    place('trapdoor',630,150); run(90,0,0,'trapdoor');
    place('robot stopping',1623,160);
    const robo=g('robo');
    Object.assign(robo,{x:robo.stop-.25,z:160,st:'run'});
    run(1); check(robo.st==='stop'&&N.x===robo.x+robo.R+CR,'stopped robot overlap');
    // These synthetic fixtures catch regressions in the resolver itself.
    const wall={x0:100,x1:140,y0:0,y1:55,z0:130,z1:180};
    W.solids.push(wall,{...wall,kill:'crush'});
    place('coincident lethal face',87,150,{vx:SPEED}); run(1,1,0,'crush');
    place('lethal overlap',89,150); run(1,0,0,'crush');
    W.solids.pop();
    // A narrow cavity between the two blocks has no room for a body.
    W.solids.push({...wall,x0:152,x1:192});
    place('narrow gap',146,135); run(1);
    check(N.z===118,'not ejected through the open end');
    W.solids.pop();
    Object.assign(wall,{x0:30,x1:180,z0:60,z1:260});
    place('fully enclosed',110,140); run(1,0,0,'crush');
    check(Math.hypot(N.x-110,N.z-140)<=TILE,'escaped through a wall');
    W.solids.pop();
    // Descend just outside the wall top. A horizontal correction to x=88
    // would put a foot on the step at y=9, then a head inside the low roof.
    W.solids.push({...wall,x0:100,x1:140,z0:130,z1:180,y1:10},
      {...wall,x0:56,x1:85,y1:9}, {...wall,x0:56,x1:85,y0:34,y1:60});
    place('after-snap ceiling',90,134,{ground:false,y:1.1,vy:-200});
    run(1);
    check(N.ground&&N.y===0&&N.z===118,'unsafe support snap');
    W.solids.splice(-3);
  }
  if (stage===2) {
    const truck=g('truck');
    place('retracting truck',810,74);
    Object.assign(truck,{armed:true,st:'in',zr:316});
    run(15);
    check(N.z<60 && N.x===810,'truck did not push back');
    place('backing truck',810,160);
    Object.assign(truck,{armed:true,st:'out',zr:150});
    run(1,0,0,'wall:truck');
    place('last backing tick',810,304);
    Object.assign(truck,{armed:true,st:'out',zr:315});
    run(1,0,0,'wall:truck');
  }
  if (stage===3) {
    // There is no body-width lane between either crate and the front wall.
    for (const [x,y] of [[270,40],[1850,36]]) {
      place('crate rim',x,303.25,{ground:false,y,vy:-20});
      run(30); check(N.ground&&N.y===y,'fell between crate and map edge');
      run(12,1); check(N.x>x+5,'cannot leave rim sideways');
    }
    place('press',400,160);
    Object.assign(g('press'),{armed:true,ct:2,st:'slam',y:40});
    run(1,0,0,'press');
    place('factory floor',1260,160); run(90,0,0,'dropfloor');
  }
  if (stage===4) {
    place('bridge',1450,100,{vz:SPEED}); run(38,0,1);
    check(N.ground&&N.y===3,'no support above water');
    run(46,0,1); check(N.ground&&N.y===0,'failed to leave bridge');
    place('water',300,160); run(50,0,0,'water');
  }
  if (stage===4||stage===9) {
    const rock=g('fall'), {x,z}=rock.d;
    place('rock grazing edge',x+rock.rx+CR-1,z);
    Object.assign(rock,{st:'fall',y:.2,vy:-100});
    run(1);
    check(rock.st==='down'&&N.x===x+rock.rx+CR,'stuck under landed rock');
    place('direct rock hit',x,z);
    Object.assign(rock,{st:'fall',y:.2,vy:-100});
    run(1,0,0,'fallblock:rock');
  }
  if (stage===5||stage===9) {
    const p=g('platform');
    place('ride '+p.d.kind,p.d.x0+p.w/2,p.d.z0+p.dp/2);
    const directions=new Set();
    for (let i=0;i<680;i++) {
      run(1);
      check(N.ground&&N.on===p.boxes[0]&&Math.abs(N.x-p.x-p.w/2)<1e-6,'rider drift');
      directions.add(Math.sign(p.vx));
    }
    check(directions.size===3,'missing a platform turn');
    place('platform lip',p.d.x1+4,160,{ground:false,y:-1,vy:-60});
    p.wait=0; run(4);
    check(N.ground&&N.on===p.boxes[0],'missed shallow edge');
    place('under platform',p.d.x1+4,160,{ground:false,y:-5,vy:-60});
    p.wait=0; run(60,0,0,'pit');
  }
  if (stage===5) {
    place('shutter',1640,160);
    Object.assign(g('shutter'),{st:'drop',y:38});
    run(1,0,0,'shutter');
  }
  if (stage===6) {
    place('AC + duct',759,245);
    run(1);
    check(N.x===748&&N.z===238,'incorrect L corner projection');
    run(6,-1,-1);
    check(N.x<747&&N.z<237,'cannot leave L corner');
    place('glass',700,160); run(90,0,0,'dropfloor:glass');
  }
  if (stage===7) {
    place('train crossing',710,160);
    Object.assign(g('train'),{armed:true,st:'pass',dir:1,z:145});
    run(1,0,0,'train');
    place('board edge',1290,160);
    R.input.jump=R.input.hold=true;
    let apex=0;
    for(let i=0;i<60;i++){ run(1); apex=Math.max(apex,N.y); }
    check(apex===70-BODY&&N.ground,'jump caught under sign');
    run(80);
    check(g('belt').flipped && N.x<1290,'belt reversal');
  }
  if (stage===8) {
    place('spring edge',560,142.5,{vx:SPEED}); run(88,1);
    check(N.x>680&&N.ground,'narrow spring bypass blocked');
    place('spring center',620,160); run(60,0,0,'spike');
  }
  if (stage===10) {
    place('shallow lip',519.5,40,{vx:SPEED,ground:false,y:-2.35,vy:-70});
    run(20,1); check(N.ground&&N.x>540&&N.y===0,'missed lip');
    place('committed pit',519.5,40,{vx:SPEED,ground:false,y:-5,vy:-70});
    run(60,1,0,'pit'); check(N.x<520,'escaped underneath floor');
  }
  if (stage===1||stage===10) {
    const shift=g('shift');
    place('closing gap',shift.hx+8,160,{y:-5,ground:false,vy:-70});
    Object.assign(shift,{st:'go',tgt:50});
    run(60,0,0,'shift');
  }
  return {stage,ticks,corners,probes,ledges};
}

async function main(){
  const server=await serve();
  let browser;
  try {
    browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
    const page=await open(browser,'http://127.0.0.1:'+server.address().port+'/proto/extra/index.html?stage=1&q=0',{manual:true});
    const failures=[];
    for(let stage=1;stage<=10;stage++) {
      try { console.log(await page.evaluate(checkStage,stage)); }
      catch (e) { failures.push(e.message.split('\n')[0]); }
    }
    assert.deepEqual(failures,[]);
    assert.deepEqual(log.errors,[]);
  } finally {
    await browser?.close(); server.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
