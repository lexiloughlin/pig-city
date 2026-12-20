/* Guided tour: a step-by-step walkthrough that opens on a player's first visit and from the ? button.
 * Each step spotlights a real control on the screen and explains it. The tour never changes the town:
 * it does not click, build, switch maps or save anything to the town. It only pauses the clock while it
 * is open and puts the clock back the way it was when it closes.
 *
 * Persistence decision (AGENTS.md): tour progress is device-local UI state with no gameplay, economic
 * or history effect, so it lives in localStorage under `pigcity-tour` and is not sent to Supabase.
 * Shape: { v: tour version, status: 'done' | 'skipped' | 'dismissed', step: last step seen, at: ISO time }.
 *
 * The tour draws inside the existing #tutorial overlay, so anything that hides #tutorial (including the
 * browser test scripts) also closes the tour.
 */
(function () {
  'use strict';
  const KEY = 'pigcity-tour';
  const VERSION = 1;

  const STEPS = [
    { icon: '🐹', title: 'Welcome, Mayor!',
      body: 'Toki, Mochi, Poke, Miso Soup and Masaki just moved in, and Bronson and Adam are in town too. This quick tour shows you around. It takes about a minute, and nothing in your town changes while it runs.' },
    { target: '#c', place: 'inside', icon: '👆', title: 'Your town',
      body: '<b>Click a pig</b> to see its mood, friends and job. <b>Click poop</b> to scoop it for 1 🪙. <b>Drag</b> to look around and <b>scroll or pinch</b> to zoom.' },
    { target: '#zoombar', icon: '🔍', title: 'Map controls',
      body: '<b>+ and −</b> zoom, <b>⌖</b> recenters, <b>⛶</b> hides the side panels for a big map, <b>🚶</b> drops you to street level and <b>🗺️</b> shows coverage maps.' },
    { target: '#viewtabs', icon: '🗺️', title: 'Places to go',
      body: '<b>🏡 Home Town</b> is where your pigs live. <b>🏙️ Job City</b> is where they work, and they drive in every morning. Track jobs on the <b>📊 Jobs Dashboard</b>, trade on the <b>📈 PCSE</b> and save or borrow at the <b>🏦 Bank</b>.' },
    { target: '#res', icon: '🌾', title: 'Food, water and coins',
      body: 'Hungry or thirsty pigs get grumpy. Keep <b>hay and water</b> flowing with Hay Fields and Water Towers, or buy some from a pig’s profile. Happy pigs with room at home have babies, and your town grows.' },
    { target: '#buildPanel', icon: '🏗️', title: 'Build',
      body: 'Pick a tab, pick a building, then click empty land to place it. <b>📐 Planning</b> paves roads and sidewalks and draws neighborhoods.' },
    { target: '#buildBar', icon: '🏘️', title: 'Big projects',
      body: '<b>🏗️ Builder mode</b> (B) moves buildings. <b>Grow town</b> fills empty land with streets and blocks. <b>🏘️ New town</b>, <b>🏝️ Squeakville</b>, <b>🌊 Clover Coast</b> and <b>🌴 Vacation island</b> raise whole new islands.' },
    { target: '#bldPanel, #c', place: 'inside', icon: '🚪', title: 'Go inside',
      body: 'Click any building, then <b>Go inside 🚪</b> to visit. Decorate homes so the pigs who live there stay cozy, and see who is working at shops and offices.' },
    { target: '#pigLifeToggle', icon: '🎮', title: 'Play as a pig',
      body: '<b>Pig Life</b> lets you walk around town as a pig. <b>Mini-Games</b> earn coins and XP.' },
    { target: '#accountBtn', icon: '👤', title: 'Your Main Pig',
      body: '<b>Sign in</b> to save your town to the cloud and design your own guinea pig. Once you have one, an <b>arrow</b> points to it in town.' },
    { target: '#pauseBtn', icon: '⏩', title: 'Time',
      body: '<b>❚❚</b> pauses and <b>1× 2× 3×</b> speeds the day up. The space bar pauses too.' },
    { target: '#exportBtn', icon: '💾', title: 'Keep your town safe',
      body: 'Your town saves itself on this device. Use <b>💾 Export town</b> now and then to keep a backup copy.' },
    { target: '#helpBtn', icon: '❓', title: 'That’s the tour!',
      body: 'Press <b>?</b> anytime to take it again. Have fun, Mayor!' },
  ];

  let opts = { pause: () => false, resume: () => {} };
  let root = null, spot = null, card = null, i = 0, wasPaused = false, running = false, observer = null, lastFocus = null;

  function status() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  function record(st, step) { try { localStorage.setItem(KEY, JSON.stringify({ v: VERSION, status: st, step, at: new Date().toISOString() })); } catch (e) {} }
  function seenCurrent() { const s = status(); return !!(s && s.v >= VERSION); }

  // A target counts only when it is on screen; otherwise the step shows as a centered card.
  function visible(el) {
    if (!el || el.closest('[hidden]')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== 'hidden';
  }
  function targetOf(step) {
    if (!step.target) return null;
    // A target inside a side-panel tab that is not showing: bring that tab forward first (assets/js/app-shell.js).
    if (window.PigShell && !step.target.includes(',')) window.PigShell.reveal(step.target);
    for (const sel of step.target.split(',')) { const el = document.querySelector(sel.trim()); if (visible(el)) return el; }
    return null;
  }

  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function build() {
    root = document.getElementById('tutorial');
    if (!root) return false;
    root.replaceChildren();
    root.classList.add('tour-mode');
    root.setAttribute('role', 'presentation');
    spot = el('div', 'tour-spot');
    card = el('div', 'panel tour-card');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'tourTitle');
    root.append(spot, card);
    root.addEventListener('keydown', onKey);
    if (!observer) observer = new MutationObserver(() => { if (running && root.hidden) finish('skipped', true); });
    observer.observe(root, { attributes: true, attributeFilter: ['hidden'] });
    return true;
  }

  function render() {
    const step = STEPS[i], last = i === STEPS.length - 1;
    const target = targetOf(step);
    if (target && target.scrollIntoView && step.place !== 'inside') target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    card.innerHTML =
      `<div class="tour-head"><span class="tour-icon" aria-hidden="true">${step.icon}</span><h2 id="tourTitle">${step.title}</h2></div>` +
      `<p class="tour-body">${step.body}</p>` +
      `<div class="tour-dots" aria-label="Step ${i + 1} of ${STEPS.length}">${STEPS.map((_, n) => `<span class="${n === i ? 'on' : n < i ? 'past' : ''}"></span>`).join('')}</div>` +
      `<div class="tour-btns">` +
      (last ? '' : '<button class="btn tour-skip" data-act="skip">Skip tour</button>') +
      (i > 0 ? '<button class="btn tour-back" data-act="back">← Back</button>' : '') +
      `<button class="btn tour-next" data-act="next">${last ? 'Let’s play!' : i === 0 ? 'Show me around →' : 'Next →'}</button></div>`;
    card.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => act(b.dataset.act)));
    place(target, step);
    const next = card.querySelector('.tour-next'); if (next) next.focus({ preventScroll: true });
  }

  function place(target, step) {
    const vw = innerWidth, vh = innerHeight, pad = 8, gap = 14;
    card.style.visibility = 'hidden'; card.style.left = '0px'; card.style.top = '0px';
    const cw = card.offsetWidth, ch = card.offsetHeight;
    let x, y;
    if (!target) {
      spot.hidden = true; root.classList.add('tour-dim');
      x = (vw - cw) / 2; y = (vh - ch) / 2;
    } else {
      root.classList.remove('tour-dim'); spot.hidden = false;
      const r = target.getBoundingClientRect();
      const s = { l: Math.max(4, r.left - pad), t: Math.max(4, r.top - pad), r: Math.min(vw - 4, r.right + pad), b: Math.min(vh - 4, r.bottom + pad) };
      Object.assign(spot.style, { left: s.l + 'px', top: s.t + 'px', width: (s.r - s.l) + 'px', height: (s.b - s.t) + 'px' });
      if (step.place === 'inside') { x = s.l + (s.r - s.l - cw) / 2; y = s.b - ch - 18; }
      else if (vh - s.b >= ch + gap) { x = s.l + (s.r - s.l - cw) / 2; y = s.b + gap; }
      else if (s.t >= ch + gap) { x = s.l + (s.r - s.l - cw) / 2; y = s.t - ch - gap; }
      else if (vw - s.r >= cw + gap) { x = s.r + gap; y = s.t + (s.b - s.t - ch) / 2; }
      else if (s.l >= cw + gap) { x = s.l - cw - gap; y = s.t + (s.b - s.t - ch) / 2; }
      else { x = (vw - cw) / 2; y = vh - ch - 12; }
    }
    card.style.left = Math.round(Math.min(Math.max(10, x), vw - cw - 10)) + 'px';
    card.style.top = Math.round(Math.min(Math.max(10, y), vh - ch - 10)) + 'px';
    card.style.visibility = '';
  }

  function act(a) {
    if (a === 'next') { if (i === STEPS.length - 1) return finish('done'); i++; render(); }
    else if (a === 'back') { if (i > 0) { i--; render(); } }
    else if (a === 'skip') finish('skipped');
  }
  function onKey(e) {
    if (!running) return;
    if (e.key === 'Escape') { e.preventDefault(); finish('skipped'); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); act('next'); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); act('back'); }
    e.stopPropagation(); // keep the game's own shortcuts (space, B) from firing under the tour
  }
  function onResize() { if (running) place(targetOf(STEPS[i]), STEPS[i]); }

  function start(from = 0) {
    if (running) return;
    closeOffer();
    if (!build()) return;
    running = true; i = Math.max(0, Math.min(STEPS.length - 1, from | 0));
    lastFocus = document.activeElement;
    wasPaused = !!opts.pause();
    root.hidden = false;
    addEventListener('resize', onResize); addEventListener('scroll', onResize, true);
    render();
  }
  // `external` means something else already hid the overlay (for example a test script).
  function finish(st, external) {
    if (!running) return;
    running = false;
    record(st, i);
    removeEventListener('resize', onResize); removeEventListener('scroll', onResize, true);
    if (!external) root.hidden = true;
    opts.resume(wasPaused);
    if (st === 'done' && opts.done) opts.done();
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
  }

  // Players who already have a town get a small invitation instead of a tour that starts by itself.
  let offerEl = null;
  function closeOffer() { if (offerEl) { offerEl.remove(); offerEl = null; } }
  function offer() {
    if (offerEl || running || seenCurrent()) return;
    offerEl = el('div', 'panel tour-offer',
      '<b>🐹 New: a 1-minute tour of Pig City</b><span class="small">See what every button does. Your town won’t change.</span>' +
      '<div class="tour-btns"><button class="btn tour-skip" data-act="later">Not now</button><button class="btn tour-next" data-act="go">Take the tour</button></div>');
    offerEl.setAttribute('role', 'dialog'); offerEl.setAttribute('aria-label', 'Pig City tour');
    offerEl.querySelector('[data-act=go]').addEventListener('click', () => start(0));
    offerEl.querySelector('[data-act=later]').addEventListener('click', () => { record('dismissed', 0); closeOffer(); });
    document.body.append(offerEl);
  }

  window.GuidedTour = {
    VERSION, STEPS,
    init(o) { opts = Object.assign(opts, o || {}); return this; },
    start, offer, status, seenCurrent,
    stop() { finish('skipped'); },
    get running() { return running; },
    get step() { return i; },
  };
})();
