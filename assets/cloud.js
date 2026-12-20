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
  const TRANSITION_KEY = 'pigcity-cloud-loading'; // device-only guard for an interrupted checkpoint/link replacement
  const $ = id => document.getElementById(id);
  const sharedId = new URLSearchParams(location.search).get('share');
  const validShareId = id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id || '');
  const sharingURL = id => location.origin + location.pathname + '?share=' + encodeURIComponent(id);

  let sb = null, user = null, link = null, lastSent = null, savedAt = 0, busy = false, status = '', lastError = '';
  let resolveClientReady;
  const clientReady = new Promise(resolve => { resolveClientReady = resolve; });
  let leaving = false; // a cloud town is loading: the old town on screen must not be saved over it
  let connecting = false, resolvingConflict = false, deferredConnect = null;
  let interruptedLoad = false;
  let assistantScopeVersion = 0;
  try {
    link = JSON.parse(localStorage.getItem(LINK_KEY) || 'null');
    interruptedLoad = !!localStorage.getItem(TRANSITION_KEY);
  } catch (e) { interruptedLoad = !!link; }
  function finishTransition() {
    localStorage.removeItem(TRANSITION_KEY);
    interruptedLoad = false;
  }
  function assistantScopeChanged(event) {
    assistantScopeVersion++;
    if (window.dispatchEvent) window.dispatchEvent(new Event(event));
  }
  function setLink(next, requireStorage = false) {
    const scopeChanged = link?.user !== next?.user || link?.town !== next?.town;
    try {
      if (next) localStorage.setItem(LINK_KEY, JSON.stringify(next));
      else localStorage.removeItem(LINK_KEY);
    } catch (e) { if (requireStorage) throw Error('The cloud town link could not be stored on this device.'); }
    link = next;
    if (scopeChanged) { window.PigCityJourney?.cloudDisconnected?.(); assistantScopeChanged('pigcity-assistant-town-change'); }
  }
  const linked = () => !sharedId && !interruptedLoad && user && link && link.user === user.id;
  const linkIsCurrent = expected => user?.id === expected.user && link === expected;
  const scopeIsCurrent = (owner, version) => user?.id === owner && assistantScopeVersion === version && !leaving;
  const STORE_COMMANDS = new Set(['purchase_town_store_product', 'consume_town_store_product', 'restock_town_grocery_product']);
  const HOUSEHOLD_COMMANDS = new Set(['assign_town_household', 'complete_town_household_chore', 'pay_town_property_tax']);
  const TOWN_COMMANDS = new Set([...STORE_COMMANDS, ...HOUSEHOLD_COMMANDS, 'grant_town_resident_wallet']);
  const validVersion = version => Number.isSafeInteger(version) && version >= 1;
  const storePendingKey = expected => `pigcity-store-operation:${expected.user}:${expected.town}`;
  function pendingStore(expected = link) {
    if (!expected) return null;
    const raw = localStorage.getItem(storePendingKey(expected));
    if (!raw) return null;
    const pending = JSON.parse(raw);
    if (!pending || !TOWN_COMMANDS.has(pending.name) || pending.args?.p_town_id !== expected.town || !validShareId(pending.args?.p_operation_id)
        || !validVersion(pending.args?.p_expected_version)) throw Error('A pending town operation needs recovery.');
    return pending;
  }
  function hasPendingStore() {
    try { return !!(link && localStorage.getItem(storePendingKey(link))); } catch (error) { return !!link; }
  }
  function clearPendingStore(expected, pending) {
    const current = pendingStore(expected);
    if (current?.name === pending.name && current.args.p_operation_id === pending.args.p_operation_id) localStorage.removeItem(storePendingKey(expected));
  }
  async function sendTownCheckpoint(expected, text, summary) {
    try { return { data: await scopedRPC(expected, 'save_town', {
      p_town_id: expected.town, p_expected_version: expected.version, p_state: JSON.parse(text),
      p_name: summary.name, p_pig_count: summary.pigs, p_building_count: summary.buildings, p_coins: summary.coins, p_device: desktop ? 'mac' : 'web',
    }) }; } catch (error) { return { error }; }
  }
  function validReceipt(name, args, receipt) {
    return receipt && receipt.town_id === args.p_town_id && receipt.operation_id === args.p_operation_id && validVersion(receipt.result_version) &&
      (receipt.result_version > args.p_expected_version || (receipt.result_version === args.p_expected_version && HOUSEHOLD_COMMANDS.has(name) && receipt.replayed === true));
  }
  function commandBasis(text, name, args) {
    const state = JSON.parse(text);
    const pig = args.p_pig_tracking_id && (state.pigs || []).find(p => p.trackingId === args.p_pig_tracking_id);
    const profile = pig ? state.pigLife?.residents?.[pig.id] : null;
    const wallet = state.pigLife?.wallets?.[args.p_pig_tracking_id];
    const basis = { schema: state.schema, resident: pig?.id, profile, wallet };
    if (name === 'grant_town_resident_wallet' || name === 'pay_town_property_tax' || name === 'restock_town_grocery_product') basis.coins = state.coins;
    if (STORE_COMMANDS.has(name)) {
      const shop = args.p_shop_tracking_id && [...(state.buildings || []), ...(state.city || [])].find(b => b.trackingId === args.p_shop_tracking_id);
      basis.shopType = shop?.type;
      basis.stock = state.storeV1?.shops?.[args.p_shop_tracking_id]?.[args.p_sku];
      basis.bag = state.storeV1?.pigs?.[args.p_pig_tracking_id]?.[args.p_sku];
    }
    if (HOUSEHOLD_COMMANDS.has(name)) {
      const home = state.households;
      if (name === 'complete_town_household_chore') basis.joy = pig?.joy;
      basis.assignment = home?.assignments?.find(row => row.pigTrackingId === args.p_pig_tracking_id);
      basis.upkeep = home?.upkeep?.find(row => row.propertyTrackingId === args.p_property_tracking_id);
      basis.chore = home?.chores?.find(row => row.choreId === args.p_chore_id);
      basis.assessment = home?.taxes?.find(row => row.assessmentId === args.p_assessment_id);
      if (name === 'assign_town_household') {
        const target = (state.buildings || []).find(b => b.trackingId === args.p_property_tracking_id);
        basis.homeId = pig?.homeId;
        basis.occupants = home?.assignments?.filter(row => row.propertyTrackingId === args.p_property_tracking_id);
        basis.target = target && { type: target.type, lvl: target.lvl, lexiHome: target.lexiHome };
      }
    }
    return JSON.stringify(basis);
  }
  async function scopedRPC(expected, name, args) {
    if (!linkIsCurrent(expected) || leaving || args?.p_town_id !== expected.town) throw Error('Your active town changed.');
    const sessionResult = await sb.auth.getSession();
    if (!linkIsCurrent(expected) || leaving) throw Error('Your active town changed.');
    if (sessionResult.error) throw sessionResult.error;
    const session = sessionResult.data?.session;
    if (!session?.access_token || session.user?.id !== expected.user) throw Error('Your Pig City account session changed. Sign in again.');
    const request = sb.rpc(name, args);
    if (typeof request.setHeader === 'function') request.setHeader('Authorization', 'Bearer ' + session.access_token);
    const result = await request;
    if (!linkIsCurrent(expected) || leaving) throw Error('Your active town changed. The transaction will be recovered when you reopen this town.');
    if (result.error) throw result.error;
    return result.data;
  }
  function definitiveRejection(error, recovering) {
    if (typeof error.code !== 'string' || !/^[0-9A-Z]{5}$/.test(error.code)) return false;
    // A dropped connection, shutdown, or transient retry cannot prove that the original operation failed.
    if (/^(08|57|58)/.test(error.code)) return false;
    return !recovering || (error.code === 'P0001' && /^(conflict:|invalid_|insufficient_funds:|sold_out:|empty_inventory:|stock_full:|wallet_conflict:|balance_unavailable:|home_full:)/.test(error.message || ''));
  }
  async function settleTownCommand(name, request, fromConnect = false) {
    await clientReady;
    if (!TOWN_COMMANDS.has(name) || !sb || !linked() || leaving || locked() || !validShareId(request?.p_operation_id)) throw Error('Link your town before making a cloud transaction.');
    if (busy || resolvingConflict || (connecting && !fromConnect)) throw Error('Cloud save is in progress. Try again in a moment.');
    let expected = link;
    if (request.p_town_id && request.p_town_id !== expected.town) throw Error('Your active town changed.');
    busy = true;
    try {
      const execute = async () => {
        if (!linkIsCurrent(expected) || leaving) throw Error('Your active town changed.');
        let pending = pendingStore(expected);
        const recovering = !!pending;
        const sameRequest = !pending || (pending.name === name && (STORE_COMMANDS.has(name)
          ? ['p_sku', 'p_pig_tracking_id', 'p_shop_tracking_id'].every(key => pending.args[key] === request[key])
          : pending.args.p_operation_id === request.p_operation_id));
        if (!pending) {
          // Establish the resident's current accepted profile and tracked shop before
          // purchasing. The same lock prevents the background autosave racing the RPC.
          const text = T.text();
          if (text !== lastSent) {
            const { data, error } = await sendTownCheckpoint(expected, text, T.summary());
            if (!linkIsCurrent(expected) || leaving) throw Error('Your active town changed.');
            if (error) throw error;
            if (!validVersion(data) || data <= expected.version) throw Error('The cloud checkpoint version could not be verified.');
            setLink({ ...expected, version: data }, true);
            expected = link;
            lastSent = text;
            window.PigAccount?.townSaved?.(expected.user, expected.town, JSON.parse(text));
            window.PigCityJourney?.cloudSaved?.({ client: sb, userId: expected.user, townId: expected.town, version: data });
          }
          if (pendingStore(expected)) throw Error('Another tab has a pending transaction. Reopen the action to recover it.');
          pending = { name, args: { ...request, p_town_id: expected.town, p_expected_version: expected.version }, basis: commandBasis(text, name, request) };
          // Persist the exact operation before sending it. Retry with the original
          // version and operation ID even if the response was lost after commit.
          localStorage.setItem(storePendingKey(expected), JSON.stringify(pending));
        }
        let receipt;
        try { receipt = await scopedRPC(expected, pending.name, pending.args); }
        catch (error) {
          // SQLSTATE means the server rejected the transaction. A transport/unknown
          // failure leaves the original request available for idempotent recovery.
          if (linkIsCurrent(expected) && definitiveRejection(error, recovering)) clearPendingStore(expected, pending);
          throw error;
        }
        if (!linkIsCurrent(expected) || leaving) throw Error('Your active town changed. The transaction will be recovered when you reopen this town.');
        if (!validReceipt(pending.name, pending.args, receipt)) throw Error('The transaction receipt could not be verified. Retry the same operation.');
        const changedLocally = () => typeof pending.basis !== 'string' || commandBasis(T.text(), pending.name, pending.args) !== pending.basis;
        let latest = null;
        if (recovering || changedLocally()) {
          // A replay may acknowledge an old transaction after another device has saved or restored newer state.
          const { data, error } = await sb.from('towns').select('state, version').eq('id', expected.town).single();
          if (error) throw error;
          if (!linkIsCurrent(expected) || leaving) throw Error('Your active town changed.');
          latest = data;
          if (!latest || !validVersion(latest.version)) throw Error('The latest cloud version could not be verified.');
          if (latest.version > Math.max(expected.version, receipt.result_version) || (changedLocally() && expected.version <= receipt.result_version)) {
            if (latest.version < receipt.result_version) throw Error('The confirmed transaction needs the latest cloud town. Retry confirmation.');
            await loadLatestCheckpoint(latest, expected);
            clearPendingStore(expected, pending);
            return { receipt, result: null, recovered: true };
          }
        }
        let result = null;
        if (expected.version <= receipt.result_version) {
          try { result = T.applyStoreReceipt(pending.name, receipt, pending.args); }
          catch (error) {
            if (error.code !== 'refresh_required' && !/^refresh_required\b/.test(error.message || '')) throw error;
            if (!latest) {
              const { data, error: fetchError } = await sb.from('towns').select('state, version').eq('id', expected.town).single();
              if (fetchError) throw fetchError;
              latest = data;
            }
            if (!latest || !validVersion(latest.version) || latest.version < receipt.result_version) throw Error('The confirmed transaction needs the latest cloud town. Retry confirmation.');
            await loadLatestCheckpoint(latest, expected);
            clearPendingStore(expected, pending);
            return { receipt, result: null, recovered: true };
          }
          setLink({ ...expected, version: receipt.result_version }, true);
          lastSent = null; // Local observations and the wallet mirror can be saved on the next checkpoint.
        }
        clearPendingStore(expected, pending);
        savedAt = Date.now(); status = ''; clearRetry(); render();
        return { receipt, result, recovered: recovering && (!sameRequest || result === null) };
      };
      // One browser profile can have multiple tabs. Keep its single pending-operation slot exclusive.
      if (navigator.locks?.request) return await navigator.locks.request(storePendingKey(expected), { ifAvailable: true }, lock => {
        if (!lock) throw Error('Another tab is updating this town. Try again in a moment.');
        return execute();
      });
      return await execute();
    } finally { busy = false; }
  }
  // Local imports, recovery and resets must never autosave over a linked cloud town.
  const verifiedResults = new WeakMap();
  window.pigCloud = {
    detach() {
      setLink(null, true);
      leaving = true;
      if (interruptedLoad) { try { finishTransition(); } catch (error) {} }
      clearRetry();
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
      if (busy || connecting || resolvingConflict || hasPendingStore() || locked()) throw Error('Cloud save or a pending transaction is in progress.');
      const expected = link;
      if (args?.p_town_id !== expected.town || args.p_expected_version !== expected.version) throw Error('Your active town changed.');
      busy = true;
      try {
        const receipt = await scopedRPC(expected, name, args);
        if (!validReceipt(name, args, receipt)) throw Error('The transaction receipt could not be verified.');
        verifiedResults.set(receipt, { expected, resultVersion: receipt.result_version });
        return receipt;
      } finally { busy = false; }
    },
    acceptRPCResult(receipt) {
      const verified = receipt && verifiedResults.get(receipt);
      const expected = verified?.expected;
      if (!expected || !linkIsCurrent(expected) || leaving || receipt.result_version !== verified.resultVersion || receipt.town_id !== expected.town) return false;
      verifiedResults.delete(receipt);
      setLink({ ...expected, version: receipt.result_version }, true);
      lastSent = null;
      savedAt = Date.now();
      status = 'saved';
      render();
      return true;
    },
    townCommand: (name, args) => settleTownCommand(name, args),
    storeCommand: (name, args) => settleTownCommand(name, args),
    hasPendingCommand: hasPendingStore,
    pendingCommand: () => linked() && !leaving ? pendingStore() : null,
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
    const scopeVersion = assistantScopeVersion;
    if (includeTown) {
      if (!linked() || leaving) throw new Error('Sign in and link a cloud town before including town details.');
      body.townId = link.town;
    }
    const result = await invokeAssistant(body, includeTown ? scopeVersion : undefined);
    if (includeTown && scopeVersion !== assistantScopeVersion) throw Error('Your cloud town changed. Ask again for your current town.');
    return result;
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
      interruptedLoad ? 'A cloud town load was interrupted. Reopen the cloud town to continue syncing.' :
      status === 'saving' ? 'Saving to the cloud…' :
      linked() && hasPendingStore() ? 'A town transaction is awaiting confirmation. Reopen the action or reconnect to retry.' :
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
    const owner = user.id, scopeVersion = assistantScopeVersion;
    try {
      if (!(await T.askYes(`Signed in as ${user.email}. Your town saves to the cloud every 30 seconds. Sign out?`, 'Sign out')) || !scopeIsCurrent(owner, scopeVersion)) return;
      await push();
      if (scopeIsCurrent(owner, scopeVersion)) await T.tracking?.sync();
      if (!scopeIsCurrent(owner, scopeVersion)) return;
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
    if (busy || connecting || resolvingConflict) {
      if (!deferredConnect) deferredConnect = setTimeout(() => { deferredConnect = null; connect(); }, 500);
      return;
    }
    connecting = true;
    const owner = user.id, scopeVersion = assistantScopeVersion;
    try {
      const { data: towns, error } = await sb.from('towns').select('id, name, version, updated_at, pig_count, building_count').order('updated_at', { ascending: false });
      if (error) throw error;
      if (!scopeIsCurrent(owner, scopeVersion)) return;
      const mine = !interruptedLoad && link && link.user === user.id && towns.find(t => t.id === link.town);
      if (mine) {
        const recoveringStore = hasPendingStore();
        if (recoveringStore) {
          const pending = pendingStore();
          if (!pending) throw Error('The pending transaction could not be read.');
          await settleTownCommand(pending.name, pending.args, true);
        }
        if (!linked() || !scopeIsCurrent(owner, scopeVersion)) return;
        if (mine.version > link.version) await conflict(mine);
        else if (mine.version < link.version && !recoveringStore) throw Error('The latest cloud town version could not be verified.');
        else { clearRetry(); status = ''; render(); if (T.tracking) T.tracking.sync(); }
        return;
      }
      if (towns.length) {
        const t = interruptedLoad && link?.user === owner ? towns.find(town => town.id === link.town) || towns[0] : towns[0];
        const reason = interruptedLoad ? 'A cloud town load was interrupted. ' : '';
        const play = await T.askYes(`${reason}You have a town in the cloud: ${t.name}, with ${t.pig_count} pigs and ${t.building_count} buildings, saved ${ago(t.updated_at)}. Play it here? Cancel keeps this browser's town and saves it to the cloud as a new town.`, 'Play cloud town');
        if (!scopeIsCurrent(owner, scopeVersion)) return;
        if (play) return await pull(t.id);
      }
      if (link && link.user !== owner) {
        // A linked town on this device may belong to someone who previously signed in.
        const copy = await T.askYes('This device has a town linked to a different account. Save a separate copy under your current account?', 'Save a copy');
        if (!copy || !scopeIsCurrent(owner, scopeVersion)) return;
      }
      await create();
    } catch (e) { if (user?.id === owner && !leaving) fail(e, connect); }
    finally { connecting = false; }
  }
  async function create() {
    if (locked()) return;
    const owner = user.id, scopeVersion = assistantScopeVersion, text = T.text(), state = JSON.parse(text), s = T.summary();
    const { data, error } = await sb.from('towns').insert({ player_id: owner, name: s.name, state, pig_count: s.pigs, building_count: s.buildings, coins: s.coins, device: desktop ? 'mac' : 'web' }).select('id, version').single();
    if (error) {
      if (/town_limit/.test(error.message)) return T.tellBox('You already have 10 towns in the cloud, the most you can keep.');
      throw error;
    }
    if (!scopeIsCurrent(owner, scopeVersion)) return;
    if (!data?.id || !validVersion(data.version)) throw Error('The new cloud town could not be verified.');
    setLink({ user: owner, town: data.id, version: data.version }, true);
    if (interruptedLoad) finishTransition();
    window.PigAccount?.townSaved?.(owner, data.id, state);
    window.PigCityJourney?.cloudSaved?.({ client: sb, userId: owner, townId: data.id, version: data.version }); // city progression record
    lastSent = text; savedAt = Date.now(); status = ''; clearRetry(); render();
    if (T.tracking) T.tracking.sync();
    T.toast('☁️ Your town is saved in the cloud!');
  }
  async function pull(id) {
    const owner = user.id, scopeVersion = assistantScopeVersion;
    const { data, error } = await sb.from('towns').select('state, version').eq('id', id).single();
    if (error) throw error;
    if (!scopeIsCurrent(owner, scopeVersion)) return;
    if (!data || !validVersion(data.version) || (linked() && link.town === id && data.version < link.version)) throw Error('The cloud town version could not be verified.');
    if (!T.valid(data.state)) return T.tellBox("That cloud town couldn't be loaded.");
    if (T.tooNew && T.tooNew(data.state)) return T.tellBox('That cloud town was saved by a newer version of Pig City. Update the game to play it. The town on this device was not changed.');
    if (T.tracking) await T.tracking.prepareCloudState(data.state, id);
    if (!scopeIsCurrent(owner, scopeVersion)) return;
    loadCloudCheckpoint(data.state, { user: owner, town: id, version: data.version }, { reason: 'before-cloud' });
  }
  async function loadLatestCheckpoint(data, expected) {
    if (!linkIsCurrent(expected) || leaving) throw Error('Your active town changed.');
    if (!T.valid(data.state) || T.tooNew?.(data.state)) throw Error('The latest cloud town cannot be loaded by this version of Pig City.');
    T.archive();
    if (T.tracking) await T.tracking.prepareCloudState(data.state, expected.town);
    if (!linkIsCurrent(expected) || leaving) throw Error('Your active town changed.');
    loadCloudCheckpoint(data.state, { ...expected, version: data.version }, { reason: 'before-cloud', alreadyArchived: true });
  }
  function loadCloudCheckpoint(state, nextLink, options) {
    const previousLink = link;
    const wasInterrupted = interruptedLoad;
    try { localStorage.setItem(TRANSITION_KEY, '1'); interruptedLoad = true; }
    catch (error) { throw Error('The cloud town replacement could not be recorded on this device.'); }
    leaving = true;
    try { setLink(nextLink, true); }
    catch (error) {
      leaving = false;
      if (!wasInterrupted) { try { finishTransition(); } catch (storageError) {} }
      throw error;
    }
    let loaded = false;
    try { loaded = T.use(JSON.stringify(state), { ...options, preserveCloud: true }); } catch (error) { /* Restore the prior link if replacement failed. */ }
    if (!loaded) {
      setLink(previousLink, true);
      if (!wasInterrupted) finishTransition();
      leaving = false;
      throw Error('The cloud town could not be saved on this device. Your current town was kept.');
    }
    try { finishTransition(); } catch (error) { /* The next page will require an explicit cloud load if this marker remains. */ }
  }
  async function openCloudHistory() {
    if (!linked() || locked() || leaving) return;
    if (hasPendingStore()) return T.toast('Confirm the pending town transaction before restoring a checkpoint.');
    if (busy || connecting || resolvingConflict) return T.toast('Cloud save is in progress. Try again in a moment.');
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
      if (!linkIsCurrent(expected) || leaving) return;
      const text = JSON.stringify(data.state);
      T.prepareRestore(text);
      const summary = T.describe(text);
      if (!(await T.askYes(`Restore ${summary.name} from cloud version ${chosen.version} with ${summary.pigs} residents and ${summary.buildings} buildings? The current device and cloud checkpoints will both be kept.`, 'Restore cloud version'))) return;
      if (!linkIsCurrent(expected) || leaving) return;
      T.archive();
      let newVersion;
      try { newVersion = await scopedRPC(expected, 'restore_town', {
        p_town_id: expected.town, p_version: chosen.version, p_expected_version: expected.version,
      }); } catch (error) {
        if (/^conflict/.test(error.message)) throw Error('Another device saved this town. Reopen the latest cloud town before restoring.');
        throw error;
      }
      restoredInCloud = true;
      if (!validVersion(newVersion) || newVersion <= expected.version) throw Error('The restored cloud version could not be verified.');
      if (!linkIsCurrent(expected) || leaving) return;
      // Restore can reconcile authoritative projections; the original historical state is only the preview.
      const { data: actual, error: actualError } = await sb.from('towns').select('state, version').eq('id', expected.town).single();
      if (actualError) throw actualError;
      if (!linkIsCurrent(expected) || leaving) return;
      if (!actual || !validVersion(actual.version) || actual.version < newVersion || !T.valid(actual.state) || T.tooNew?.(actual.state)) throw Error('The accepted cloud restore could not be verified.');
      if (T.tracking) await T.tracking.prepareCloudState(actual.state, expected.town);
      if (!linkIsCurrent(expected) || leaving) return;
      loadCloudCheckpoint(actual.state, { ...expected, version: actual.version }, { alreadyArchived: true });
    } catch (e) {
      if (user?.id !== expected.user || (!linkIsCurrent(expected) && !leaving)) return;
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
    if (!expected || !linkIsCurrent(expected) || leaving || resolvingConflict) return;
    resolvingConflict = true;
    try {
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
      if (!validVersion(cloud.version) || cloud.version < expected.version) throw Error('The latest cloud town version could not be verified.');
      setLink(Object.assign({}, link, { version: cloud.version }), true);
      await push(true, true);
    } finally { resolvingConflict = false; }
  }
  async function push(force, fromConflict = false) {
    if (sharedId) return;
    if (!linked() || busy || leaving || locked() || hasPendingStore() || (!fromConflict && (connecting || resolvingConflict))) return;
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
      if (!validVersion(data) || data <= expected.version) throw Error('The cloud checkpoint version could not be verified.');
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
    if (interruptedLoad) return T.tellBox('Reopen the cloud town before sharing this city.');
    if (link && link.user !== user.id) return T.tellBox('Open a town linked to your current account before sharing this city.');
    const owner = user.id, scopeVersion = assistantScopeVersion;
    try {
      const state = JSON.parse(T.text());
      if (!T.valid(state)) throw Error('Your city could not be validated for sharing.');
      const preview = T.summary();
      if (!(await T.askYes('Publish a view-only snapshot of ' + preview.name + ' (' + preview.buildings + ' home buildings, ' + preview.pigs + ' residents)? Anyone with the link can view this copy. Your private mailbox, postal accounts, wallet operation history and grocery inventory are omitted.', 'Create link')) || !scopeIsCurrent(owner, scopeVersion)) return;
      // Immutable snapshot; no personal account identifiers, auth data, or gameplay tracking sent.
      delete state.tracking;
      // The owner checkpoint can contain private letters and delivery details. Publish only a copy
      // with the postal state removed; the playable town and its history are unchanged.
      delete state.postV1;
      delete state.storeV1;
      if (state.pigLife && typeof state.pigLife === 'object') delete state.pigLife.wallets;
      for (const pig of state.pigs) delete pig.mailRun;
      for (const list of [state.buildings, state.city, state.park?.rides]) {
        if (!Array.isArray(list)) continue;
        for (const building of list) delete building.post;
      }
      const {data, error} = await sb.from('city_shares').insert({owner_id:owner,name:preview.name,state}).select('id').single();
      if (error) throw error;
      if (!scopeIsCurrent(owner, scopeVersion)) return;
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
      const changed = was !== (user && user.id);
      if (changed) {
        // Invalidate object-identity checks for requests in flight, including sign-out/sign-in to the same owner.
        if (link) link = { ...link };
        if (deferredConnect) clearTimeout(deferredConnect);
        deferredConnect = null;
        clearRetry(); status = ''; savedAt = 0; lastSent = null;
        window.PigCityJourney?.cloudDisconnected?.(); assistantScopeChanged('pigcity-auth-change');
      }
      render();
      // Load (or offer to create) the player's Main Pig. Deferred: supabase-js asks that its own calls wait until this callback returns.
      if (window.PigAccount && !sharedId && changed) {
        const activeUser = user, version = assistantScopeVersion;
        setTimeout(() => { if (assistantScopeVersion === version) window.PigAccount.session(activeUser, sb, () => linked() ? link.town : null); }, 0);
      }
      // supabase-js asks that its own calls wait until this callback returns
      if (user && changed && !sharedId) setTimeout(connect, 0);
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
