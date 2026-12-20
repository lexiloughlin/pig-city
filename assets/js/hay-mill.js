/* Hay Mill production and the hay commodity price.
 *
 * Production cycle (no step creates hay from nothing):
 *   farms harvest hay into the town pantry (town.hay) or, with the economy beta, into farm reserves
 *   -> the mill buys raw hay from farm reserves first, then from pantry surplus above two days of need,
 *      paying the commodity price
 *   -> a worker at a processing station runs a batch: 4 raw hay become 2 packaged bales (1 bale = 2 hay)
 *   -> when the pantry falls below one day of need, households buy bales; the player can also buy at the
 *      counter. Each bale returns 2 hay to the pantry, so the mill stores surplus for lean days.
 *   -> purchases are expenses and sales are revenue in the mill's own account and ledger
 *   -> once a game day, supply and demand set the hay price, which every purchase and sale uses.
 *
 * State lives on the building (b.mill) and in the town (town.hayMarket), both inside the saved town
 * checkpoint (local save, desktop save and cloud versions). Every change is returned as an event for
 * the append-only gameplay log. Each operation validates first and then applies all of its changes,
 * so a failed check leaves the town untouched. Damaged or newer saved state is never overwritten.
 */
(function (root) {
  'use strict';

  const VERSION = 1;
  const RECIPE = Object.freeze({ id: 'hay_bale', version: 1, input: 'hay', inputQty: 4, output: 'hay_bale', outputQty: 2, hayPerBale: 2 });
  // Upgrade levels: layout, staffing, storage and processing speed.
  const LEVELS = Object.freeze([
    null,
    Object.freeze({ level: 1, name: 'Small Hay Mill', workers: 2, rawCap: 24, baleCap: 12, duration: 20, maxSale: 1, stations: Object.freeze({ processor: 1, baler: 1 }) }),
    Object.freeze({ level: 2, name: 'Expanded Hay Mill', workers: 4, rawCap: 48, baleCap: 24, duration: 16, maxSale: 2, stations: Object.freeze({ processor: 2, baler: 1, scale: 1 }) }),
    Object.freeze({ level: 3, name: 'Agricultural Distribution Center', workers: 6, rawCap: 96, baleCap: 60, duration: 12, maxSale: 4, stations: Object.freeze({ processor: 2, baler: 2, scale: 1, packing: 1 }) }),
  ]);
  // Player-placed furniture that adds working stations (capped so a room cannot hold endless machines).
  const FUNCTIONAL = Object.freeze({ 'mill-hay-processor': 'processor', 'mill-hay-baler': 'baler', 'mill-weighing-scale': 'scale', 'mill-packaging-table': 'packing' });
  const MAX_EXTRA = 2;
  const START_CASH = 40;
  // Price: coins per hay unit. The Market's old fixed price was 2 coins a hay.
  const BASE_PRICE = 2, MIN_PRICE = 1, MAX_PRICE = 6, HISTORY = 60;
  const DAILY_HAY_PER_PIG = 6;

  const integer = n => Number.isSafeInteger(n) && n >= 0;
  const money = n => Number.isFinite(n) && n >= 0 && Number.isSafeInteger(Math.round(n * 100)) && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;
  const uuid = id => typeof id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
  const cents = n => Math.round(n * 100) / 100;
  const supports = b => b?.type === 'haymill';
  const levelOf = b => LEVELS[Number.isInteger(b?.lvl) && b.lvl >= 1 && b.lvl <= 3 ? b.lvl : 1];

  function state(b, create = false) {
    if (!supports(b)) return null;
    if (b.mill === undefined && create) {
      b.mill = { version: VERSION, cash: START_CASH, raw: 0, bales: 0, nextBatch: 1, batches: [],
        bought: 0, processed: 0, made: 0, sold: 0, revenue: 0, expenses: 0, collected: 0 };
    }
    const m = b.mill;
    if (!m || m.version !== VERSION || !money(m.cash) || !['raw', 'bales', 'nextBatch', 'bought', 'processed', 'made', 'sold'].every(k => integer(m[k]))
      || !money(m.revenue) || !money(m.expenses) || !money(m.collected) || m.nextBatch < 1 || !Array.isArray(m.batches)) return null;
    const batchIds = new Set(), trackingIds = new Set();
    for (const batch of m.batches) {
      if (!batch || !integer(batch.id) || batch.id < 1 || batch.id >= m.nextBatch || batch.recipe !== RECIPE.id || !Number.isFinite(batch.readyAt) || typeof batch.station !== 'string' || batchIds.has(batch.id) ||
        (batch.trackingId !== undefined && (!uuid(batch.trackingId) || trackingIds.has(batch.trackingId)))) return null;
      batchIds.add(batch.id);
      if (batch.trackingId) trackingIds.add(batch.trackingId);
    }
    return m;
  }

  // Working stations: the level's built-in stations plus up to MAX_EXTRA functional furniture pieces.
  function stations(b) {
    const lv = levelOf(b), out = { ...lv.stations };
    let extra = 0;
    for (const it of (b?.room?.items || [])) {
      const kind = FUNCTIONAL[it?.k];
      if (kind && extra < MAX_EXTRA) { out[kind] = (out[kind] || 0) + 1; extra++; }
    }
    return out;
  }

  function market(town, create = false) {
    if (town.hayMarket === undefined && create) town.hayMarket = { version: VERSION, price: BASE_PRICE, day: 0, history: [] };
    const h = town.hayMarket;
    if (!h || h.version !== VERSION || !money(h.price) || h.price < MIN_PRICE || h.price > MAX_PRICE || !integer(h.day) || !Array.isArray(h.history)) return null;
    return h;
  }
  const price = town => market(town)?.price ?? BASE_PRICE;
  const balePrice = town => cents(price(town) * RECIPE.hayPerBale * 1.25); // processing adds 25% value

  // Supply counts every unit of hay the town holds; demand is what its pigs eat in a day.
  function supplyOf(town, buildings, farms) {
    let s = Number.isFinite(town.hay) ? Math.max(0, town.hay) : 0;
    for (const b of buildings || []) {
      const m = supports(b) ? state(b) : null;
      if (m) s += m.raw + m.bales * RECIPE.hayPerBale + m.batches.length * RECIPE.inputQty;
      const f = farms && farms.product(b) === 'hay' ? farms.site(town, b) : null;
      if (f) s += f.stock;
    }
    return Math.floor(s);
  }

  // Once per game day. Returns the event to record, or null when nothing changed.
  function updatePrice(town, day, pigs, buildings, farms) {
    const h = market(town, true);
    if (!h || !integer(day) || day <= h.day) return null;
    const supply = supplyOf(town, buildings, farms), demand = Math.max(1, Math.floor(pigs) * DAILY_HAY_PER_PIG);
    const ratio = Math.max(.4, Math.min(2.5, demand / Math.max(1, supply)));
    const target = BASE_PRICE * Math.sqrt(ratio);
    const next = cents(Math.max(MIN_PRICE, Math.min(MAX_PRICE, h.price * .7 + target * .3)));
    const previous = h.price;
    h.price = next; h.day = day;
    h.history.push({ day, price: next, supply, demand });
    if (h.history.length > HISTORY) h.history.splice(0, h.history.length - HISTORY);
    return { commodity: 'hay', day, price: next, previous, supply, demand };
  }

  // Buy raw hay for processing: farm reserves first, then pantry surplus above what the pigs need.
  function buyRaw(town, b, pigs, farms = null, buildings = []) {
    const m = state(b, true);
    if (!m) return null;
    const lv = levelOf(b), room = lv.rawCap - m.raw, unit = price(town);
    if (room < RECIPE.inputQty || !Number.isFinite(town.coins)) return null;
    const affordable = Math.floor(m.cash / unit);
    let want = Math.min(room, affordable, RECIPE.inputQty * 2);
    if (want < 1) return null;
    const sources = [];
    if (farms) for (const f of buildings) {
      if (want < 1) break;
      const site = farms.product(f) === 'hay' ? farms.site(town, f) : null;
      if (!site || site.stock < 1) continue;
      const n = Math.min(want, site.stock);
      sources.push({ kind: 'farm', farm: f, n }); want -= n;
    }
    const reserve = Math.max(0, Math.floor(pigs) * DAILY_HAY_PER_PIG * 2); // households keep two days of hay
    const surplus = Number.isFinite(town.hay) ? Math.max(0, Math.floor(town.hay) - reserve) : 0;
    if (want > 0 && surplus > 0) { const n = Math.min(want, surplus); sources.push({ kind: 'pantry', n }); want -= n; }
    const qty = sources.reduce((s, x) => s + x.n, 0);
    if (qty < 1) return null;
    const amount = cents(qty * unit);
    if (amount > m.cash) return null;
    // apply
    const taken = [];
    for (const src of sources) {
      if (src.kind !== 'farm') continue;
      if (!farms.take(town, src.farm, 'hay', src.n)) { // undo earlier farm takes so the town is unchanged
        for (const t of taken) farms.restore(town, t.farm, 'hay', t.n);
        return null;
      }
      taken.push(src);
    }
    for (const src of sources) if (src.kind === 'pantry') town.hay -= src.n;
    m.raw += qty; m.bought += qty; m.cash = cents(m.cash - amount); m.expenses = cents(m.expenses + amount);
    town.coins += amount; // the farms and pantry belong to the town, so the payment goes to the town treasury
    return { quantity: qty, unit_price: unit, amount, sources: sources.map(s => ({ kind: s.kind, quantity: s.n, farm_id: s.farm?.trackingId || null })) };
  }

  // Start batches at free processing stations that have a worker standing at them.
  function startBatches(b, now, workersPresent, productivityRate = 1) {
    const m = state(b);
    if (!m || !Number.isFinite(now) || !integer(workersPresent)) return [];
    const lv = levelOf(b), st = stations(b), started = [];
    const processors = Math.min(st.processor || 0, workersPresent);
    while (m.batches.length < processors && m.raw >= RECIPE.inputQty
      && m.bales + (m.batches.length + 1) * RECIPE.outputQty <= lv.baleCap && m.nextBatch < Number.MAX_SAFE_INTEGER) {
      const occupied = new Set(m.batches.map(batch => batch.station));
      const station = Array.from({ length: processors }, (_, i) => 'processor-' + (i + 1)).find(key => !occupied.has(key));
      if (!station) break;
      const speed = productivityRate === 1.1 ? productivityRate : 1;
      const batch = { id: m.nextBatch++, trackingId: root.crypto.randomUUID(), recipe: RECIPE.id, station, readyAt: now + lv.duration / speed };
      m.raw -= RECIPE.inputQty; m.processed += RECIPE.inputQty;
      m.batches.push(batch);
      started.push({ batch_id: batch.id, batch_tracking_id: batch.trackingId, station, raw_used: RECIPE.inputQty, ready_at: batch.readyAt });
    }
    return started;
  }

  // Finish batches that are ready. A baler must be staffed to tie the bales; without one they wait.
  function finishBatches(b, now, workersPresent) {
    const m = state(b);
    if (!m || !Number.isFinite(now)) return [];
    const st = stations(b), done = [];
    if (!(st.baler > 0) || !(workersPresent > 0)) return done;
    for (let i = m.batches.length - 1; i >= 0; i--) {
      const batch = m.batches[i];
      if (now < batch.readyAt) continue;
      if (m.bales + RECIPE.outputQty > levelOf(b).baleCap) continue;
      m.batches.splice(i, 1);
      m.bales += RECIPE.outputQty; m.made += RECIPE.outputQty;
      done.push({ batch_id: batch.id, ...(batch.trackingId ? { batch_tracking_id: batch.trackingId } : {}), station: batch.station, bales: RECIPE.outputQty,
        ...(batch.founderProductivity ? { founderProductivity: batch.founderProductivity } : {}) });
    }
    return done;
  }

  // Households: when the pantry runs low, the town buys bales and unpacks them into hay.
  function sellToHouseholds(town, b, pigs) {
    const m = state(b);
    if (!m || m.bales < 1 || !Number.isFinite(town.hay) || !Number.isFinite(town.coins)) return null;
    const need = Math.max(0, Math.floor(pigs) * DAILY_HAY_PER_PIG - Math.floor(town.hay)); // below one day of hay
    if (need < 1) return null;
    const qty = Math.min(m.bales, levelOf(b).maxSale, Math.ceil(need / RECIPE.hayPerBale));
    const unit = balePrice(town), amount = cents(qty * unit);
    if (town.coins < amount) return null;
    town.coins = cents(town.coins - amount); town.hay += qty * RECIPE.hayPerBale;
    m.bales -= qty; m.sold += qty; m.cash = cents(m.cash + amount); m.revenue = cents(m.revenue + amount);
    return { buyer: 'households', quantity: qty, unit_price: unit, amount, hay_delivered: qty * RECIPE.hayPerBale };
  }

  // The player buys at the counter for the town pantry.
  function sellAtCounter(town, b) {
    const m = state(b);
    if (!m || m.bales < 1 || !Number.isFinite(town.coins) || !Number.isFinite(town.hay)) return null;
    const unit = balePrice(town);
    if (town.coins < unit) return null;
    town.coins = cents(town.coins - unit); town.hay += RECIPE.hayPerBale;
    m.bales--; m.sold++; m.cash = cents(m.cash + unit); m.revenue = cents(m.revenue + unit);
    return { buyer: 'player_counter', quantity: 1, unit_price: unit, amount: unit, hay_delivered: RECIPE.hayPerBale };
  }

  // Move the mill's profit above its working cash into the town treasury.
  function collect(town, b) {
    const m = state(b);
    if (!m || !Number.isFinite(town.coins)) return null;
    const amount = cents(Math.max(0, m.cash - START_CASH));
    if (amount < 1) return null;
    m.cash = cents(m.cash - amount); m.collected = cents(m.collected + amount); town.coins = cents(town.coins + amount);
    return { amount };
  }

  // A mill that is demolished hands its stock back: raw hay and unpacked bales return to the pantry, and
  // its cash goes to the treasury, so nothing is lost or created.
  function close(town, b) {
    const m = state(b);
    if (!m || !Number.isFinite(town.hay) || !Number.isFinite(town.coins)) return null;
    const inBatches = m.batches.length * RECIPE.inputQty;
    const hay = m.raw + inBatches + m.bales * RECIPE.hayPerBale, cash = m.cash;
    town.hay += hay; town.coins = cents(town.coins + cash);
    m.raw = 0; m.bales = 0; m.batches = []; m.cash = 0;
    return { hay_returned: hay, cash_returned: cash };
  }

  function summary(town, b) {
    const m = state(b), lv = levelOf(b);
    if (!m) return null;
    return { level: lv.level, name: lv.name, workers: lv.workers, raw: m.raw, rawCap: lv.rawCap, bales: m.bales, baleCap: lv.baleCap,
      running: m.batches.length, stations: stations(b), cash: m.cash, revenue: m.revenue, expenses: m.expenses,
      profit: cents(m.revenue - m.expenses), price: price(town), balePrice: balePrice(town), made: m.made, sold: m.sold };
  }

  const api = { VERSION, RECIPE, LEVELS, FUNCTIONAL, MAX_EXTRA, START_CASH, BASE_PRICE, MIN_PRICE, MAX_PRICE, DAILY_HAY_PER_PIG,
    supports, levelOf, state, stations, market, price, balePrice, supplyOf, updatePrice, buyRaw, startBatches, finishBatches,
    sellToHouseholds, sellAtCounter, collect, close, summary };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigHayMill = api;
})(globalThis);
