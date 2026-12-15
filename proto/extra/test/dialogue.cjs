// node proto/extra/test/dialogue.cjs   (no graphics or browser dependencies)
// Exercise dialogue data in the game scripts without adding globals to the game.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const noop = () => {};
const stub = (methods={}) => new Proxy(methods,{get:(obj,key)=>obj[key]??noop});
const blank = stub();
// Stage builders register dialogue next to the scenery it describes. Only
// the clock-tower gears require constructible objects on this path.
const window = {
  NX:{kit:stub({door:()=>blank})},
  NX_GFX:stub({Builder:function(){ return blank; }}),
  THREE:{Group:function(){ return {position:blank,rotation:{},add:noop}; }}
};
const math = Object.create(Math);
function run(file, probe) {
  const code = fs.readFileSync(path.join(__dirname, '../js', file+'.js'), 'utf8');
  // Read private tables only inside the VM, after each script has initialized.
  const ctx = {window, document:{addEventListener:noop}, Math:math};
  vm.runInNewContext(probe ? code.replace(/\}\)\(\);\s*$/, 'globalThis.probe = {'+probe+'};})();') : code, ctx, {filename:file});
  return ctx.probe;
}
function lines(list, min) {
  assert.ok(list.length>=min);
  for (const t of list) {
    assert.equal(typeof t,'string');
    assert.ok(t.trim() && !/[、。]|undefined/.test(t), t);
  }
  assert.equal(new Set(list).size,list.length,'duplicate in '+list);
}

const {DEATH_QUOTES,COUNT_QUOTES,RETRY_QUOTES,FALL_GAG,nextRetryQuote}=
  run('present','DEATH_QUOTES,COUNT_QUOTES,RETRY_QUOTES,FALL_GAG,nextRetryQuote');
const {deathQuote,TRAP_QUOTES,PROLOGUE}=window.NX_PRESENT;
lines(PROLOGUE,3);
assert.match(PROLOGUE.join(''),/九つ.*ナイン.*長生きしてね/);
// All 198 quips and retry messages must be distinct across categories as well.
lines([...DEATH_QUOTES,...RETRY_QUOTES,...FALL_GAG,
  ...Object.values(COUNT_QUOTES).flat(),...Object.values(TRAP_QUOTES).flat()],198);
assert.ok(Object.keys(TRAP_QUOTES).length>=40);
lines(FALL_GAG,6);
// Drive the public miss selector down each path. Change the permutation between
// refills so a naive shuffle would sometimes show the exact same line twice.
let random=0;
math.random=()=>random;
function checkBag(pool, draw) {
  let previous;
  for(const r of [0,.34,0,.18,0]) {
    random=r;
    const seen=new Set();
    for(let i=0;i<pool.length;i++){
      const next=draw();
      assert.ok(pool.includes(next),next);
      assert.notEqual(next,previous);
      previous=next;
      seen.add(next);
    }
    assert.equal(seen.size,pool.length);
  }
}
checkBag(RETRY_QUOTES,nextRetryQuote);
checkBag(DEATH_QUOTES,()=>deathQuote(8,'unknown'));
for(const n of [3,2,1]){
  lines(COUNT_QUOTES[n],4);
  checkBag(COUNT_QUOTES[n],()=>deathQuote(n,'laser'));
}
for (const key of ['pit','shift','dropfloor:glass','shot:crow','wall:truck','shadow','robo','press','bell','fakedoor','trapfloor:plate']) {
  assert.ok(TRAP_QUOTES[key], key);
}
for (const [key,pool] of Object.entries(TRAP_QUOTES)) {
  lines(pool,3);
  checkBag(pool,()=>deathQuote(8,key));
}
random=.52; // trap roll succeeds, then the fall-gag roll succeeds
for(const gag of FALL_GAG) assert.equal(deathQuote(8,'pit'),gag);
assert.ok(TRAP_QUOTES.pit.includes(deathQuote(8,'pit')));

for(const f of ['stages','stages-b','stages-c','stages-d']) run(f);
assert.equal(window.NX.STAGES.length,10);
const memory=[], looks=[];
for(const stage of window.NX.STAGES) {
  lines(stage.story,2); lines(stage.storyYou,2);
  assert.notEqual(stage.story.join(''),stage.storyYou.join(''));
  const here=[];
  stage.build(stub({B:blank,S:blank,look:(x,z,w,t)=>here.push(t),
    memory:(x,t)=>{ assert.equal(stage,window.NX.STAGES[9]); memory.push([x,t]); }}));
  lines(here,1);
  looks.push(...here);
}
lines(looks,16);
lines(memory.map(([,t])=>t),6);
assert.deepEqual(memory.map(([x])=>x),[300,1130,1640,1990,2400,2660]);
assert.match(memory.at(-1)[1],/長生きしてね/);

const {lines:ending,E,KANA_NUM}=run('ending','lines,E,KANA_NUM');
// Deaths survive a continue. In particular all nine lives may coexist with a nonzero count.
for(let left=1;left<=9;left++) for(const deaths of [9-left,18-left]) {
  Object.assign(E,{lookTo:0,lightTo:0,handTo:0,closer:false});
  const script=ending(deaths,left), text=script.map(([,t])=>t);
  lines(text,19);
  assert.ok(text.some(t=>t.includes(KANA_NUM[left-1])));
  assert.ok(text.some(t=>t.includes(deaths ? deaths+' 回' : '一度も死なず')));
  assert.equal(text.at(-2),'……おかえり　ナイン');
  assert.equal(text.at(-1),'ただいま');
  for(const [i,[who,,effect]] of script.entries()) {
    assert.ok(who==='cat'||who==='you');
    effect?.();
    assert.equal(E.lookTo,1);
    assert.equal(E.lightTo,Number(i>=script.length-2));
    assert.equal(E.handTo,E.lightTo);
    assert.equal(E.closer,i===script.length-1);
  }
}
console.log('Dialogue OK:', Object.keys(TRAP_QUOTES).length, 'trap keys / 10 story pairs / 16 observations / 6 memories / 18 ending paths');
