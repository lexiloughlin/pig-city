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
  // Keep account requests and cached drafts tied to the session that started them.
  let user = null, account = null, device = null, renderedSig = null;
  const current = ctx => !!ctx && (ctx === account || (!user && ctx === device));
  const newLocalId = () => 'local:' + crypto.randomUUID();
  const key = ctx => 'pigcity-main-pig:' + ctx.id;
  function loadLocal(ctx) {
    try {
      const record = JSON.parse(localStorage.getItem(key(ctx)) || 'null');
      if (!record?.config) return null;
      record.config = M.normalize(record.config);
      if (!record.localId && record.status === 'active') {
        record.legacy = { name: record.config.name, skin: M.toSkin(record.config) };
      }
      record.localId ||= newLocalId();
      return record;
    } catch (e) { return null; }
  }
  function writeLocal(ctx) {
    try { localStorage.setItem(key(ctx), JSON.stringify(ctx.record)); return true; }
    catch (e) { return false; }
  }
  function saveLocal(ctx) {
    return !!ctx.record && current(ctx) && writeLocal(ctx);
  }
  function deviceContext() {
    if (!device) {
      device = { id: 'device-founder', offline: true, cloud: 'unavailable', loaded: true };
      device.record = loadLocal(device);
    }
    return device;
  }
  function adoptableDevice(ctx) {
    if (!ctx || ctx.offline || ctx.record?.status === 'active') return null;
    const record = deviceContext().record;
    if (!record?.localId || record.status !== 'active' || !M.presetOf(record.config) || record.adoptedBy && record.adoptedBy !== ctx.id) return null;
    const resident = game.find(record);
    return M.isLexi(resident) && resident.mainPig === record.localId ? record : null;
  }

  // ---------- account storage (Supabase) ----------
  // The tables arrive with migration 20261202012227. Until it is applied the character still saves on this
  // device and inside the town, and this reports 'unavailable' instead of failing.
  const missing = e => !!e && (['PGRST205', 'PGRST202', '42P01', '42883'].includes(e.code) || /schema cache|does not exist/i.test(e.message || ''));
  async function fetchCloud(ctx) {
    const { client, id } = ctx;
    const [who, ch] = await Promise.all([
      client.from('players').select('display_name').eq('id', id).maybeSingle(),
      client.from('player_characters').select('*').eq('player_id', id).eq('is_main', true).neq('status', 'retired').maybeSingle()
    ]);
    if (!current(ctx)) return null;
    if (ch.error) { if (missing(ch.error)) { ctx.cloud = 'unavailable'; return null; } throw ch.error; }
    if (who.error) throw who.error;
    ctx.cloud = 'ready';
    ctx.presetSupported = ch.data ? Object.prototype.hasOwnProperty.call(ch.data, 'preset_code') : null;
    const displayName = (who.data && who.data.display_name) || '';
    if (!ch.data) return { displayName };
    const [ap, ints, eq] = await Promise.all([
      client.from('character_appearance').select('*').eq('character_id', ch.data.id).maybeSingle(),
      client.from('character_interests').select('interest_code').eq('character_id', ch.data.id),
      client.from('character_equipment').select('slot, item_code').eq('character_id', ch.data.id)]);
    for (const r of [ap, ints, eq]) if (r.error) throw r.error;
    return { displayName, id: ch.data.id, status: ch.data.status, config: M.fromRows(ch.data, ap.data, ints.data, eq.data) };
  }
  async function rpcForAccount(ctx, name, args) {
    const { data, error } = await ctx.client.auth.getSession();
    if (!current(ctx)) return null;
    if (error) throw error;
    const signedIn = data?.session;
    if (signedIn?.user?.id !== ctx.id || !signedIn.access_token) return null;
    // The SDK normally resolves its auth header at send time, when another account could be active.
    return ctx.client.rpc(name, args).setHeader('Authorization', 'Bearer ' + signedIn.access_token);
  }
  async function pushCloud(ctx) {
    const record = ctx?.record;
    if (!current(ctx) || !record || ctx.cloud === 'unavailable') return false;
    if (record.config.preset_code && ctx.presetSupported !== true) {
      const preset = await ctx.client.from('character_presets').select('code').eq('code', record.config.preset_code).maybeSingle();
      if (!current(ctx) || ctx.record !== record) return false;
      if (preset.error && !missing(preset.error)) throw preset.error;
      if (preset.error || !preset.data) return false; // older cloud deployments keep the preset in the offline journal
      ctx.presetSupported = true;
    }
    const result = await rpcForAccount(ctx, 'save_main_pig', { p: M.toPayload(record.config, record.status, record.displayName) });
    if (!result || !current(ctx) || ctx.record !== record) return false;
    const { data, error } = result;
    if (error) { if (missing(error)) { ctx.cloud = 'unavailable'; return false; } throw error; }
    ctx.cloud = 'ready'; record.id = data; record.dirty = false; saveLocal(ctx);
    return true;
  }
  async function townSaved(ownerId, townId, snapshot) {
    const ctx = account, record = ctx?.record;
    if (ctx?.id !== ownerId || !townId || !record?.id || record.status !== 'active') return;
    let state;
    try { state = typeof snapshot === 'string' ? JSON.parse(snapshot) : snapshot; }
    catch (e) { return; }
    if (!Array.isArray(state?.pigs)) return;
    const pig = state.pigs.find(p => p?.mainPig === record.id);
    if (!Number.isSafeInteger(pig?.id)) return;
    const membership = ctx.memberships.get(townId) || {};
    ctx.memberships.set(townId, membership);
    membership.wanted = pig.id;
    if (membership.syncing) return;
    membership.syncing = true;
    try {
      while (current(ctx) && membership.linked !== membership.wanted) {
        const citizenId = membership.wanted;
        const result = await rpcForAccount(ctx, 'link_main_pig_to_town', { p_town: townId, p_citizen: citizenId });
        if (!result) break;
        if (result.error) throw result.error;
        membership.linked = citizenId;
      }
    } catch (e) { console.warn('main pig town link', e); }
    finally { membership.syncing = false; }
  }

  // Called by cloud.js whenever the signed-in player changes.
  async function session(nextUser, client) {
    if (!nextUser || nextUser.id !== user?.id || account?.id === nextUser.id) return;
    const ctx = { id: nextUser.id, client, cloud: 'unknown', loaded: false, memberships: new Map() };
    account = ctx;
    ctx.record = loadLocal(ctx);
    try {
      const remote = await fetchCloud(ctx);
      if (!current(ctx)) return;
      const local = ctx.record;
      if (local?.config?.preset_code && ctx.presetSupported === false) local.dirty = true;
      if (remote?.config && !local?.dirty) {
        ctx.record = { ...remote, localId: local?.localId || newLocalId(), legacy: local?.legacy, dirty: false };
      } else if (remote && local && !local.displayName) {
        local.displayName = remote.displayName;
      } else if (remote?.displayName && !local) {
        ctx.record = { config: M.defaults(), status: 'draft', displayName: remote.displayName, dirty: false };
      }
      if (ctx.record?.dirty && ctx.record.config.name) await pushCloud(ctx);
      saveLocal(ctx);
    } catch (e) { console.warn('main pig load', e); }
    if (!current(ctx)) return;
    ctx.loaded = true;
    render(user);
    // A first-time character editor is opened from the profile menu so the cloud town choice can finish first.
    const record = ctx.record;
    if (record?.status === 'active' && game.find(record) && game.writable()) placeInTown(ctx, false);
  }

  // ---------- header: "Hi, name!" ----------
  function avatar(canvas, config, scale) {
    const c = canvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.translate(canvas.width / 2 - 4 * scale, canvas.height / 2 + 4 * scale); c.scale(scale, scale);
    game.draw(c, M.toSkin(config), {});
  }
  function render(who) {
    if ((who?.id || null) !== (user?.id || null)) {
      account = null;
      if (dlg?.open) {
        editor = null; cfg = null;
        cancelAnimationFrame(frame); dlg.close();
      }
    }
    user = who || null;
    const btn = $('accountBtn'); if (!btn) return;
    const record = account?.record;
    // cloud.js re-renders on a timer; only rebuild the button (and close its menu) when something changed
    const sig = JSON.stringify([user?.id, account?.loaded, record && [record.status, record.displayName, record.config, record.dirty]]);
    if (sig === renderedSig) return;
    renderedSig = sig;
    closeMenu();
    if (!user) { btn.textContent = '👤 Sign in'; btn.title = 'Sign in to save your town to the cloud'; btn.classList.remove('mp-hi'); return; }
    btn.textContent = ''; btn.classList.add('mp-hi'); btn.title = 'Your profile';
    if (record && record.status === 'active') { const cv = document.createElement('canvas'); cv.width = 92; cv.height = 68; cv.className = 'mp-avatar'; avatar(cv, record.config, .9); btn.append(cv); }
    btn.append('Hi, ' + M.firstName(record && record.displayName, user.email) + '!');
  }
  let menuEl = null;
  function closeMenu() {
    if (!menuEl) return;
    menuEl.remove(); menuEl = null;
    $('accountBtn').setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', menuKey, true);
  }
  function outside(e) { if (menuEl && !menuEl.contains(e.target) && e.target !== $('accountBtn') && !$('accountBtn').contains(e.target)) closeMenu(); }
  function menuKey(e) {
    if (!['Escape', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') { closeMenu(); $('accountBtn').focus(); return; }
    const items = [...menuEl.querySelectorAll('button')];
    const index = items.indexOf(document.activeElement);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1
      : (index + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
    items[next]?.focus();
  }
  function menu(actions) {
    if (!user) return;
    if (menuEl) { closeMenu(); return; }
    const btn = $('accountBtn'), box = btn.getBoundingClientRect(), ctx = account, record = ctx?.record;
    const has = record?.status === 'active', mine = has && game.find(record);
    menuEl = el('div', { className: 'mp-menu', role: 'menu' });
    const item = (label, run, note) => { const b = el('button', { type: 'button', role: 'menuitem' }, label); if (note) b.append(el('small', {}, note)); b.onclick = () => { closeMenu(); run(); }; menuEl.append(b); };
    if (ctx?.loaded) {
      item(has ? '🐹 My Main Pig' : '🐹 Create my Main Pig', openEditor, has ? record.config.name + ' · ' + (M.presetOf(record.config)?.role_title || M.BREEDS.find(b => b.code === record.config.breed).name) : 'Design your guinea pig');
      if (mine) {
        item('🎮 Play as ' + mine.name, () => { if (!game.play(record)) T.toast('A writable town is needed to play as your pig.'); });
        item('📍 Find my pig', () => { if (game.locate(record)) T.toast('📍 ' + mine.name + ' is selected.'); });
      } else if (has && game.writable()) item('🏡 Move ' + record.config.name + ' into this town', () => placeInTown(ctx, true), game.townName());
      if (has && record.dirty && ctx.cloud !== 'unavailable') item('☁️ Retry account save', () => retry(ctx));
    } else menuEl.append(el('small', { role: 'status' }, 'Loading your profile…'));
    item('🚪 Sign out', actions.signOut, user.email);
    menuEl.style.top = Math.round(box.bottom + window.scrollY + 6) + 'px';
    menuEl.style.right = Math.max(8, Math.round(document.documentElement.clientWidth - box.right)) + 'px';
    document.body.append(menuEl);
    btn.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', menuKey, true);
    menuEl.querySelector('button')?.focus();
  }
  function placeInTown(ctx, announce) {
    if (!current(ctx) || ctx.record?.status !== 'active') return null;
    ctx.placementError = '';
    try { const r = game.apply(ctx.record.config, ctx.record); if (announce) T.toast('🏡 ' + r.pig.name + (r.created ? ' moved into ' : ' is updated in ') + game.townName() + '.'); return r; }
    catch (e) { ctx.placementError = e.message; T.toast(e.message); return null; }
  }
  async function retry(ctx) {
    if (!current(ctx) || ctx.saving) return;
    ctx.saving = true;
    try {
      const synced = await pushCloud(ctx);
      if (!current(ctx)) return;
      if (synced && game.find(ctx.record) && game.writable()) placeInTown(ctx, false);
      T.toast(synced ? 'Main Pig saved to your account.' : 'Account save is unavailable right now.');
    } catch (e) {
      if (current(ctx)) T.toast('Could not save to your account. Try again when connected.');
    } finally {
      ctx.saving = false;
      if (current(ctx)) render(user);
    }
  }

  // ---------- editor ----------
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids.filter(k => k != null)); return n; };
  let dlg = null, editor = null, cfg = null, adoptedDevice = null, displayName = '', step = 0, frame = 0, opened = 0;
  function ensureDialog() {
    if (dlg) return;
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
    dlg.addEventListener('cancel', e => { if (editor?.saving) e.preventDefault(); });
    dlg.addEventListener('close', () => {
      if (dlg.open) return;
      cancelAnimationFrame(frame); keepDraft();
      editor = null; cfg = null; adoptedDevice = null;
    });
    $('mpRandom').onclick = () => { adoptedDevice = null; const r = M.random(); for (const k of ['name', 'nickname', 'biography', 'pronouns', 'birthday_month', 'birthday_day', 'favorite_food', 'favorite_place', 'interests', 'secondary_traits', 'personality']) r[k] = cfg[k]; cfg = M.normalize(r); changed(true); };
    $('mpReset').onclick = () => { adoptedDevice = null; const d = M.defaults(); d.name = cfg.name; cfg = d; changed(true); };
    $('mpLater').onclick = () => dlg.close();
    $('mpBack').onclick = () => go(step - 1);
    $('mpNext').onclick = () => step === STEPS.length - 1 ? finish() : go(step + 1);
  }
  function keepDraft() {
    if (!current(editor) || !cfg || editor.saving) return;
    const record = editor.record;
    if (record && record.status === 'active') return; // an existing pig only changes when the player presses Save
    editor.record = { ...record, config: M.normalize(cfg), status: 'draft', displayName, dirty: true };
    saveLocal(editor);
  }
  function openEditor({ context = account, useLexi = false } = {}) {
    const ctx = context;
    if (!ctx?.loaded || ctx.saving || dlg?.open) return;
    ensureDialog();
    editor = ctx;
    adoptedDevice = null;
    cfg = M.normalize(ctx.record?.config || M.defaults());
    if (useLexi && !M.presetOf(cfg)) cfg = M.lexiPreset();
    displayName = ctx.record?.displayName || '';
    step = 0; opened = performance.now();
    $('mpNext').disabled = $('mpLater').disabled = false;
    dlg.showModal();
    go(0); loop();
  }
  function openLexi() {
    if (user && !account?.loaded) { T.toast('Your profile is loading. Open Lexi again in a moment.'); return; }
    const ctx = user ? account : deviceContext();
    if (ctx.offline && ctx.record?.adoptedBy) {
      T.toast('This device’s Lexi is linked to your account. Sign in to edit her, or choose her in Pig Life.'); return;
    }
    openEditor({ context: ctx, useLexi: true });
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
    const record = editor.record;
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
      const you = el('input', { type: 'text', maxLength: 40, value: displayName, placeholder: 'Your first name' }); you.oninput = () => { displayName = you.value; };
      const month = el('select', {}, el('option', { value: '' }, 'Month'), ...MONTHS.map((m, i) => el('option', { value: i + 1, selected: cfg.birthday_month === i + 1 }, m)));
      const day = el('select', {}, el('option', { value: '' }, 'Day'), ...Array.from({ length: 31 }, (_, i) => el('option', { value: i + 1, selected: cfg.birthday_day === i + 1 }, String(i + 1))));
      month.onchange = day.onchange = () => { cfg.birthday_month = month.value; cfg.birthday_day = day.value; };
      const bio = el('textarea', { maxLength: 280, rows: 3, value: cfg.biography, placeholder: 'A few words about your pig' }); bio.oninput = () => { cfg.biography = bio.value; };
      const preset = M.presetOf(cfg), chooseLexi = el('button', { id: 'mpLexiPreset', type: 'button', className: 'btn ghost' }, preset ? 'Restore Lexi’s preset' : 'Use Lexi founder preset');
      chooseLexi.onclick = () => { adoptedDevice = null; cfg = M.lexiPreset(); changed(true); };
      const presetButtons = el('div', { className: 'btns' }, chooseLexi);
      if (preset) {
        const custom = el('button', { id: 'mpCustomCharacter', type: 'button', className: 'btn ghost' }, 'Use custom character');
        custom.onclick = () => { adoptedDevice = null; cfg.preset_code = null; changed(true); };
        presetButtons.append(custom);
      }
      const priorDevice = adoptableDevice(editor);
      if (priorDevice) {
        const adopt = el('button', { id: 'mpAdoptDeviceLexi', type: 'button', className: 'btn ghost' }, 'Link Lexi from this device');
        adopt.onclick = () => { adoptedDevice = priorDevice; cfg = M.normalize(priorDevice.config); changed(true); };
        presetButtons.append(adopt);
      }
      const resident = editor.record?.status === 'active' && game.find(editor.record);
      if (M.isLexi(resident) && game.writable()) {
        const play = el('button', { type: 'button', className: 'btn ghost' }, 'Play as ' + resident.name);
        play.onclick = () => { const record = editor.record; dlg.close(); game.play(record); };
        presetButtons.append(play);
      }
      kids.push(el('p', { className: 'mp-lead' }, 'This guinea pig is you in Pig City. Choose a preset or customize your own.'),
        group('Character presets', presetButtons,
          preset ? el('p', { className: 'small' }, `${preset.role_title} · ${preset.business_skill_name} · +${preset.business_productivity_bps / 100}% managed-business productivity`) : null,
          adoptedDevice ? el('p', { className: 'small', role: 'status' }, 'Saving will link the existing citizen to your account and preserve her town identity.') : null),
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
        const items = M.itemsFor(cfg).filter(i => i.slot === slot.code);
        kids.push(group(slot.name, cards([{ code: '', name: 'None' }, ...items], i => (cfg.equipment[slot.code] || '') === i.code,
          i => withLook(c => { c.equipment = i.code ? { [slot.code]: i.code } : {}; }), i => { if (i.code) cfg.equipment[slot.code] = i.code; else delete cfg.equipment[slot.code]; })));
      }
    } else if (step === 5) {
      kids.push(group('Main personality', chips(M.PERSONALITIES, code => cfg.personality === code, code => { cfg.personality = code; })),
        group('Up to two more traits', chips(M.PERSONALITIES.filter(p => p !== cfg.personality), code => cfg.secondary_traits.includes(code), code => toggleIn(cfg.secondary_traits, code, 2))),
        group('Favorite things to do (up to six)', chips(M.INTERESTS, code => cfg.interests.includes(code), code => toggleIn(cfg.interests, code, 6))),
        el('div', { className: 'mp-row' }, field('Favorite food', input('favorite_food', 24, 'Bell pepper?')), field('Favorite place in the city', input('favorite_place', 40, 'Optional'))));
    } else {
      const breed = M.BREEDS.find(b => b.code === cfg.breed), wearing = M.itemsFor(cfg).filter(i => cfg.equipment[i.slot] === i.code).map(i => i.name), preset = M.presetOf(cfg);
      const row = (k, v) => el('tr', {}, el('th', {}, k), el('td', {}, v || '—'));
      const record = editor.record;
      kids.push(el('p', { className: 'mp-lead' }, record && record.status === 'active' ? 'Save to update your pig everywhere.' : 'Ready? Your pig moves into ' + game.townName() + ' as a new resident. Nothing else in your town changes.'),
        el('table', { className: 'mp-summary' }, row('Name', cfg.name), row('Breed', breed.name), row('Personality', [cfg.personality, ...cfg.secondary_traits].map(M.label).join(', ')),
          row('Likes', cfg.interests.map(M.label).join(', ')), row('Wearing', wearing.join(', ')),
          row('Birthday', cfg.birthday_month ? MONTHS[cfg.birthday_month - 1] + ' ' + cfg.birthday_day : ''),
          ...(preset ? [row('Role', preset.role_title), row('Personality', preset.personality_notes.join(', ')),
            row('Favorite color', cfg.favorite_color === M.lexiPreset().favorite_color ? preset.favorite_color_name : cfg.favorite_color),
            row('Favorite food', cfg.favorite_food), row('Favorite flower', preset.favorite_flower), row('Favorite place', cfg.favorite_place),
            row('Special skill', `${preset.business_skill_name} (+${preset.business_productivity_bps / 100}% managed-business productivity)`),
            row('Dream', preset.dream), row('Signature dialogue', `“${preset.signature_dialogue}”`)] : [])));
      if (!game.writable()) kids.push(el('p', { className: 'small' }, 'This town is read-only right now, so your pig will be saved but not placed here yet.'));
    }
    body.replaceChildren(...kids); body.scrollTop = 0;
  }

  async function finish() {
    const ctx = editor;
    if (!current(ctx) || ctx.saving) return;
    const finished = M.normalize(cfg);
    const issue = M.problems(finished)[0];
    if (issue) { go(0); $('mpStatus').textContent = issue; return; }
    ctx.saving = true; $('mpNext').disabled = $('mpLater').disabled = true; $('mpStatus').textContent = 'Saving…';
    const previous = ctx.record, adoption = M.presetOf(finished) ? adoptedDevice : null;
    if (adoption && adoptableDevice(ctx) !== adoption) {
      ctx.saving = false; $('mpNext').disabled = $('mpLater').disabled = false;
      $('mpStatus').textContent = 'The device founder is no longer available to link. Reopen the profile and try again.'; return;
    }
    ctx.record = { ...previous, config: finished, status: 'active', displayName: displayName.trim(), dirty: true,
      localId: adoption?.localId || previous?.localId || newLocalId() };
    const savedHere = saveLocal(ctx);
    if (adoption) {
      // Reserve the device identity for this explicit account before asynchronous sign-in work. Keep both records recoverable.
      const local = deviceContext(), reserved = { ...adoption, adoptedBy: ctx.id };
      local.record = reserved;
      if (!savedHere || !writeLocal(local)) {
        local.record = adoption; writeLocal(local);
        ctx.record = previous;
        if (previous) saveLocal(ctx);
        else try { localStorage.removeItem(key(ctx)); } catch (_) {}
        ctx.saving = false; $('mpNext').disabled = $('mpLater').disabled = false;
        $('mpStatus').textContent = 'Device storage could not preserve both identities. Try again after freeing space.'; return;
      }
    }
    let synced = false;
    try { synced = await pushCloud(ctx); } catch (e) { console.warn('main pig save', e); }
    ctx.saving = false;
    if (!current(ctx) || editor !== ctx) return;
    const placed = game.writable() ? placeInTown(ctx, false) : null;
    $('mpNext').disabled = $('mpLater').disabled = false;
    render(user);
    dlg.close();
    const where = synced ? 'saved to your account' : savedHere ? 'saved on this device' : placed ? 'placed in your town' : 'still in memory. Storage is unavailable';
    const retryAdvice = !synced && ctx.cloud !== 'unavailable' ? ' You can retry from your profile.' : '';
    T.toast('🐹 ' + finished.name + (placed?.created && (synced || savedHere) ? ' moved into ' + game.townName() + ' and is ' : ' is ') + where + '.' + (ctx.placementError ? ' ' + ctx.placementError : '') + retryAdvice);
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

  document.head.append(el('style', {}, CSS));
  $('lexiFounderBtn')?.addEventListener('click', openLexi);
  window.PigAccount = { render, menu, session, townSaved, open: openEditor, openLexi };
})();
