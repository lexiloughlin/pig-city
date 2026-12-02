/* Main Pig screens: the character editor, the "Hi, name!" header menu, and saving the character to the
   player's account. Rules and catalog live in main-pig.js; drawing lives in drawPig + pig-looks.js. */
(() => {
  'use strict';
  const T = window.pigTown, M = window.PigMainPig;
  if (!T || !T.character || !M) return;
  const game = T.character, $ = id => document.getElementById(id);
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const STEPS = ['About', 'Breed', 'Coat', 'Details', 'Outfit', 'Personality', 'Finish'];

  // ---------- state ----------
  // record: { config, id, status ('draft'|'active'), displayName, dirty } for the signed-in player, cached on this device.
  let user = null, sb = null, townId = () => null, record = null, cloud = 'unknown', prompted = false, renderedSig = null;
  const key = () => 'pigcity-main-pig:' + (user ? user.id : 'guest');
  function loadLocal() { try { const r = JSON.parse(localStorage.getItem(key()) || 'null'); return r && r.config ? Object.assign(r, { config: M.normalize(r.config) }) : null; } catch (e) { return null; } }
  function saveLocal() { try { if (record) localStorage.setItem(key(), JSON.stringify(record)); } catch (e) {} }

  // ---------- account storage (Supabase) ----------
  // The tables arrive with migration 20261202000000. Until it is applied the character still saves on this
  // device and inside the town, and this reports 'unavailable' instead of failing.
  const missing = e => !!e && (['PGRST205', 'PGRST202', '42P01', '42883'].includes(e.code) || /schema cache|does not exist/i.test(e.message || ''));
  async function fetchCloud() {
    const who = await sb.from('players').select('display_name').maybeSingle();
    const ch = await sb.from('player_characters').select('*').eq('is_main', true).neq('status', 'retired').maybeSingle();
    if (ch.error) { if (missing(ch.error)) { cloud = 'unavailable'; return null; } throw ch.error; }
    cloud = 'ready';
    const displayName = (who.data && who.data.display_name) || '';
    if (!ch.data) return { displayName };
    const [ap, ints, eq] = await Promise.all([
      sb.from('character_appearance').select('*').eq('character_id', ch.data.id).maybeSingle(),
      sb.from('character_interests').select('interest_code').eq('character_id', ch.data.id),
      sb.from('character_equipment').select('slot, item_code').eq('character_id', ch.data.id)]);
    for (const r of [ap, ints, eq]) if (r.error) throw r.error;
    return { displayName, id: ch.data.id, status: ch.data.status, config: M.fromRows(ch.data, ap.data, ints.data, eq.data) };
  }
  async function pushCloud() {
    if (!sb || !user || !record || cloud === 'unavailable') return false;
    const { data, error } = await sb.rpc('save_main_pig', { p: M.toPayload(record.config, record.status, record.displayName) });
    if (error) { if (missing(error)) { cloud = 'unavailable'; return false; } throw error; }
    cloud = 'ready'; record.id = data; record.dirty = false; saveLocal();
    return true;
  }
  async function linkTown() {
    const town = townId(), pig = game.find();
    if (!sb || !user || !town || !pig || cloud !== 'ready' || !record || record.status !== 'active') return;
    const { error } = await sb.rpc('link_main_pig_to_town', { p_town: town, p_citizen: pig.id });
    if (error) console.warn('main pig town link', error);
  }

  // Called by cloud.js whenever the signed-in player changes.
  async function session(nextUser, client, getTown) {
    user = nextUser; sb = client; townId = getTown || (() => null); record = null; cloud = 'unknown';
    if (!user) { render(null); return; }
    record = loadLocal();
    try {
      const remote = await fetchCloud();
      if (remote && remote.config && !(record && record.dirty)) record = { config: remote.config, id: remote.id, status: remote.status, displayName: remote.displayName, dirty: false };
      else if (remote && record && !record.displayName) record.displayName = remote.displayName;
      else if (remote && !record && remote.displayName) record = { config: M.defaults(), status: 'draft', displayName: remote.displayName, dirty: false, blank: true };
      if (record && record.dirty && record.config.name) await pushCloud();
      saveLocal();
    } catch (e) { console.warn('main pig load', e); }
    render(user);
    const mine = game.find();
    // Keep the pig in this town looking like the account's character (same pig, same id; nothing else changes).
    if (record && record.status === 'active' && mine && game.writable()) { try { game.apply(record.config, record.id); linkTown(); } catch (e) {} }
    if ((!record || record.status !== 'active') && !prompted && game.writable()) { prompted = true; openEditor(); }
  }

  // ---------- header: "Hi, name!" ----------
  function avatar(canvas, config, scale) {
    const c = canvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.translate(canvas.width / 2 - 4 * scale, canvas.height / 2 + 4 * scale); c.scale(scale, scale);
    game.draw(c, M.toSkin(config), {});
  }
  function render(who) {
    const btn = $('accountBtn'); if (!btn) return;
    user = who || null;
    // cloud.js re-renders on a timer; only rebuild the button (and close its menu) when something changed
    const sig = JSON.stringify([user && user.id, record && [record.status, record.displayName, record.config]]);
    if (sig === renderedSig) return;
    renderedSig = sig;
    closeMenu();
    if (!user) { btn.textContent = '👤 Sign in'; btn.title = 'Sign in to save your town to the cloud'; btn.classList.remove('mp-hi'); return; }
    btn.textContent = ''; btn.classList.add('mp-hi'); btn.title = 'Your profile';
    if (record && record.status === 'active') { const cv = document.createElement('canvas'); cv.width = 92; cv.height = 68; cv.className = 'mp-avatar'; avatar(cv, record.config, .9); btn.append(cv); }
    btn.append('Hi, ' + M.firstName(record && record.displayName, user.email) + '!');
  }
  let menuEl = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; document.removeEventListener('pointerdown', outside, true); } }
  function outside(e) { if (menuEl && !menuEl.contains(e.target) && e.target !== $('accountBtn') && !$('accountBtn').contains(e.target)) closeMenu(); }
  function menu(actions) {
    if (menuEl) { closeMenu(); return; }
    const btn = $('accountBtn'), box = btn.getBoundingClientRect(), has = record && record.status === 'active', mine = game.find();
    menuEl = el('div', { className: 'mp-menu', role: 'menu' });
    const item = (label, run, note) => { const b = el('button', { type: 'button', role: 'menuitem' }, label); if (note) b.append(el('small', {}, note)); b.onclick = () => { closeMenu(); run(); }; menuEl.append(b); };
    item(has ? '🐹 My Main Pig' : '🐹 Create my Main Pig', openEditor, has ? record.config.name + ' · ' + M.BREEDS.find(b => b.code === record.config.breed).name : 'Design the guinea pig that is you');
    if (has && mine) {
      item('🎮 Play as ' + mine.name, () => { if (!game.play()) T.toast('A writable town is needed to play as your pig.'); });
      item('📍 Find my pig', () => { if (game.locate()) T.toast('📍 ' + mine.name + ' is selected.'); });
    } else if (has && game.writable()) item('🏡 Move ' + record.config.name + ' into this town', () => placeInTown(true), game.townName());
    item('🚪 Sign out', actions.signOut, user.email);
    menuEl.style.top = Math.round(box.bottom + window.scrollY + 6) + 'px';
    menuEl.style.right = Math.max(8, Math.round(document.documentElement.clientWidth - box.right)) + 'px';
    document.body.append(menuEl);
    document.addEventListener('pointerdown', outside, true);
  }
  function placeInTown(announce) {
    try { const r = game.apply(record.config, record.id); linkTown(); if (announce) T.toast('🏡 ' + r.pig.name + (r.created ? ' moved into ' : ' is updated in ') + game.townName() + '.'); return r; }
    catch (e) { T.toast(e.message); return null; }
  }

  // ---------- editor ----------
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids.filter(k => k != null)); return n; };
  let dlg = null, cfg = null, displayName = '', step = 0, frame = 0, opened = 0, saving = false;
  function ensureDialog() {
    if (dlg) return;
    document.head.append(el('style', {}, CSS));
    dlg = el('dialog', { id: 'mainPigDialog', className: 'mp' });
    dlg.setAttribute('aria-labelledby', 'mpTitle');
    dlg.innerHTML = `<div class="mp-wrap">
      <aside class="mp-stage">
        <h2 id="mpTitle">Your guinea pig</h2>
        <canvas id="mpPreview" width="560" height="440" aria-label="Preview of your guinea pig"></canvas>
        <div class="mp-plate" id="mpPlate"></div>
        <div class="btns"><button type="button" class="btn ghost" id="mpRandom">🎲 Surprise me</button><button type="button" class="btn ghost" id="mpReset">↺ Start over</button></div>
        <p class="small" id="mpStatus" role="status"></p>
      </aside>
      <section class="mp-panel">
        <nav class="mp-steps" id="mpSteps" aria-label="Steps"></nav>
        <div class="mp-body" id="mpBody"></div>
        <footer><button type="button" class="btn ghost" id="mpLater">Finish later</button><span></span><button type="button" class="btn ghost" id="mpBack">Back</button><button type="button" class="btn" id="mpNext">Next</button></footer>
      </section></div>`;
    document.body.append(dlg);
    dlg.addEventListener('keydown', e => e.stopPropagation()); // typing a name must not trigger the town's keyboard shortcuts
    dlg.addEventListener('close', () => { cancelAnimationFrame(frame); keepDraft(); });
    $('mpRandom').onclick = () => { const r = M.random(); for (const k of ['name', 'nickname', 'biography', 'pronouns', 'birthday_month', 'birthday_day', 'favorite_food', 'favorite_place', 'interests', 'secondary_traits', 'personality']) r[k] = cfg[k]; cfg = M.normalize(r); changed(true); };
    $('mpReset').onclick = () => { const d = M.defaults(); d.name = cfg.name; cfg = d; changed(true); };
    $('mpLater').onclick = () => dlg.close();
    $('mpBack').onclick = () => go(step - 1);
    $('mpNext').onclick = () => step === STEPS.length - 1 ? finish() : go(step + 1);
  }
  function keepDraft() {
    if (!user || !cfg || saving) return;
    if (record && record.status === 'active') return; // an existing pig only changes when the player presses Save
    record = { config: cfg, status: 'draft', displayName, dirty: true, id: record && record.id }; saveLocal();
  }
  function openEditor() {
    ensureDialog();
    cfg = M.normalize(record && !record.blank ? record.config : M.defaults());
    displayName = (record && record.displayName) || '';
    step = 0; opened = performance.now();
    if (!dlg.open) dlg.showModal();
    go(0); loop();
  }
  function loop() {
    frame = requestAnimationFrame(loop);
    const cv = $('mpPreview'), c = cv.getContext('2d'), t = (performance.now() - opened) / 1000;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    c.fillStyle = 'rgba(120,90,60,.16)'; c.beginPath(); c.ellipse(280, 330, 150, 20, 0, 0, Math.PI * 2); c.fill();
    c.translate(262, 240 + Math.sin(t * 2.2) * 4); c.scale(4.6, 4.6);
    game.draw(c, M.toSkin(cfg), { sleep: t % 3.6 > 3.45, chew: t % 5 < 1.2 ? Math.sin(t * 16) * 1.2 : 0 });
  }
  function changed(redrawControls) {
    cfg = M.normalize(cfg);
    $('mpPlate').textContent = cfg.name ? cfg.name + (cfg.nickname ? ' “' + cfg.nickname + '”' : '') : 'Name me!';
    if (redrawControls) drawStep();
  }
  function go(n) {
    step = Math.max(0, Math.min(STEPS.length - 1, n));
    $('mpSteps').replaceChildren(...STEPS.map((s, i) => { const b = el('button', { type: 'button', className: i === step ? 'on' : '' }, s); b.onclick = () => go(i); return b; }));
    $('mpBack').disabled = step === 0;
    $('mpNext').textContent = step === STEPS.length - 1 ? (record && record.status === 'active' ? 'Save changes' : 'Create my pig') : 'Next';
    $('mpLater').textContent = record && record.status === 'active' ? 'Cancel' : 'Finish later';
    $('mpStatus').textContent = '';
    changed(true);
  }

  // small control builders
  const field = (label, control, hint) => el('label', { className: 'mp-field' }, el('span', {}, label), control, hint ? el('small', {}, hint) : null);
  const input = (prop, max, placeholder, target) => { const i = el('input', { type: 'text', maxLength: max, value: (target || cfg)[prop] || '', placeholder: placeholder || '' }); i.oninput = () => { if (target) target[prop] = i.value; else cfg[prop] = i.value; if (!target) $('mpPlate').textContent = cfg.name.trim() ? cfg.name.trim() + (cfg.nickname.trim() ? ' “' + cfg.nickname.trim() + '”' : '') : 'Name me!'; }; return i; };
  const group = (title, ...kids) => el('div', { className: 'mp-group' }, el('h3', {}, title), ...kids);
  function swatches(colors, current, set, name) {
    return el('div', { className: 'mp-swatches', role: 'radiogroup' }, ...colors.map(col => { const b = el('button', { type: 'button', className: col === current ? 'on' : '', title: col }); b.style.background = col; b.setAttribute('aria-label', name + ' ' + col); b.setAttribute('aria-pressed', col === current); b.onclick = () => { set(col); changed(true); }; return b; }));
  }
  function chips(options, isOn, toggle) {
    return el('div', { className: 'mp-chips' }, ...options.map(o => { const code = o.code || o, b = el('button', { type: 'button', className: isOn(code) ? 'on' : '' }, o.name || M.label(code)); b.setAttribute('aria-pressed', isOn(code)); b.onclick = () => { toggle(code); changed(true); }; return b; }));
  }
  // picture cards: each card shows the current pig with one thing changed
  function cards(options, isOn, variant, choose, wide) {
    return el('div', { className: 'mp-cards' + (wide ? ' wide' : '') }, ...options.map(o => {
      const cv = el('canvas', { width: 150, height: 104 }), b = el('button', { type: 'button', className: isOn(o) ? 'on' : '' }, cv, el('b', {}, o.name), o.blurb ? el('small', {}, o.blurb) : null);
      const c = cv.getContext('2d'); c.translate(71, 58); c.scale(1.45, 1.45); game.draw(c, M.toSkin(variant(o)), {});
      b.setAttribute('aria-pressed', isOn(o)); b.onclick = () => { choose(o); changed(true); };
      return b;
    }));
  }
  const withLook = change => { const copy = JSON.parse(JSON.stringify(cfg)); change(copy); return copy; };
  const toggleIn = (list, code, max) => { const i = list.indexOf(code); if (i >= 0) list.splice(i, 1); else if (list.length < max) list.push(code); };

  function drawStep() {
    const a = cfg.appearance, body = $('mpBody'), kids = [];
    if (step === 0) {
      const nameBox = { value: displayName }, you = el('input', { type: 'text', maxLength: 40, value: displayName, placeholder: 'Your first name' }); you.oninput = () => { displayName = you.value; };
      const month = el('select', {}, el('option', { value: '' }, 'Month'), ...MONTHS.map((m, i) => el('option', { value: i + 1, selected: cfg.birthday_month === i + 1 }, m)));
      const day = el('select', {}, el('option', { value: '' }, 'Day'), ...Array.from({ length: 31 }, (_, i) => el('option', { value: i + 1, selected: cfg.birthday_day === i + 1 }, String(i + 1))));
      month.onchange = day.onchange = () => { cfg.birthday_month = month.value; cfg.birthday_day = day.value; };
      const bio = el('textarea', { maxLength: 280, rows: 3, value: cfg.biography, placeholder: 'A few words about your pig' }); bio.oninput = () => { cfg.biography = bio.value; };
      void nameBox;
      kids.push(el('p', { className: 'mp-lead' }, 'This guinea pig is you in Pig City. Your town and everything in it stay exactly as they are.'),
        field('Your name', you, 'Used for “Hi, name!”. Separate from your pig’s name.'),
        field('Pig name', input('name', 24, 'What is your pig called?')),
        field('Nickname', input('nickname', 24, 'Optional')),
        el('div', { className: 'mp-row' }, field('Pig’s birthday', el('span', { className: 'mp-row' }, month, day)), field('Pronouns', input('pronouns', 24, 'Optional'))),
        field('Biography', bio));
    } else if (step === 1) {
      kids.push(cards(M.BREEDS, b => b.code === cfg.breed, b => withLook(c => { c.breed = b.code; c.equipment = {}; }), b => { cfg.breed = b.code; }, true));
    } else if (step === 2) {
      kids.push(group('Main fur color', swatches(M.FUR_COLORS, a.primary_color, v => { a.primary_color = v; }, 'Main fur')),
        group('Second color', swatches(M.FUR_COLORS, a.secondary_color, v => { a.secondary_color = v; }, 'Second fur')),
        group('Third color', swatches(M.FUR_COLORS, a.tertiary_color, v => { a.tertiary_color = v; }, 'Third fur')),
        group('Pattern', cards(M.PATTERNS, p => p.code === a.coat_pattern, p => withLook(c => { c.appearance.coat_pattern = p.code; c.equipment = {}; }), p => { a.coat_pattern = p.code; })),
        group('Markings', chips(M.MARKINGS, code => a.markings.includes(code), code => toggleIn(a.markings, code, 6))));
    } else if (step === 3) {
      kids.push(group('Eyes', swatches(M.EYE_COLORS, a.eye_color, v => { a.eye_color = v; }, 'Eyes')),
        group('Ears', chips(M.EAR_SHAPES, code => a.ear_shape === code, code => { a.ear_shape = code; }), swatches(M.EAR_COLORS, a.ear_color, v => { a.ear_color = v; }, 'Ears')),
        group('Nose', swatches(M.NOSE_COLORS, a.nose_color, v => { a.nose_color = v; }, 'Nose')),
        group('Body shape', chips(M.BODY_SHAPES, code => a.body_shape === code, code => { a.body_shape = code; })),
        group('Hair tuft', chips(M.TUFTS, code => a.hair_tuft === code, code => { a.hair_tuft = code; })));
    } else if (step === 4) {
      kids.push(group('Favorite color', swatches(M.WEAR_COLORS, cfg.favorite_color, v => { cfg.favorite_color = v; }, 'Favorite'), el('small', {}, 'Clothes and accessories use this color.')));
      for (const slot of M.SLOTS) {
        const items = M.ITEMS.filter(i => i.slot === slot.code);
        kids.push(group(slot.name, cards([{ code: '', name: 'None' }, ...items], i => (cfg.equipment[slot.code] || '') === i.code,
          i => withLook(c => { c.equipment = i.code ? { [slot.code]: i.code } : {}; }), i => { if (i.code) cfg.equipment[slot.code] = i.code; else delete cfg.equipment[slot.code]; })));
      }
    } else if (step === 5) {
      kids.push(group('Main personality', chips(M.PERSONALITIES, code => cfg.personality === code, code => { cfg.personality = code; })),
        group('Up to two more traits', chips(M.PERSONALITIES.filter(p => p !== cfg.personality), code => cfg.secondary_traits.includes(code), code => toggleIn(cfg.secondary_traits, code, 2))),
        group('Favorite things to do (up to six)', chips(M.INTERESTS, code => cfg.interests.includes(code), code => toggleIn(cfg.interests, code, 6))),
        el('div', { className: 'mp-row' }, field('Favorite food', input('favorite_food', 24, 'Bell pepper?')), field('Favorite place in the city', input('favorite_place', 40, 'Optional'))));
    } else {
      const breed = M.BREEDS.find(b => b.code === cfg.breed), wearing = M.ITEMS.filter(i => cfg.equipment[i.slot] === i.code).map(i => i.name);
      const row = (k, v) => el('tr', {}, el('th', {}, k), el('td', {}, v || '—'));
      kids.push(el('p', { className: 'mp-lead' }, record && record.status === 'active' ? 'Save to update your pig everywhere.' : 'Ready? Your pig moves into ' + game.townName() + ' as a new resident. Nothing else in your town changes.'),
        el('table', { className: 'mp-summary' }, row('Name', cfg.name), row('Breed', breed.name), row('Personality', [cfg.personality, ...cfg.secondary_traits].map(M.label).join(', ')),
          row('Likes', cfg.interests.map(M.label).join(', ')), row('Wearing', wearing.join(', ')),
          row('Birthday', cfg.birthday_month ? MONTHS[cfg.birthday_month - 1] + ' ' + cfg.birthday_day : '')));
      if (!game.writable()) kids.push(el('p', { className: 'small' }, 'This town is read-only right now, so your pig will be saved but not placed here yet.'));
    }
    body.replaceChildren(...kids); body.scrollTop = 0;
  }

  async function finish() {
    cfg = M.normalize(cfg);
    const issue = M.problems(cfg)[0];
    if (issue) { go(0); $('mpStatus').textContent = issue; return; }
    if (saving) return;
    saving = true; $('mpNext').disabled = true; $('mpStatus').textContent = 'Saving…';
    const first = !(record && record.status === 'active');
    record = { config: cfg, status: 'active', displayName: displayName.trim(), dirty: true, id: record && record.id };
    saveLocal();
    let synced = false, problem = '';
    try { synced = await pushCloud(); } catch (e) { problem = e.message || String(e); console.warn('main pig save', e); }
    const placed = game.writable() ? placeInTown(false) : null;
    if (synced) linkTown();
    saving = false; $('mpNext').disabled = false;
    render(user);
    dlg.close();
    const where = synced ? 'saved to your account' : problem ? 'saved on this device (account save will retry: ' + problem + ')' : cloud === 'unavailable' ? 'saved on this device and in your town' : 'saved on this device';
    T.toast('🐹 ' + cfg.name + (first && placed && placed.created ? ' moved into ' + game.townName() + ' and is ' : ' is ') + where + '.');
  }

  const CSS = `
  #accountBtn.mp-hi { display: inline-flex; align-items: center; gap: 6px; padding: 3px 12px 3px 6px; }
  #accountBtn .mp-avatar { width: 46px; height: 34px; background: #fff8f4; border-radius: 12px; border: 2px solid #f3c6d3; }
  .mp-menu { position: absolute; z-index: 60; min-width: 250px; padding: 6px; background: #fffaf2; border: 3px solid var(--ink, #3b2a1a); border-radius: 16px; box-shadow: 0 8px 0 rgba(59,42,26,.15); display: flex; flex-direction: column; gap: 2px; }
  .mp-menu button { font: inherit; text-align: left; background: none; border: 0; padding: 8px 10px; border-radius: 10px; cursor: pointer; color: inherit; font-weight: 700; }
  .mp-menu button:hover, .mp-menu button:focus-visible { background: #fde7ee; }
  .mp-menu small { display: block; font-weight: 400; color: var(--muted, #8a6a52); }
  dialog.mp { width: min(1080px, 96vw); max-height: 94vh; padding: 0; border: 3px solid var(--ink, #3b2a1a); border-radius: 26px; background: #fdf6ea; color: var(--ink, #3b2a1a); font-family: var(--font-body, system-ui); overflow: hidden; }
  dialog.mp::backdrop { background: rgba(59,42,26,.45); }
  .mp-wrap { display: grid; grid-template-columns: minmax(260px, 380px) 1fr; height: min(720px, 94vh); }
  .mp-stage { background: linear-gradient(180deg, #fde7ee, #f6efe0 55%, #dfead8); padding: 18px; display: flex; flex-direction: column; align-items: center; gap: 8px; border-right: 3px solid var(--ink, #3b2a1a); }
  .mp-stage h2 { font-family: var(--font-display, cursive); font-weight: 400; font-size: 28px; margin: 0; }
  .mp-stage canvas { width: 100%; max-width: 340px; height: auto; }
  .mp-plate { font-family: var(--font-display, cursive); font-size: 24px; background: #fff; border: 2px solid #f3c6d3; border-radius: 999px; padding: 2px 18px; min-height: 38px; }
  .mp-stage .btns { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  .mp-panel { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .mp-steps { display: flex; gap: 4px; padding: 12px 14px 0; flex-wrap: wrap; }
  .mp-steps button { font: inherit; font-weight: 700; border: 2px solid #e6d5bf; background: #fffaf2; border-radius: 999px; padding: 4px 12px; cursor: pointer; color: inherit; }
  .mp-steps button.on { background: #a9c9a4; border-color: var(--ink, #3b2a1a); }
  .mp-body { flex: 1; overflow: auto; padding: 14px 18px; display: flex; flex-direction: column; gap: 12px; }
  .mp-panel footer { display: flex; gap: 8px; padding: 10px 14px; border-top: 2px dashed #e6d5bf; align-items: center; }
  .mp-panel footer span { flex: 1; }
  .mp-lead { margin: 0; font-size: 16px; }
  .mp-field { display: flex; flex-direction: column; gap: 3px; font-weight: 700; flex: 1; min-width: 0; }
  .mp-field small, .mp-group small { font-weight: 400; color: var(--muted, #8a6a52); }
  .mp input[type=text], .mp select, .mp textarea { font: inherit; padding: 7px 10px; border: 2px solid #e0cdb4; border-radius: 12px; background: #fff; color: inherit; min-width: 0; }
  .mp-row { display: flex; gap: 10px; flex-wrap: wrap; }
  .mp-group h3 { margin: 0 0 6px; font-family: var(--font-display, cursive); font-weight: 400; font-size: 19px; }
  .mp-swatches { display: flex; flex-wrap: wrap; gap: 6px; }
  .mp-swatches button { width: 34px; height: 34px; border-radius: 50%; border: 2px solid rgba(59,42,26,.35); cursor: pointer; padding: 0; }
  .mp-swatches button.on { outline: 3px solid #e2709a; outline-offset: 2px; border-color: var(--ink, #3b2a1a); }
  .mp-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .mp-chips button { font: inherit; border: 2px solid #e0cdb4; background: #fff; border-radius: 999px; padding: 4px 12px; cursor: pointer; color: inherit; }
  .mp-chips button.on { background: #fbd3df; border-color: #c75483; font-weight: 700; }
  .mp-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
  .mp-cards.wide { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
  .mp-cards button { font: inherit; display: flex; flex-direction: column; align-items: center; gap: 2px; background: #fff; border: 2px solid #e0cdb4; border-radius: 16px; padding: 6px; cursor: pointer; color: inherit; text-align: center; }
  .mp-cards button.on { border-color: #c75483; background: #fdeef3; box-shadow: 0 0 0 2px #f3a9c2; }
  .mp-cards canvas { width: 100%; max-width: 150px; height: auto; }
  .mp-cards small { color: var(--muted, #8a6a52); font-size: 12px; line-height: 1.25; }
  .mp-summary { border-collapse: collapse; width: 100%; }
  .mp-summary th { text-align: left; padding: 5px 12px 5px 0; white-space: nowrap; vertical-align: top; color: var(--muted, #8a6a52); }
  .mp-summary td { padding: 5px 0; }
  @media (max-width: 760px) { .mp-wrap { grid-template-columns: 1fr; height: auto; max-height: 94vh; overflow: auto; } .mp-stage { border-right: 0; border-bottom: 3px solid var(--ink, #3b2a1a); } .mp-stage canvas { max-width: 220px; } .mp-body { overflow: visible; } }
  `;

  window.PigAccount = { render, menu, session, open: openEditor };
})();
