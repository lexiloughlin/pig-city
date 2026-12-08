'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const SaveHistory = require('../assets/js/save-history');
const Simulation = require('../assets/js/simulation');
const { desktopHistory } = require('../electron/save-history');

const values = new Map();
const storage = {
  get length() { return values.size; },
  key: index => [...values.keys()][index] ?? null,
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: key => values.delete(key),
};

const original = {
  townName: 'Original City', pigs: [{ id: 12, trackingId: 'stable-pig' }], buildings: [{
    type: 'hutch', house: { items: [{ type: 'bed', x: 2, y: 4, rot: 1 }] },
  }],
  city: [{ type: 'bakery' }], economy: { inventory: ['stable-stock'] }, coins: 40,
};
const legacyText = JSON.stringify({ pigcity: 1, town: original });
const bytes = JSON.stringify({ ...original, schema: Simulation.SCHEMA });
const future = JSON.stringify({ ...original, schema: Simulation.SCHEMA + 1 });
const timestamp = Date.now();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pig-city-checkpoints-'));

function roundTrip(makeStore) {
  let store = makeStore();
  const manual = store.archive(legacyText, 'manual', { now: timestamp });
  const prior = store.archive(bytes, 'before-restore', { now: timestamp + 1 });
  const protectedFuture = store.archive(future, 'before-import', { now: timestamp + 2 });
  assert.throws(() => SaveHistory.prepareRestore(store.read(protectedFuture)), /Update Pig City/);
  assert.throws(() => SaveHistory.prepareRestore('{"pigs":[null],"buildings":[]}'), /Invalid Pig City town/);
  assert.throws(() => SaveHistory.prepareRestore('{"pigs":[],"buildings":[],"city":{}}'), /Invalid Pig City town/);
  assert.throws(() => SaveHistory.prepareRestore('{"pigs":[],"buildings":[],"park":{"rides":[null]}}'), /Invalid Pig City town/);
  assert.throws(() => SaveHistory.prepareRestore('{"pigs":[],"buildings":[],"roads":{"home":1}}'), /Invalid Pig City town/);
  assert.throws(() => SaveHistory.prepareRestore('{"schema":0,"pigs":[],"buildings":[]}'), /Invalid save version/);
  assert.throws(() => store.archive('{', 'manual'), /JSON/);
  JSON.parse(SaveHistory.prepareRestore(store.read(manual)));
  assert.deepEqual(JSON.parse(SaveHistory.prepareRestore(store.read(manual))),
    { ...original, tcbParty: true, clock: 0, time: 0, schema: Simulation.SCHEMA });
  assert.equal(store.read('../town'), null);
  for (let i = 0; i < 8; i++) {
    store.archive(JSON.stringify({ ...original, coins: i }), 'auto', { now: timestamp + 5 + i * 1000, interval: 1000 });
  }
  assert.equal(store.archive(bytes, 'auto', { now: timestamp + 7500, interval: 1000 }), null);
  store = makeStore(); // new page/app instance
  assert.equal(store.read(manual), legacyText);
  assert.equal(store.read(prior), bytes);
  assert.equal(store.read(protectedFuture), future);
  const available = store.list();
  assert.equal(available.find(entry => entry.id === manual).buildings, 2);
  assert.equal(available.filter(entry => entry.reason === 'auto').length, 4);
  assert.equal(Object.hasOwn(available[0], 'state'), false); // list does not carry full saves
}
try {
  roundTrip(() => SaveHistory.browser(storage));
  const initial = new Map(values);
  const limited = SaveHistory.browser({ ...storage, setItem() { throw Error('Quota exceeded'); } });
  assert.throws(() => limited.archive(JSON.stringify({ ...original, coins: 52 }), 'before-reset'), /Quota exceeded/);
  assert.deepEqual(values, initial);
  roundTrip(() => desktopHistory(dir));
  for (const name of fs.readdirSync(path.join(dir, 'History'))) assert.match(name, /\.json$/);
  console.log('PASS save history: immutable checkpoints, recent autosaves, old-wrapped save restore, future lock, invalid payload and storage failure');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
