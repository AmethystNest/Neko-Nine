// All the room's checks in one run, in real Chromium (Playwright): the stage played through, the traps,
// the feel numbers, the miss and game-over flow, the sounds loading, the first tap, the pause, the
// camera keeping the whole floor in view, nothing drawn under the black story screen, the draw calls.
// It serves the repository itself, so run it from anywhere:
//
//     node proto/room1/tools/test/browser.js
//
// Needs Playwright with its Chromium (npm i playwright; npx playwright install chromium). Without it,
// it says so and stops without failing.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
let chromium;
try { ({ chromium } = require('playwright')); } catch (_) { console.log('SKIP: Playwright is not installed'); process.exit(0); }
const ROOT = path.resolve(__dirname, '../../../..'), HERE = __dirname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.css': 'text/css', '.txt': 'text/plain' };
let fail = 0;
const check = (name, ok, info) => { if (!ok) fail++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${info ? '  ' + info : ''}`); };

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(ROOT)) { rsp.writeHead(403); rsp.end(); return; }
      fs.readFile(p, (e, d) => { if (e) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); rsp.end(d); });
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

(async () => {
  const srv = await serve(), BASE = `http://127.0.0.1:${srv.address().port}/proto/room1/index.html`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForFunction(() => window.NEKO_ROOM && window.NEKO_ROOM.ready, null, { timeout: 30000 });
    return { ctx, page, errs };
  };
  // the jsdom scripts (bot, feel, flow, play2), run as they are inside the page
  const script = async (name) => {
    const { ctx, page, errs } = await open();
    const src = fs.readFileSync(path.join(HERE, name + '.js'), 'utf8');
    const lines = await page.evaluate(src => {
      const lines = [], R = window.NEKO_ROOM, w = window, console = { log: (...a) => lines.push(a.join(' ')) };
      const shot = () => {}, run = (sec, fn) => { const n = Math.round(sec * 120); for (let i = 0; i < n; i++) { if (fn) fn(i / 120); R.sim(1 / 120); } };
      R.start(); R.msg = null; w.NEKO_PRESENT.setHud(true);
      const require = m => m === 'perf_hooks' ? { performance } : null;
      try { eval(src); } catch (e) { lines.push('ERR ' + e.message); }
      return lines;
    }, src);
    await ctx.close();
    return { lines: lines.filter(l => !/^wait x|^dies at/.test(l)), errs };
  };

  // ---- the stage played through by the bot
  { const { lines, errs } = await script('bot'); const c = lines.find(l => /^CLEAR/.test(l)) || '';
    check('bot clears the stage with no miss', /lives 9/.test(c), c || lines.slice(-3).join(' | '));
    check('bot: no page errors', !errs.length, errs[0]); }
  // ---- jump and turn feel (the numbers the stage is built round)
  { const { lines } = await script('feel'), t = lines.join('\n'), num = re => { const m = t.match(re); return m ? +m[1] : NaN; };
    check('coyote jump just after an edge', /coyote jump[^\n]*dead false/.test(t));
    check('turn time', num(/turn time ([\d.]+)/) <= 0.2, num(/turn time ([\d.]+)/) + ' s');
    check('held jump height', Math.abs(num(/hold height ([\d.]+)/) - 71.7) < 1.5, num(/hold height ([\d.]+)/));
    check('tapped jump height', Math.abs(num(/tap\(80ms\) height ([\d.]+)/) - 40.8) < 1.5, num(/tap\(80ms\) height ([\d.]+)/)); }
  // ---- each trap ends a life where it should, and only there
  { const { lines } = await script('play2');
    for (const l of lines) { const m = l.match(/^([^:]+): .*dead=(\S+)/); if (!m) continue;
      const should = /should (fall|die)/.test(m[1]), dead = m[2] !== '-';
      if (/^(waiting|after sidestep)/.test(m[1])) continue;   // these follow on from earlier steps
      check('trap: ' + m[1], should === dead, 'dead=' + m[2]); }
    const door = lines.find(l => /^door:/.test(l)) || ''; check('trap: the door clears', /clear true/.test(door)); }
  // ---- a miss: a life goes at once with a line; back again; none left: game over
  { const { lines } = await script('flow'), t = lines.join('\n');
    check('miss: a life goes and Nine says a line', /^A lives 2 dead true \S+ quote on "/m.test(t));
    check('miss: back on the cushion, the line gone', /^B after respawn dead 0 quote\s*$/m.test(t));
    check('game over with the right retry note', /^C lives 0 msg over over show lifeCount note STAGE 1 の道しるべから/m.test(t)); }

  // ---- the real page: first tap, sounds, story, play, pause, camera, draw calls
  { const { ctx, page, errs } = await open();
    await page.evaluate(() => { window.NEKO_ROOM_SOUND.trace = []; });
    await page.touchscreen.tap(422, 300);
    await page.waitForTimeout(250);
    const first = await page.evaluate(() => window.NEKO_ROOM_SOUND.trace.map(t => t[0]));
    check('first tap: the start sound is asked for', first.includes('ui-start'), first.join(' '));
    await page.waitForFunction(() => window.NEKO_ROOM_SOUND.loaded().length >= 32, null, { timeout: 15000 }).catch(() => {});
    const snd = await page.evaluate(() => ({ n: window.NEKO_ROOM_SOUND.loaded().length, st: window.NEKO_AUDIO.ctx && window.NEKO_AUDIO.ctx.state }));
    check('all 32 room sounds decoded', snd.n === 32, snd.n + ' decoded, context ' + snd.st);
    const frames = () => page.evaluate(() => window.NEKO_ROOM.info().r.render.frame);
    await page.waitForTimeout(600); let f0 = await frames(); await page.waitForTimeout(1200); let f1 = await frames();
    check('nothing drawn under the black story screen', f1 - f0 === 0, (f1 - f0) + ' frames in 1.2 s');
    for (let i = 0; i < 40; i++) { if (await page.evaluate(() => window.NEKO_ROOM.msg) === null) break; await page.touchscreen.tap(422, 200); await page.waitForTimeout(120); }
    check('the story taps through to play', await page.evaluate(() => window.NEKO_ROOM.msg) === null);
    await page.waitForTimeout(800); f0 = await frames(); await page.waitForTimeout(1000); f1 = await frames();
    check('play is drawn', f1 - f0 > 20, (f1 - f0) + ' frames in 1 s (software GL)');
    // the camera: the whole floor's depth on screen wherever Nine stands
    const cam = await page.evaluate(() => { const R = window.NEKO_ROOM, out = [];
      for (const z of [12, 308]) { R.camZ = 147.2 + (R.zf || 0) * (z - 147.2); R.camX = 800; R.draw(); out.push([R.project(800, 0, 320)[1], R.project(800, 0, 0)[1]]); }
      return { out, h: innerHeight }; });
    check('camera: the floor\'s front edge stays on screen', cam.out.every(([f]) => f < cam.h - 2), cam.out.map(([f]) => f.toFixed(0)).join(' / ') + ' of ' + cam.h);
    check('camera: the back wall\'s foot stays on screen', cam.out.every(([, b]) => b > 40), cam.out.map(([, b]) => b.toFixed(0)).join(' / '));
    // draw calls along the hall (the room, the soft-light batches, Nine)
    const calls = await page.evaluate(() => { const R = window.NEKO_ROOM, out = [];
      for (const x of [200, 500, 800, 1100, 1400, 1700]) { R.camX = x; R.draw(); out.push(R.info().r.render.calls); } return out; });
    check('draw calls stay low along the hall', Math.max(...calls) <= 40, calls.join(' '));
    // pause and resume from the button
    await page.click('#pauseBtn'); await page.waitForTimeout(150);
    const paused = await page.evaluate(() => [window.NEKO_ROOM.paused, document.getElementById('pause').classList.contains('show'), document.getElementById('pauseInfo').textContent]);
    check('pause button pauses and shows where you are', paused[0] && paused[1] && /STAGE 1/.test(paused[2]), paused[2]);
    await page.click('#btnResume'); await page.waitForTimeout(150);
    check('resume', await page.evaluate(() => !window.NEKO_ROOM.paused && !document.getElementById('pause').classList.contains('show')));
    check('real page: no errors', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close(); }

  await browser.close(); srv.close();
  console.log(fail ? `${fail} FAILED` : 'ALL PASS');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
