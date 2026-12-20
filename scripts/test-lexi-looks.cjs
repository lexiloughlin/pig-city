'use strict';
const assert = require('node:assert/strict');
const MainPig = require('../assets/js/main-pig');
const Looks = require('../assets/js/pig-looks');

async function main() {
  const config = MainPig.lexiPreset();
  const pig = { mainPig: 'local:lexi-test', preset_code: config.preset_code, skin: MainPig.toSkin(config) };
  const ordinary = { mainPig: 'local:ordinary', name: config.name, skin: MainPig.toSkin({ name: config.name }) };
  const before = structuredClone(pig);
  assert.equal(Looks.isLexi(pig.skin), true);
  assert.equal(Looks.isLexi(ordinary.skin), false, 'a matching name is never a preset');
  assert.equal(Looks.triggerLexi(ordinary, 'popcorn'), false);
  assert.equal(Looks.triggerLexi({ skin: pig.skin, preset_code: pig.preset_code }, 'popcorn'), false);
  assert.equal(Looks.triggerLexi(pig, 'unknown'), false);
  assert.equal(Looks.lexiPose(pig, { moving: true }).moving, true);
  assert.equal(Looks.lexiPose(pig, { moving: true, reducedMotion: true }).moving, false);
  assert.equal(Looks.lexiPose(pig, { sleep: true }).kind, 'blanket');
  assert.equal(Looks.lexiPose(pig, { overwhelmed: true }).kind, 'blanket');
  assert.equal(Looks.lexiPose(pig, { typing: true }).kind, 'typing');
  assert.equal(Looks.lexiPose(pig, { painting: true }).kind, 'painting');
  assert.equal(Looks.lexiPose(pig, { coffee: true }).kind, 'coffee');
  for (const kind of ['popcorn', 'delivery', 'kiss', 'typing', 'painting', 'phone', 'water', 'coffee', 'planning', 'blanket']) {
    assert.equal(Looks.triggerLexi(pig, kind), true);
    assert.equal(Looks.triggerLexi(pig, kind), false, 'repeated trigger should not restart a running pose');
    assert.equal(Looks.lexiPose(pig).kind, kind);
    assert.equal(Looks.lexiPose(pig, { reducedMotion: true }).jump, 0);
  }
  assert.deepEqual(pig, before, 'all animation state remains outside the resident/save');
  const copied = structuredClone(pig);
  assert.equal(Looks.lexiPose(copied).kind, null, 'restored resident does not inherit an expired animation');
  assert.equal(Looks.triggerLexi(copied, 'popcorn', 800), true);
  await new Promise(resolve => setTimeout(resolve, 75));
  assert.ok(Looks.lexiPose(copied).jump > 0, 'popcorn visibly lifts the founder from the ground');
  assert.equal(Looks.triggerLexi(copied, 'kiss', 250), true);
  await new Promise(resolve => setTimeout(resolve, 275));
  assert.equal(Looks.lexiPose(copied).kind, null);

  let calls = [];
  const ctx = new Proxy({}, { get: (target, key) => key in target ? target[key] : (...args) => calls.push([key, ...args]), set: (target, key, value) => { target[key] = value; return true; } });
  const draw = options => {
    calls = [];
    Looks.begin(ctx, pig.skin); Looks.back(ctx, pig.skin); Looks.coat(ctx, pig.skin); Looks.clothes(ctx, pig.skin);
    assert.equal(Looks.lexiEyes(ctx, pig.skin, options), true);
    assert.equal(Looks.lexiMuzzle(ctx, pig.skin, options), true);
    Looks.front(ctx, pig.skin, options); Looks.end(ctx, pig.skin);
    assert.equal(calls.filter(c => c[0] === 'save').length, calls.filter(c => c[0] === 'restore').length);
    return JSON.stringify(calls);
  };
  const staticLook = draw({});
  assert.equal(draw({}), staticLook, 'coat and wardrobe geometry are deterministic');
  const poses = ['popcorn', 'delivery', 'kiss', 'typing', 'painting', 'phone', 'water', 'coffee', 'planning', 'blanket'];
  const signatures = poses.map(kind => draw({ lexi: { kind, motion: true, time: 1, progress: .3 } }));
  assert.equal(new Set(signatures).size, poses.length, 'each action has its own artwork');
  assert.notEqual(draw({ lexi: { moving: true, time: 0 } }), draw({ lexi: { moving: true, time: .17 } }), 'walking bow changes with frame time');
  console.log('PASS Lexi founder appearance: explicit preset, wardrobe, animation geometry, reduced motion and runtime-only pose state');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
