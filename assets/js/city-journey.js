/* City Journey: the screens and glue for the City Development Pathway.
 *
 * Rules live in city-progression.js (PigCityProgression) and artwork in city-journey-art.js. This file owns:
 *   - the City Journey button and side card (level, XP, pinned objective, town requests, claim)
 *   - the pathway screen (illustrated road of 50 milestones, details, branches, how XP works)
 *   - the level-up celebration
 *   - locks in the build and furniture catalogs, with a link to the milestone that opens each item
 *   - the Campaign / Sandbox choice for a new town
 *   - projecting progression to the cloud after a town save (public.sync_city_progression)
 *
 * The game starts it once with PigCityJourney.start(host). Before that, and for read-only towns, every
 * question it is asked answers "not locked", so the rest of the game runs exactly as before.
 */
(function (root) {
  'use strict';
  const P = root.PigCityProgression, A = root.PigCityJourneyArt;
  const doc = root.document;
  let host = null, started = false, timer = null;
  let cardSig = '', selected = null, tab = 'path', focusKey = null, mapSig = '';
  let cloud = null, cloudBusy = false, cloudRecordedVersion = null, cloudAt = 0, cloudResult = null, cloudError = '', cloudGeneration = 0;
  let noticeQueue = [];

  const MODE_NAME = { campaign: 'Campaign', legacy: 'Legacy', sandbox: 'Sandbox' };
  const esc = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const el = (tag, cls, html) => { const node = doc.createElement(tag); if (cls) node.className = cls; if (html !== undefined) node.innerHTML = html; return node; };
  const icon = (key, size) => A.svg(A.icon(key), size, 64, 'jsvg');
  const mark = (key, size) => A.svg(A.mark(key), size, 24, 'jsvg');
  const state = () => host.getState();
  const live = () => started && host && !host.isReadOnly() && P.valid(state().progression);
  const nf = n => Math.round(n).toLocaleString('en-US');
  const defOf = (kind, key) => (kind === 'furniture' ? host.catalog.F[key] : kind === 'building' ? host.catalog.B[key] : null);
  const nameOf = (kind, key) => (kind === 'mechanic' ? P.MECHANICS[key].name : (defOf(kind, key) || {}).name || key);
  const uuid = () => (root.crypto && root.crypto.randomUUID ? root.crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));

  // ------------------------------------------------------------------ questions the game asks
  function gate(kind, key) {
    if (!live()) return null;
    return P.gateOf(state().progression, kind, key, defOf(kind, key));
  }
  function decorateTool(button, kind, key) {
    const g = gate(kind, key);
    if (!g) return 0;
    button.classList.add('jlocked');
    button.title = lockNote(kind, key, true);
    const tag = el('span', 'jlock', mark('lock', 14) + 'Lv ' + g.level);
    button.appendChild(tag);
    return g.level;
  }
  function lockNote(kind, key, plain) {
    const g = gate(kind, key);
    if (!g) return '';
    const level = P.levelDef(g.level);
    const text = `Unlocks at City Level ${g.level}: ${level.name}` + (g.mechanic ? ` (${P.MECHANICS[g.mechanic].name})` : '') + '. Click to see what it takes.';
    return plain ? text : ` · <b>${esc(text)}</b>`;
  }
  // true when a gameplay mechanic may be used. announce: tell the player why not and offer the milestone.
  function allowMechanic(mechanic, announce) {
    if (!live() || P.mechanicUnlocked(state().progression, mechanic)) return true;
    if (announce) {
      const level = Math.min(P.UNLOCKS.find(u => u.key === 'mechanic:' + mechanic).level, P.LAST_ACTIVE);
      host.toast(`${P.MECHANICS[mechanic].name} unlocks at City Level ${level}: ${P.levelDef(level).name}.`);
      open(level, 'mechanic:' + mechanic);
    }
    return false;
  }
  // Opens the pathway at the milestone that unlocks a catalog item.
  function openFor(kind, key) {
    const g = gate(kind, key);
    if (!g) return;
    open(g.level, g.mechanic ? 'mechanic:' + g.mechanic : kind + ':' + key);
  }
  // City needs (city-needs.js) lower happiness when a service is missing. A service whose buildings are all
  // still locked for this town is shown as coming up instead, with no penalty, so the pathway never punishes
  // a town for something it cannot build. Mutates and returns the PigCityNeeds result.
  function adjustNeeds(result) {
    if (!result || !live()) return result;
    const types = host.needTypes || {};
    let changed = false;
    for (const need of result.needs) {
      if (need.status !== 'unmet' || !types[need.key]) continue;
      if (types[need.key].some(t => !gate('building', t))) continue;
      need.status = 'upcoming'; need.penalty = 0; need.lockedUntil = Math.min(...types[need.key].map(t => gate('building', t).level));
      need.hint = `Opens at City Level ${need.lockedUntil}.`;
      changed = true;
    }
    if (changed) {
      const cap = root.PigCityNeeds ? root.PigCityNeeds.MAX_PENALTY : 0.12;
      result.penalty = Math.min(cap, result.needs.reduce((sum, need) => sum + (need.penalty || 0), 0));
      result.unmet = result.needs.filter(need => need.status === 'unmet').map(need => need.key);
      result.active = result.needs.filter(need => need.status === 'met' || need.status === 'unmet').length;
    }
    return result;
  }
  const goalAvailable = goalId => !live() || P.goalAvailable(state().progression, goalId, host.catalog.B);

  // ------------------------------------------------------------------ once-a-second observation
  function requestEnv() {
    return {
      needs: host.needs ? host.needs() : null, needTypes: host.needTypes || {},
      isUnlocked: (kind, key) => P.unlocked(state().progression, kind, key, defOf(kind, key)),
      exists: (kind, key) => !!defOf(kind, key), name: nameOf,
    };
  }
  function tick() {
    if (!live()) return;
    const G = state();
    const seen = P.observe(G);
    let changed = false;
    for (const gain of seen.gains) {
      if (gain.xp > 0) host.track('city_xp_awarded', { source: gain.source, branch: gain.branch, mark_from: gain.from, mark_to: gain.to, xp: gain.xp, definition_version: P.VERSION });
      changed = true;
    }
    for (const up of seen.tierUps) {
      host.track('city_branch_tier_reached', { branch: up.branch, tier: up.tier, definition_version: P.VERSION });
      notify(`${up.name}: tier ${up.tier}, ${up.title}!`, 'goal');
    }
    for (const req of seen.newlyMet) {
      host.track('city_objective_met', { requirement: req.key, level: req.level, definition_version: P.VERSION });
      notify(`Objective complete: ${req.label}`, 'coin');
      changed = true;
    }
    const requests = P.updateRequests(G, requestEnv());
    for (const done of requests.completed) {
      host.track('city_request_completed', { request: done.id, template: done.tpl, coins: done.coins, definition_version: P.VERSION });
      notify(`Town request done: ${done.label}. +${done.coins} coins`, 'coin');
      changed = true;
    }
    if (requests.added.length) changed = true;
    if (requests.completed.length) host.save();
    if (changed && host.refresh) host.refresh('resources');
    render();
    flushNotices();
    maybeSync();
  }
  function notify(text, sound) { noticeQueue.push({ text, sound }); }
  let noticeAt = 0;
  function flushNotices() {
    const now = Date.now();
    if (!noticeQueue.length || now - noticeAt < 2600) return;
    const next = noticeQueue.shift();
    noticeAt = now; host.toast(next.text); if (next.sound) host.sfx(next.sound);
    if (noticeQueue.length > 4) noticeQueue = noticeQueue.slice(-4);
  }

  // ------------------------------------------------------------------ claim and celebration
  function claim() {
    if (!live()) return null;
    const G = state();
    P.observe(G);
    const result = P.claim(G, uuid());
    if (!result) return null;
    host.track('city_level_completed', { level: result.to, previous_level: result.from, claim_id: result.claimId, coins: result.coins,
      stage: result.stageTo, unlocks: result.unlocks.length, definition_version: P.VERSION }, result.claimId);
    host.save();
    if (host.refresh) host.refresh('all');
    cardSig = ''; mapSig = '';
    render();
    celebrate(result);
    return result;
  }
  function unlockTiles(unlocks, limit) {
    const box = el('div', 'junlocks');
    const mechanics = unlocks.filter(u => u.kind === 'mechanic');
    const things = unlocks.filter(u => u.kind !== 'mechanic');
    for (const u of mechanics) {
      const m = P.MECHANICS[u.content];
      const tile = el('div', 'junlock mech', `${mark('gear', 30)}<span><b>${esc(m.name)}</b>${esc(m.description)}</span>`);
      tile.dataset.unlock = u.key; box.appendChild(tile);
    }
    const shown = limit ? things.slice(0, limit) : things;
    for (const u of shown) {
      if (!defOf(u.kind, u.content)) continue;
      const tile = el('div', 'junlock');
      tile.dataset.unlock = u.key;
      let drawn = false;
      if (host.thumb && (u.kind === 'furniture' || !host.hasThumb || host.hasThumb(u.content))) {
        const canvas = doc.createElement('canvas'); canvas.width = 168; canvas.height = 120;
        try { host.thumb(u.kind, u.content, canvas); tile.appendChild(canvas); drawn = true; } catch (e) { /* name only */ }
      }
      if (!drawn) tile.insertAdjacentHTML('beforeend', mark('star', 26));
      tile.appendChild(el('span', '', esc(nameOf(u.kind, u.content))));
      if (u.level > P.LAST_ACTIVE) tile.appendChild(el('small', '', 'planned for Lv ' + u.level));
      else if (u.collection) tile.appendChild(el('small', '', esc(P.COLLECTIONS[u.collection].name)));
      box.appendChild(tile);
    }
    if (limit && things.length > shown.length) box.appendChild(el('div', 'junlock', `<b>+${things.length - shown.length} more</b><small>see the City Journey</small>`));
    return box;
  }
  function confetti(canvas, big) {
    const ctx = canvas.getContext('2d');
    const colors = ['#e88fa5', '#ffd36b', '#9cc65a', '#7fc1ea', '#a98bd9', '#ffffff', '#e9b93b'];
    const fit = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; };
    fit();
    const bits = [];
    const burst = n => { for (let i = 0; i < n; i++) bits.push({ x: canvas.width / 2 + (Math.random() - .5) * canvas.width * .5, y: 120, vx: (Math.random() - .5) * 520, vy: -160 - Math.random() * 380,
      s: 5 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - .5) * 14, c: colors[i % colors.length], life: 2.2 + Math.random() * 1.6, round: Math.random() < .3 }); };
    burst(big ? 190 : 90);
    if (big) { setTimeout(() => burst(120), 700); setTimeout(() => burst(120), 1500); }
    let last = performance.now(), stop = false;
    const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function frame(now) {
      if (stop) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]; b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .992; b.r += b.vr * dt; b.life -= dt;
        if (b.life <= 0 || b.y > canvas.height + 30) { bits.splice(i, 1); continue; }
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.globalAlpha = Math.min(1, b.life); ctx.fillStyle = b.c; ctx.strokeStyle = '#3b2a1a'; ctx.lineWidth = 1;
        if (b.round) { ctx.beginPath(); ctx.arc(0, 0, b.s / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } else { ctx.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * .66); ctx.strokeRect(-b.s / 2, -b.s / 3, b.s, b.s * .66); }
        ctx.restore();
      }
      if (bits.length) root.requestAnimationFrame(frame);
    }
    if (!reduce) root.requestAnimationFrame(frame);
    return () => { stop = true; };
  }
  function celebrate(result) {
    const dialog = doc.getElementById('journeyCelebrate');
    const level = result.level, big = level.major || !!result.newStage;
    const stage = P.STAGES[level.stage - 1];
    dialog.className = 'jdialog' + (big ? ' major' : '');
    const inner = el('div', 'jcin');
    inner.appendChild(el('canvas', 'jconfetti'));
    if (big) inner.appendChild(el('div', 'jrays'));
    inner.appendChild(el('div', 'jkicker', result.from === 0 ? 'Your City Journey begins' : big ? 'Major milestone reached' : 'City level up'));
    inner.appendChild(el('h2', '', esc(level.name)));
    inner.appendChild(el('div', 'jbadge', icon(level.icon, big ? 132 : 112)));
    inner.appendChild(el('div', 'jlevels', result.from === 0 ? `<span class="new">City Level 1</span>`
      : `<span>Level ${result.from}</span>${mark('star', 22)}<span class="new">Level ${result.to}</span>`));
    if (result.newStage) inner.appendChild(el('div', 'jrank', 'New rank: ' + esc(result.newStage.name)));
    else if (result.from === 0) inner.appendChild(el('div', 'jrank', esc(stage.name)));
    inner.appendChild(el('p', 'jnote', esc(level.description)));
    inner.appendChild(el('h4', '', 'Completed'));
    inner.appendChild(el('ul', 'jdone', level.requirements.map(q => `<li>${mark('check', 18)}<span>${esc(q.label)}</span></li>`).join('')));
    inner.appendChild(el('h4', '', 'Reward'));
    inner.appendChild(el('div', 'jrewards', `<span class="jreward" style="margin:0 auto">${mark('coin', 22)}+${nf(result.coins)} coins</span>`));
    if (result.unlocks.length) {
      const mechanics = result.unlocks.filter(u => u.kind === 'mechanic').length, things = result.unlocks.length - mechanics;
      inner.appendChild(el('h4', '', mechanics && things ? 'New to build and new ways to play' : mechanics ? 'New ways to play' : 'New in your catalogs'));
      inner.appendChild(unlockTiles(result.unlocks, 14));
    }
    if (result.next && result.next.status === 'active') {
      const next = result.next;
      inner.appendChild(el('div', 'jnext', `${icon(next.icon, 52)}<div><small class="jkicker">Next milestone</small><br><b>Level ${next.number}: ${esc(next.name)}</b><br>${esc(next.requirements.slice(0, 3).map(q => q.label).join(' · '))}${next.requirements.length > 3 ? ' …' : ''}</div>`));
    } else if (result.pathwayComplete) {
      inner.appendChild(el('div', 'jnext', `${icon('landmark', 52)}<div><b>Every open level is complete</b><br>Levels ${P.LAST_ACTIVE + 1} to 50 are designed and will open as their gameplay is built. Everything in today's catalogs is now yours to build.</div>`));
    }
    const actions = el('div', 'jactions');
    const keep = el('button', 'btn', 'Keep building'); keep.type = 'button';
    const see = el('button', 'btn ghost', 'See the City Journey'); see.type = 'button';
    actions.append(keep, see);
    dialog.replaceChildren(inner, actions);
    let stopConfetti = () => {};
    const close = then => { stopConfetti(); if (dialog.open) dialog.close(); if (then) then(); };
    keep.onclick = () => close();
    see.onclick = () => close(() => open(result.next && result.next.status === 'active' ? result.next.number : result.to));
    dialog.onclose = () => stopConfetti();
    if (!dialog.open) dialog.showModal();
    stopConfetti = confetti(inner.querySelector('canvas.jconfetti'), big);
    host.sfx(big ? 'levelup-major' : 'levelup');
    if (host.celebrate) { host.celebrate(); if (big) setTimeout(host.celebrate, 500); }
    keep.focus();
  }

  // ------------------------------------------------------------------ side card and header button
  function objectiveRow(q, opts) {
    const row = el('div', 'jobj' + (q.met ? ' met' : '') + (q.pinned ? ' pinned' : ''));
    const pct = q.evaluated && q.target ? Math.max(0, Math.min(100, 100 * q.value / q.target)) : 0;
    row.innerHTML = `${q.met ? mark('check', 20) : `<svg class="jsvg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="9.4" fill="#fff" stroke="#3b2a1a" stroke-width="2.2" stroke-dasharray="${q.evaluated ? '0' : '3 4'}"/></svg>`}`
      + `<span>${esc(q.label)}</span>`
      + (q.evaluated ? `<span class="jnum">${nf(Math.min(q.value, q.target))} / ${nf(q.target)}</span><div class="jtrack"><i style="width:${pct}%"></i></div>` : '<span></span>')
      + (opts.hints && !q.met && q.hint ? `<div class="jhint">${esc(q.hint)}</div>` : '');
    if (opts.pin && !q.met) {
      const pinButton = el('button', 'jpin', mark('pin', 18));
      pinButton.type = 'button'; pinButton.title = q.pinned ? 'Unpin this objective' : 'Pin this objective to the City Journey card';
      pinButton.setAttribute('aria-pressed', q.pinned ? 'true' : 'false'); pinButton.setAttribute('aria-label', pinButton.title);
      pinButton.onclick = () => { P.pin(state(), q.key); host.save(); cardSig = ''; render(); renderDetail(); };
      row.children[2].before(pinButton);
      row.style.gridTemplateColumns = '22px 1fr auto auto';
    }
    return row;
  }
  function render() {
    const button = doc.getElementById('journeyBtn'), panel = doc.getElementById('journeyPanel');
    if (!button || !panel) return;
    const on = live();
    const visibilityChanged = button.hidden === on || panel.hidden === on;
    const meter = doc.getElementById('journeyMeter');
    meter.hidden = button.hidden = panel.hidden = !on;
    if (!on) { if (visibilityChanged) host.layoutChanged?.(); return; }
    const st = P.status(state()), rq = P.requestsStatus(state());
    const sig = JSON.stringify([st.level, st.xp, st.ready, st.mode, st.pin, st.target && st.target.requirements.map(q => [q.met, q.value]), rq.active.map(q => [q.id, q.value]), rq.done]);
    if (sig === cardSig) { if (visibilityChanged) host.layoutChanged?.(); return; }
    cardSig = sig;
    const level = P.levelDef(st.level);
    const next = st.target;
    const pct = !next || !next.xp ? 100 : Math.min(100, Math.max(0,
      100 * (st.xp - st.baseXp) / Math.max(1, next.xp - st.baseXp)));
    const left = next ? next.requirements.filter(q => !q.met).length : 0;
    const label = st.ready ? 'Claim' : !next ? 'Complete' : pct >= 100 ? left + (left === 1 ? ' goal' : ' goals') : Math.floor(pct) + '%';
    meter.innerHTML = `<span>Lv ${st.level}</span><span>${label}</span><i><b style="width:${pct}%"></b></i>`;
    meter.classList.toggle('ready', st.ready);
    meter.title = `Level ${st.level} · ${level.name} · ${nf(st.xp)} XP` +
      (next ? ` · ${next.name} at ${nf(next.xp)} XP · ${left} goals left` : ' · All playable levels complete');
    meter.setAttribute('aria-label', (st.ready ? 'Claim reward. ' : 'Open City Journey. ') + meter.title);
    const oldButtonLabel = button.textContent;
    button.classList.toggle('ready', st.ready);
    button.innerHTML = `<span class="jlv">${st.level}</span><span class="lbl">${st.ready ? 'Claim reward' : 'City Journey'}</span>`;
    button.setAttribute('aria-label', st.ready ? 'Claim city level reward' : 'Open City Journey');
    button.title = st.ready ? `${st.target.name} is ready to claim` : `City Level ${st.level}: ${level.name}`;
    const head = el('div', 'jhead', `<div class="jmedal">${icon(level.icon, 54)}</div><div><div class="jname">Level ${st.level} · ${esc(level.name)}</div><div class="jstage">${esc(st.stage.name)} · ${MODE_NAME[st.mode]}</div></div>`);
    head.onclick = () => open();
    head.title = 'Open the City Journey';
    const body = [head];
    if (st.target) {
      const span = Math.max(1, st.target.xp - st.baseXp), pct = Math.max(0, Math.min(100, 100 * (st.xp - st.baseXp) / span));
      body.push(el('div', 'jbar' + (st.xp >= st.target.xp ? ' done' : ''), `<i style="width:${pct}%"></i>`));
      body.push(el('div', 'jbarlabel', `<span>${nf(st.xp)}${st.target.xp ? ' / ' + nf(st.target.xp) : ''} XP</span><span>${st.level === st.target.number ? 'Welcome gift' : 'Next: ' + esc(st.target.name)}</span>`));
      if (st.ready) {
        const claimButton = el('button', 'btn jclaim', `Claim Level ${st.target.number} reward`); claimButton.type = 'button'; claimButton.onclick = claim;
        body.push(claimButton);
      } else {
        const unmet = st.target.requirements.filter(q => !q.met);
        const pinned = unmet.filter(q => q.pinned), rest = unmet.filter(q => !q.pinned);
        const shown = pinned.concat(rest).slice(0, 3);
        for (const q of shown) body.push(objectiveRow(q, { hints: q.pinned }));
        const more = unmet.length - shown.length, done = st.target.requirements.length - unmet.length;
        body.push(el('p', 'jnote', `${done} of ${st.target.requirements.length} objectives done${more > 0 ? ` · ${more} more to see` : ''}${!unmet.length ? ' · earn a little more XP to finish' : ''}`));
      }
    } else {
      body.push(el('div', 'jbar done', '<i style="width:100%"></i>'));
      body.push(el('p', 'jnote', `${nf(st.xp)} XP · Every open level is complete. Levels ${st.lastActive + 1} to 50 are designed and will open as their gameplay is built.`));
    }
    if (rq.active.length) {
      body.push(el('h3', '', 'Town requests'));
      for (const q of rq.active) body.push(el('div', 'jreq', `${icon(q.icon, 30)}<div>${esc(q.label)} <span class="jpay">${mark('coin', 14)}+${q.coins}</span></div><div class="jtrack"><i style="width:${Math.round(q.progress * 100)}%"></i></div>`));
    }
    const openButton = el('button', 'btn ghost', 'Open the City Journey'); openButton.type = 'button'; openButton.style.marginTop = '8px'; openButton.onclick = () => open();
    body.push(openButton);
    const title = el('h2', '', 'City Journey');
    panel.replaceChildren(title, ...body);
    if (visibilityChanged || oldButtonLabel !== button.textContent) host.layoutChanged?.();
    if (doc.getElementById('journeyDialog').open) { renderTop(); if (tab === 'path') { renderMap(); renderDetail(); } else renderTab(); }
  }

  // ------------------------------------------------------------------ the pathway screen
  const MAP = { w: 520, step: 132, pad: 120 };
  const mapHeight = () => MAP.pad * 2 + 49 * MAP.step;
  const nodeAt = n => ({ x: MAP.w / 2 + Math.sin((n - 1) * .82) * 132, y: mapHeight() - MAP.pad - (n - 1) * MAP.step });
  function smooth(points) {
    let d = `M${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
      d += ` C${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6} ${p2.x} ${p2.y}`;
    }
    return d;
  }
  function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function renderMap() {
    const box = doc.querySelector('#journeyDialog .jmap');
    if (!box) return;
    const st = P.status(state());
    const sig = JSON.stringify([st.level, st.ready, selected, st.levels.map(l => l.state).join('')]);
    if (sig === mapSig) return;
    mapSig = sig;
    const H = mapHeight(), points = st.levels.map(l => nodeAt(l.number));
    const out = [`<svg class="jroad" viewBox="0 0 ${MAP.w} ${H}" role="group" aria-label="City development pathway, levels 1 to 50">`];
    for (const stage of P.STAGES) {
      const bottom = nodeAt(stage.from).y + MAP.step / 2, top = nodeAt(stage.to).y - MAP.step / 2;
      out.push(`<rect x="0" y="${top}" width="${MAP.w}" height="${bottom - top}" fill="${A.STAGE_SKIES[stage.number - 1]}"/>`);
      out.push(`<path d="M0 ${top} q${MAP.w / 8} -12 ${MAP.w / 4} 0 t${MAP.w / 4} 0 t${MAP.w / 4} 0 t${MAP.w / 4} 0" fill="none" stroke="#3b2a1a" stroke-width="1.6" stroke-dasharray="2 7" stroke-linecap="round" opacity=".35"/>`);
      out.push(A.scenery(stage.number, MAP.w, bottom, top, seeded(stage.number * 7919)));
    }
    const road = smooth(points);
    out.push(`<path d="${road}" fill="none" stroke="#3b2a1a" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"/>`);
    out.push(`<path d="${road}" fill="none" stroke="#ead9c0" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/>`);
    const reached = Math.max(1, st.levels.filter(l => l.state === 'done').length);
    if (reached > 1) out.push(`<path d="${smooth(points.slice(0, reached))}" fill="none" stroke="#f3c56d" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/>`);
    out.push(`<path d="${road}" fill="none" stroke="#fff8f0" stroke-width="2.6" stroke-dasharray="9 12" stroke-linecap="round"/>`);
    for (const stage of P.STAGES) {
      const first = nodeAt(stage.from), y = first.y + MAP.step / 2 - 22, left = first.x > MAP.w / 2, x = left ? 12 : MAP.w - 12;
      const label = `${stage.name}`, width = 28 + label.length * 10.6;
      out.push(`<g transform="translate(${left ? x : x - width} ${y - 17})"><path d="M0 4 Q0 0 4 0 H${width - 4} Q${width} 0 ${width} 4 V26 Q${width} 30 ${width - 4} 30 H4 Q0 30 0 26 Z" fill="#e88fa5" stroke="#3b2a1a" stroke-width="2.4"/><text class="jbanner" x="${width / 2}" y="22" text-anchor="middle">${esc(label)}</text></g>`);
    }
    for (const l of st.levels) {
      const { x, y } = nodeAt(l.number), rad = l.major ? 41 : 33;
      const soon = l.status !== 'active';
      const cls = ['jnode', soon ? 'soon' : l.state, l.number === selected ? 'selected' : '', l.major ? 'major' : ''].join(' ');
      const right = x < MAP.w / 2;
      const lx = right ? x + rad + 16 : x - rad - 16, anchor = right ? 'start' : 'end';
      const sub = l.state === 'done' ? (l.completed && l.completed.src === 'assessed' ? 'Reached before the Journey' : 'Completed')
        : l.state === 'ready' ? 'Ready to claim!' : l.state === 'current' ? `Working on it · ${l.requirements.filter(q => q.met).length} of ${l.requirements.length} done`
        : soon ? (l.status === 'planned' ? 'Planned' : 'Designed, opens later') : `${nf(l.xp)} XP`;
      const badge = l.state === 'done' ? 'check' : soon ? 'soon' : l.state === 'locked' ? 'lock' : l.state === 'ready' ? 'star' : null;
      out.push(`<g class="${cls}" data-level="${l.number}" tabindex="0" role="button" aria-label="Level ${l.number}: ${esc(l.name)}. ${esc(sub)}">`
        + ((l.state === 'current' || l.state === 'ready') && !soon ? `<circle class="jglow" cx="${x}" cy="${y}" r="${rad + 9}" fill="${l.state === 'ready' ? '#f6c544' : '#f4a3b8'}"/>` : '')
        + `<circle class="jring" cx="${x}" cy="${y}" r="${rad + 8}" fill="none" stroke="transparent"/>`
        + `<g class="jplate"><circle cx="${x}" cy="${y + 4}" r="${rad}" fill="#3b2a1a"/><circle cx="${x}" cy="${y}" r="${rad}" fill="${l.state === 'locked' || soon ? '#f2ebe4' : '#fff8f0'}" stroke="#3b2a1a" stroke-width="3" ${soon ? 'stroke-dasharray="6 5"' : ''}/>`
        + `<g class="jart" transform="translate(${x - rad * .82} ${y - rad * .82}) scale(${rad * 1.64 / 64})">${A.icon(l.icon)}</g>`
        + (l.major ? `<g transform="translate(${x - 9} ${y - rad - 15}) scale(.78)">${A.mark('star')}</g>` : '')
        + (badge ? `<g transform="translate(${x + rad * .5} ${y - rad * 1.02})">${A.mark(badge)}</g>` : '')
        + `<g transform="translate(${x} ${y + rad + 2})"><rect x="-15" y="-9" width="30" height="18" rx="9" fill="${l.state === 'done' ? '#9cc65a' : l.state === 'locked' || soon ? '#e7ddd0' : '#ffd36b'}" stroke="#3b2a1a" stroke-width="2.2"/><text x="0" y="4.5" text-anchor="middle" style="font:800 12px Nunito,system-ui,sans-serif;fill:#3b2a1a">${l.number}</text></g></g>`
        + `<text class="jlabel" x="${lx}" y="${y - 2}" text-anchor="${anchor}">${esc(l.name)}</text><text class="jsub" x="${lx}" y="${y + 14}" text-anchor="${anchor}">${esc(sub)}</text></g>`);
    }
    out.push('</svg>');
    const keep = box.scrollTop;
    box.innerHTML = out.join('');
    box.scrollTop = keep;
  }
  function scrollToLevel(n, instant) {
    const box = doc.querySelector('#journeyDialog .jmap');
    if (!box || !box.clientWidth) return;
    const scale = box.clientWidth / MAP.w, top = nodeAt(n).y * scale - box.clientHeight / 2;
    box.scrollTo({ top: Math.max(0, top), behavior: instant ? 'auto' : 'smooth' });
  }
  function select(n, scroll) {
    selected = Math.max(1, Math.min(50, n));
    mapSig = ''; renderMap(); renderDetail();
    if (scroll) scrollToLevel(selected, scroll === 'instant');
  }
  function renderDetail() {
    const side = doc.querySelector('#journeyDialog .jside');
    if (!side || tab !== 'path') return;
    const st = P.status(state()), l = st.levels[(selected || st.level) - 1], stage = P.STAGES[l.stage - 1];
    const soon = l.status !== 'active';
    const box = el('div', 'jdetail');
    const stateText = l.state === 'done' ? (l.completed.src === 'assessed' ? 'Reached before the Journey began' : `Completed on day ${l.completed.day}`)
      : l.state === 'ready' ? 'Ready to claim' : l.state === 'current' ? 'Your current milestone'
      : soon ? (l.status === 'planned' ? 'Planned: not playable yet' : 'Designed: opens in a later update') : `Locked: complete Level ${l.number - 1} first`;
    const stateCls = l.state === 'done' ? 'done' : l.state === 'ready' ? 'ready' : l.state === 'current' ? 'current' : soon ? 'soon' : '';
    const stateMark = l.state === 'done' ? 'check' : l.state === 'ready' ? 'star' : soon ? 'soon' : l.state === 'current' ? 'pin' : 'lock';
    box.appendChild(el('div', 'jhero', `<div class="jbig ${l.state === 'locked' || soon ? 'locked' : ''}">${icon(l.icon, 80)}</div><div><h3>${esc(l.name)}</h3><div class="tag">Level ${l.number} · ${esc(stage.name)}${l.major ? ' · Major milestone' : ''}</div><div class="jstate ${stateCls}">${mark(stateMark, 16)}${esc(stateText)}</div></div>`));
    box.appendChild(el('p', '', esc(l.description)));
    if (soon) box.appendChild(el('p', 'jnote', l.status === 'planned'
      ? `This milestone waits for gameplay that has not been built yet: <b>${esc(l.needs)}</b>. It cannot be completed and earns nothing until that exists.`
      : 'Every objective here uses gameplay that already exists, but this level has not been balanced and switched on yet. It cannot be completed until it is.'));
    box.appendChild(el('h4', '', soon ? 'Planned objectives' : 'Requirements'));
    if (!soon) {
      const xpMet = st.xp >= l.xp || l.state === 'done';
      box.appendChild(objectiveRow({ key: 'xp', label: 'Development XP', hint: 'XP comes from growing the town in any way you like. See "How XP works".', target: l.xp || 1, value: l.xp ? st.xp : 1, met: xpMet, evaluated: true, pinned: false }, { hints: l.state === 'current' }));
    }
    for (const q of l.requirements) box.appendChild(objectiveRow(q, { hints: l.state === 'current', pin: l.state === 'current' }));
    if (l.key === 'commuter_town' && st.level >= 10) {
      const commuters = P.commutersOf(state());
      if (commuters.length) {
        box.appendChild(el('h4', '', 'Job City commuters'));
        for (const { pig, workplace } of commuters) {
          const button = el('button', 'mini');
          button.type = 'button';
          button.dataset.commuter = pig.id;
          button.textContent = pig.name + ' · ' + nameOf('building', workplace.type);
          button.onclick = () => {
            doc.getElementById('journeyDialog').close();
            host.showResident(pig.id);
          };
          box.appendChild(button);
        }
      }
    }
    if (l.state === 'locked' && !soon) box.appendChild(el('p', 'jnote', 'The numbers show where your town stands today. Objectives are ticked off once this is your current milestone.'));
    box.appendChild(el('h4', '', 'Reward'));
    box.appendChild(el('div', 'jrewards', `<span class="jreward">${mark('coin', 22)}+${nf(l.coins)} coins</span>` + (l.completed && l.completed.src === 'assessed' ? '<span class="jnote" style="align-self:center">not paid for levels reached before the Journey</span>' : '')));
    if (l.state === 'ready') {
      const claimButton = el('button', 'btn jclaim', `Claim Level ${l.number} reward`); claimButton.type = 'button';
      claimButton.onclick = () => { doc.getElementById('journeyDialog').close(); claim(); };
      box.appendChild(claimButton);
    }
    const own = l.unlocks.filter(u => u.level === l.number), early = l.unlocks.filter(u => u.level !== l.number);
    if (own.length) {
      box.appendChild(el('h4', '', soon ? 'Planned unlocks' : !st.locks ? 'Opens in Campaign towns' : l.state === 'done' ? 'Unlocked' : 'Unlocks'));
      if (!st.locks && !soon) box.appendChild(el('p', 'jnote', `Already available in this town: ${MODE_NAME[st.mode]} mode has no locks.`));
      box.appendChild(unlockTiles(own));
    }
    if (early.length) {
      box.appendChild(el('h4', '', 'Also opens here for now'));
      box.appendChild(el('p', 'jnote', `These belong to Levels ${P.LAST_ACTIVE + 1} to 20. Until those levels are switched on, they open with Level ${P.LAST_ACTIVE} so nothing in today's game is out of reach.`));
      box.appendChild(unlockTiles(early));
    }
    side.replaceChildren(box);
    if (focusKey) {
      const tile = side.querySelector(`[data-unlock="${focusKey.replace(/"/g, '')}"]`);
      if (tile) { tile.classList.add('flash'); tile.scrollIntoView({ block: 'center' }); }
    }
  }
  const scaleText = s => s.tiers.map(([upTo, xp], i) => (i === 0 ? `${xp} XP each for the first ${upTo}` : upTo === null ? `then ${xp}` : `then ${xp} up to ${upTo}`)).join(', ')
    + (s.unit > 1 ? ` (counted per ${s.unit})` : '');
  function renderTab() {
    const body = doc.querySelector('#journeyDialog .jbody');
    const st = P.status(state());
    if (tab === 'branches') {
      const grid = el('div', 'jbranches');
      grid.style.gridColumn = '1 / -1';
      for (const b of st.branches) {
        const span = b.nextAt ? b.nextAt - b.prevAt : 1, pct = b.nextAt ? Math.max(0, Math.min(100, 100 * (b.xp - b.prevAt) / span)) : 100;
        const card = el('section', 'jbranch');
        card.innerHTML = `<header><div class="jmedal" style="width:56px;height:56px;border-radius:50%;background:#fff8f0;border:3px solid #3b2a1a;display:grid;place-items:center">${icon(b.icon, 46)}</div><div><h3>${esc(b.name)}</h3><div class="tag">Tier ${b.tier} · ${esc(b.title)}</div></div></header>`
          + `<p class="jnote">${esc(b.description)}</p><div class="jbar${b.nextAt ? '' : ' done'}"><i style="width:${pct}%"></i></div>`
          + `<div class="jbarlabel"><span>${nf(b.xp)} branch XP</span><span>${b.nextAt ? `Tier ${b.tier + 1} “${esc(b.nextTitle)}” at ${nf(b.nextAt)}` : 'Top tier reached'}</span></div>`
          + `<table>${b.sources.map(s => `<tr><td>${esc(s.name)}</td><td class="num">${nf(s.xp)} XP</td></tr>`).join('')}</table>`;
        grid.appendChild(card);
      }
      const foot = el('p', 'jnote jfoot', 'A branch grows from what you actually build and earn in it. Milestones ask for a tier in <b>any</b> branch, so two towns at the same level can look completely different.');
      body.replaceChildren(grid, foot);
      body.style.gridTemplateColumns = '1fr'; body.style.overflowY = 'auto'; body.style.alignContent = 'start';
      return;
    }
    const wrap = el('div', 'jside'); wrap.style.gridColumn = '1 / -1';
    const modeText = {
      campaign: 'Campaign mode: buildings, furniture and new ways to play open as the town reaches each milestone.' + (st.origin === 'existing' || st.freeBuild ? ' Everything this town already had stays available.' : ''),
      legacy: 'Legacy mode: this town existed before the City Journey, so nothing is locked. It plays exactly as it always has, and it still earns XP, completes milestones and collects their rewards.',
      sandbox: 'Sandbox mode: everything is available from the start. The pathway still tracks the town and pays its rewards, with no locks.' }[st.mode];
    wrap.innerHTML = `<div class="jdetail"><h3>How development XP works</h3>
      <p>Development XP measures how far the whole town has grown. It is separate from Pig Life levels, pig skills, art ranks and building levels, and nothing is shared between them.</p>
      <p>Each source below is counted at the <b>highest point your town has reached</b>. Removing something and building it again earns nothing, and each source pays less per step as it grows, so a balanced town levels faster than one that repeats a single thing.</p>
      <div class="boardwrap"><table class="board"><thead><tr><th>Source</th><th>Branch</th><th class="num">Best so far</th><th class="num">XP</th><th>Scale</th></tr></thead><tbody>
      ${P.XP_SOURCES.map(s => { const row = st.sources.find(x => x.key === s.key); const branch = P.BRANCHES.find(b => b.key === s.branch); return `<tr><td>${esc(s.name)}</td><td>${branch ? esc(branch.name) : 'General'}</td><td class="num">${nf(row.mark)}</td><td class="num">${nf(row.xp)}</td><td class="small" style="margin:0">${esc(scaleText(s))}</td></tr>`; }).join('')}
      <tr><td><b>Total</b></td><td></td><td></td><td class="num"><b>${nf(st.xp)}</b></td><td></td></tr></tbody></table></div>
      <h4>This town: ${MODE_NAME[st.mode]} mode</h4><p>${esc(modeText)}</p>
      ${st.assessed ? `<p class="jnote">Placed at Level ${st.assessed.level} on day ${st.assessed.day} with ${nf(st.assessed.xp)} XP, from the buildings, residents, jobs, wages and badges it already had. No rewards were paid for those levels and nothing was removed.${st.assessed.backup ? ' A checkpoint of the town as it was is in Save history ("Before a game update").' : ''}</p>` : ''}
      <div class="btns" id="journeyModeBtns"></div><p class="jnote" id="journeyModeNote"></p>
      <p class="jnote" id="journeyCloudNote"></p></div>`;
    body.replaceChildren(wrap);
    body.style.gridTemplateColumns = '1fr'; body.style.overflowY = 'auto';
    const note = wrap.querySelector('#journeyCloudNote');
    note.textContent = cloudResult && cloudResult.status === 'ok'
      ? `Cloud record: Level ${cloudResult.city_level} recorded, Level ${cloudResult.verified_level} verified from your saved town (${nf(cloudResult.development_xp)} XP).${st.level > cloudResult.city_level ? ' Your local Level ' + st.level + ' remains saved and awaits compatible cloud verification.' : ''}`
      : cloud ? (cloudError ? 'Cloud record: not updated yet (' + cloudError + ').' : 'Cloud record: waiting for the next cloud save.') : 'Progress is saved with your town on this device. Sign in with Cloud save to keep a cloud record too.';
    // Switching modes can always be undone.
    const free = st.freeMode, toCampaign = st.mode !== 'campaign';
    const button = el('button', 'btn ghost', toCampaign ? 'Switch to Campaign mode' : `Switch to ${MODE_NAME[free]} mode`); button.type = 'button'; button.id = 'journeySwitchMode';
    wrap.querySelector('#journeyModeNote').textContent = toCampaign
      ? `Campaign mode locks content above Level ${st.level} that this town does not already have. Everything it has stays available, and you can switch back to ${MODE_NAME[free]} mode whenever you like.`
      : `${MODE_NAME[free]} mode removes every lock. You can switch back to Campaign mode whenever you like, and anything built meanwhile stays available.`;
    button.onclick = async () => {
      const question = toCampaign
        ? `Switch this town to Campaign mode? Content above Level ${st.level} that the town does not already have will show as locked until its milestone. Nothing you have is removed, and you can switch back at any time.`
        : `Switch this town to ${MODE_NAME[free]} mode? Every lock is removed. You can switch back to Campaign mode at any time.`;
      if (!(await host.askYes(question, toCampaign ? 'Switch to Campaign' : 'Switch to ' + MODE_NAME[free]))) return;
      const next = P.setMode(state(), toCampaign ? 'campaign' : 'free');
      if (!next) return;
      host.track('city_mode_changed', { mode: next, previous_mode: st.mode, definition_version: P.VERSION });
      host.save(); if (host.refresh) host.refresh('all'); cardSig = ''; mapSig = ''; render(); renderTop(); renderTab();
    };
    wrap.querySelector('#journeyModeBtns').appendChild(button);
  }
  function renderTop() {
    const top = doc.querySelector('#journeyDialog .jtop');
    if (!top) return;
    const st = P.status(state()), level = P.levelDef(st.level);
    const span = st.target ? Math.max(1, st.target.xp - st.baseXp) : 1, pct = st.target ? Math.max(0, Math.min(100, 100 * (st.xp - st.baseXp) / span)) : 100;
    top.querySelector('.jsum').innerHTML = `<b>Level ${st.level} · ${esc(level.name)}</b> <span class="jchip ${st.mode}">${MODE_NAME[st.mode]} mode</span>`
      + `<div class="jbar${st.target ? '' : ' done'}" style="max-width:420px"><i style="width:${pct}%"></i></div>`
      + `<div class="jbarlabel" style="max-width:420px"><span>${nf(st.xp)}${st.target && st.target.xp ? ' / ' + nf(st.target.xp) : ''} XP</span><span>${esc(st.stage.name)}</span></div>`;
    for (const b of top.querySelectorAll('.jtabs button')) b.setAttribute('aria-selected', b.dataset.tab === tab ? 'true' : 'false');
  }
  function showTab(next) {
    tab = next;
    const body = doc.querySelector('#journeyDialog .jbody');
    renderTop();
    if (tab === 'path') {
      body.removeAttribute('style');
      body.replaceChildren(el('div', 'jmap'), el('div', 'jside'));
      mapSig = ''; renderMap(); renderDetail();
      scrollToLevel(selected, true);
    } else renderTab();
  }
  let resume = null;
  // level: milestone to show (default: the one being worked on). key: an unlock key to highlight.
  function open(level, key) {
    if (!live()) return;
    const dialog = doc.getElementById('journeyDialog');
    const st = P.status(state());
    selected = level || (st.target ? st.target.number : st.level);
    focusKey = key || null;
    if (!dialog.open) { if (host.pause) resume = host.pause(); dialog.showModal(); }
    showTab('path');
    root.requestAnimationFrame(() => scrollToLevel(selected, true));
  }

  // ------------------------------------------------------------------ new town: Campaign or Sandbox
  function chooseMode() {
    const dialog = doc.getElementById('journeyMode');
    if (!dialog) return Promise.resolve('campaign');
    return new Promise(resolve => {
      dialog.returnValue = '';
      dialog.addEventListener('close', () => resolve(['campaign', 'sandbox'].includes(dialog.returnValue) ? dialog.returnValue : null), { once: true });
      dialog.showModal();
    });
  }

  // ------------------------------------------------------------------ cloud record
  function cloudDisconnected() {
    cloudGeneration++;
    cloud = null; cloudBusy = false; cloudRecordedVersion = null; cloudAt = 0; cloudResult = null; cloudError = '';
    if (live() && doc.getElementById('journeyDialog')?.open && tab === 'xp') renderTab();
  }
  function cloudSaved(info) {
    if (!info || !info.client || !info.userId || !info.townId || !Number.isInteger(info.version)) return;
    if (cloud && (cloud.userId !== info.userId || cloud.townId !== info.townId)) cloudDisconnected();
    cloud = info;
    maybeSync();
  }
  function maybeSync() {
    if (!cloud || cloudBusy || !live() || cloudRecordedVersion === cloud.version || Date.now() - cloudAt < 15000) return;
    // cloud contains only an accepted cloud checkpoint version. Retry that version after a transient error,
    // and process a newer accepted version if one arrived during the last request or debounce interval.
    cloudBusy = true; cloudAt = Date.now();
    const at = cloud, generation = cloudGeneration;
    Promise.resolve(at.client.rpc('sync_city_progression', { p_town_id: at.townId, p_expected_version: at.version })).then(({ data, error }) => {
      if (generation !== cloudGeneration) return;
      if (error) throw error;
      if (data && data.status === 'ok') { cloudResult = data; cloudRecordedVersion = at.version; cloudError = ''; }
      else if (data && data.status === 'stale') { cloudRecordedVersion = at.version; cloudError = 'a newer save is on its way'; }
      else if (data && data.status === 'no_progression') { cloudRecordedVersion = at.version; cloudError = 'the cloud save has no journey yet'; }
    }).catch(e => { if (generation === cloudGeneration) cloudError = (e && e.message ? e.message : String(e)).slice(0, 80); }).finally(() => {
      if (generation !== cloudGeneration) return;
      cloudBusy = false;
      if (live() && doc.getElementById('journeyDialog')?.open && tab === 'xp') renderTab();
    });
  }

  // ------------------------------------------------------------------ building the screens once
  const projectGates = {
    growBtn: 'big_projects', cloverCoastBtn: 'islands', newTownBtn: 'sister_towns',
    squeakvilleBtn: 'sister_towns', vacationBtn: 'vacation',
  };
  function build() {
    const ctrls = doc.querySelector('.actions') || doc.querySelector('.ctrls'), goalPanel = doc.getElementById('goalPanel');
    const button = el('button', 'btn', ''); button.id = 'journeyBtn'; button.type = 'button'; button.hidden = true;
    button.onclick = () => { const st = P.status(state()); if (st.ready) claim(); else open(); };
    const meter = el('button', '', '');
    meter.id = 'journeyMeter'; meter.type = 'button'; meter.hidden = true;
    meter.onclick = button.onclick;
    (doc.querySelector('.topbar .brand') || ctrls).appendChild(meter);
    const help = doc.getElementById('helpBtn');
    if (help && help.parentNode === ctrls) ctrls.insertBefore(button, help); else if (ctrls) ctrls.appendChild(button);
    const panel = el('div', 'panel'); panel.id = 'journeyPanel'; panel.hidden = true;
    if (goalPanel) goalPanel.before(panel);

    const dialog = el('dialog', 'jdialog'); dialog.id = 'journeyDialog'; dialog.setAttribute('aria-labelledby', 'journeyTitle');
    dialog.innerHTML = `<div class="jtop"><h2 id="journeyTitle">City Journey</h2><div class="jsum"></div>
      <div class="jtabs" role="tablist"><button type="button" role="tab" data-tab="path">Pathway</button><button type="button" role="tab" data-tab="branches">Branches</button><button type="button" role="tab" data-tab="xp">How XP works</button></div>
      <button type="button" class="jclose" id="journeyClose">Close</button></div><div class="jbody"></div>`;
    const celebration = el('dialog', 'jdialog'); celebration.id = 'journeyCelebrate'; celebration.setAttribute('aria-label', 'City level up');
    const modeDialog = el('dialog', 'jdialog'); modeDialog.id = 'journeyMode'; modeDialog.setAttribute('aria-labelledby', 'journeyModeTitle');
    modeDialog.innerHTML = `<form method="dialog"><h2 id="journeyModeTitle">How would you like to play the new town?</h2>
      <p class="jnote">You can switch between the two at any time from the City Journey.</p>
      <div class="jmodes">
        <button class="jmodecard" value="campaign">${icon('charter', 64)}<b>Campaign</b><span>Start at City Level 1 and follow the City Journey. Buildings, furniture and new ways to play open as your town grows, with rewards at every milestone.</span></button>
        <button class="jmodecard" value="sandbox">${icon('green', 64)}<b>Sandbox</b><span>Everything is available from the first day, exactly as Pig City has always played. The Journey still tracks your town, with no locks.</span></button>
      </div><div class="btns" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" value="cancel">Cancel</button></div></form>`;
    doc.body.append(dialog, celebration, modeDialog);
    for (const d of [dialog, celebration, modeDialog]) d.addEventListener('keydown', event => event.stopPropagation());
    dialog.querySelector('#journeyClose').onclick = () => dialog.close();
    dialog.addEventListener('close', () => { if (resume) { resume(); resume = null; } focusKey = null; });
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.querySelector('.jtabs').addEventListener('click', event => { const b = event.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab); });
    const pick = event => { const node = event.target.closest('.jnode'); if (node) { focusKey = null; select(Number(node.dataset.level)); } };
    dialog.addEventListener('click', pick);
    dialog.addEventListener('keydown', event => {
      if ((event.key === 'Enter' || event.key === ' ') && event.target.closest && event.target.closest('.jnode')) { event.preventDefault(); pick(event); const again = dialog.querySelector(`.jnode[data-level="${selected}"]`); if (again) again.focus(); }
      else if (tab === 'path' && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && !/BUTTON|INPUT/.test(event.target.tagName)) { event.preventDefault(); select(selected + (event.key === 'ArrowUp' ? 1 : -1), true); }
    });

    // Big projects are a mechanic: stop the click before the game's own handler when they are still locked.
    for (const [id, mechanic] of Object.entries(projectGates)) {
      const b = doc.getElementById(id);
      if (!b) continue;
      b.addEventListener('click', event => { if (!allowMechanic(mechanic, true)) { event.stopImmediatePropagation(); event.preventDefault(); } }, true);
    }
  }
  function syncGatedButtons() {
    if (!live()) return;
    for (const [id, mechanic] of Object.entries(projectGates)) {
      const open = P.mechanicUnlocked(state().progression, mechanic);
      const b = doc.getElementById(id);
      if (!b) continue;
      b.classList.toggle('jgated', !open);
      if (!open && !b.dataset.jtitle) { b.dataset.jtitle = b.title || ' '; const level = P.unlockOf('mechanic', mechanic).level; b.title = `Unlocks at City Level ${level}: ${P.levelDef(level).name}`; }
      else if (open && b.dataset.jtitle) { b.title = b.dataset.jtitle.trim(); delete b.dataset.jtitle; }
    }
  }

  // host: { getState, isReadOnly, save, backup(reason) -> checkpoint id, toast, sfx, celebrate, track(kind, data), catalog: { B, F },
  //         thumb(kind, key, canvas), hasThumb(key), needs(), needTypes, refresh(what), pause() -> resume, askYes(text, yes) }
  function start(h) {
    if (!P || !A || !doc) return api;
    host = h;
    if (!doc.getElementById('journeyBtn')) build();
    const G = state();
    if (host.isReadOnly() || G.progression?.rulesVersion > P.VERSION) { started = false; render(); return api; }
    // A town from before the City Journey: keep a checkpoint of it exactly as it was before adding anything.
    let checkpoint = null;
    if (!P.valid(G.progression) && !(G.progression && G.progression.fresh) && host.backup) {
      try { checkpoint = host.backup('before-migration'); }
      catch (e) {
        started = false; render(); host.toast('City Journey needs a verified backup before it can assess this town.'); return api;
      }
    }
    const made = P.ensure(G);
    if (made.created === 'assessed') G.progression.assessed.backup = !!checkpoint;
    started = true;
    if (made.created === 'fresh' && G.progression.mode === 'campaign' && G.babiesOff !== false) G.babiesOff = false; // population objectives need piglets
    if (made.created) {
      host.track('city_progression_started', { mode: G.progression.mode, level: G.progression.level, source: made.created,
        xp: P.context(G.progression.marks).xp, definition_version: P.VERSION });
      host.save();
    }
    if (made.upgraded) host.save();
    if (made.created === 'assessed') {
      const level = P.levelDef(G.progression.level);
      setTimeout(() => host.toast(`Your city joins the City Journey at Level ${level.number}: ${level.name}, in Legacy mode. Nothing is locked and everything you built is still yours.`), 1800);
    }
    if (host.refresh) host.refresh('all');
    cardSig = ''; render(); syncGatedButtons();
    if (timer) clearInterval(timer);
    timer = setInterval(() => { try { tick(); syncGatedButtons(); } catch (e) { console.error('City Journey:', e); } }, 1000);
    return api;
  }

  const api = {
    start, gate, decorateTool, lockNote, allowMechanic, adjustNeeds, goalAvailable, open, openFor, claim, chooseMode, cloudSaved, cloudDisconnected,
    status: () => (live() ? P.status(state()) : null),
    tick: () => { tick(); syncGatedButtons(); },
    get started() { return started; },
    get cloud() { return { result: cloudResult, error: cloudError }; },
  };
  root.PigCityJourney = api;
})(globalThis);
