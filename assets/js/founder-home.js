/* Lexi's optional personal cottage. Existing building and furniture checkpoint records remain authoritative. */
(function (root) {
  'use strict';
  const TYPE = 'lexi-cottage';
  const PRESET = 'lexi_founder_v1';
  const VERSION = 1;
  const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
  const art = (width, anchorY = .94) => ({ dir: 'founder-cottage', width, anchorY });
  const furniture = {
    'lexi-grand-piano': { name: 'Ivory grand piano', ic: '🎹', cat: 'floor', w: 3, d: 2, cost: 85, cozy: 4, sprite: art(118) },
    'lexi-office-desk': { name: 'Pink office desk with laptop, planner & coffee', ic: '💻', cat: 'floor', w: 3, d: 1, cost: 54, cozy: 4, sprite: art(118) },
    'lexi-easel': { name: 'Painting easel & flowers', ic: '🎨', cat: 'floor', w: 1, d: 1, cost: 26, cozy: 3, sprite: art(52) },
    'lexi-art-cart': { name: 'Artist supply cart', ic: '🖌️', cat: 'floor', w: 1, d: 1, cost: 22, cozy: 2, sprite: art(46) },
    'lexi-closet': { name: 'Walk-in wardrobe with pearl handbag', ic: '👜', cat: 'floor', hcat: 'bed', w: 2, d: 1, cost: 48, cozy: 3, sprite: art(90) },
    'lexi-vanity': { name: 'Makeup vanity with gold bracelets', ic: '💄', cat: 'floor', hcat: 'bed', w: 2, d: 1, cost: 42, cozy: 4, sprite: art(88) },
    'lexi-reading-nook': { name: 'Bible & cream reading chair', ic: '📖', cat: 'floor', w: 2, d: 1, cost: 34, cozy: 4, sprite: art(92) },
    'lexi-nightstand': { name: 'Pink phone & strawberry water bottle', ic: '🍓', cat: 'floor', hcat: 'bed', w: 1, d: 1, cost: 20, cozy: 2, sprite: art(48) },
    'lexi-hydrangeas': { name: 'Pink hydrangea balcony planter', ic: '🌸', cat: 'floor', w: 3, d: 1, cost: 28, cozy: 3, sprite: art(106) },
    'lexi-portrait-mochi': { name: 'Mochi portrait', ic: '🖼️', cat: 'wall', w: 1, cost: 16, cozy: 2, portrait: 1 },
    'lexi-portrait-poki': { name: 'Poki portrait', ic: '🖼️', cat: 'wall', w: 1, cost: 16, cozy: 2, portrait: 2 },
    'lexi-portrait-miso': { name: 'Miso portrait', ic: '🖼️', cat: 'wall', w: 1, cost: 16, cozy: 2, portrait: 3 },
    'lexi-portrait-toki': { name: 'Toki portrait', ic: '🖼️', cat: 'wall', w: 1, cost: 16, cozy: 2, portrait: 0 },
  };
  for (const value of Object.values(furniture)) Object.freeze(value);
  const FURNITURE = Object.freeze(furniture);
  // Three connected rows of rooms, 6×5 tiles each. Every door is accessible.
  const PLAN = Object.freeze({ W: 18, H: 15, rooms: Object.freeze([
    ['Living Room', 0, 0, 6, 5], ['Pink Office', 6, 0, 6, 5], ['Art Studio', 12, 0, 6, 5],
    ['Bedroom', 0, 5, 6, 5], ['Vanity & Walk-in Closet', 6, 5, 6, 5], ['Bible Reading Nook', 12, 5, 6, 5],
    ['Kitchen', 0, 10, 6, 5], ['Bathroom', 6, 10, 6, 5], ['Flower Balcony', 12, 10, 6, 5],
  ].map(Object.freeze)) });
  const STYLES = Object.freeze({
    'Living Room': { wall: 8, floor: 0, trim: 1, rug: 0 }, 'Pink Office': { wall: 0, floor: 0, trim: 1 },
    'Art Studio': { wall: 8, floor: 0, trim: 1 }, Bedroom: { wall: 0, floor: 8, trim: 3 },
    'Vanity & Walk-in Closet': { wall: 8, floor: 2, trim: 1 }, 'Bible Reading Nook': { wall: 8, floor: 0, trim: 1 },
    Kitchen: { wall: 0, floor: 7 }, Bathroom: { wall: 8, floor: 1 }, 'Flower Balcony': { wall: 8, floor: 0 },
  });
  // Local placements are explicit so saved user edits are never rebuilt from the template.
  const ITEMS = Object.freeze([
    ['lexi-grand-piano', 0, 0], ['rose-sofa', 3, 0], ['blossom-coffee-table', 4, 1], ['paw-monstera', 1, 3], ['scalloped-rug', 3, 1],
    ['lexi-portrait-mochi', 0, 2, 'v'], ['lexi-portrait-poki', 0, 3, 'v'], ['lexi-portrait-miso', 2, 0, 'u'], ['lexi-portrait-toki', 3, 0, 'u'],
    ['lexi-office-desk', 7, 0], ['chair', 8, 1], ['ivy-bookcase', 11, 0], ['scalloped-rug', 7, 1], ['lamp', 10, 3],
    ['lexi-easel', 13, 0], ['lexi-art-cart', 15, 0], ['paw-monstera', 17, 0], ['chair', 16, 3],
    ['gingham-bed', 0, 5], ['lexi-nightstand', 3, 5], ['paw-monstera', 5, 5], ['scalloped-rug', 0, 6],
    ['lexi-closet', 6, 5], ['paw-wardrobe', 10, 5], ['lexi-vanity', 7, 8], ['mirror', 10, 8],
    ['lexi-reading-nook', 15, 5], ['ivy-bookcase', 17, 8], ['lamp', 13, 6], ['scalloped-rug', 15, 6],
    ['mint-fridge', 0, 10], ['rose-range', 1, 10], ['sink', 3, 10], ['cafetable', 4, 12], ['chair', 4, 13],
    ['clawfoot-tub', 6, 10], ['rose-vanity', 10, 10], ['toilet', 10, 11], ['cabinet', 7, 13],
    ['lexi-hydrangeas', 15, 10], ['cafetable', 13, 12], ['chair', 13, 13], ['paw-monstera', 17, 13],
  ].map(Object.freeze));
  const ACTIVITIES = Object.freeze([
    { key: 'plan', name: 'Plan your day', items: ['lexi-office-desk'], pose: 'planning' },
    { key: 'type', name: 'Work on your laptop', items: ['lexi-office-desk'], pose: 'typing' },
    { key: 'coffee', name: 'Enjoy iced coffee', items: ['lexi-office-desk', 'cafetable'], pose: 'coffee' },
    { key: 'paint', name: 'Paint at the easel', items: ['lexi-easel'], pose: 'painting' },
    { key: 'makeup', name: 'Get ready at the vanity', items: ['lexi-vanity'], pose: null },
    { key: 'read', name: 'Read your Bible', items: ['lexi-reading-nook'], pose: 'planning' },
    { key: 'piano', name: 'Play the grand piano', items: ['lexi-grand-piano'], pose: null },
    { key: 'phone', name: 'Check your pink phone', items: ['lexi-nightstand'], pose: 'phone' },
    { key: 'water', name: 'Sip from your strawberry bottle', items: ['lexi-nightstand'], pose: 'water' },
    { key: 'blanket', name: 'Relax with a soft blanket', items: ['gingham-bed', 'rose-sofa'], pose: 'blanket' },
    { key: 'balcony', name: 'Enjoy the flower balcony', items: ['lexi-hydrangeas'], pose: null },
  ].map(Object.freeze));
  const isCottage = b => b?.type === TYPE;
  const binding = b => isCottage(b) && b.lexiHome?.version === VERSION && b.lexiHome.preset === PRESET && uuid(b.lexiHome.residentTrackingId) && uuid(b.trackingId) ? b.lexiHome : null;
  const ownerFor = (town, b) => {
    const id = binding(b)?.residentTrackingId;
    if (!id) return null;
    const matches = (town.pigs || []).filter(p => p.trackingId === id);
    return matches.length === 1 ? matches[0] : null;
  };
  function find(town, pig) {
    if (!uuid(pig?.trackingId)) return null;
    return (town.buildings || []).find(b => binding(b)?.residentTrackingId === pig.trackingId && ownerFor(town, b) === pig) || null;
  }
  function makeHouse() {
    const style = Object.fromEntries(Object.entries(STYLES).map(([name, value]) => [name, { ...value }]));
    const items = ITEMS.map(([k, x, y, wall]) => ({ k, x, y, ...(wall ? { wall } : {}), starter: true }));
    return { items, style, sel: 'Living Room', starterChecked: true };
  }
  function create(town, pig, x, y, buildingId) {
    if (!(pig?.mainPig && pig.preset_code === PRESET) || !uuid(pig.trackingId) || !uuid(buildingId) || !Number.isInteger(x) || !Number.isInteger(y) || find(town, pig)) return null;
    if (!(town.pigs || []).includes(pig) || (town.buildings || []).some(b => b.trackingId === buildingId)) return null;
    return { type: TYPE, trackingId: buildingId, x, y, t: 0, lvl: 1, room: { wall: 0, floor: 0, items: [] }, house: makeHouse(), lexiHome: { version: VERSION, residentTrackingId: pig.trackingId, preset: PRESET } };
  }
  // Preserve the ordinary assignment order. Only the owner moves, and previously unhoused residents may fill the vacancy.
  function applyAssignments(town, assigned, cap) {
    const vacancies = new Set();
    const owners = new Set();
    for (const b of town.buildings || []) {
      const pig = ownerFor(town, b);
      if (!pig || owners.has(pig.id)) continue;
      owners.add(pig.id);
      const old = assigned.get(pig.id);
      if (old && old !== b) vacancies.add(old);
      assigned.set(pig.id, b);
    }
    if (vacancies.size) for (const pig of town.pigs || []) {
      if (assigned.has(pig.id)) continue;
      for (const b of vacancies) {
        if ([...assigned.values()].filter(home => home === b).length < cap(b)) { assigned.set(pig.id, b); break; }
      }
    }
    return assigned;
  }
  const api = { TYPE, PRESET, VERSION, PLAN, STYLES, FURNITURE, ACTIVITIES, ITEMS, isCottage, binding, ownerFor, find, makeHouse, create, applyAssignments, uuid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigFounderHome = api;
})(globalThis);
