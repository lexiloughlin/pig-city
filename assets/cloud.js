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
  let resolveClientReady;
  const clientReady = new Promise(resolve => { resolveClientReady = resolve; });
  let leaving = false; // a cloud town is loading: the old town on screen must not be saved over it
  let assistantScopeVersion = 0;
  try { link = JSON.parse(localStorage.getItem(LINK_KEY) || 'null'); } catch (e) {}
  function assistantScopeChanged(event) {
    assistantScopeVersion++;
    if (window.dispatchEvent) window.dispatchEvent(new Event(event));
  }
  function setLink(next) {
    const scopeChanged = link?.user !== next?.user || link?.town !== next?.town;
    link = next;
    try {
      if (link) localStorage.setItem(LINK_KEY, JSON.stringify(link));
      else localStorage.removeItem(LINK_KEY);
    } catch (e) {}
    if (scopeChanged) { window.PigCityJourney?.cloudDisconnected?.(); assistantScopeChanged('pigcity-assistant-town-change'); }
  }
  const linked = () => !sharedId && user && link && link.user === user.id;
  const linkIsCurrent = expected => user?.id === expected.user && link === expected;
  const STORE_COMMANDS = new Set(['purchase_town_store_product', 'consume_town_store_product', 'restock_town_grocery_product']);
  const storePendingKey = expected => `pigcity-store-operation:${expected.user}:${expected.town}`;
  function pendingStore(expected = link) {
    if (!expected) return null;
    const raw = localStorage.getItem(storePendingKey(expected));
    if (!raw) return null;
    const pending = JSON.parse(raw);
    if (!STORE_COMMANDS.has(pending.name) || pending.args?.p_town_id !== expected.town || !validShareId(pending.args?.p_operation_id)
        || !Number.isSafeInteger(pending.args?.p_expected_version)) throw Error('A pending shop operation needs recovery.');
    return pending;
  }
  function hasPendingStore() {
    try { return !!(link && localStorage.getItem(storePendingKey(link))); } catch (error) { return false; }
  }
  const sendTownCheckpoint = (expected, text, summary) => sb.rpc('save_town', {
    p_town_id: expected.town, p_expected_version: expected.version, p_state: JSON.parse(text),
    p_name: summary.name, p_pig_count: summary.pigs, p_building_count: summary.buildings, p_coins: summary.coins, p_device: desktop ? 'mac' : 'web',
  });
  async function settleStoreCommand(name, request) {
    await clientReady;
    if (!STORE_COMMANDS.has(name) || !sb || !linked() || leaving || locked()) throw Error('Link your town before making a cloud shop transaction.');
    if (busy) throw Error('Cloud save is in progress. Try again in a moment.');
    let expected = link, pending = pendingStore(expected);
    const recovering = !!pending;
    const sameRequest = !pending || (pending.name === name && ['p_sku', 'p_pig_tracking_id', 'p_shop_tracking_id'].every(key => pending.args[key] === request[key]));
    busy = true;
    try {
      if (!pending) {
        // Establish the resident's current accepted profile and tracked shop before
        // purchasing. The same lock prevents the background autosave racing the RPC.
        const text = T.text();
        if (text !== lastSent) {
          const { data, error } = await sendTownCheckpoint(expected, text, T.summary());
          if (!linkIsCurrent(expected) || leaving) throw Error('Your active town changed.');
          if (error) throw error;
          setLink({ ...expected, version: data });
          expected = link;
          lastSent = text;
          window.PigAccount?.townSaved?.(expected.user, expected.town, JSON.parse(text));
          window.PigCityJourney?.cloudSaved?.({ client: sb, userId: expected.user, townId: expected.town, version: data });
        }
        pending = { name, args: { ...request, p_town_id: expected.town, p_expected_version: expected.version } };
        // Persist the exact operation before sending it. Retry with the original
        // version and operation ID even if the response was lost after commit.
        localStorage.setItem(storePendingKey(expected), JSON.stringify(pending));
      }
      let receipt;
      try { receipt = await window.pigCloud.rpc(pending.name, pending.args); }
      catch (error) {
        // SQLSTATE means the server rejected the transaction. A transport/unknown
        // failure leaves the original request available for idempotent recovery.
        if (typeof error.code === 'string' && /^[0-9A-Z]{5}$/.test(error.code)) localStorage.removeItem(storePendingKey(expected));
        throw error;
      }
      if (!linkIsCurrent(expected) || leaving) throw Error('Your active town changed. The shop transaction will be recovered when you reopen this town.');
      if (!receipt || receipt.town_id !== expected.town || receipt.operation_id !== pending.args.p_operation_id
          || !Number.isSafeInteger(receipt.result_version) || receipt.result_version <= pending.args.p_expected_version) throw Error('The shop receipt could not be verified. Retry the same operation.');
      let result = null;
      if (expected.version <= receipt.result_version) {
        result = T.applyStoreReceipt(pending.name, receipt);
        setLink({ ...expected, version: receipt.result_version });
        lastSent = null; // Local observations and the wallet mirror can be saved on the next checkpoint.
      }
      localStorage.removeItem(storePendingKey(expected));
      savedAt = Date.now(); status = ''; clearRetry(); render();
      return { receipt, result, recovered: recovering && !sameRequest };
    } finally { busy = false; }
  }
  // Local imports, recovery and resets must never autosave over a linked cloud town.
  window.pigCloud = {
    detach() {
      leaving = true;
      clearRetry();
      setLink(null);
      savedAt = 0; lastSent = null; status = '';
      if (sb) render();
    },
    rpcContext() {
      return linked() && !leaving
        ? { townId: link.town, expectedVersion: link.version }
        : null;
    },
    async rpc(name, args) {
      await clientReady;
      if (!sb || !linked() || leaving) throw new Error('Sign in and link a cloud town before changing town records.');
      const sessionResult = await sb.auth.getSession();
      if (sessionResult.error) throw sessionResult.error;
      const session = sessionResult.data?.session;
      if (!session?.access_token || session.user?.id !== user?.id) {
        throw new Error('Your Pig City account session changed. Sign in again.');
      }
      const request = sb.rpc(name, args);
      if (typeof request.setHeader === 'function') request.setHeader('Authorization', 'Bearer ' + session.access_token);
      const result = await request;
      if (result.error) throw result.error;
      return result.data;
    },
    acceptRPCResult(receipt) {
      if (!linked() || leaving || !receipt?.result_version) return;
      setLink({ ...link, version: receipt.result_version });
      lastSent = T.text();
      savedAt = Date.now();
      status = 'saved';
      render();
    },
    storeCommand: settleStoreCommand,
  };
  // a town saved by a newer Pig City is open read-only: never upload it from here (older games lack these hooks)
  const locked = () => !!(T.readOnly && T.readOnly());
  T.assistantAccess = () => ({ signedIn: !!user, cloudTownLinked: !!linked() && !leaving });
  async function invokeAssistant(body, scopeVersion) {
    await clientReady;
    if (!sb) throw new Error('Cloud services could not start. Please reload and try again.');
    if (scopeVersion !== undefined && scopeVersion !== assistantScopeVersion) {
      throw new Error('Your cloud town changed. Run the report again for your current town.');
    }
    const { data, error } = await sb.functions.invoke('pig-city-assistant', { body });
    if (error) {
      let message = error.message || 'The assistant request failed.';
      if (error.context && typeof error.context.clone === 'function') {
        try {
          const details = await error.context.clone().json();
          if (details && typeof details.error === 'string') message = details.error;
        } catch (parseError) {
          console.warn('Could not read the assistant error response:', parseError);
        }
      }
      throw new Error(message);
    }
    if (!data) throw new Error('The assistant returned an invalid response.');
    if (body.mode === 'sql' && (typeof data.sql !== 'string' || !Array.isArray(data.rows))) {
      throw new Error('The assistant returned an invalid response.');
    }
    if (!body.mode && typeof data.answer !== 'string') throw new Error('The assistant returned an invalid response.');
    return data;
  }
  T.askAssistant = async (question, includeTown = false, history = []) => {
    if (typeof question !== 'string' || !question.trim()) throw new Error('Enter a question first.');
    const body = { question: question.trim(), includeTown: !!includeTown, history };
    if (includeTown) {
      if (!linked()) throw new Error('Sign in and link a cloud town before including town details.');
      body.townId = link.town;
    }
    return invokeAssistant(body);
  };
  T.askSqlAssistant = async (question, report, context) => {
    if (typeof question !== 'string' || !question.trim()) throw new Error('Enter a question first.');
    const scopeVersion = assistantScopeVersion;
    await clientReady;
    if (!sb) throw new Error('Cloud services could not start. Please reload and try again.');
    if (!linked() || leaving) throw new Error('Sign in and link a cloud town before using SQL Chat.');
    const body = { question: question.trim(), mode: 'sql', townId: link.town };
    if (report !== undefined) body.report = report;
    if (context && typeof context === 'object' && !Array.isArray(context)) body.context = context;
    const result = await invokeAssistant(body, scopeVersion);
    if (scopeVersion !== assistantScopeVersion) throw new Error('Your cloud town changed. Run the report again for your current town.');
    if (report !== undefined && result.report !== report) throw new Error('The requested report was unavailable. Try asking a question instead.');
    return result;
  };

  function ago(t) {
    const s = (Date.now() - new Date(t).getTime()) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    return new Date(t).toLocaleDateString();
  }
  function render() {
    $('cloudBtn').textContent = user ? '☁️ Signed in' : '☁️ Cloud save';
    const history = $('cloudHistoryBtn');
    if (history) history.hidden = !linked() || locked();
    if (window.PigAccount) window.PigAccount.render(user); else if ($('accountBtn')) $('accountBtn').textContent = user ? '👤 Signed in' : '👤 Sign in';
    $('cloudStatus').textContent =
      !user ? 'Sign in to keep your town safe in the cloud and play it in any browser.' :
      status === 'saving' ? 'Saving to the cloud…' :
      hasPendingStore() ? 'A shop transaction is awaiting confirmation. Reopen the shop or reconnect to retry.' :
      status === 'recovery' ? 'Cloud restore is saved. Reopen the town to load it on this device.' :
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
  let signingIn = false, signingOut = false;
  async function signIn() {
    if (signingIn || user) return;
    signingIn = true;
    try {
      const email = (await T.askText('Your email for cloud saves. We will send you a sign-in link.', '', 254))?.trim();
      if (!email || user) return;
      const emailRedirectTo = desktop ? 'https://lexiloughlin.github.io/pig-city/' : location.origin + location.pathname;
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo } });
      if (error) throw error;
      if (!desktop) {
        if (!user) T.toast(`Check ${email} and open the Pig City sign-in link in this browser.`);
        return;
      }
      let prompt = 'Check your email. Copy the Pig City sign-in link without opening it, then paste it here. You can also enter the code from your email.';
      while (!user) {
        const input = await T.askText(prompt, '', 4096);
        if (!input?.trim() || user) return;
        try {
          const { error: verifyError } = await sb.auth.verifyOtp(PigCloudAuth.verificationInput(email, input, SUPABASE_URL));
          if (verifyError) throw verifyError;
          T.toast('Signed in. Your town and gameplay history will sync automatically.');
          return;
        } catch (e) {
          prompt = 'Could not verify sign-in. ' + e.message + ' Try the original link or code again.';
        }
      }
    } catch (e) {
      if (!user) await T.tellBox('Could not send the sign-in link. ' + e.message);
    } finally { signingIn = false; }
  }
  async function menu() {
    if (!user) return signIn();
    if (signingOut) return;
    signingOut = true;
    const owner = user.id;
    try {
      if (!(await T.askYes(`Signed in as ${user.email}. Your town saves to the cloud every 30 seconds. Sign out?`, 'Sign out')) || user?.id !== owner) return;
      await push();
      if (user?.id === owner) await T.tracking?.sync();
      if (user?.id !== owner) return;
      const { error } = await sb.auth.signOut();
      if (error) throw error;
    } catch (e) {
      if (user?.id === owner) T.toast('Could not sign out. ' + e.message);
    } finally { signingOut = false; }
  }

  // ---------- syncing ----------
  // Runs after sign-in and on every page load while signed in: decide which town this browser plays.
  async function connect() {
    if (!user || sharedId || leaving) return;
    const owner = user.id;
    try {
      const { data: towns, error } = await sb.from('towns').select('id, name, version, updated_at, pig_count, building_count').order('updated_at', { ascending: false });
      if (error) throw error;
      if (user?.id !== owner || leaving) return;
      const mine = link && link.user === user.id && towns.find(t => t.id === link.town);
      if (mine) {
        const recoveringStore = hasPendingStore();
        if (recoveringStore) {
          const pending = pendingStore();
          await settleStoreCommand(pending.name, pending.args);
        }
        if (!linked() || leaving || user?.id !== owner) return;
        if (mine.version !== link.version && (!recoveringStore || mine.version > link.version)) await conflict(mine);
        else { clearRetry(); status = ''; render(); if (T.tracking) T.tracking.sync(); }
        return;
      }
      if (towns.length) {
        const t = towns[0];
        const play = await T.askYes(`You have a town in the cloud: ${t.name}, with ${t.pig_count} pigs and ${t.building_count} buildings, saved ${ago(t.updated_at)}. Play it here? Cancel keeps this browser's town and saves it to the cloud as a new town.`, 'Play cloud town');
        if (user?.id !== owner || leaving) return;
        if (play) return await pull(t.id);
      }
      await create();
    } catch (e) { if (user?.id === owner && !leaving) fail(e, connect); }
  }
  async function create() {
    if (locked()) return;
    const owner = user.id, text = T.text(), state = JSON.parse(text), s = T.summary();
    const { data, error } = await sb.from('towns').insert({ player_id: owner, name: s.name, state, pig_count: s.pigs, building_count: s.buildings, coins: s.coins, device: desktop ? 'mac' : 'web' }).select('id, version').single();
    if (error) {
      if (/town_limit/.test(error.message)) return T.tellBox('You already have 10 towns in the cloud, the most you can keep.');
      throw error;
    }
    if (leaving || user?.id !== owner) return;
    setLink({ user: owner, town: data.id, version: data.version });
    window.PigAccount?.townSaved?.(owner, data.id, state);
    window.PigCityJourney?.cloudSaved?.({ client: sb, userId: owner, townId: data.id, version: data.version }); // city progression record
    lastSent = text; savedAt = Date.now(); status = ''; clearRetry(); render();
    if (T.tracking) T.tracking.sync();
    T.toast('☁️ Your town is saved in the cloud!');
  }
  async function pull(id) {
    const owner = user.id;
    const { data, error } = await sb.from('towns').select('state, version').eq('id', id).single();
    if (error) throw error;
    if (user?.id !== owner || leaving) return;
    if (!T.valid(data.state)) return T.tellBox("That cloud town couldn't be loaded.");
    if (T.tooNew && T.tooNew(data.state)) return T.tellBox('That cloud town was saved by a newer version of Pig City. Update the game to play it. The town on this device was not changed.');
    if (T.tracking) await T.tracking.prepareCloudState(data.state, id);
    if (user?.id !== owner || leaving) return;
    loadCloudCheckpoint(data.state, { user: owner, town: id, version: data.version }, { reason: 'before-cloud' });
  }
  function loadCloudCheckpoint(state, nextLink, options) {
    const previousLink = link;
    leaving = true;
    setLink(nextLink);
    if (!T.use(JSON.stringify(state), { ...options, preserveCloud: true })) {
      leaving = false;
      setLink(previousLink);
      throw Error('The cloud town could not be saved on this device. Your current town was kept.');
    }
  }
  async function openCloudHistory() {
    if (!linked() || locked() || leaving) return;
    if (hasPendingStore()) return T.toast('Confirm the pending shop transaction before restoring a checkpoint.');
    if (busy) return T.toast('Cloud save is in progress. Try again in a moment.');
    const expected = link;
    let restoredInCloud = false;
    busy = true;
    try {
      const { data: versions, error } = await sb.from('town_versions').select('version, saved_at, reason')
        .eq('town_id', expected.town).order('version', { ascending: false }).limit(50);
      if (error) throw error;
      if (!linkIsCurrent(expected) || leaving) return;
      const candidates = (versions || []).filter(entry => entry.version < expected.version).map(entry => ({
        ...entry,
        label: 'Version ' + entry.version + ' · ' + new Date(entry.saved_at).toLocaleString() + (entry.reason === 'restore' ? ' · Restore' : ''),
      }));
      if (!candidates.length) return T.toast('No earlier cloud checkpoints are available for this town.');
      const chosen = await T.chooseCheckpoint('Cloud save history', candidates);
      if (!chosen || !linkIsCurrent(expected) || leaving) return;
      const { data, error: fetchError } = await sb.from('town_versions').select('state').eq('town_id', expected.town).eq('version', chosen.version).single();
      if (fetchError) throw fetchError;
      const text = JSON.stringify(data.state);
      T.prepareRestore(text);
      const summary = T.describe(text);
      if (!(await T.askYes(`Restore ${summary.name} from cloud version ${chosen.version} with ${summary.pigs} residents and ${summary.buildings} buildings? The current device and cloud checkpoints will both be kept.`, 'Restore cloud version'))) return;
      if (!linkIsCurrent(expected) || leaving) return;
      if (T.tracking) await T.tracking.prepareCloudState(data.state, expected.town);
      if (!linkIsCurrent(expected) || leaving) return;
      T.archive();
      const { data: newVersion, error: restoreError } = await sb.rpc('restore_town', {
        p_town_id: expected.town, p_version: chosen.version, p_expected_version: expected.version,
      });
      if (restoreError) {
        if (/^conflict/.test(restoreError.message)) throw Error('Another device saved this town. Reopen the latest cloud town before restoring.');
        throw restoreError;
      }
      restoredInCloud = true;
      if (!linkIsCurrent(expected) || leaving) return;
      loadCloudCheckpoint(data.state, { ...expected, version: newVersion }, { alreadyArchived: true });
    } catch (e) {
      if (restoredInCloud) {
        leaving = true;
        status = 'recovery';
        render();
        await T.tellBox('The checkpoint was restored in the cloud. This device kept its current town because it could not save the restored copy. Free some space, reload Pig City, and choose the cloud town.');
      } else {
        await T.tellBox('Cloud restore could not finish: ' + e.message);
      }
    } finally { busy = false; }
  }
  // Another device saved this town since this browser last did: let the player pick which to keep.
  // The copy that isn't kept stays in the town's save history.
  async function conflict(cloud) {
    const expected = link;
    if (!expected || !linkIsCurrent(expected) || leaving) return;
    if (!cloud) {
      const { data, error } = await sb.from('towns').select('id, version, updated_at, pig_count, building_count').eq('id', expected.town).single();
      if (error) throw error;
      cloud = data;
    }
    if (!linkIsCurrent(expected) || leaving) return;
    const s = T.summary();
    const useCloud = await T.askYes(`Your town was saved on another device ${ago(cloud.updated_at)}, with ${cloud.pig_count} pigs and ${cloud.building_count} buildings. This browser has ${s.pigs} pigs and ${s.buildings} buildings. Use the cloud town? Cancel keeps this browser's town.`, 'Use cloud town');
    if (!linkIsCurrent(expected) || leaving) return;
    if (useCloud) return pull(cloud.id);
    setLink(Object.assign({}, link, { version: cloud.version }));
    await push(true);
  }
  async function push(force) {
    if (sharedId) return;
    if (!linked() || busy || leaving || locked() || hasPendingStore()) return;
    const text = T.text();
    if (text === lastSent && !force) return;
    const s = T.summary(), expected = link;
    busy = true; status = 'saving'; render();
    try {
      const state = JSON.parse(text);
      const { data, error } = await sendTownCheckpoint(expected, text, s);
      if (!linkIsCurrent(expected) || leaving) return;
      if (error) {
        busy = false;
        if (/^conflict/.test(error.message)) return await conflict();
        if (/^not_found/.test(error.message)) { setLink(null); return await connect(); } // deleted elsewhere: start over
        throw error;
      }
      setLink({ ...expected, version: data });
      window.PigAccount?.townSaved?.(expected.user, expected.town, state);
      window.PigCityJourney?.cloudSaved?.({ client: sb, userId: expected.user, townId: expected.town, version: data }); // city progression record
      lastSent = text; savedAt = Date.now(); status = ''; clearRetry();
      render(); if (T.tracking) T.tracking.sync();
    } catch (e) { if (linkIsCurrent(expected) && !leaving) fail(e); } finally { busy = false; }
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
      if (!(await T.askYes('Publish a view-only snapshot of ' + preview.name + ' (' + preview.buildings + ' home buildings, ' + preview.pigs + ' residents)? Anyone with the link can view this copy. Your private mailbox, postal accounts and grocery inventory are omitted.', 'Create link'))) return;
      // Immutable snapshot; no personal account identifiers, auth data, or gameplay tracking sent.
      delete state.tracking;
      // The owner checkpoint can contain private letters and delivery details. Publish only a copy
      // with the postal state removed; the playable town and its history are unchanged.
      delete state.postV1;
      delete state.storeV1;
      for (const pig of state.pigs) delete pig.mailRun;
      for (const list of [state.buildings, state.city, state.park?.rides]) {
        if (!Array.isArray(list)) continue;
        for (const building of list) delete building.post;
      }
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
    resolveClientReady();
    if (T.tracking && !sharedId) T.tracking.connect(() => ({ client: sb, userId: user && user.id, canSync: !!linked() && !locked() && !leaving }));
    $('cloudBox').hidden = !!sharedId;
    if (sharedId) openSharedCity();
    $('cloudBtn').addEventListener('click', menu);
    $('cloudHistoryBtn')?.addEventListener('click', openCloudHistory);
    // Signed in, the header button opens the player's menu (assets/js/main-pig-ui.js). Signed out, it starts sign-in.
    if ($('accountBtn')) { $('accountBtn').hidden = false; $('accountBtn').addEventListener('click', () => user && window.PigAccount ? window.PigAccount.menu({ signOut: menu }) : menu()); }
    render();
    sb.auth.onAuthStateChange((event, session) => {
      const was = user && user.id;
      user = session ? session.user : null;
      render();
      if (was !== (user && user.id)) { window.PigCityJourney?.cloudDisconnected?.(); assistantScopeChanged('pigcity-auth-change'); }
      // Load (or offer to create) the player's Main Pig. Deferred: supabase-js asks that its own calls wait until this callback returns.
      if (window.PigAccount && !sharedId && (user && user.id) !== was) setTimeout(() => window.PigAccount.session(user, sb, () => linked() ? link.town : null), 0);
      // supabase-js asks that its own calls wait until this callback returns
      if (user && user.id !== was && !sharedId) setTimeout(connect, 0);
      if (!user) { clearRetry(); status = ''; savedAt = 0; lastSent = null; }
    });
    setInterval(() => { if (linked() && hasPendingStore() && !busy && navigator.onLine !== false) connect(); else push(); render(); }, 30000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) push(); });
    addEventListener('online', () => { if (linked() && !hasPendingStore()) push(true); else if (user) connect(); });
  };
  // If the sign-in library cannot load (offline, blocked), still show the header button and say why.
  lib.onerror = () => {
    console.error('Could not load the Supabase client.');
    resolveClientReady();
    const btn = $('accountBtn'); if (!btn) return;
    btn.hidden = false;
    btn.addEventListener('click', () => T.tellBox('Cloud sign-in could not load right now. Check your internet connection and refresh. Your town keeps saving on this device meanwhile.'));
  };
  document.head.appendChild(lib);
})();
