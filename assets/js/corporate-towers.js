/* Corporate towers: 30 Job City office buildings, each with its own look, lobby and office floor.
   Definitions here are the runtime copy of public.corporate_tower_definitions (see the
   20261208070000_corporate_towers migration); scripts/test-corporate-towers.cjs keeps them in sync. */
(function (root) {
  'use strict';

  // Sectors decide the work, the pay, the lobby furniture and the wall art.
  const sectors = {
    bank:      { cls: 'Bank', job: 'Banker', emoji: '💰', pay: 5, every: 5, zone: 'down', acts: ['work', 'shop'], spend: 3, rack: ['LEDGERS', ['📒', '💳', '🪙']], wall: ['vault', 'medal'], motto: 'YOUR HAY IS SAFE HERE', fix: ['Check the vault ledger', 'view', 'bank'] },
    law:       { cls: 'Law firm', job: 'Lawyer', emoji: '⚖️', pay: 4, every: 5, zone: 'down', acts: ['work', 'shop'], spend: 3, rack: ['CASE FILES', ['📜', '⚖️', '🖋️']], wall: ['scales', 'columns'], motto: 'JUSTICE FOR ALL PIGS', fix: ['Check today’s appointments', 'sales'] },
    tech:      { cls: 'Tech company', job: 'Coder', emoji: '💻', pay: 4, every: 5, zone: 'down', rack: ['SERVER RACK', ['💾', '🖥️', '🔌']], wall: ['lights', 'medal'], motto: 'SHIP IT, SQUEAK IT', fix: ['Read the team activity board', 'staff'] },
    insurance: { cls: 'Insurance office', job: 'Underwriter', emoji: '🛡️', pay: 4, every: 5, zone: 'down', acts: ['work'], spend: 2, rack: ['POLICIES', ['📋', '🛡️', '🖊️']], wall: ['medal', 'lights'], motto: 'COVERED, COZY, CALM', fix: ['Review a policy', 'inspect', 'Every guinea pig burrow in town is covered against rainy days.'] },
    logistics: { cls: 'Logistics hub', job: 'Dispatcher', emoji: '🚚', pay: 3, every: 5, zone: 'down', rack: ['PARCELS', ['📦', '🏷️', '🧾']], wall: ['lights', 'banner'], motto: 'HAY DELIVERED ON TIME', fix: ['Read the dispatch sheet', 'warehouse'] },
    pharma:    { cls: 'Pharma lab', job: 'Lab Tech', emoji: '🧪', pay: 4, every: 6, zone: 'down', rack: ['SAMPLES', ['🧪', '💊', '🔬']], wall: ['lights', 'medal'], motto: 'GOOD HEALTH, SMALL PAWS', fix: ['Read the lab board', 'inspect', 'Today’s batch: vitamin C chews for every pig in town.'] },
    media:     { cls: 'Media studio', job: 'Producer', emoji: '🎬', pay: 3, every: 5, zone: 'down', rack: ['EQUIPMENT', ['🎙️', '📷', '🎞️']], wall: ['lights', 'banner'], motto: 'ON AIR WITH THE WHEEKS', fix: ['Check the broadcast board', 'inspect', 'The evening show is Wheek News at Six.'] },
    realty:    { cls: 'Real estate office', job: 'Agent', emoji: '🏡', pay: 3, every: 5, zone: 'down', acts: ['work', 'shop'], spend: 2, rack: ['LISTINGS', ['🏠', '🔑', '📐']], wall: ['banner', 'medal'], motto: 'FIND YOUR BURROW', fix: ['Browse the listings board', 'inspect', 'Three burrows, one farmhouse and a sunny corner loft are listed.'] },
    energy:    { cls: 'Energy company', job: 'Engineer', emoji: '⚡', pay: 5, every: 5, zone: 'down', rack: ['METERS', ['⚡', '🔋', '☀️']], wall: ['lights', 'medal'], motto: 'POWERING EVERY BURROW', fix: ['Read the grid meters', 'inspect', 'Hay-gas, wind and rooftop solar are all feeding the grid today.'] },
    foods:     { cls: 'Food company', job: 'Food Scientist', emoji: '🥬', pay: 3, every: 5, zone: 'com', rack: ['TASTE TESTS', ['🥕', '🥬', '🫑']], wall: ['lights', 'banner'], motto: 'FRESH FROM THE FIELD', fix: ['Taste the test batch', 'inspect', 'Today’s test kitchen batch is crunchy carrot-and-parsley chips.'] },
    consulting:{ cls: 'Consulting firm', job: 'Consultant', emoji: '📈', pay: 4, every: 5, zone: 'down', rack: ['CASE BINDERS', ['📊', '🗂️', '💡']], wall: ['banner', 'medal'], motto: 'SMART MOVES, SMALL PAWS', fix: ['Open the strategy board', 'inspect', 'The whiteboard says: grow slowly, save hay, never skip lunch.'] },
    analytics: { cls: 'Analytics firm', job: 'Analyst', emoji: '📊', pay: 4, every: 5, zone: 'down', rack: ['DASHBOARDS', ['📊', '📈', '🧮']], wall: ['lights', 'medal'], motto: 'DATA, DIGESTED', fix: ['Read market prices', 'view', 'pcse'] },
    exchange:  { cls: 'Exchange', job: 'Trader', emoji: '📈', pay: 4, every: 5, zone: 'down', rack: ['TICKERS', ['📈', '📉', '🔔']], wall: ['columns', 'medal'], motto: 'OPEN BELL, OPEN HAY', fix: ['Open the stock exchange', 'view', 'pcse'] },
    fintech:   { cls: 'Payments company', job: 'Payments Associate', emoji: '💳', pay: 4, every: 5, zone: 'down', rack: ['TERMINALS', ['💳', '📲', '🧾']], wall: ['lights', 'banner'], motto: 'TAP, SQUEAK, PAID', fix: ['Open the payments dashboard', 'view', 'bank'] },
    telecom:   { cls: 'Telecom company', job: 'Network Tech', emoji: '📡', pay: 4, every: 5, zone: 'down', rack: ['ANTENNAS', ['📡', '📞', '🔌']], wall: ['lights', 'banner'], motto: 'EVERY PIG CONNECTED', fix: ['Check the signal map', 'inspect', 'Every burrow in town has three bars today.'] },
    venture:   { cls: 'Venture firm', job: 'Associate', emoji: '🚀', pay: 4, every: 5, zone: 'down', rack: ['PITCH DECKS', ['🚀', '💡', '🌱']], wall: ['banner', 'medal'], motto: 'BACKING BOLD PIGS', fix: ['Read the pitch board', 'inspect', 'Three seed-stage pitches are waiting for a decision.'] },
    civic:     { cls: 'Civic office', job: 'Civic Clerk', emoji: '🏛️', pay: 3, every: 6, zone: 'down', rack: ['FORMS', ['📄', '🖋️', '🗳️']], wall: ['columns', 'medal'], motto: 'SERVING EVERY PIG', fix: ['Read the town notices', 'inspect', 'Notices: street sweeping Tuesday, hay market Saturday.'] }
  };

  // [code, name, sector, silhouette, floors, main, accent, cost, wall, floor, motto-override?]
  const rows = [
    ['hayfuturesbank', 'Hay Futures Bank', 'bank', 'glass', 16, '#2f5f8f', '#e9b93b', 230, 8, 6],
    ['wheekcapital', 'Wheek Capital', 'bank', 'setback', 18, '#3d4f66', '#d9c27a', 240, 5, 6],
    ['squeaklaw', 'Squeak & Co Law', 'law', 'brick', 6, '#a4553f', '#f1e2c2', 120, 2, 0],
    ['carrotinsurance', 'Carrot Insurance', 'insurance', 'slant', 12, '#c46a2b', '#fff0d2', 170, 7, 1],
    ['cavytrust', 'Cavy Trust', 'bank', 'dome', 8, '#d9d2c0', '#c9a23a', 190, 0, 6],
    ['pelletlogistics', 'Pellet Logistics', 'logistics', 'twin', 14, '#4a7a6d', '#f2c94c', 180, 6, 4],
    ['timothytech', 'Timothy Tech', 'tech', 'spire', 20, '#5a4a8f', '#9ad7ef', 260, 2, 1],
    ['masakiinvest', 'Masaki Investments', 'bank', 'glass', 24, '#1f3b57', '#e9b93b', 290, 8, 6],
    ['oxbowrealty', 'Oxbow Realty', 'realty', 'brick', 5, '#8a6a4e', '#f3d9a4', 105, 1, 0],
    ['parsleypharma', 'Parsley Pharma', 'pharma', 'round', 11, '#3f8f8a', '#d9f2e4', 175, 1, 7],
    ['whiskermedia', 'Whisker Media', 'media', 'slant', 9, '#b0445e', '#ffd6e0', 150, 4, 7],
    ['burrowmortgage', 'Burrow Mortgage', 'realty', 'stepped', 10, '#6b7a8a', '#e6edf3', 140, 3, 5],
    ['veggiewheekfoods', 'Veggie Wheek Foods', 'foods', 'round', 7, '#5f9b4f', '#e4f5c8', 115, 1, 1],
    ['hutchholdings', 'Hutch Holdings', 'consulting', 'setback', 13, '#7a5c3a', '#e8d2a8', 185, 8, 0],
    ['bronsonenergy', 'Bronson Energy', 'energy', 'twin', 18, '#2d4d6e', '#f2a93b', 240, 5, 4],
    ['nibbleanalytics', 'Nibble Analytics', 'analytics', 'glass', 12, '#3a8fb0', '#e6f6ff', 170, 4, 5],
    ['cheekycloud', 'Cheeky Cloud', 'tech', 'spire', 15, '#4a5f9a', '#dbe8ff', 200, 9, 7],
    ['haystackexchange', 'Haystack Exchange', 'exchange', 'dome', 10, '#c9b98a', '#2f4f7f', 200, 5, 6],
    ['guineagrid', 'Guinea Grid Utilities', 'energy', 'stepped', 8, '#7f8c3a', '#f3f0b8', 135, 6, 4],
    ['snoutconsulting', 'Snout Consulting', 'consulting', 'brick', 7, '#6a4a5a', '#f2d7e2', 125, 4, 0],
    ['adampartners', 'Adam and Partners', 'law', 'setback', 16, '#232f3e', '#e6c46a', 235, 8, 6],
    ['popcornlabs', 'Popcorn Labs', 'tech', 'round', 9, '#d08a3a', '#fff1c9', 150, 3, 1],
    ['lettucelogistics', 'Lettuce Logistics', 'logistics', 'glass', 8, '#4f9a6a', '#e3f5e8', 130, 1, 4],
    ['cozycavyreit', 'Cozy Cavy REIT', 'realty', 'stepped', 12, '#8f6f9a', '#efe0f5', 165, 0, 7],
    ['pokepayments', 'Poke Payments', 'fintech', 'slant', 14, '#2f8fa0', '#d9f6fa', 195, 9, 5],
    ['tokitelecom', 'Toki Telecom', 'telecom', 'spire', 13, '#9a4a3f', '#ffd9cf', 190, 7, 4],
    ['mochiventures', 'Mochi Ventures', 'venture', 'round', 13, '#d27a9a', '#ffe3ec', 190, 4, 7],
    ['misosoupfoods', 'Miso Soup Foods', 'foods', 'brick', 4, '#a07a3f', '#f7e7bf', 100, 3, 0],
    ['pigcivictower', 'Pig City Civic Tower', 'civic', 'dome', 12, '#9aa5b0', '#d4af37', 210, 0, 4],
    ['pigcitycapital', 'Pig City Capital HQ', 'bank', 'twin', 22, '#1f2f45', '#e9b93b', 300, 8, 6]
  ];

  const defs = rows.map(([code, name, sector, silhouette, floors, color, accent, cost, wall, floor], i) => {
    const s = sectors[sector];
    return {
      code, type: 'ct_' + code, name, sector, silhouette, floors, color, accent, cost, wall, floor,
      sortOrder: i + 1, icon: s.emoji, cls: s.cls,
      job: { title: s.job, emoji: s.emoji, pay: s.pay, every: s.every, slots: floors >= 18 ? [4, 5, 6] : floors >= 10 ? [3, 4, 5] : [2, 3, 4] },
      motto: s.motto
    };
  });
  const types = defs.map(d => d.type);
  const byType = Object.fromEntries(defs.map(d => [d.type, d]));
  const has = t => Object.hasOwn(byType, t);

  // Tower height in iso px for a floor count and building level (1-3).
  const heightOf = (d, level) => Math.round(Math.min(46 + d.floors * 5.2, 178) + (Math.max(1, level || 1) - 1) * 12);

  // ---------------------------------------------------------------------------------------------
  // Interiors. Eight lobby plans, each mirrored or not, give 16 floor plans; sector art, colors,
  // banners and desk icons make every one of the 30 rooms different. Coordinates fit the 400x275 room.
  function hashOf(s) { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }
  const mx = (x, flip) => (flip ? 400 - x : x);

  const plans = [
    // each plan: reception counter [x,y,w], lobby rug [x,y,w], sofa [x,y], desks[], rack [x,y], window x list, plant xs
    { rec: [298, 218, 120], rug: [298, 238, 120], sofa: [70, 238], desks: [[84, 150], [190, 150], [84, 205]], rack: [330, 138], win: [72, 322], plants: [24, 376] },
    { rec: [110, 224, 130], rug: [110, 244, 130], sofa: [320, 238], desks: [[296, 150], [196, 150], [310, 205]], rack: [62, 138], win: [330, 80], plants: [376, 24] },
    { rec: [200, 226, 150], rug: [200, 246, 150], sofa: [60, 232], desks: [[80, 146], [200, 146], [320, 146]], rack: [346, 232], win: [72, 328], plants: [24, 376] },
    { rec: [300, 150, 150], rug: [200, 222, 140], sofa: [64, 238], desks: [[84, 150], [84, 205], [190, 205]], rack: [332, 232], win: [72, 320], plants: [28, 372] },
    { rec: [100, 150, 150], rug: [200, 222, 140], sofa: [336, 238], desks: [[316, 150], [316, 205], [214, 205]], rack: [66, 232], win: [320, 80], plants: [372, 28] },
    { rec: [200, 140, 180], rug: [200, 214, 150], sofa: [68, 240], desks: [[84, 196], [200, 196], [320, 196]], rack: [336, 240], win: [72, 328], plants: [24, 376] },
    { rec: [318, 232, 100], rug: [190, 216, 150], sofa: [64, 150], desks: [[190, 140], [84, 205], [296, 140]], rack: [330, 160], win: [72, 322], plants: [26, 372] },
    { rec: [80, 232, 100], rug: [210, 216, 150], sofa: [336, 150], desks: [[210, 140], [316, 205], [104, 140]], rack: [70, 160], win: [328, 78], plants: [374, 28] }
  ];

  function roomFor(d) {
    const s = sectors[d.sector], h = hashOf(d.code);
    const plan = plans[h % plans.length], flip = ((h >> 3) & 1) === 1;
    const X = x => mx(x, flip);
    const accent = d.accent, front = d.color;
    const props = [];
    // wall art: sector pieces plus windows that frame the lobby
    for (const kind of s.wall) {
      if (kind === 'vault') props.push(['vault', X(plan.win[1]) > 200 ? 58 : 342, 50]);
      else if (kind === 'medal') props.push(['medal', X(plan.win[0]), 46]);
      else if (kind === 'scales') props.push(['scales', 200, 45]);
      else if (kind === 'columns') props.push(['columns', 200, 0, { xs: [24, 376] }]);
      else if (kind === 'lights') props.push(['lights', 200, 8 + (h % 5)]);
      else if (kind === 'banner') props.push(['banner', 200, 56, { text: s.motto }]);
    }
    if (!s.wall.includes('banner')) {
      // columns and scales fill the middle of the wall, so the motto moves to the side; otherwise it sits between the windows
      if (s.wall.includes('columns')) props.push(['banner', X(plan.rack[0]) > 200 ? 92 : 308, 70, { text: s.motto }]);
      else props.push(['banner', 200, 62, { text: s.motto }]);
    }
    if (!s.wall.includes('columns')) props.push(['window', X(plan.win[0]), 25, { w: 68 + (h % 3) * 8 }], ['window', X(plan.win[1]), 25, { w: 60 }]);
    // lobby reception and rug
    props.push(['rug', X(plan.rug[0]), plan.rug[1], { w: plan.rug[2], color: accent }]);
    props.push(['counter', X(plan.rec[0]), plan.rec[1], { w: plan.rec[2], front, top: accent }]);
    props.push(['register', X(plan.rec[0]) + (flip ? -12 : 12), plan.rec[1] - 16, { d: plan.rec[1] + 1 }]);
    props.push(['sofa', X(plan.sofa[0]), plan.sofa[1], { color: front }]);
    plan.plants.forEach(px => props.push(['plant', X(px), 248 + (px % 3)]));
    // office floor
    plan.desks.forEach(([dx, dy]) => {
      props.push(['schoolDesk', X(dx), dy]);
      props.push(['terminal', X(dx), dy - 17, { d: dy + 1 }]);
    });
    props.push(['rack', X(plan.rack[0]), plan.rack[1], { label: s.rack[0], icons: s.rack[1], color: front }]);
    // each tower gets one signature piece of its own
    const sig = h % 5;
    if (sig === 0) props.push(['table', X(200), 190]);
    else if (sig === 1) props.push(['cart', X(150), 252]);
    else if (sig === 2) props.push(['stool', X(250), 238], ['stool', X(280), 238]);
    else if (sig === 3) props.push(['rope', X(plan.rec[0]), plan.rec[1] - 34, { w: plan.rec[2] }]);
    else props.push(['display', X(200), 176, { w: 70, small: true }]);

    const stations = [[X(plan.rec[0]) - 4, plan.rec[1] - 28, 1], ...plan.desks.map(([dx, dy]) => [X(dx) + (flip ? 24 : -24), dy + 6, flip ? -1 : 1])];
    while (stations.length < 6) { const [dx, dy] = plan.desks[stations.length % plan.desks.length]; stations.push([X(dx) + (flip ? -30 : 30), dy + 26, flip ? 1 : -1]); }
    const seats = [[X(plan.sofa[0]) - 6, plan.sofa[1] - 8, flip ? -1 : 1, '📰'], [X(plan.sofa[0]) + 14, plan.sofa[1] - 8, flip ? 1 : -1, '☕']];
    return {
      name: `${d.name} · lobby and office floor`, wall: d.wall, floor: d.floor, color: d.color,
      sign: [`${d.name.toUpperCase()} ${d.icon}`, d.color, '#fff8e8'],
      props, stations, seats
    };
  }

  function fixtureFor(d) {
    const f = sectors[d.sector].fix;
    // [label, x, y, action, arg]; the click target sits on the reception desk
    const plan = plans[hashOf(d.code) % plans.length], flip = ((hashOf(d.code) >> 3) & 1) === 1;
    const x = mx(plan.rec[0], flip), y = plan.rec[1] - 18;
    return f.length === 3 ? [f[0], x, y, f[1], f[2]] : [f[0], x, y, f[1]];
  }

  const rooms = Object.fromEntries(defs.map(d => [d.type, roomFor(d)]));
  const fixtures = Object.fromEntries(defs.map(d => [d.type, fixtureFor(d)]));

  // Registry entries for the shared building tables (see index.html: B, JOBS, PROFILE, WORKPLACES).
  function registry() {
    const B = {}, JOBS = {}, PROFILE = {}, WORKPLACES = {}, LV = {}, SIZE = {}, HEIGHT = {};
    for (const d of defs) {
      const s = sectors[d.sector];
      B[d.type] = { name: d.name, ic: d.icon, cat: 'ctower', cost: d.cost, city: true, desc: `A ${d.floors}-floor ${s.cls.toLowerCase()} with its own lobby and office floor. ${d.job.slots[0]} ${d.job.title.toLowerCase()} jobs, and the tower grows when upgraded` };
      JOBS[d.type] = { title: d.job.title, place: d.name, emoji: d.job.emoji, pay: d.job.pay, every: d.job.every, slots: d.job.slots };
      PROFILE[d.type] = Object.assign({ cls: s.cls, zone: s.zone }, s.acts ? { acts: s.acts, spend: s.spend } : {});
      WORKPLACES[d.type] = { wall: d.wall, floor: d.floor };
      LV[d.type] = [d.name, d.name + ' Tower', d.name + ' Sky Offices'];
      SIZE[d.type] = 2;
      HEIGHT[d.type] = [heightOf(d, 1), heightOf(d, 2), heightOf(d, 3)];
    }
    return { B, JOBS, PROFILE, WORKPLACES, LV, SIZE, HEIGHT };
  }

  const api = { sectors, defs, types, byType, has, heightOf, rooms, fixtures, roomFor, registry };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CorporateTowers = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
