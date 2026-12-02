// One signed-in cloud session for browser and Mac saves plus offline gameplay sync.
// Signed out or offline, the town and gameplay database stay on the device.
(() => {
  'use strict';
  const T = window.pigTown;
  if (!T) return;
  const desktop = !!window.pigDesktop;
  const SUPABASE_URL = 'https://mrbmybiwxayhhneixdgc.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_ftYMUq_X7eiDnKXDb3ac6Q_uZ7Mgbi8'; // publishable: safe in the page, row-level security guards the data
  const LINK_KEY = 'pigcity-cloud'; // which cloud town this browser plays, and the version it last saved
  const $ = id => document.getElementById(id);
  const sharedId = new URLSearchParams(location.search).get('share');
  const validShareId = id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id || '');
  const sharingURL = id => location.origin + location.pathname + '?share=' + encodeURIComponent(id);

  let sb = null, user = null, link = null, lastSent = null, savedAt = 0, busy = false, status = '', lastError = '';
  let leaving = false; // a cloud town is loading: the old town on screen must not be saved over it
  try { link = JSON.parse(localStorage.getItem(LINK_KEY) || 'null'); } catch (e) {}
  const setLink = l => { link = l; try { if (l) localStorage.setItem(LINK_KEY, JSON.stringify(l)); else localStorage.removeItem(LINK_KEY); } catch (e) {} };
  const linked = () => !sharedId && user && link && link.user === user.id;
  // a town saved by a newer Pig City is open read-only: never upload it from here (older games lack these hooks)
  const locked = () => !!(T.readOnly && T.readOnly());

  function ago(t) {
    const s = (Date.now() - new Date(t).getTime()) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    return new Date(t).toLocaleDateString();
  }
  function render() {
    $('cloudBtn').textContent = user ? '☁️ Signed in' : '☁️ Cloud save';
    if (window.PigAccount) window.PigAccount.render(user); else if ($('accountBtn')) $('accountBtn').textContent = user ? '👤 Signed in' : '👤 Sign in';
    $('cloudStatus').textContent =
      !user ? 'Sign in to keep your town safe in the cloud and play it in any browser.' :
      status === 'saving' ? 'Saving to the cloud…' :
      status === 'offline' ? 'Offline. Your town is saved here and goes to the cloud when you reconnect.' :
      status === 'error' ? `Cloud save failed${lastError ? ' (' + lastError + ')' : ''}. Trying again soon.` :
      linked() && lastSent && T.text() !== lastSent ? `Changes waiting to save${savedAt ? ' · Last cloud save ' + ago(savedAt) : ''}` :
      savedAt ? `Saved to the cloud ${ago(savedAt)} · ${user.email}` : `Signed in as ${user.email}`;
  }
  let retryDelay = 0, retryTimer = null;
  function clearRetry() {
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null; retryDelay = 0; lastError = '';
  }
  function fail(e, retry = () => push(true)) {
    status = navigator.onLine === false || /fetch|network/i.test(e && e.message || '') ? 'offline' : 'error';
    console.warn('cloud save', e); lastError = e && e.message || String(e); render();
    // Retry sooner than the 30 s tick, backing off up to 5 minutes.
    retryDelay = Math.min(retryDelay ? retryDelay * 2 : 5000, 300000);
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = setTimeout(() => { retryTimer = null; retry(); }, retryDelay);
  }

  // ---------- sign in / out ----------
  async function signIn() {
    const email = await T.askText('Your email for cloud saves. We will send you a sign-in link.', '', 80);
    if (!email || !email.trim()) return;
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: desktop ? 'https://lexiloughlin.github.io/pig-city/' : location.origin + location.pathname } });
    if (error) return T.tellBox('Could not send the sign-in link: ' + error.message);
    if (desktop) {
      const input = await T.askText('Check your email. Copy the Pig City sign-in link without opening it, then paste it here. If your email shows a code instead, enter that code.', '', 4096);
      if (!input || !input.trim()) return;
      try {
        const params = PigCloudAuth.verificationInput(email.trim(), input, SUPABASE_URL);
        const { error: verifyError } = await sb.auth.verifyOtp(params);
        if (verifyError) throw verifyError;
        T.toast('Signed in. Your town and gameplay history will sync automatically.');
      } catch (e) { await T.tellBox('Could not sign in: ' + e.message); }
    } else T.tellBox(`Check ${email.trim()} for a sign-in link and open it in this browser. Your town keeps saving here meanwhile.`);
  }
  async function menu() {
    if (!user) return signIn();
    if (!(await T.askYes(`Signed in as ${user.email}. Your town saves to the cloud every 30 seconds. Sign out?`, 'Sign out'))) return;
    await push();
    await sb.auth.signOut();
  }

  // ---------- syncing ----------
  // Runs after sign-in and on every page load while signed in: decide which town this browser plays.
  async function connect() {
    if (!user || sharedId) return;
    try {
      const { data: towns, error } = await sb.from('towns').select('id, name, version, updated_at, pig_count, building_count').order('updated_at', { ascending: false });
      if (error) throw error;
      const mine = link && link.user === user.id && towns.find(t => t.id === link.town);
      if (mine) { if (mine.version !== link.version) await conflict(mine); else { clearRetry(); status = ''; render(); if (T.tracking) T.tracking.sync(); } return; }
      if (towns.length) {
        const t = towns[0];
        if (await T.askYes(`You have a town in the cloud: ${t.name}, with ${t.pig_count} pigs and ${t.building_count} buildings, saved ${ago(t.updated_at)}. Play it here? Cancel keeps this browser's town and saves it to the cloud as a new town.`, 'Play cloud town')) return await pull(t.id);
      }
      await create();
    } catch (e) { fail(e, connect); }
  }
  async function create() {
    if (locked()) return;
    const text = T.text(), s = T.summary();
    const { data, error } = await sb.from('towns').insert({ player_id: user.id, name: s.name, state: JSON.parse(text), pig_count: s.pigs, building_count: s.buildings, coins: s.coins, device: desktop ? 'mac' : 'web' }).select('id, version').single();
    if (error) {
      if (/town_limit/.test(error.message)) return T.tellBox('You already have 10 towns in the cloud, the most you can keep.');
      throw error;
    }
    setLink({ user: user.id, town: data.id, version: data.version });
    lastSent = text; savedAt = Date.now(); status = ''; clearRetry(); render();
    if (T.tracking) T.tracking.sync();
    T.toast('☁️ Your town is saved in the cloud!');
  }
  async function pull(id) {
    const { data, error } = await sb.from('towns').select('state, version').eq('id', id).single();
    if (error) throw error;
    if (!T.valid(data.state)) return T.tellBox("That cloud town couldn't be loaded.");
    if (T.tooNew && T.tooNew(data.state)) return T.tellBox('That cloud town was saved by a newer version of Pig City. Update the game to play it. The town on this device was not changed.');
    try { localStorage.setItem('pigcity-before-cloud', T.text()); } catch (e) {} // this browser's old town, just in case
    if (T.tracking) await T.tracking.prepareCloudState(data.state, id);
    const previousLink = link;
    leaving = true;
    try {
      setLink({ user: user.id, town: id, version: data.version });
      if (!T.use(JSON.stringify(data.state))) throw Error('The cloud town could not be saved on this device. Your current town was kept.');
    } catch (e) {
      leaving = false;
      setLink(previousLink);
      throw e;
    }
  }
  // Another device saved this town since this browser last did: let the player pick which to keep.
  // The copy that isn't kept stays in the town's save history.
  async function conflict(cloud) {
    if (!cloud) {
      const { data, error } = await sb.from('towns').select('id, version, updated_at, pig_count, building_count').eq('id', link.town).single();
      if (error) throw error;
      cloud = data;
    }
    const s = T.summary();
    const useCloud = await T.askYes(`Your town was saved on another device ${ago(cloud.updated_at)}, with ${cloud.pig_count} pigs and ${cloud.building_count} buildings. This browser has ${s.pigs} pigs and ${s.buildings} buildings. Use the cloud town? Cancel keeps this browser's town.`, 'Use cloud town');
    if (useCloud) return pull(cloud.id);
    setLink(Object.assign({}, link, { version: cloud.version }));
    await push(true);
  }
  async function push(force) {
    if (sharedId) return;
    if (!linked() || busy || leaving || locked()) return;
    const text = T.text();
    if (text === lastSent && !force) return;
    const s = T.summary();
    busy = true; status = 'saving'; render();
    try {
      const { data, error } = await sb.rpc('save_town', {
        p_town_id: link.town, p_expected_version: link.version, p_state: JSON.parse(text),
        p_name: s.name, p_pig_count: s.pigs, p_building_count: s.buildings, p_coins: s.coins, p_device: desktop ? 'mac' : 'web',
      });
      if (error) {
        busy = false;
        if (/^conflict/.test(error.message)) return await conflict();
        if (/^not_found/.test(error.message)) { setLink(null); return await connect(); } // deleted elsewhere: start over
        throw error;
      }
      setLink(Object.assign({}, link, { version: data }));
      lastSent = text; savedAt = Date.now(); status = ''; clearRetry();
      render(); if (T.tracking) T.tracking.sync();
    } catch (e) { fail(e); } finally { busy = false; }
  }

  // ---------- publicly shareable, immutable city snapshots ----------
  async function publish() {
    if (sharedId) return T.toast('You are visiting someone else’s city.');
    if (!sb) return T.toast('Sharing is loading. Try again.');
    if (!user) return T.tellBox('Sign in using Cloud save first, then choose Share My City. This keeps your shared copy linked to your account.');
    try {
      const state = JSON.parse(T.text());
      if (!T.valid(state)) throw Error('Your city could not be validated for sharing.');
      const preview = T.summary();
      if (!(await T.askYes('Publish a view-only snapshot of ' + preview.name + ' (' + preview.buildings + ' home buildings, ' + preview.pigs + ' residents)? Anyone with the link can view this copy. They cannot edit your original.', 'Create link'))) return;
      // Immutable snapshot; no personal account identifiers, auth data, or gameplay tracking sent.
      delete state.tracking;
      const {data, error} = await sb.from('city_shares').insert({owner_id:user.id,name:preview.name,state}).select('id').single();
      if (error) throw error;
      const url = sharingURL(data.id);
      let copied = false;
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(url); copied = true; } } catch (e) {}
      if (!copied) {
        const field = document.createElement('textarea'); field.value=url;field.style.cssText='position:fixed;left:-9999px';document.body.appendChild(field);field.select();
        try { copied = document.execCommand('copy'); } catch(e) {} field.remove();
      }
      if (!copied) await T.askText('Copy this city tour link',url,512);
      T.toast(copied ? '🔗 City tour link copied! Share it with friends.' : '🔗 Your city tour is ready!');
    } catch(e) { console.error('City share failed:',e); await T.tellBox('Could not share this city: '+e.message); }
  }
  async function openSharedCity() {
    if (!sharedId) return;
    if (!validShareId(sharedId)) return T.tellBox('This shared-city link is invalid. Your town is still safe.');
    try {
      const {data, error} = await sb.rpc('get_shared_city',{p_id:sharedId});
      if (error) throw error;
      if (!data || !data.state || !T.valid(data.state)) throw Error('This link is no longer available or contains an invalid city.');
      if (T.tooNew(data.state)) throw Error('Update Pig City to view this newer city.');
      T.preview(data.state,data.name);
      T.toast('👀 Welcome to '+data.name+'! You are viewing a copy, not changing your saved city.');
    } catch(e) { console.error('Could not load shared city:',e); await T.tellBox('Unable to open the shared city: '+e.message+'. Your own town is safe.'); }
  }
  window.pigCityShare={publish,openSharedCity};

  // ---------- start ----------
  const lib = document.createElement('script');
  lib.src = 'assets/vendor/supabase-2.118.0.js';
  lib.onload = () => {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: !desktop } });
    if (T.tracking && !sharedId) T.tracking.connect(() => ({ client: sb, userId: user && user.id, canSync: !!linked() && !locked() && !leaving }));
    $('cloudBox').hidden = !!sharedId;
    if (sharedId) openSharedCity();
    $('cloudBtn').addEventListener('click', menu);
    // Signed in, the header button opens the player's menu (assets/js/main-pig-ui.js). Signed out, it starts sign-in.
    if ($('accountBtn')) { $('accountBtn').hidden = false; $('accountBtn').addEventListener('click', () => user && window.PigAccount ? window.PigAccount.menu({ signOut: menu }) : menu()); }
    render();
    sb.auth.onAuthStateChange((event, session) => {
      const was = user && user.id;
      user = session ? session.user : null;
      render();
      // Load (or offer to create) the player's Main Pig. Deferred: supabase-js asks that its own calls wait until this callback returns.
      if (window.PigAccount && !sharedId && (user && user.id) !== was) setTimeout(() => window.PigAccount.session(user, sb, () => linked() ? link.town : null), 0);
      // supabase-js asks that its own calls wait until this callback returns
      if (user && user.id !== was && !sharedId) setTimeout(connect, 0);
      if (!user) { clearRetry(); status = ''; savedAt = 0; lastSent = null; }
    });
    setInterval(() => { push(); render(); }, 30000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) push(); });
    addEventListener('online', () => { if (linked()) push(true); else if (user) connect(); });
  };
  // If the sign-in library cannot load (offline, blocked), still show the header button and say why.
  lib.onerror = () => {
    const btn = $('accountBtn'); if (!btn) return;
    btn.hidden = false;
    btn.addEventListener('click', () => T.tellBox('Cloud sign-in could not load right now. Check your internet connection and refresh. Your town keeps saving on this device meanwhile.'));
  };
  document.head.appendChild(lib);
})();
