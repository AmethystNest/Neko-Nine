# Ink Studio sprites (prototype)

The prelude alley's sprites behind `?ink` on the preview build are modelled with
[Ink Studio](https://github.com/siliconjungle/shapeshift-labs-ink-studio) and
baked offline into one small sprite sheet. The game only ever loads the baked
result (`js/ink-art.js`), so nothing here is needed to play.

Re-bake (Node 18+, no npm install; the Ink Studio checkout can live anywhere,
for example outside the project folder, and be deleted afterwards):

    git clone --depth 1 https://github.com/siliconjungle/shapeshift-labs-ink-studio ink
    (cd ink && git fetch --depth 1 origin c2632ff && git checkout c2632ff && node scripts/build.js)
    node tools/ink/bake.js ./ink

Outputs: `assets/ink/atlas.png` (for viewing) and `js/ink-art.js` (what the game loads).
The same run also bakes the sheet for stage 1 in two lanes (`?lanes` on the preview build):
Nine in its knitted blue scarf (hand-drawn pixel art from code in
`tools/ink/nine-pixel.js`: the 2D design seen a little from the front, shaded as
round forms), the box, the robot vacuum and the door, into
`assets/ink/hall.png` and `js/ink-hall.js` (drawn by `js/lanes.js`).
Models live in `tools/ink/models.js` (its `nine()` model is no longer baked).
