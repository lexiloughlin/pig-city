const assert = require('node:assert/strict');
const S = require('../assets/js/pig-school.js');
const sc = (id, x, y, lvl = 1, occupied = 0) => ({ id, x, y, lvl, occupied });
// opening hours: weekdays only
assert.equal(S.isOpen(9, false), true); assert.equal(S.isOpen(7.9, false), false); assert.equal(S.isOpen(14, false), false); assert.equal(S.isOpen(10, true), false);
// quality: no teacher is poor, a full staff room is best, never above 1
assert.equal(S.quality(0, 1), S.CONFIG.unstaffed_quality);
assert.ok(S.quality(1, 1) > S.quality(0, 1)); assert.equal(S.quality(2, 1), 1); assert.equal(S.quality(9, 1), 1);
assert.ok(S.learnRate(2, 3) > S.learnRate(2, 1) && S.learnRate(2, 1) > S.learnRate(0, 1));
// dispatch: walk inside coverage, bus outside, nearest open seat, queue when full, none without a school
assert.equal(S.dispatch({ x: 0, y: 0 }, [sc('a', 5, 0)]).mode, 'walk');
const bus = S.dispatch({ x: 0, y: 0 }, [sc('a', 30, 0)]); assert.equal(bus.mode, 'bus'); assert.ok(bus.eta_s > S.CONFIG.bus_dispatch_sec);
assert.ok(S.dispatch({ x: 0, y: 0 }, [sc('a', 60, 0)]).eta_s > bus.eta_s);
assert.equal(S.dispatch({ x: 0, y: 0 }, [sc('a', 18, 0, 3)]).mode, 'walk'); assert.equal(S.dispatch({ x: 0, y: 0 }, [sc('a', 18, 0, 1)]).mode, 'bus');
assert.equal(S.dispatch({ x: 0, y: 0 }, [sc('near', 3, 0, 1, 4), sc('far', 8, 0)]).school.id, 'far');
const q = S.dispatch({ x: 0, y: 0 }, [sc('a', 3, 0, 1, 4)]); assert.equal(q.queue, true); assert.equal(q.school.id, 'a');
assert.equal(S.dispatch({ x: 0, y: 0 }, []), null);
assert.deepEqual([1, 2, 3].map(S.seats), [4, 6, 8]); assert.equal(S.seats(undefined), 4); assert.equal(S.seats(99), 8);
// learning, grades, graduation exactly once, progress capped at 100
let st = S.newState();
let r = S.learn(st, { pig_id: 'p1', name: 'Miso', points: 10 }); assert.deepEqual([r.points, r.grade, r.graduated_now], [10, 0, false]);
r = S.learn(st, { pig_id: 'p1', points: 25 }); assert.equal(r.grade, 1);
r = S.learn(st, { pig_id: 'p1', points: 30 }); assert.equal(r.grade, 2);
r = S.learn(st, { pig_id: 'p1', points: 500 }); assert.deepEqual([r.points, r.grade, r.graduated_now], [100, 3, true]);
r = S.learn(st, { pig_id: 'p1', points: 50 }); assert.equal(r.graduated_now, false); assert.equal(st.graduates, 1);
assert.equal(S.learn(st, { pig_id: 'p2', points: -5 }).points, 0, 'learning never goes backwards');
S.endDay(st, 'p1'); S.endDay(st, 'p1'); assert.equal(st.pupils.p1.days, 2);
// a full class is only counted once per school per day
assert.equal(S.markFull(st, 's', 3), true); assert.equal(S.markFull(st, 's', 3), false); assert.equal(S.markFull(st, 's', 4), true); assert.equal(st.days_full, 2);
for (let i = 0; i < 100; i++) S.markFull(st, 's', 100 + i); assert.ok(Object.keys(st.full_day).length <= 41, 'the full-day memory stays small');
const sm = S.summary(st); assert.deepEqual([sm.pupils, sm.graduates], [2, 1]);
// old saves with no school state are fine
assert.equal(S.summary(undefined).pupils, 0); assert.equal(S.gradeName(3), 'Top of the Class'); assert.equal(S.gradeName(99), 'New pupil');
console.log('PASS Pig school engine: hours, teaching quality, walk/bus/queue, grades, one-time graduation, full-class counting, old saves');
