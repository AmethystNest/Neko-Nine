# room1 test scripts

## All of it in real Chromium (Playwright)

    node proto/room1/tools/test/browser.js

Serves the repository itself and runs bot, feel, play2 and flow inside the page, then checks the
real page: the first tap's sound, all 32 room sounds decoding, nothing drawn under the black story
screen, the camera keeping the whole floor in view, draw calls, pause and resume, no errors. Prints
OK/FAIL per check and ALL PASS; exits 1 on a failure. Without Playwright it says SKIP and exits 0.
(Needs `npm i playwright` and its Chromium; not part of the site's CI.)

## The same scripts in jsdom

Headless checks for the top-down stage 1 prototype (jsdom + headless-gl).

Setup once in this folder:

    npm i jsdom @napi-rs/canvas gl

Run a script (Linux needs xvfb for gl):

    PLAY=bot.js xvfb-run -a node rshot.js ../.. ./out-

- bot.js: walks the stage start to clear and prints time and lives
- play2.js: deaths at each trap end as expected
- feel.js: jump height, coyote time, turn speed
- flow.js: death line, life icons, game over screen
- tour.js / shots3.js / story3.js: screenshots (`shot(name)` saves PNGs)
- perf.js: draw cost
