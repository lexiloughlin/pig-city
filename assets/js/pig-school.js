/* Pig School: seats, teachers, coverage, school bus trips, lessons, grades and graduation.
 *
 * Pure logic. The game owns the pigs and the buildings; this module decides which school a pupil attends, how they get
 * there (walk inside the coverage radius, school bus outside it), how well they learn (more teachers on duty teach
 * better; bigger schools teach faster) and keeps each pupil's progress. It creates no money and changes no wages, so
 * there is nothing to balance. Graduating is a badge and a happy moment, not an income boost (a first version).
 *
 * Values live in CONFIG (mirrored by the school_levels seed in supabase/migrations/20261208110000_pig_school.sql).
 * History rides the existing append-only gameplay_events log (school_day, school_graduated, school_full).
 */
(function (root) {
  'use strict';
  const CONFIG = {
    seats: [4, 6, 8],
    coverage_tiles: [10, 14, 20],
    teacher_slots: [2, 3, 4],
    learn_multiplier: [1, 1.5, 2],
    points_per_sec: 1.2,          // base learning per real second in class
    graduate_at: 100,
    grade_steps: [0, 30, 60],     // points at which a pupil reaches grade 1, 2, 3
    open_hour: 8, close_hour: 14, // game clock, weekdays only
    bus_tiles_per_sec: 6, bus_dispatch_sec: 4,
    unstaffed_quality: 0.3,       // no teacher on duty: pupils mostly play
    max_pupils: 60
  };
  const lvIdx = lv => Math.max(0, Math.min(2, (lv || 1) - 1));
  const seats = lv => CONFIG.seats[lvIdx(lv)];
  const coverage = lv => CONFIG.coverage_tiles[lvIdx(lv)];
  const teacherSlots = lv => CONFIG.teacher_slots[lvIdx(lv)];
  const multiplier = lv => CONFIG.learn_multiplier[lvIdx(lv)];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

  const isOpen = (hour, weekend) => !weekend && hour >= CONFIG.open_hour && hour < CONFIG.close_hour;
  // Teaching quality 0.3 to 1: nobody on duty is poor; a full staff room is best.
  const quality = (teachers, lv) => teachers > 0 ? round(0.6 + 0.4 * Math.min(1, teachers / teacherSlots(lv)), 2) : CONFIG.unstaffed_quality;
  const learnRate = (teachers, lv) => CONFIG.points_per_sec * quality(teachers, lv) * multiplier(lv);
  const gradeName = g => ['New pupil', 'Little Reader', 'Number Nibbler', 'Top of the Class'][g] || 'New pupil';

  function newState() { return { pupils: {}, bus_trips: 0, days_full: 0, graduates: 0, full_day: {} }; }
  const norm = s => { s = s || newState(); s.pupils = s.pupils || {}; s.bus_trips = s.bus_trips || 0; s.days_full = s.days_full || 0; s.graduates = s.graduates || 0; s.full_day = s.full_day || {}; return s; };

  // schools: [{id, x, y, lvl, occupied}] in tile units. Returns {school, mode, distance, eta_s}, {queue:true, school} when full, or null.
  function dispatch(pigTile, schools) {
    if (!schools || !schools.length) return null;
    const open = schools.filter(s => (s.occupied || 0) < seats(s.lvl)).sort((a, b) => dist(pigTile, a) - dist(pigTile, b));
    if (!open.length) return { queue: true, school: schools.slice().sort((a, b) => dist(pigTile, a) - dist(pigTile, b))[0] };
    const s = open[0], d = dist(pigTile, s);
    if (d <= coverage(s.lvl)) return { school: s, mode: 'walk', distance: round(d), eta_s: 0 };
    return { school: s, mode: 'bus', distance: round(d), eta_s: round(CONFIG.bus_dispatch_sec + d / CONFIG.bus_tiles_per_sec) };
  }
  const pupil = (state, id, name) => { state = norm(state); return state.pupils[id] || (state.pupils[id] = { name: name || '', points: 0, days: 0, graduated: false }); };
  // Add a lesson's learning; returns {points, grade, graduated_now}
  function learn(state, { pig_id, name, points }) {
    const p = pupil(state, pig_id, name);
    p.points = Math.min(CONFIG.graduate_at, p.points + Math.max(0, points));
    let graduatedNow = false;
    if (!p.graduated && p.points >= CONFIG.graduate_at) { p.graduated = true; graduatedNow = true; norm(state).graduates++; }
    return { points: round(p.points, 1), grade: gradeOf2(p.points), graduated_now: graduatedNow };
  }
  const gradeOf2 = points => (points >= CONFIG.graduate_at ? 3 : points >= CONFIG.grade_steps[2] ? 2 : points >= CONFIG.grade_steps[1] ? 1 : 0);
  function endDay(state, pig_id) { const p = pupil(state, pig_id); p.days++; return p.days; }
  // Count a full class once per school per game day (so the log is not spammed).
  function markFull(state, school_id, day) { state = norm(state); const k = school_id + ':' + day; if (state.full_day[k]) return false; state.full_day[k] = 1; state.days_full++; const keys = Object.keys(state.full_day); if (keys.length > 40) delete state.full_day[keys[0]]; return true; }
  function summary(state) {
    state = norm(state);
    const all = Object.values(state.pupils);
    return { pupils: all.length, graduates: state.graduates, bus_trips: state.bus_trips, days_full: state.days_full,
      avg_points: all.length ? Math.round(all.reduce((s, p) => s + p.points, 0) / all.length) : 0 };
  }
  const api = { CONFIG, seats, coverage, teacherSlots, multiplier, isOpen, quality, learnRate, gradeOf: gradeOf2, gradeName, newState, norm, dispatch, learn, endDay, markFull, summary, dist };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PigSchool = api;
})(typeof window !== 'undefined' ? window : globalThis);
