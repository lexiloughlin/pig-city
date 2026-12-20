'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const DW = require('../assets/js/daily-wheek.js');
const P1 = '11111111-1111-4111-8111-111111111111', P2 = '22222222-2222-4222-8222-222222222222', BABY = '33333333-3333-4333-8333-333333333333', B1 = '44444444-4444-4444-8444-444444444444';
const ev = (id, kind, entity_id, game_day, data = {}, game_time = 0) => ({ id, kind, entity_id, game_day, game_time, data });
const st = (id, name, job) => ({ state: { id, name, job: job || null } });
const events = [
  ev('r1', 'pig_registered', P1, 1, st(P1, 'Toki')), ev('r2', 'pig_registered', P2, 1, st(P2, 'Mochi')),
  ev('c1', 'pig_created', BABY, 3, st(BABY, 'Miso'), 10), ev('b1', 'birth', BABY, 3, { parent_ids: [P1, P2] }, 11),
  ev('x1', 'building_built', B1, 3, { state: { id: B1, type: 'cafe' } }, 12),
  ev('j0', 'pig_changed', P1, 2, st(P1, 'Toki', null), 5),
  ev('j1', 'pig_changed', P1, 3, st(P1, 'Toki', { building_id: B1, type: 'cafe' }), 13),
  ev('w1', 'wage_paid', P1, 3, { amount: 2 }, 14),
  ev('s1', 'town_snapshot', null, 3, { population: 3, buildings: 1, coins: 55 }, 0)
];
const issue = DW.buildIssue({ events, day: 3, townName: 'Test Town', buildingName: t => ({ cafe: 'Wheek Café' })[t] || t });
const heads = issue.headlines.map(h => h.headline);
assert.deepEqual(heads, ['Toki and Mochi welcome baby Miso', 'Wheek Café opens', 'Toki joins Wheek Café'], 'births outrank buildings; a birth is not also a "moves to town"; wages never make news');
assert.equal(issue.quiet, null, 'three headlines means no filler');
for (const h of issue.headlines) assert(events.some(e => e.id === h.event_id), 'every headline links to a real event');
assert.equal(issue.pigOfWeek.name, 'Miso', 'tied at 2 events each; ties break alphabetically so the choice is repeatable');

// quiet day uses only real numbers; empty town does not crash
const quiet = DW.buildIssue({ events: [events[8]], day: 3, townName: 'Test Town' });
assert.equal(quiet.headlines.length, 0); assert.match(quiet.quiet, /3 pigs, 1 building and 55 coins/);
const empty = DW.buildIssue({ events: [], day: 1 });
assert.deepEqual([empty.headlines.length, empty.quiet, empty.pigOfWeek], [0, null, null]);
{ const h = DW.buildIssue({ events: events.concat([ev('h1', 'hospital_admitted', P2, 4, { mode: 'ambulance' }), ev('h2', 'hospital_waiting', P1, 4, {}), ev('h3', 'hospital_discharged', P2, 4, { health_after: 99 }), ev('h4', 'hospital_admitted', P1, 4, { mode: 'walk' })]), day: 4 }).headlines.map(x => x.headline);
  assert.deepEqual(h.slice().sort(), ['An ambulance fetches Mochi', 'Mochi leaves the hospital healthy', 'Toki waits for a free hospital bed'], 'hospital stories; a walk-in admission alone is not news'); }
{ const h = DW.buildIssue({ events: events.concat([ev('s1', 'school_graduated', P1, 4, {}), ev('s2', 'school_full', null, 4, {}), ev('s3', 'school_day', P2, 4, { points_gained: 3 })]), day: 4 }).headlines.map(x => x.headline);
  assert.deepEqual(h.slice().sort(), ['The schoolhouse is full today', 'Toki graduates from school'], 'graduations and full classes make news; an ordinary school day does not'); }
assert.equal(DW.buildIssue({ events: [ev('o1', 'power_outage', B1, 3, { workplace_type: 'cafe' })], day: 3, buildingName: t => 'Wheek Café' }).headlines[0].headline, 'Wheek Café loses power');
// a day with no events shows no invented story
assert.equal(DW.buildIssue({ events, day: 9 }).headlines.length, 0);
// cap of 8, ranked by importance then recency
const many = Array.from({ length: 12 }, (_, i) => ev('m' + i, 'building_built', 'aaaaaaaa-aaaa-4aaa-8aaa-' + String(i).padStart(12, '0'), 5, { state: { type: 'cafe' } }, i));
const capped = DW.buildIssue({ events: many, day: 5 }).headlines;
assert.equal(capped.length, 8); assert.equal(capped[0].event_id, 'm11');
// renamed pig keeps the name recorded in the event history (names come from events, not live state)
assert.equal(DW.buildIssue({ events: [ev('r', 'pig_registered', P1, 1, st(P1, 'Old')), ev('l', 'job_left', P1, 2, {}, 1)], day: 2 }).headlines[0].headline, 'Old takes some time off');

// the SQL seed must mirror TEMPLATES
const sql = ['20261208080000_event_types_daily_wheek.sql', '20261208090000_power_grid.sql', '20261208100000_pig_hospital.sql', '20261208110000_pig_school.sql'].map(f => fs.readFileSync(path.join(__dirname, '../supabase/migrations', f), 'utf8')).join('\n');
for (const [code, t] of Object.entries(DW.TEMPLATES)) {
  const m = sql.match(new RegExp(`\\('${code}',\\s*'(\\w+)',\\s*'([^']*)',\\s*(\\d),`));
  assert(m, `${code} seeded`); assert.equal(m[1], t.category); assert.equal(m[2], t.template); assert.equal(+m[3], t.importance);
}
console.log('PASS Daily Wheek: real-event headlines, ranking and cap, quiet-day filler, empty town, linked event ids, renamed pigs, SQL seed matches');
