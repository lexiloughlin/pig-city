/* The Daily Wheek: a newspaper written from the town's gameplay event log.
 *
 * It only reads events that were really recorded (assets/js/gameplay-tracking.js); it never invents history.
 * Each headline links to the event it came from. Issues are derived on demand from the append-only log, so
 * nothing is stored twice. TEMPLATES mirrors the public.event_types seed in
 * supabase/migrations/20261208080000_event_types_daily_wheek.sql and 20261208090000_power_grid.sql (a test keeps the two in step).
 */
(function (root) {
  'use strict';
  const MAX_HEADLINES = 8;
  // kind -> { category, template, importance 1-5 }. Placeholders are filled from real event data only.
  const TEMPLATES = {
    birth:              { category: 'family',   template: '{parents} welcome baby {pig}', importance: 5 },
    location_built:     { category: 'town',     template: '{location} opens its doors', importance: 5 },
    building_built:     { category: 'town',     template: '{building} opens', importance: 4 },
    pig_created:        { category: 'family',   template: '{pig} moves to town', importance: 4 },
    job_filled:         { category: 'work',     template: '{pig} joins {building}', importance: 3 },
    city_need_changed:  { category: 'town',     template: '{need}: {status}', importance: 3 },
    job_left:           { category: 'work',     template: '{pig} takes some time off', importance: 2 },
    building_removed:   { category: 'town',     template: 'A {building} is cleared away', importance: 2 },
    power_outage:       { category: 'energy',   template: '{building} loses power', importance: 3 },
    hospital_discharged:{ category: 'health',   template: '{pig} leaves the hospital healthy', importance: 3 },
    hospital_waiting:   { category: 'health',   template: '{pig} waits for a free hospital bed', importance: 2 },
    school_graduated:   { category: 'school',   template: '{pig} graduates from school', importance: 3 },
    school_full:        { category: 'school',   template: 'The schoolhouse is full today', importance: 2 },
    hospital_ambulance: { category: 'health',   template: 'An ambulance fetches {pig}', importance: 2 }
  };
  const named = (map, id) => (id && map.get(id)) || null;
  const list = names => names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0] || '';
  const fill = (tpl, v) => tpl.replace(/\{(\w+)\}/g, (_, k) => v[k]);
  const human = s => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  // events: rows from the gameplay store ({id, kind, entity_id, game_day, game_time, data}). Pass the whole town history
  // so names and previous jobs can be looked up; only events on `day` become headlines.
  function buildIssue({ events, day, townName = 'Pig City', buildingName = t => human(t), summary = null }) {
    const all = (events || []).slice().sort((a, b) => a.game_day - b.game_day || a.game_time - b.game_time);
    const pigNames = new Map(), buildingTypes = new Map(), lastJob = new Map(), hasBirth = new Set();
    for (const e of all) if (e.kind === 'birth' && e.entity_id) hasBirth.add(e.entity_id);
    const cands = [];
    for (const e of all) {
      const st = e.data && e.data.state;
      if (/^pig_/.test(e.kind) && st && st.name && e.entity_id) pigNames.set(e.entity_id, st.name);
      if (/^building_/.test(e.kind) && st && st.type && e.entity_id) buildingTypes.set(e.entity_id, st.type);
      let item = null;
      if (e.game_day === day) {
        const T = k => TEMPLATES[k];
        if (e.kind === 'birth') {
          const parents = ((e.data && e.data.parent_ids) || []).map(id => named(pigNames, id)).filter(Boolean);
          const baby = named(pigNames, e.entity_id);
          if (baby) item = { kind: 'birth', headline: parents.length ? fill(T('birth').template, { parents: list(parents), pig: baby }).replace(/ welcome baby/, parents.length === 1 ? ' welcomes baby' : ' welcome baby') : `Baby ${baby} is born`, pigs: [e.entity_id] };
        } else if (e.kind === 'pig_created' && !hasBirth.has(e.entity_id) && st && st.name) {
          item = { kind: e.kind, headline: fill(T(e.kind).template, { pig: st.name }), pigs: [e.entity_id] };
        } else if (e.kind === 'building_built' && st && st.type) {
          item = { kind: e.kind, headline: fill(T(e.kind).template, { building: buildingName(st.type) }) };
        } else if (e.kind === 'location_built' && e.data && e.data.location) {
          item = { kind: e.kind, headline: fill(T(e.kind).template, { location: human(e.data.location) }) };
        } else if (e.kind === 'job_left' && named(pigNames, e.entity_id)) {
          item = { kind: e.kind, headline: fill(T(e.kind).template, { pig: named(pigNames, e.entity_id) }), pigs: [e.entity_id] };
        } else if (e.kind === 'building_removed' && buildingTypes.get(e.entity_id)) {
          item = { kind: e.kind, headline: fill(T(e.kind).template, { building: buildingName(buildingTypes.get(e.entity_id)) }) };
        } else if (e.kind === 'hospital_discharged' && named(pigNames, e.entity_id)) {
          item = { kind: e.kind, headline: fill(T(e.kind).template, { pig: named(pigNames, e.entity_id) }), pigs: [e.entity_id] };
        } else if (e.kind === 'hospital_waiting' && named(pigNames, e.entity_id)) {
          item = { kind: e.kind, headline: fill(T(e.kind).template, { pig: named(pigNames, e.entity_id) }), pigs: [e.entity_id] };
        } else if (e.kind === 'hospital_admitted' && e.data && e.data.mode === 'ambulance' && named(pigNames, e.entity_id)) {
          item = { kind: 'hospital_ambulance', headline: fill(T('hospital_ambulance').template, { pig: named(pigNames, e.entity_id) }), pigs: [e.entity_id] };
        } else if (e.kind === 'school_graduated' && named(pigNames, e.entity_id)) {
          item = { kind: e.kind, headline: fill(T(e.kind).template, { pig: named(pigNames, e.entity_id) }), pigs: [e.entity_id] };
        } else if (e.kind === 'school_full') {
          item = { kind: e.kind, headline: T(e.kind).template };
        } else if (e.kind === 'power_outage' && e.data && e.data.workplace_type) {
          item = { kind: e.kind, headline: fill(T(e.kind).template, { building: buildingName(e.data.workplace_type) }) };
        } else if (e.kind === 'city_need_changed' && e.data && e.data.name) {
          const text = e.data.status === 'unmet' ? 'the town needs more' : e.data.status === 'met' ? 'back on track' : null;
          if (text) item = { kind: e.kind, headline: e.data.status === 'unmet' ? `Town needs more ${String(e.data.name).toLowerCase()}` : `${e.data.name} are back on track` };
        }
      }
      // job_filled: a pig change where the job moved to a different building
      if (/^pig_(changed|created|registered)$/.test(e.kind) && st && e.entity_id) {
        const job = st.job && st.job.building_id || null, before = lastJob.get(e.entity_id) || null;
        if (e.kind === 'pig_changed' && job && job !== before && e.game_day === day && st.name) {
          item = { kind: 'job_filled', headline: fill(TEMPLATES.job_filled.template, { pig: st.name, building: buildingName(st.job.type) }), pigs: [e.entity_id] };
        }
        lastJob.set(e.entity_id, job);
      }
      if (item) cands.push({ ...item, event_id: e.id, importance: TEMPLATES[item.kind].importance, game_time: e.game_time });
    }
    cands.sort((a, b) => b.importance - a.importance || b.game_time - a.game_time);
    const headlines = cands.slice(0, MAX_HEADLINES);
    // Pig of the week: the pig named in the most headline-worthy events over the last 7 days (real data only).
    const tally = new Map();
    for (const e of all) {
      if (e.game_day > day || e.game_day <= day - 7 || !e.entity_id || !pigNames.has(e.entity_id)) continue;
      if (!['birth', 'pig_created', 'job_left', 'pig_changed'].includes(e.kind)) continue;
      tally.set(e.entity_id, (tally.get(e.entity_id) || 0) + 1);
    }
    const top = [...tally].sort((a, b) => b[1] - a[1] || String(pigNames.get(a[0])).localeCompare(String(pigNames.get(b[0]))))[0];
    const pigOfWeek = top ? { pig_id: top[0], name: pigNames.get(top[0]), events: top[1] } : null;
    const quiet = headlines.length < 3 ? quietLine(all, day, townName, summary) : null;
    return { day, townName, headlines, quiet, pigOfWeek };
  }
  // A quiet-day filler uses real numbers from that day's town snapshot (or the live summary), never a made-up story.
  function quietLine(all, day, townName, summary) {
    const snap = all.filter(e => e.kind === 'town_snapshot' && e.game_day <= day).pop();
    const s = (snap && snap.data) || summary;
    if (!s || !Number.isFinite(s.population)) return null;
    return `Quiet day in ${townName}: ${s.population} pig${s.population === 1 ? '' : 's'}, ${s.buildings} building${s.buildings === 1 ? '' : 's'} and ${s.coins} coins in the treasury.`;
  }
  const days = events => [...new Set((events || []).map(e => e.game_day))].sort((a, b) => b - a);
  const api = { TEMPLATES, MAX_HEADLINES, buildIssue, days };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DailyWheek = api;
})(typeof window !== 'undefined' ? window : globalThis);
