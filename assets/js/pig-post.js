/* Pig Post: persistent mail and parcel delivery.
 *
 * Every letter, card, gift, invitation, business letter, order, parcel, notice and announcement is a mail item
 * with a sender, a recipient, the day it was written, a delivery status and its contents. Items move through
 *   created -> accepted (at a post office counter, fee paid) -> sorting -> out_for_delivery -> delivered
 * or, when the recipient no longer exists, -> returned (any gift goes back to the sender).
 * Sorting needs a postal worker at a sorting station; delivery needs a carrier, who walks the route.
 *
 * State lives in the town checkpoint (town.postV1) and each post office's account (b.post), so it is saved
 * locally, on the desktop and in cloud versions. Every status change is returned as an event for the
 * append-only gameplay log. Operations validate first and then apply, so a refused step changes nothing.
 * Damaged or newer saved state is never overwritten.
 */
(function (root) {
  'use strict';

  const VERSION = 1;
  const KINDS = Object.freeze({
    letter: { name: 'Letter', parcel: false, fee: 1 },
    birthday: { name: 'Birthday card', parcel: false, fee: 1 },
    friendship: { name: 'Friendship letter', parcel: false, fee: 1 },
    invitation: { name: 'Invitation', parcel: false, fee: 1 },
    gift: { name: 'Gift', parcel: true, fee: 3 },
    business: { name: 'Business letter', parcel: false, fee: 1 },
    order: { name: 'Product order', parcel: true, fee: 3 },
    parcel: { name: 'Parcel', parcel: true, fee: 3 },
    notice: { name: 'Notice', parcel: false, fee: 0 },
    announcement: { name: 'City announcement', parcel: false, fee: 0 },
  });
  const STATUSES = Object.freeze(['created', 'accepted', 'sorting', 'out_for_delivery', 'delivered', 'returned']);
  const NEXT = Object.freeze({ created: 'accepted', accepted: 'sorting', sorting: 'out_for_delivery', out_for_delivery: 'delivered' });
  const GOODS = Object.freeze(['hay', 'water', 'veg', 'coins']);
  const LEVELS = Object.freeze([
    null,
    Object.freeze({ level: 1, name: 'Neighborhood Post Office', workers: 3, counters: 1, sorters: 1, carriers: 1, sortPerMinute: 6, bag: 4 }),
    Object.freeze({ level: 2, name: 'Expanded Post Office', workers: 5, counters: 2, sorters: 1, carriers: 2, sortPerMinute: 12, bag: 6 }),
    Object.freeze({ level: 3, name: 'Central Postal Distribution Center', workers: 7, counters: 2, sorters: 2, carriers: 3, sortPerMinute: 24, bag: 10 }),
  ]);
  const FUNCTIONAL = Object.freeze({ 'post-sorting-desk': 'sorter', 'post-service-counter': 'counter', 'post-parcel-cart': 'carrier' });
  const MAX_EXTRA = 2, KEEP_DONE = 300, MAX_TEXT = 280;

  const integer = n => Number.isSafeInteger(n) && n >= 0;
  const money = n => Number.isFinite(n) && n >= 0 && Number.isSafeInteger(Math.round(n * 100)) && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;
  const uuid = id => typeof id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
  const supports = b => b?.type === 'post';
  const levelOf = b => LEVELS[Number.isInteger(b?.lvl) && b.lvl >= 1 && b.lvl <= 3 ? b.lvl : 1];
  const party = p => !!p && ['pig', 'player', 'business', 'city'].includes(p.type) && typeof p.name === 'string' && p.name.length <= 60
    && (p.type === 'player' || p.type === 'city' || ((typeof p.id === 'string' || Number.isSafeInteger(p.id)) && String(p.id).length <= 120));
  const goods = g => g === null || (!!g && GOODS.includes(g.item) && integer(g.qty) && g.qty >= 1 && g.qty <= 999);

  function validItem(m) {
    return !!m && integer(m.id) && m.id >= 1 && Object.hasOwn(KINDS, m.kind) && party(m.from) && party(m.to) && STATUSES.includes(m.status)
      && integer(m.day) && Number.isFinite(m.created) && Number.isFinite(m.statusAt) && typeof m.text === 'string' && m.text.length <= MAX_TEXT
      && (m.trackingId === undefined || uuid(m.trackingId)) && (m.transitionIndex === undefined || integer(m.transitionIndex))
      && (m.feeSettled === undefined || typeof m.feeSettled === 'boolean')
      && goods(m.gift ?? null) && money(m.fee) && (m.office === null || typeof m.office === 'string') && (m.carrier === null || m.carrier === undefined || Number.isSafeInteger(m.carrier) || typeof m.carrier === 'string');
  }

  function state(town, create = false) {
    if (town.postV1 === undefined && create) town.postV1 = { version: VERSION, nextId: 1, items: [] };
    const s = town.postV1;
    if (!s || s.version !== VERSION || !integer(s.nextId) || s.nextId < 1 || !Array.isArray(s.items)) return null;
    const seen = new Set(), trackingIds = new Set();
    for (const m of s.items) {
      if (!validItem(m) || m.id >= s.nextId || seen.has(m.id) || (m.trackingId && trackingIds.has(m.trackingId))) return null;
      seen.add(m.id); if (m.trackingId) trackingIds.add(m.trackingId);
    }
    return s;
  }

  function office(b, create = false) {
    if (!supports(b)) return null;
    if (b.post === undefined && create) b.post = { version: VERSION, cash: 0, revenue: 0, accepted: 0, sorted: 0, delivered: 0, returned: 0, collected: 0 };
    const o = b.post;
    if (!o || o.version !== VERSION || !money(o.cash) || !money(o.revenue) || !money(o.collected) || !['accepted', 'sorted', 'delivered', 'returned'].every(k => integer(o[k]))) return null;
    return o;
  }

  function staff(b) {
    const lv = levelOf(b), out = { counter: lv.counters, sorter: lv.sorters, carrier: lv.carriers };
    let extra = 0;
    for (const it of (b?.room?.items || [])) { const k = FUNCTIONAL[it?.k]; if (k && extra < MAX_EXTRA) { out[k]++; extra++; } }
    return out;
  }

  const event = (m, previous, extra = {}) => ({ mail_id: m.id,
    ...(m.trackingId ? { mail_tracking_id: m.trackingId } : {}),
    ...(m.transitionIndex !== undefined ? { transition_index: m.transitionIndex } : {}),
    kind: m.kind, status: m.status, previous_status: previous,
    from_type: m.from.type, from_id: m.from.id ?? null, to_type: m.to.type, to_id: m.to.id ?? null, office_id: m.office ?? null, ...extra });

  // Write a new item. The sender pays the fee and any gift up front (payer: a function that takes the money or
  // goods and returns true, or null when the town pays). Returns { item, event } or null.
  function create(town, { kind, from, to, text = '', gift = null, day, now, payer = null }) {
    const s = state(town, true);
    if (!s || !Object.hasOwn(KINDS, kind) || !party(from) || !party(to) || !integer(day) || !Number.isFinite(now) || s.nextId >= Number.MAX_SAFE_INTEGER) return null;
    const clean = String(text).replace(/[\u0000-\u001f]/g, ' ').slice(0, MAX_TEXT);
    if (!goods(gift) || (gift && !KINDS[kind].parcel)) return null;
    const fee = KINDS[kind].fee;
    if (payer && !payer(fee, gift)) return null;
    const m = { id: s.nextId++, trackingId: root.crypto.randomUUID(), transitionIndex: 0, feeSettled: false, kind, from: { ...from }, to: { ...to }, text: clean, gift: gift ? { ...gift } : null, fee, day, created: now, status: 'created', statusAt: now, office: null, carrier: null, read: false };
    s.items.push(m);
    return { item: m, event: event(m, null, { text_length: clean.length, fee, gift }) };
  }

  function move(m, status, now, extra) {
    const previous = m.status; m.status = status; m.statusAt = now;
    if (m.transitionIndex !== undefined) m.transitionIndex++;
    return event(m, previous, extra);
  }

  // One step of the postal day for every post office. exists(party) says whether a recipient is still there.
  // workersAt(b) -> { counter, sorter, carrier }: how many of each role are at work right now.
  function advance(town, offices, now, dt, exists, workersAt, productivityRate = () => 1) {
    const s = state(town);
    if (!s || !Number.isFinite(now)) return { events: [], payments: [], sorted: [] };
    const events = [], payments = [], sorted = [];
    const open = offices.filter(b => office(b, true));
    if (!open.length) return { events, payments, sorted };
    for (const b of open) {
      const o = office(b), lv = levelOf(b), at = workersAt(b) || {}, cap = staff(b), id = b.trackingId || null;
      // counter: accept waiting mail (any office can accept new mail)
      if ((at.counter || 0) > 0) for (const m of s.items) {
        if (m.status !== 'created') continue;
        const fee = m.feeSettled ? 0 : m.fee;
        m.office = id; m.feeSettled = true; o.accepted++;
        o.cash = Math.round((o.cash + fee) * 100) / 100; o.revenue = Math.round((o.revenue + fee) * 100) / 100;
        events.push(move(m, 'accepted', now, { fee }));
      }
      // sorting: limited by sorting stations staffed and the level's speed
      const sorters = Math.min(at.sorter || 0, cap.sorter);
      if (sorters > 0) {
        const speed = productivityRate(b) === 1.1 ? 1.1 : 1;
        b.post.sortBudget = Math.min(lv.sortPerMinute, (Number.isFinite(b.post.sortBudget) ? b.post.sortBudget : 0) + lv.sortPerMinute * sorters * dt * speed / 60);
        for (const m of s.items) {
          if (m.office !== id) continue;
          if (m.status === 'accepted') { events.push(move(m, 'sorting', now)); continue; }
          if (m.status === 'sorting' && !m.ready && b.post.sortBudget >= 1 && now - m.statusAt >= 2) { b.post.sortBudget -= 1; o.sorted++; m.sortedAt = now; m.ready = true; sorted.push({ building: b, mail_id: m.id, mail_tracking_id: m.trackingId }); }
        }
      }
    }
    // returns: anything whose recipient is gone goes back
    for (const m of s.items) {
      if (['delivered', 'returned'].includes(m.status) || (m.status === 'created' && !m.feeSettled)) continue;
      if (!exists(m.to)) {
        events.push(move(m, 'returned', now, { reason: 'recipient_gone', gift: m.gift }));
        if (m.gift) payments.push({ to: m.from, gift: m.gift, mail_id: m.id, refund: true });
        const ob = open.find(b => b.trackingId === m.office); if (ob) office(ob).returned++;
      }
    }
    // trim old finished items so the save does not grow forever (their full history is in the event log)
    const done = s.items.filter(m => m.status === 'delivered' || m.status === 'returned');
    if (done.length > KEEP_DONE) {
      const drop = new Set(done.sort((a, z) => a.statusAt - z.statusAt).slice(0, done.length - KEEP_DONE).filter(m => m.to.type !== 'player' || m.read).map(m => m.id));
      s.items = s.items.filter(m => !drop.has(m.id));
    }
    return { events, payments, sorted };
  }

  // The post van takes sorted mail to addresses outside a carrier's walking route.
  function dispatchVan(town, b, now, takesVan) {
    const s = state(town);
    if (!s || !office(b) || !Number.isFinite(now)) return [];
    const events = [];
    for (const m of s.items) {
      if (m.office !== b.trackingId || m.status !== 'sorting' || !m.ready || !takesVan(m)) continue;
      delete m.ready; m.carrier = 'van';
      events.push(move(m, 'out_for_delivery', now, { carrier: 'van' }));
    }
    return events;
  }

  // Closing an office requeues the mail without collecting its prepaid postage twice.
  function requeueOffice(town, b, now) {
    const s = state(town);
    if (!s || !b.trackingId || !Number.isFinite(now)) return [];
    const events = [];
    for (const m of s.items) {
      if (m.office !== b.trackingId || !['accepted', 'sorting', 'out_for_delivery'].includes(m.status)) continue;
      m.feeSettled = true; m.office = null; m.carrier = null; delete m.ready;
      events.push(move(m, 'created', now, { office_id: b.trackingId, reason: 'post_office_closed' }));
    }
    return events;
  }

  // A carrier takes up to a bag-full of sorted items from their office.
  function loadBag(town, b, carrierId, now) {
    const s = state(town), o = office(b);
    if (!s || !o) return null;
    const lv = levelOf(b), bag = [];
    for (const m of s.items) {
      if (bag.length >= lv.bag) break;
      if (m.office === (b.trackingId || null) && m.status === 'sorting' && m.ready) bag.push(m);
    }
    if (!bag.length) return null;
    const events = bag.map(m => { m.carrier = carrierId; delete m.ready; return move(m, 'out_for_delivery', now, { carrier: carrierId }); });
    return { ids: bag.map(m => m.id), events };
  }

  // The carrier reached the recipient. Gifts are handed over through receive(to, gift).
  function deliver(town, id, now, receive) {
    const s = state(town);
    const m = s && s.items.find(q => q.id === id);
    if (!m || m.status !== 'out_for_delivery') return null;
    const ev = move(m, 'delivered', now, { gift: m.gift, carrier: m.carrier });
    if (m.gift && receive) receive(m.to, m.gift, m);
    return ev;
  }

  // A carrier who stopped working before finishing hands their bag back for sorting again.
  function unload(town, carrierId, now) {
    const s = state(town);
    if (!s) return [];
    return s.items.filter(m => m.status === 'out_for_delivery' && m.carrier === carrierId).map(m => { m.carrier = null; m.ready = true; return move(m, 'sorting', now, { reason: 'carrier_off_shift' }); });
  }

  const mailbox = (town, who) => (state(town)?.items || []).filter(m => m.to.type === who.type && String(m.to.id ?? '') === String(who.id ?? '') && m.status === 'delivered');
  const outbox = (town, who) => (state(town)?.items || []).filter(m => m.from.type === who.type && String(m.from.id ?? '') === String(who.id ?? ''));
  const counts = town => { const c = Object.fromEntries(STATUSES.map(k => [k, 0])); for (const m of state(town)?.items || []) c[m.status]++; return c; };

  function collect(town, b) {
    const o = office(b);
    if (!o || o.cash < 1 || !Number.isFinite(town.coins)) return null;
    const amount = o.cash; o.cash = 0; o.collected = Math.round((o.collected + amount) * 100) / 100; town.coins += amount;
    return { amount };
  }

  const api = { VERSION, KINDS, STATUSES, NEXT, GOODS, LEVELS, FUNCTIONAL, MAX_TEXT, supports, levelOf, state, office, staff,
    create, advance, dispatchVan, requeueOffice, loadBag, deliver, unload, mailbox, outbox, counts, collect, validItem };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigPost = api;
})(globalThis);
