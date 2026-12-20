/* Opening scene: a short headline and a "Meet the pigs" introduction that run over the live town.
 *
 * The clock keeps running, so pigs are walking and the weather and lamps are visible behind the cards.
 * Nothing here changes the town: it only reads pigs and the clock, selects a pig to show it, and moves the camera.
 *
 * Persistence decision (AGENTS.md): this is device-local presentation state with no gameplay, economic or
 * history effect, so it lives in localStorage under `pigcity-meet` and is not sent to Supabase.
 * Shape: { v: version, status: 'done' | 'skipped', at: ISO time }.
 * The headline is built fresh from the current town every time and is never stored.
 */
(function (root) {
  'use strict';
  const KEY = 'pigcity-meet';
  const VERSION = 1;
  const SECONDS_PER_PIG = 7;
  const HEADLINE_SECONDS = 9;
  // Preferred order for the introduction: founders with different personalities first.
  const PREFERRED = ['Toki', 'Poke', 'Masaki', 'Mochi', 'Miso Soup', 'Bronson', 'Adam'];

  let api = { pigs: () => [], traits: {}, foods: [], friendOf: () => null, headline: () => '', focus: () => {}, canShow: () => true, sound: () => {} };
  let banner = null, card = null, timer = 0, bannerTimer = 0, queue = [], at = 0, onFinish = null, styleEl = null;

  const status = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const record = st => { try { localStorage.setItem(KEY, JSON.stringify({ v: VERSION, status: st, at: new Date().toISOString() })); } catch (e) {} };
  const seen = () => { const s = status(); return !!(s && s.v >= VERSION); };

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function css() {
    if (styleEl) return;
    styleEl = document.createElement('style');
    styleEl.textContent =
      '.open-banner{position:absolute;left:50%;top:12px;transform:translateX(-50%);z-index:6;max-width:min(560px,calc(100% - 24px));display:flex;gap:10px;align-items:center;' +
      'background:#fffaf2;border:1px solid var(--line-strong,#dcc3b6);border-radius:14px;box-shadow:var(--shadow-2,0 12px 30px rgba(59,42,26,.13));padding:7px 12px;font-weight:700;font-size:13px;transition:opacity .5s;}' +
      '.open-banner .tag{background:#1f2f5c;color:#fff;border-radius:8px;padding:2px 7px;font-size:11px;letter-spacing:.04em;white-space:nowrap}' +
      '.open-banner button{font:inherit;font-size:12px;font-weight:800;border:1px solid var(--line-strong,#dcc3b6);background:#ffe9ef;border-radius:999px;padding:2px 9px;cursor:pointer;white-space:nowrap}' +
      '.open-banner.fade{opacity:0;pointer-events:none}' +
      '.meet-card{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:30;width:min(420px,calc(100% - 24px));background:#fffaf2;border:1px solid var(--line-strong,#dcc3b6);' +
      'border-radius:16px;box-shadow:var(--shadow-2,0 12px 30px rgba(59,42,26,.13));padding:10px 14px}' +
      '.meet-card h3{margin:0 0 2px;font-size:18px}.meet-card p{margin:2px 0 8px;font-size:13px;line-height:1.35}' +
      '.meet-card .meet-row{display:flex;gap:8px;align-items:center}.meet-card .meet-row .grow{flex:1}' +
      '.meet-card .meet-dots span{display:inline-block;width:8px;height:8px;border-radius:50%;background:#e3cbd8;margin-right:4px}.meet-card .meet-dots span.on{background:#9e6f90;transform:scale(1.3)}' +
      '@media (prefers-reduced-motion: reduce){.open-banner{transition:none}}';
    document.head.append(styleEl);
  }

  // A short, true line about a pig built only from its own data.
  function lineFor(p) {
    const t = api.traits[p.trait], f = api.foods[p.fav], fr = api.friendOf(p);
    const first = t ? String(t.desc).split('. ')[0].replace(/\.$/, '') : '';
    const bits = [];
    if (first) bits.push(first + '.');
    if (f) bits.push('Favorite snack: ' + f[0] + ' ' + f[1] + '.');
    if (fr) bits.push('Best friend: ' + fr.name + '.');
    return bits.join(' ');
  }

  function choose() {
    const pigs = api.pigs().filter(p => p && p.name);
    const picked = [], traits = new Set();
    const add = p => { if (p && !picked.includes(p) && picked.length < 3) { picked.push(p); traits.add(p.trait); } };
    for (const name of PREFERRED) { const p = pigs.find(q => q.name === name); if (p && !traits.has(p.trait)) add(p); }
    for (const p of pigs) if (!traits.has(p.trait)) add(p);
    for (const p of pigs) add(p);
    return picked;
  }

  function clearTimers() { clearTimeout(timer); timer = 0; }

  function closeCard() { clearTimers(); if (card) { card.remove(); card = null; } }

  function showPig() {
    const p = queue[at];
    if (!p) return finish('done');
    api.focus(p);
    if (!card) { card = el('div', 'meet-card'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Meet the pigs'); document.getElementById('stage').append(card); }
    const t = api.traits[p.trait];
    card.replaceChildren();
    card.append(el('h3', '', (t ? t.e + ' ' : '') + p.name));
    card.append(el('p', '', lineFor(p)));
    const row = el('div', 'meet-row');
    const dots = el('div', 'meet-dots grow'); queue.forEach((_, n) => dots.append(el('span', n === at ? 'on' : '')));
    const skip = el('button', 'btn', 'Skip'); skip.type = 'button'; skip.addEventListener('click', () => finish('skipped'));
    const next = el('button', 'btn', at === queue.length - 1 ? 'Start playing' : 'Next pig →'); next.type = 'button'; next.addEventListener('click', advance);
    row.append(dots, skip, next);
    card.append(row);
    clearTimers();
    timer = setTimeout(advance, SECONDS_PER_PIG * 1000);
  }

  function advance() { at++; if (at >= queue.length) finish('done'); else showPig(); }

  function finish(st) {
    closeCard();
    record(st);
    const cb = onFinish; onFinish = null;
    if (cb) cb();
  }

  // The headline strip shows what is true about the town right now.
  function showHeadline() {
    hideHeadline(true);
    const text = api.headline();
    if (!text) return;
    css();
    banner = el('div', 'open-banner');
    banner.setAttribute('role', 'status');
    const msg = el('span', '', text);
    const meet = el('button', '', '👋 Meet the pigs'); meet.type = 'button';
    meet.addEventListener('click', () => { hideHeadline(true); run({ force: true }); });
    banner.append(el('span', 'tag', 'TODAY'), msg, meet);
    document.getElementById('stage').append(banner);
    bannerTimer = setTimeout(() => hideHeadline(false), HEADLINE_SECONDS * 1000);
  }
  function hideHeadline(now) {
    clearTimeout(bannerTimer); bannerTimer = 0;
    if (!banner) return;
    const b = banner; banner = null;
    if (now) { b.remove(); return; }
    b.classList.add('fade'); setTimeout(() => b.remove(), 600);
  }

  // run({ force }) plays the introduction; without force it only plays on a first visit.
  function run(opts) {
    opts = opts || {};
    if (!api.canShow() || !document.getElementById('stage')) { if (opts.then) opts.then(); return false; }
    css();
    if (card) return false;
    if (!opts.force && seen()) { showHeadline(); if (opts.then) opts.then(); return false; }
    queue = choose(); at = 0; onFinish = opts.then || null;
    if (!queue.length) { if (opts.then) opts.then(); return false; }
    showHeadline();
    showPig();
    return true;
  }

  root.PigOpening = {
    VERSION, KEY, PREFERRED,
    init(o) { api = Object.assign(api, o || {}); return this; },
    run, lineFor, choose, status, seen,
    stop() { hideHeadline(true); closeCard(); onFinish = null; },
    get running() { return !!card; },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PigOpening;
})(typeof window !== 'undefined' ? window : globalThis);
