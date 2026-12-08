/* Pig Hospital: coverage, triage, ambulance trips and patient records.
 *
 * Pure logic. The game owns the pigs and the beds; this module decides WHICH hospital a sick pig goes to, HOW it gets there
 * (walk inside the coverage radius, ambulance outside it), who is seen first when beds are full, and keeps the patient
 * records. It creates no money, so there is nothing to balance: hospital stays are free, as they always were.
 *
 * Values live in CONFIG (mirrored by the hospital_levels seed in supabase/migrations/20261208100000_pig_hospital.sql).
 * History rides the existing append-only gameplay_events log (hospital_admitted, hospital_discharged, hospital_waiting).
 */
(function (root) {
  'use strict';
  const CONFIG = {
    sick_below: 60,            // a pig this unwell goes for treatment
    discharge_health: 98,      // and leaves when this well (and fed and watered)
    discharge_need: 85,
    heal_per_sec: 9,           // base health regained per real second, times the level multiplier
    level_mult: [1, 1.5, 2],
    beds: [3, 4, 6],
    coverage_tiles: [10, 14, 20],   // within this distance a pig walks in; further out an ambulance fetches it
    ambulance_tiles_per_sec: 6,
    ambulance_dispatch_sec: 4,
    max_records: 60
  };
  const lvIdx = lv => Math.max(0, Math.min(2, (lv || 1) - 1));
  const beds = lv => CONFIG.beds[lvIdx(lv)];
  const coverage = lv => CONFIG.coverage_tiles[lvIdx(lv)];
  const healRate = lv => CONFIG.heal_per_sec * CONFIG.level_mult[lvIdx(lv)];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

  function newState() { return { records: [], waiting: {}, visits: 0, ambulance_trips: 0, total_stay_s: 0, total_gain: 0 }; }
  const norm = s => { s = s || newState(); s.records = s.records || []; s.waiting = s.waiting || {}; s.visits = s.visits || 0; s.ambulance_trips = s.ambulance_trips || 0; s.total_stay_s = s.total_stay_s || 0; s.total_gain = s.total_gain || 0; return s; };

  // hospitals: [{id, x, y, lvl, occupied}] in tile coordinates. pig: {x, y} in tiles.
  // Returns {hospital, mode:'walk'|'ambulance', distance, eta_s} or {queue:true, hospital} when every bed is taken, or null with no hospital.
  function dispatch(pigTile, hospitals) {
    if (!hospitals || !hospitals.length) return null;
    const open = hospitals.filter(h => (h.occupied || 0) < beds(h.lvl)).sort((a, b) => dist(pigTile, a) - dist(pigTile, b));
    if (!open.length) {
      const near = hospitals.slice().sort((a, b) => dist(pigTile, a) - dist(pigTile, b))[0];
      return { queue: true, hospital: near, distance: round(dist(pigTile, near)) };
    }
    const h = open[0], d = dist(pigTile, h);
    if (d <= coverage(h.lvl)) return { hospital: h, mode: 'walk', distance: round(d), eta_s: 0 };
    return { hospital: h, mode: 'ambulance', distance: round(d), eta_s: round(CONFIG.ambulance_dispatch_sec + d / CONFIG.ambulance_tiles_per_sec) };
  }
  // Sickest first. waiting: [{id, health}]
  const triage = waiting => waiting.slice().sort((a, b) => a.health - b.health || String(a.id).localeCompare(String(b.id)));

  function admit(state, { pig_id, name, day, health, hospital_id, mode, hospital_lvl }) {
    state = norm(state);
    delete state.waiting[pig_id];
    state.visits++; if (mode === 'ambulance') state.ambulance_trips++;
    const rec = { pig_id, name, hospital_id, admitted_day: day, health_in: Math.round(health), mode: mode || 'walk', lvl: hospital_lvl || 1, stay_s: 0, health_out: null, discharged_day: null };
    state.records.push(rec);
    if (state.records.length > CONFIG.max_records) state.records.splice(0, state.records.length - CONFIG.max_records);
    return rec;
  }
  function discharge(state, { pig_id, day, health, stay_s }) {
    state = norm(state);
    const rec = state.records.slice().reverse().find(r => r.pig_id === pig_id && r.discharged_day == null);
    if (!rec) return null;
    rec.discharged_day = day; rec.health_out = Math.round(health); rec.stay_s = Math.round(stay_s || 0);
    state.total_stay_s += rec.stay_s; state.total_gain += Math.max(0, rec.health_out - rec.health_in);
    return rec;
  }
  function wait(state, pig_id, day) { state = norm(state); if (state.waiting[pig_id] == null) { state.waiting[pig_id] = day; return true; } return false; }
  function summary(state) {
    state = norm(state);
    const done = state.records.filter(r => r.discharged_day != null);
    return {
      visits: state.visits, ambulance_trips: state.ambulance_trips,
      in_ward: state.records.filter(r => r.discharged_day == null).length,
      waiting: Object.keys(state.waiting).length,
      avg_stay_s: done.length ? Math.round(state.total_stay_s / done.length) : 0,
      avg_gain: done.length ? Math.round(state.total_gain / done.length) : 0
    };
  }
  const api = { CONFIG, beds, coverage, healRate, newState, norm, dispatch, triage, admit, discharge, wait, summary, dist };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PigHospital = api;
})(typeof window !== 'undefined' ? window : globalThis);
