// From repository root, with Playwright + Chromium available:
//   node proto/extra/test/pixel-browser.cjs [output-directory]
// No testing code or dependencies are loaded into the shipped game.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..');
const out = process.argv[2];
if (out) fs.mkdirSync(out,{recursive:true});
const log = {stages: [], images: [], errors: [], warnings: []};
const assets = new Map();
const types = {'.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.mp3':'audio/mpeg'};

async function serve() {
  // Keep the same relative paths as production, including ../../js and ../../audio/se.
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const name = path.resolve(root, '.' + url.pathname);
    if (!name.startsWith(root + path.sep) || !types[path.extname(name)]) {
      return res.writeHead(404).end();
    }
    try {
      const bytes = await fs.promises.readFile(name);
      assert.ok(bytes.length, 'empty asset: ' + name);
      assets.set(url.pathname, bytes.length);
      res.writeHead(200, {'Content-Type':types[path.extname(name)]}).end(bytes);
    } catch (error) {
      log.errors.push(error.message);
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve,reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve));
  return server;
}

async function open(browser, url, {manual=false, width=844, height=390, touch=false, dpr=1}={}) {
  const page = await browser.newPage({viewport:{width, height}, deviceScaleFactor:dpr, isMobile:touch, hasTouch:touch, locale:'ja-JP'});
  page.on('console', m => {
    if (m.type() === 'error') log.errors.push(m.text());
    if (m.type() === 'warning') log.warnings.push(m.text().slice(0,200));
  });
  page.on('pageerror', e => log.errors.push(e.stack || e.message));
  page.on('response', r => { if (!r.ok()) log.errors.push(r.status()+' '+r.url()); });
  page.on('requestfailed', r => log.errors.push(r.failure().errorText+' '+r.url()));
  if (manual) await page.addInitScript(() => {
    window.NX = {manual:true};
    let seed = 920099;
    Math.random = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296;
  });
  await page.goto(url);
  await page.waitForFunction(() => window.NX?.R?.ready || document.querySelector('#fail')?.style.display === 'flex');
  assert.ok(await page.evaluate(() => NX.R.ready), 'EXTRA failed to boot');
  return page;
}

async function snap(page, name) {
  if (out) {
    await page.screenshot({path:path.join(out, name+'.png'), animations:'disabled'});
    log.images.push(name);
  }
}

// Recorded, deterministic keyboard paths; ticks are 1/120 s. Each stage boots
// from its own start link, with no position edits, no skips and no invincibility.
const routes = [
  'R535 JR5 R25 JR80 R466 U105',
  'R240 RD38 RU38 R142 -385 R225 RU33 RD33 R116 JR76 R115 RU42 RD42 R122',
  // With exact press-face stops, use the middle of the steam gap (z=210).
  'R180 -104 R103 -122 R73 RU87 R245 RD96 R31 JR80 R22 JR85 R44 -105 R270 U110',
  'R79 D39 JD75 R537 JRD35 JR43 R160 U52 JU61 R168 U15 R226 U23',
  'R92 JR75 R4 -338 R55 -190 R57 JR72 R153 JR71 R81 JR77 R25 JR76 R88 -260 R134 U77',
  'R116 RU65 R103 JR84 R194 JR76 R66 RD78 R132 JR72 RD52 R137 U122',
  'R138 RD47 RU47 R106 -768 R309 JR72 R118 JR1 R33 JR1 R33 JR1 R300',
  '-45 R328 JR80 R51 R184 JR80 R21 JR78 R213 U77',
  'R240 JR78 R273 JR71 R1 JR77 R105 RD87 R65 JR80 R402',
  'R97 RD108 R66 JR80 R173 JR5 R23 JR80 R297 JR77 R719 U152'
];

function play({route, at}) {
  const {W,R,N} = NX;
  if (W.def.gims.length !== W.gims.length) throw Error('unknown gimmick in '+W.def.name);
  let held = '';
  const press = keys => {
    for (const [id,code] of [['R','ArrowRight'],['U','ArrowUp'],['D','ArrowDown'],['J','Space']]) {
      if (held.includes(id) !== keys.includes(id)) {
        window.dispatchEvent(new KeyboardEvent(keys.includes(id) ? 'keydown' : 'keyup', {code}));
      }
    }
    held = keys;
  };
  function* replay() {
    for (const token of route.split(' ')) {
      const [,keys,ticks] = /^([A-Z-]+)(\d+)$/.exec(token);
      press(keys);
      for (let j=0; j<Number(ticks); j++) {
        NX.sim(1/120);
        if (N.dead) throw Error(W.def.name+': '+N.why+' at '+N.x+','+N.z);
        yield;
      }
    }
    press('');
  }
  const steps = replay();
  for (let j=0; j<at; j++) steps.next();
  for (let j=0; j<3; j++) NX.draw(.08);
  window.finishRoute = () => {
    while (!steps.next().done) { /* continue */ }
    return {id:W.idx+1, name:W.def.name, traps:W.gims.length, lives:R.lives, clear:N.clear, cp:R.cp?.i};
  };
}

async function playStages(browser, url, low) {
  const at = [548,533,271,780,145,197,527,229,433,659];
  const link = id => url+'?stage='+id+(low?'&q=0':'');
  const page = await open(browser, link(1), {manual:true});
  for (const [i, route] of routes.entries()) {
    if (i) {
      await page.goto(link(i+1));
      await page.waitForFunction(() => window.NX?.R?.ready);
    }
    await page.evaluate(play, {route,at:at[i]});
    const frame = await page.evaluate(inspect);
    assert.equal(frame.level, low?0:2);
    assert.equal(frame.pixel.passes, low?2:5);
    await snap(page, (low?'low':'auto')+'-'+String(i+1).padStart(2,'0'));
    if (!i) {
      const stats=await page.evaluate(stability);
      console.log('Shift',stats);
      assert.ok(Math.abs(stats.smallShift)<1e-5 && Math.abs(stats.step-1)<1e-5);
      assert.ok(stats.smallChanged<.02 && stats.stepChanged<.15);
      frame.stability=stats;
    }
    const result = await page.evaluate(() => window.finishRoute());
    console.log('Stage',result.id,result.name,'Q'+frame.level,result.clear,frame.rgb+' colors');
    assert.equal(result.id, i+1);
    assert.equal(result.clear, true, result.name);
    assert.equal(result.lives, 9);
    assert.equal(result.cp, 0);
    log.stages.push({...result, frame});
  }
  if (!low) await retryShadow(page);
  await page.close();
}

// Inspect the actual GL back buffer before the browser discards it.
function inspect() {
  const {N,W} = NX;
  const {pixel, scene} = NX.info();
  // Observe one real render, including private glow targets, without
  // exposing test-only hooks in the game.
  const proto = NX_GFX.Post.prototype, render = proto.render;
  let post;
  proto.render = function(...args){ post = this; return render.apply(this,args); };
  try { NX.draw(1/60); } finally { proto.render = render; }
  const maps = new Set([NX_GFX.fxTex(), post.mInk.uniforms.cube.value]);
  for (const target of post.targets) {
    maps.add(target.texture);
    if (target.depthTexture) maps.add(target.depthTexture);
  }
  if (post.targets.length !== (NX.Q.level ? 3 : 1)) throw Error('missing render target');
  scene.traverse(obj => {
    for (const mat of [obj.material, obj.customDepthMaterial].flat()) {
      if (mat?.map) maps.add(mat.map);
      if (mat?.emissiveMap) maps.add(mat.emissiveMap);
    }
  });
  for (const tex of maps) {
    if (tex.minFilter!==THREE.NearestFilter || tex.magFilter!==THREE.NearestFilter ||
        tex.generateMipmaps || tex.anisotropy>1) throw Error('filtered texture: '+tex.uuid);
  }
  if (NX.renderer().shadowMap.type!==THREE.BasicShadowMap) throw Error('soft shadows');
  const gl = NX.renderer().getContext();
  if (gl.getContextAttributes().antialias) throw Error('multisample raster');
  const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
  const data = new Uint8Array(width * height * 4);
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);
  const rgb = new Set();
  let bright = 0;
  for (let i=0; i<data.length; i+=4) {
    rgb.add((data[i]<<16) | (data[i+1]<<8) | data[i+2]);
    if (Math.max(data[i],data[i+1],data[i+2])>96) bright++;
  }
  const [x,y] = NX.project(N.x,N.y+20,N.z);
  if (gl.getError() || gl.isContextLost() || rgb.size<8 || bright<20) throw Error('bad frame: '+W.def.name);
  if (!(x>0 && x<innerWidth && y>0 && y<innerHeight)) throw Error('off-screen Nine: '+W.def.name);
  if (!Number.isInteger(pixel?.scale) || pixel.scale<1 || pixel.w<=0 || pixel.h<=0) throw Error('bad pixel target');
  const view = document.querySelector('#view'), box = view.getBoundingClientRect();
  if (getComputedStyle(view).imageRendering !== 'pixelated') throw Error('filtered upscaling');
  if (Math.abs(box.width*devicePixelRatio - width*pixel.scale)>.1 ||
      Math.abs(box.height*devicePixelRatio - height*pixel.scale)>.1 ||
      box.width<innerWidth || box.height<innerHeight) throw Error('fractional pixel or exposed background');
  return {level:NX.Q.level, width, height, pixel, nearestMaps:maps.size, rgb:rgb.size, bright, x:Math.round(x), y:Math.round(y)};
}

// The chase used to stay disabled after passing the final shadow once.
// Restart from the checkpoint, jump the pit and let the pursuer catch up.
async function retryShadow(page) {
  await page.click('#pauseBtn');
  await page.click('#btnRestart');
  const step = n => page.evaluate(n=>{ for (let i=0;i<n;i++) NX.sim(1/120); },n);
  await page.keyboard.down('ArrowRight');
  await step(32);
  await page.keyboard.down('Space');
  await step(370);
  await page.keyboard.up('Space');
  await page.keyboard.up('ArrowRight');
  const cause = await page.evaluate(()=>{
    for (let i=0; i<390 && !NX.N.dead; i++) NX.sim(1/120);
    return NX.N.why;
  });
  assert.equal(cause,'shadow');
  await step(140);
  assert.ok(await page.evaluate(()=>NX.R.lives===8 && !NX.N.dead && NX.N.x===NX.R.cp.x));
  log.shadowRetry=cause;
}

// Keep the pose and in-world lighting clock still. Moving the camera by
// 1/8 texel must not move projected geometry; one texel must move it by one.
// Screen-space vignette and objects entering the frame allow small colour differences.
function stability() {
  const {R,N} = NX, cam=NX.cam(), gl=NX.renderer().getContext();
  const {w,h,scale} = NX.info().pixel;
  const unit=(cam.right-cam.left)/w, x0=R.camX;
  const anchor=cam.position.x;
  function capture(n) {
    R.camX=anchor+n*unit;
    NX.draw(0);
    const a=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);
    return {pixels:new Uint32Array(a.buffer), x:NX.project(N.x,N.y,N.z)[0]*devicePixelRatio/scale};
  }
  const a=capture(0), b=capture(.125), c=capture(1);
  R.camX=x0;
  let tiny=0, whole=0;
  for (let i=0; i<w*h; i++) {
    if (a.pixels[i]!==b.pixels[i]) tiny++;
    if (i%w && a.pixels[i]!==c.pixels[i-1]) whole++;
  }
  return {smallShift:a.x-b.x, step:a.x-c.x, smallChanged:tiny/(w*h), stepChanged:whole/((w-1)*h)};
}

async function ending(browser, url) {
  const page=await open(browser,url+'?ending=4&lives=5&time=1260',{manual:true, width:1280,height:720});
  for (let pass=0; pass<2; pass++) {
    if (pass) await page.evaluate(()=>NX.startEnding());
    await page.evaluate(()=>{
      for (let i=0; i<1200; i++) NX.sim(1/120);
      NX.endingFrame(1/60);
      for (let i=0;i<4;i++) NX.draw(.08);
    });
    if (!pass) {
      await page.waitForSelector('#endingText.on');
      log.ending=await page.evaluate(inspect);
      await snap(page,'ending-arrival');
    }
    await page.evaluate(()=>{
      for (let j=0; j<12000 && NX.N.x<571; j++) NX.sim(1/120);
      NX.endingFrame(1/60);
      for (let i=0;i<4;i++) NX.draw(.08);
    });
    assert.ok(await page.evaluate(()=>NX.N.x>=571), 'did not walk up to the owner');
    log.endings=pass+1;
    if (!pass) {
      await page.waitForFunction(()=>document.querySelector('#endingText').textContent==='ただいま');
      await snap(page,'ending-home');
    }
    await page.evaluate(()=>{ for (let i=0;i<1200;i++) NX.sim(1/120); });
    assert.equal(await page.locator('#credits.show .used').count(),4);
    assert.match(await page.locator('#credits .stats').textContent(),/5 \/ 9.*21:00/);
    await page.waitForTimeout(1200); // Guard against double-taps on the last line.
    if (!pass) await snap(page,'credits');
    await page.mouse.click(420,250);
    await page.waitForFunction(()=>NX.R.msg==='title');
  }
  await page.locator('#setBtn').press('Enter');
  await page.waitForSelector('#settings.show');
  const swap=page.locator('#swapControls'), was=await swap.isChecked();
  await swap.press('Space');
  assert.equal(await swap.isChecked(),!was);
  await page.keyboard.press('Escape');
  assert.ok(await page.evaluate(()=>!document.querySelector('.sheet.show') && document.activeElement.id==='setBtn' && !NX.R.input.jump));
  log.menuKeys=true;
  await page.close();
}

async function phone(browser, url) {
  const page = await open(browser, url, {touch:true, dpr:2});
  assert.equal(await page.evaluate(()=>NX.Q.level),1);
  assert.ok(await page.evaluate(() => {
    const logo=document.querySelector('.titleName canvas');
    const step=logo.getBoundingClientRect().width*devicePixelRatio/logo.width;
    return getComputedStyle(logo).imageRendering==='pixelated' && Math.abs(step-Math.round(step))<.01;
  }), 'filtered or fractionally scaled title');
  await snap(page,'phone-title');
  await page.tap('#startBtn');
  await page.waitForFunction(() => NX_SOUND.loaded().length>=32 && Object.keys(NEKO_AUDIO.fileBuf || {}).length>=42);
  for (let tries=0; tries<12 && await page.evaluate(() => NX.R.msg==='story'); tries++) {
    await page.waitForTimeout(750); // story skip guard
    await page.touchscreen.tap(416,184);
  }
  await page.waitForFunction(() => !NX.R.msg && NX.R.stageT>.1);
  assert.equal(await page.evaluate(()=>NX.W.idx),0);
  log.audio = await page.evaluate(() => ({
    running:NEKO_AUDIO.ctx.state, extra:NX_SOUND.loaded().length, shared:Object.keys(NEKO_AUDIO.fileBuf).length
  }));
  assert.equal(log.audio.running, 'running');
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',{x:87,y:306,id:1});
  await touch('touchMove',{x:134,y:306,id:1});
  await page.waitForFunction(() => NX.N.x>85);
  await touch('touchStart',{x:134,y:306,id:1},{x:770,y:321,id:2});
  await page.waitForFunction(() => NX.N.y>20 && NX.N.vx>0);
  await snap(page,'phone-jump');
  await touch('touchEnd');
  await page.waitForFunction(() => NX.N.ground && !NX.R.input.hold && NX.R.input.x===0);
  // Chromium cannot emulate rotation via setWindowBounds in fullscreen.
  await page.evaluate(async()=>{ if(document.fullscreenElement) await document.exitFullscreen(); });
  await page.setViewportSize({width:390,height:844});
  await page.waitForSelector('#turn',{state:'visible'});
  await page.waitForFunction(() => NX.R.paused);
  await snap(page,'phone-turn');
  await page.setViewportSize({width:844,height:390});
  await page.tap('#btnPauseSettings');
  for (const [key,q] of [['Home',0],['ArrowRight',1],['ArrowRight',2],['End',3]]) {
    await page.locator('#quality').press(key);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('nekonine.extra.settings')).quality),q);
    assert.equal(await page.evaluate(()=>NX.Q.level), q===3?1:q);
  }
  assert.ok(await page.evaluate(()=>{
    const box=document.querySelector('#settings .box');
    return box.scrollHeight<=box.clientHeight+1 && box.scrollWidth<=box.clientWidth+1;
  }), 'settings controls clipped');
  await snap(page,'phone-quality');
  await page.tap('#btnSettingsClose');
  await page.tap('#btnResume');
  await page.waitForFunction(()=> !NX.R.paused);
  await snap(page,'phone-resume');
  await page.close();
}

async function main(){
  const server=await serve();
  const url='http://127.0.0.1:'+server.address().port+'/proto/extra/index.html';
  let browser;
  try {
    browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
    log.chromium=browser.version();
    await playStages(browser,url,false);
    await playStages(browser,url,true);
    await ending(browser,url);
    await phone(browser,url);
    assert.equal(log.stages.length, 20);
    for (const file of ['audio','sprites','ink-stage1']) assert.ok(assets.has('/js/'+file+'.js'));
    for (const dir of ['audio/se','proto/extra/se']) {
      for (const file of fs.readdirSync(path.join(root,dir))) {
        if (file.endsWith('.mp3')) assert.ok(assets.has('/'+dir+'/'+file), file);
      }
    }
    assert.deepEqual(log.errors, []);
    console.log(log.chromium,log.stages.length+' clears',assets.size+' resources',log.audio);
  } finally {
    await browser?.close();
    server.close();
    log.assets=Object.fromEntries(assets);
    if (out) fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(log,null,2));
    if (log.errors.length) console.error(log.errors);
  }
}
module.exports = {serve, open, log};
if (require.main === module) main().catch(e=>{ console.error(e); process.exitCode=1; });
