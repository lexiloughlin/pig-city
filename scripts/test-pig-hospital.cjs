const assert = require('node:assert/strict');
const H = require('../assets/js/pig-hospital.js');
const hosp = (id, x, y, lvl = 1, occupied = 0) => ({ id, x, y, lvl, occupied });
// nearby pigs walk, far pigs get an ambulance, with an eta that grows with distance
let d = H.dispatch({ x: 0, y: 0 }, [hosp('a', 5, 0)]);
assert.equal(d.mode, 'walk'); assert.equal(d.eta_s, 0);
d = H.dispatch({ x: 0, y: 0 }, [hosp('a', 30, 0)]);
assert.equal(d.mode, 'ambulance'); assert.ok(d.eta_s > H.CONFIG.ambulance_dispatch_sec);
const far2 = H.dispatch({ x: 0, y: 0 }, [hosp('a', 60, 0)]); assert.ok(far2.eta_s > d.eta_s);
// a bigger hospital covers more ground
assert.equal(H.dispatch({ x: 0, y: 0 }, [hosp('a', 18, 0, 3)]).mode, 'walk');
assert.equal(H.dispatch({ x: 0, y: 0 }, [hosp('a', 18, 0, 1)]).mode, 'ambulance');
// nearest hospital with a free bed wins; full ones are skipped
assert.equal(H.dispatch({ x: 0, y: 0 }, [hosp('near', 3, 0, 1, 3), hosp('far', 8, 0)]).hospital.id, 'far');
assert.equal(H.dispatch({ x: 0, y: 0 }, [hosp('far', 8, 0), hosp('near', 3, 0)]).hospital.id, 'near');
// every bed taken: the pig queues for the nearest hospital
const q = H.dispatch({ x: 0, y: 0 }, [hosp('a', 3, 0, 1, 3), hosp('b', 9, 0, 2, 4)]);
assert.equal(q.queue, true); assert.equal(q.hospital.id, 'a');
assert.equal(H.dispatch({ x: 0, y: 0 }, []), null);
// beds, coverage and healing scale with level
assert.deepEqual([1, 2, 3].map(H.beds), [3, 4, 6]);
assert.ok(H.coverage(3) > H.coverage(2) && H.coverage(2) > H.coverage(1));
assert.ok(H.healRate(3) > H.healRate(1));
assert.equal(H.beds(undefined), 3); assert.equal(H.beds(99), 6);
// triage: sickest first, stable tie-break
assert.deepEqual(H.triage([{ id: 'b', health: 30 }, { id: 'a', health: 30 }, { id: 'c', health: 10 }]).map(p => p.id), ['c', 'a', 'b']);
// records: admit, wait, discharge, summary
let s = H.newState();
H.wait(s, 'p1', 2); assert.equal(H.wait(s, 'p1', 2), false, 'only the first wait is recorded');
assert.equal(H.summary(s).waiting, 1);
H.admit(s, { pig_id: 'p1', name: 'Mochi', day: 2, health: 40, hospital_id: 'a', mode: 'ambulance' });
H.admit(s, { pig_id: 'p2', name: 'Toki', day: 2, health: 50, hospital_id: 'a', mode: 'walk' });
let sm = H.summary(s); assert.deepEqual([sm.visits, sm.ambulance_trips, sm.in_ward, sm.waiting], [2, 1, 2, 0]);
H.discharge(s, { pig_id: 'p1', day: 3, health: 99, stay_s: 10 });
H.discharge(s, { pig_id: 'p2', day: 3, health: 98, stay_s: 6 });
sm = H.summary(s); assert.equal(sm.in_ward, 0); assert.equal(sm.avg_stay_s, 8); assert.equal(sm.avg_gain, Math.round(((99 - 40) + (98 - 50)) / 2));
assert.equal(H.discharge(s, { pig_id: 'nobody', day: 3, health: 99 }), null);
// a returning patient closes their own open visit only
H.admit(s, { pig_id: 'p1', name: 'Mochi', day: 5, health: 30, hospital_id: 'a' });
H.discharge(s, { pig_id: 'p1', day: 6, health: 100, stay_s: 4 });
assert.equal(s.records.filter(r => r.pig_id === 'p1' && r.discharged_day != null).length, 2);
// old saves with no hospital state are fine, and records are capped
assert.equal(H.summary(undefined).visits, 0);
const big = H.newState(); for (let i = 0; i < 200; i++) H.admit(big, { pig_id: 'p' + i, day: 1, health: 20, hospital_id: 'a' });
assert.equal(big.records.length, H.CONFIG.max_records); assert.equal(big.visits, 200);
console.log('PASS Pig hospital engine: dispatch walk/ambulance/queue, level scaling, triage, records, old saves');
