/* Founder Business Genius. A building-scoped relationship in the versioned town
   checkpoint; observed operations continue through the existing gameplay journal. */
(function (root) {
  'use strict';
  const PRESET = 'lexi_founder_v1';
  const VERSION = 1;
  const BONUS_BPS = 1000;
  const RATE = 1 + BONUS_BPS / 10000;
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const groups = {
    harvest: ['hay', 'water', 'garden'],
    batch: ['haymill', 'mochibakery'],
    sorting: ['post'],
    logistics: ['warehouse'],
    work: [
      'artstudio', 'artgallery', 'bank', 'cafe', 'salon', 'toys', 'sizzle-hotpot', 'lantern-night-market',
      'popcorn-kiosk', 'clover-produce-stand', 'diner', 'store', 'furniture', 'clothes', 'office', 'factory',
      'market', 'sushi', 'dealer', 'pcse', 'bbb', 'squealtopia', 'finoffice', 'bronsonbank', 'adamlaw',
      'tokiramen', 'misomarket', 'wheekcoffee', 'resorthotel', 'casino', 'resortpool', 'showstage',
      'lighthouse', 'marina', 'seafoodshop', 'ct_hayfuturesbank', 'ct_wheekcapital', 'ct_squeaklaw',
      'ct_carrotinsurance', 'ct_cavytrust', 'ct_pelletlogistics', 'ct_timothytech', 'ct_masakiinvest',
      'ct_oxbowrealty', 'ct_parsleypharma', 'ct_whiskermedia', 'ct_burrowmortgage', 'ct_veggiewheekfoods',
      'ct_hutchholdings', 'ct_bronsonenergy', 'ct_nibbleanalytics', 'ct_cheekycloud', 'ct_haystackexchange',
      'ct_guineagrid', 'ct_snoutconsulting', 'ct_adampartners', 'ct_popcornlabs', 'ct_lettucelogistics',
      'ct_cozycavyreit', 'ct_pokepayments', 'ct_tokitelecom', 'ct_mochiventures', 'ct_misosoupfoods',
      'ct_pigcivictower', 'ct_pigcitycapital'
    ]
  };
  const rules = Object.freeze(Object.fromEntries(Object.entries(groups).flatMap(([mode, types]) => types.map(type => [type, mode]))));
  const uuid = value => typeof value === 'string' && UUID.test(value);
  const integer = value => Number.isSafeInteger(value) && value >= 0;
  const isFounder = pig => !!pig && pig.preset_code === PRESET && typeof pig.mainPig === 'string' && pig.mainPig.length > 0;
  const sites = town => [...(town?.buildings || []), ...(town?.city || []), ...(town?.park?.rides || [])];
  const eligible = building => !!building && Object.hasOwn(rules, building.type);
  function record(building) {
    const a = building?.founderManager;
    return a && a.version === VERSION && uuid(a.assignment_id) && uuid(a.manager_tracking_id) && integer(a.manager_citizen_id)
      && a.preset_code === PRESET && a.rate_bps === BONUS_BPS && integer(a.day) && a.day >= 1
      && Number.isFinite(a.time) && a.time >= 0 && typeof a.created_at === 'string' && Number.isFinite(Date.parse(a.created_at)) ? a : null;
  }
  function manager(town, building) {
    if (!eligible(building)) return null;
    const a = record(building);
    if (!a) return null;
    return (town?.pigs || []).find(pig => isFounder(pig) && pig.id === a.manager_citizen_id && pig.trackingId === a.manager_tracking_id) || null;
  }
  const rate = (town, building) => manager(town, building) ? RATE : 1;
  const mode = (town, building) => building?.type === 'mochibakery' && town?.economyBeta !== true ? 'work' : rules[building?.type];
  function metadata(town, building, units = 1) {
    const pig = manager(town, building), a = record(building);
    if (!pig || !integer(units) || units < 1) return null;
    return { founder_assignment_id: a.assignment_id, founder_manager_id: a.manager_tracking_id, founder_citizen_id: a.manager_citizen_id,
      founder_rate_bps: a.rate_bps, founder_mode: mode(town, building), founder_units: units };
  }
  function context(raw, units = raw?.founder_units) {
    if (!raw || !uuid(raw.founder_assignment_id) || !uuid(raw.founder_manager_id) || !integer(raw.founder_citizen_id)
      || raw.founder_rate_bps !== BONUS_BPS || !Object.hasOwn(groups, raw.founder_mode) || !integer(units) || units < 1) return null;
    return { founder_assignment_id: raw.founder_assignment_id, founder_manager_id: raw.founder_manager_id,
      founder_citizen_id: raw.founder_citizen_id, founder_rate_bps: BONUS_BPS, founder_mode: raw.founder_mode, founder_units: units };
  }
  function assign(town, building, pig, day, time, createId = () => root.crypto.randomUUID(), now = () => new Date().toISOString()) {
    if (!eligible(building) || !sites(town).includes(building) || !uuid(building.trackingId) || building.founderManager !== undefined
      || !isFounder(pig) || !town.pigs.includes(pig) || !uuid(pig.trackingId) || !integer(pig.id) || !integer(day) || day < 1 || !Number.isFinite(time) || time < 0) return null;
    const assignment = { version: VERSION, assignment_id: createId(), manager_tracking_id: pig.trackingId,
      manager_citizen_id: pig.id, preset_code: PRESET, rate_bps: BONUS_BPS, day, time, created_at: now() };
    if (!record({ founderManager: assignment })) return null;
    building.founderManager = assignment;
    return { ...assignment, building_id: building.trackingId, building_type: building.type, founder_mode: mode(town, building) };
  }
  function release(town, building) {
    const a = record(building);
    if (!a || !sites(town).includes(building)) return null;
    delete building.founderManager;
    return { ...a, building_id: building.trackingId, building_type: building.type, founder_mode: mode(town, building) };
  }
  const api = { PRESET, VERSION, BONUS_BPS, RATE, rules, eligible, isFounder, record, manager, rate, mode, metadata, context, assign, release };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigFounderBusiness = api;
})(globalThis);
