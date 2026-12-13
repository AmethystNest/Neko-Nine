# room1 test scripts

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
