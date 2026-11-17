'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function systems() {
  // Browsers expose #toast as a named global; it must never be called as a function.
  const element = {nodeType: 1};
  const context = vm.createContext({console, Date, Math, toast: element, window: {toast: element}});
  for (const file of ['game-systems.js', 'game-systems-integration.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js', file), 'utf8'), context);
  }
  return {core: vm.runInContext('GameSystems', context), integration: vm.runInContext('GameSystemsIntegration', context), context, element};
}

const tests = [];
function test(name, run) { tests.push([name, run]); }

test('event, tier and achievement notifications use the supplied callback, never #toast', () => {
  const {core, integration, context, element} = systems();
  const messages = [], town = {coins: 123, pigs: [], buildings: []};
  integration.initialize(town, {notify: message => messages.push(message)});
  town.nextEventTime = Date.now() - 1000;
  core.selectRandomEvent = () => ({id: 'test', name: 'Test event', desc: 'Recorded once', effect: 'coins', value: 7});
  core.checkAchievements = () => ({achievement: {name: 'Test achievement'}});
  integration.update(town, town.pigs, 1);
  assert.equal(town.coins, 130);
  assert.equal(town.events.length, 1);
  assert.equal(messages.length, 3);
  assert.match(messages[0], /Test event: Recorded once/);
  assert.match(messages[1], /Hamlet/);
  assert.match(messages[2], /Test achievement/);
  assert(town.nextEventTime > Date.now());
  assert.equal(context.window.toast, element);
  core.checkAchievements = () => null;
  integration.update(town, town.pigs, 1);
  assert.equal(messages.length, 3, 'completed events/tiers must not repeat');
});

test('standalone systems work without a UI notifier', () => {
  const {integration} = systems(), town = {pigs: [], buildings: []};
  integration.initialize(town);
  assert.doesNotThrow(() => integration.update(town, [], 1));
});

test('happiness display uses live Joy, including zero and immediate care changes', () => {
  const {integration} = systems();
  const pig = {id: 1, joy: 0, needs: {hunger: 70, energy: 70, happiness: 70, social: 70}, custom: {keep: true}};
  assert.match(integration.formatNeedsUI(pig), /Happiness: 🔴 0%/);
  pig.joy = 34.6;
  assert.match(integration.formatNeedsUI(pig), /Happiness: 🔴 35%/);
  pig.joy = 100;
  assert.match(integration.formatNeedsUI(pig), /Happiness: 🟢 100%/);
  assert.deepEqual(pig.custom, {keep: true});
});

test('enhancement ticks mirror core Joy without adding a second decay or room boost', () => {
  const {core} = systems();
  for (const joy of [0, 27, 100]) {
    const pig = {joy, food: 90, water: 90, room: {}, lastRoomTime: 1,
      needs: {hunger: 70, energy: 70, happiness: 70, social: 70, custom: 12}};
    core.updatePigNeeds(pig, 60);
    assert.equal(pig.joy, joy);
    assert.equal(pig.needs.happiness, joy);
    assert.equal(pig.needs.custom, 12);
  }
});

test('happiness events and interactions change the same value used by core gameplay', () => {
  const {core, integration} = systems();
  const pig = {id: 1, joy: 0}, other = {id: 2, joy: 95};
  core.triggerRandomEvent({}, [pig], {id: 'happy', name: 'Happy', effect: 'happiness', value: 20});
  assert.equal(pig.joy, 20);
  assert.equal(pig.needs.happiness, 20);
  integration.recordInteraction(pig, null, 'pet');
  assert.equal(pig.joy, 35);
  integration.recordInteraction(pig, other, 'date');
  assert.equal(pig.joy, 55);
  assert.equal(other.joy, 100);
  assert.match(integration.formatNeedsUI(pig), /Happiness: 🟠 55%/);
});

test('legacy needs-only pigs retain their value and unknown saved fields', () => {
  const {core, integration} = systems();
  const pig = {needs: {hunger: 20, energy: 40, happiness: 65, social: 30}, custom: {keep: true}};
  assert.match(integration.formatNeedsUI(pig), /Happiness: 🟡 65%/);
  core.updatePigNeeds(pig, 1);
  assert(pig.needs.happiness < 65);
  assert.equal(pig.joy, undefined);
  assert.deepEqual(pig.custom, {keep: true});
});

let failures = 0;
for (const [name, run] of tests) {
  try { run(); console.log('PASS', name); }
  catch (error) { failures++; console.error('FAIL', name, error.message); }
}
process.exitCode = failures ? 1 : 0;
