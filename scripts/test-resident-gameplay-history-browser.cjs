const { app, BrowserWindow, session } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pig-city-resident-history-'));
const root = path.join(__dirname, '..');
app.setPath('userData', profile);
app.on('window-all-closed', () => {});
app.on('quit', () => fs.rmSync(profile, { recursive: true, force: true }));

async function poll(run, statement) {
  for (let attempt = 0; attempt < 150; attempt++) {
    const value = await run(statement);
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw Error(`Timed out waiting for ${statement}`);
}

async function activity(run, id) {
  await run(`__pc.selectPig(__pc.G.pigs.find(pig => pig.trackingId === ${JSON.stringify(id)}).id);
    document.getElementById('pigActivity').click()`);
  await poll(run, `document.getElementById('pigActivityDialog').open && !document.getElementById('pigActivitySummary').hidden`);
  const result = await run(`({
    names: Array.from(document.querySelectorAll('#pigActivityList li strong'), node => node.textContent),
    summary: document.getElementById('pigActivitySummary').textContent,
    status: document.getElementById('pigActivityStatus').textContent
  })`);
  await run(`document.getElementById('pigActivityDialog').close()`);
  return result;
}

function cloudFixture(checkpoint, rows, owner, cloudTown, trackingTown) {
  // Serve a mock Supabase SDK only. The game still runs its real sign-in,
  // checkpoint selection, reload, recorder, and Lifetime Activity logic.
  return `(() => {
    const owner = ${JSON.stringify(owner)}, cloudTown = ${JSON.stringify(cloudTown)};
    const checkpoint = ${JSON.stringify(checkpoint)}, rows = ${JSON.stringify(rows)};
    const trackingTown = ${JSON.stringify(trackingTown)};
    let onAuth;
    const client = {
      auth: {
        onAuthStateChange(callback) {
          onAuth = callback;
          queueMicrotask(() => callback('INITIAL_SESSION', { user: { id: owner, email: 'resident-test@example.test' } }));
        },
        signOut: async () => { onAuth('SIGNED_OUT', null); return { error: null }; }
      },
      from(table) {
        const filters = {};
        return {
          select() { return this; },
          eq(key, value) { filters[key] = value; return this; },
          neq() { return this; },
          maybeSingle: async () => ({ data: null, error: null }),
          single: async () => {
            if (table !== 'towns' || filters.id !== cloudTown) throw Error('Wrong checkpoint scope');
            return { data: { state: checkpoint, version: 8 }, error: null };
          },
          order() {
            if (table !== 'towns') return this;
            return Promise.resolve({ data: [{ id: cloudTown, name: 'Resident History', version: 8,
              updated_at: new Date().toISOString(), pig_count: checkpoint.pigs.length }], error: null });
          },
          async range(first, last) {
            if (table !== 'gameplay_pig_activity' || filters.player_id !== owner || filters.town_id !== trackingTown || !filters.pig_id) {
              throw Error('Wrong activity scope: ' + JSON.stringify(filters));
            }
            return { data: rows.filter(row => row.pig_id === filters.pig_id).slice(first, last + 1), error: null };
          }
        };
      },
      async rpc(name, args) {
        if (name === 'ingest_gameplay') return { data: { accepted: args.p_events.map(event => event.id) }, error: null };
        if (name === 'save_town') return { data: 8, error: null };
        throw Error('Unexpected RPC: ' + name);
      }
    };
    window.supabase = { createClient: () => client };
  })();`;
}

function serve(vendor) {
  return http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://127.0.0.1');
    if (/^\/assets\/vendor\/supabase-[\d.]+\.js$/.test(pathname)) {
      res.setHeader('Content-Type', 'text/javascript');
      return res.end(vendor);
    }
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
      res.statusCode = 404;
      return res.end();
    }
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.m4a': 'audio/mp4' };
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
}

app.whenReady().then(async () => {
  let code = 0;
  let server;
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, reply) => reply({ cancel: true }));
    const window = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
    await window.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    const run = js => window.webContents.executeJavaScript(js);
    const result = await run(`(async () => {
      const game = __pc;
      const town = game.G;
      const requireCondition = (condition, message) => { if (!condition) throw Error(message); };
      const police = { type: 'police', x: 5, y: 10 };
      const fire = { type: 'fire', x: 17, y: 10 };
      const building = town.buildings[0];
      Object.assign(building, { x: 28, y: 10 });
      town.buildings.splice(0, town.buildings.length, building, police, fire);
      const [officer, firefighter, buyer, shopper] = town.pigs.filter(pig => !pig.emma);
      requireCondition(game.hire(officer, police, true), 'Police station hire failed');
      requireCondition(game.hire(firefighter, fire, true), 'Fire station hire failed');
      game.setView('home');
      Object.assign(town, { hay: 10000, water: 10000, veg: 10000, babiesOff: true, clock: 20 });

      // The first available target is beside the road. A fixed roll selects the first scenario for each service.
      const random = Math.random;
      Math.random = () => .19;
      try { game.tick(1 / 30, 1800); }
      finally { Math.random = random; }

      const gallery = { type: 'artgallery', x: 25, y: 5 };
      town.buildings.push(gallery);
      const account = game.artAt(gallery);
      const listing = title => {
        const work = PigArts.create(town.arts, officer, 2, 1, account.id, title);
        PigArts.list(work, account.id, account, 12);
        return work;
      };
      const wallet = game.artWallet(buyer.id);
      wallet.balance = 0;
      requireCondition(!game.artBuy(gallery, listing('Too expensive'), buyer.id), 'Purchase succeeded without funds');
      wallet.balance = 100;
      requireCondition(game.artBuy(gallery, listing('Gallery artwork'), buyer.id), 'Gallery purchase failed');
      requireCondition(game.artBuy(gallery, listing('Auction artwork'), buyer.id, 19), 'Auction purchase failed');
      requireCondition(game.artBuy(gallery, listing('Town artwork'), 'player'), 'Town purchase failed');
      requireCondition(wallet.balance === 69, 'Personal wallet reflects the wrong charge');

      town.buildings.push({ type: 'bank', x: 20, y: 3 });
      Object.assign(town.bank.acc[shopper.id] ||= {}, { chk: 50, sav: 123.45, loan: null, score: 650, late: 0, inc: 5, wage: 0 });
      town.clock = 239.95;
      Math.random = () => .19;
      try { game.tick(1 / 30, 4); }
      finally { Math.random = random; }
      const bankSpend = town.bank.led.find(row => row[1] === shopper.id && row[2] === 'Treated themselves');
      requireCondition(bankSpend, 'Bank did not make a discretionary purchase');
      game.save();
      const events = (await pigTown.tracking.exportData()).events;
      return {
        officer: officer.trackingId, firefighter: firefighter.trackingId, building: building.trackingId,
        gallery: gallery.trackingId, buyer: buyer.trackingId, shopper: shopper.trackingId, bankSpend: -bankSpend[3],
        recorded: events.filter(event => ['emergency_response', 'resident_purchase'].includes(event.kind))
      };
    })()`);
    const responses = result.recorded.filter(event => event.kind === 'emergency_response');
    assert.equal(responses.length, 2, JSON.stringify(result.recorded));
    assert.equal(new Set(responses.map(event => event.id)).size, 2);
    for (const [service, scenario, pig, reward] of [
      ['police', 'carrot_theft', result.officer, 6],
      ['fire', 'building_fire', result.firefighter, 10]
    ]) {
      const response = responses.find(event => event.data.service === service);
      assert.equal(response.entity_id, pig);
      assert.equal(response.data.scenario, scenario);
      assert.equal(response.data.outcome, 'resolved');
      assert.equal(response.data.map, 'home');
      assert.equal(response.data.building_id, result.building);
      assert.equal(response.data.reward_coins, reward);
    }
    const purchases = result.recorded.filter(event => event.kind === 'resident_purchase');
    const artPurchases = purchases.filter(event => event.data.source === 'art_gallery');
    assert.equal(artPurchases.length, 2);
    for (const [title, amount] of [['Gallery artwork', 12], ['Auction artwork', 19]]) {
      const purchase = artPurchases.find(event => event.data.item === title);
      assert.equal(purchase.entity_id, result.buyer);
      assert.equal(purchase.data.quantity, 1);
      assert.equal(purchase.data.amount, amount);
      assert.equal(purchase.data.building_id, result.gallery);
    }
    const bankPurchase = purchases.find(event => event.entity_id === result.shopper && event.data.source === 'discretionary');
    assert.equal(bankPurchase.data.amount, result.bankSpend);
    assert.equal(bankPurchase.data.item, null);
    assert.equal(bankPurchase.data.quantity, null);
    assert.equal(bankPurchase.data.building_id, undefined);

    const loaded = new Promise(resolve => window.webContents.once('did-finish-load', resolve));
    window.reload();
    await loaded;
    const restored = await run(`pigTown.tracking.exportData().then(data => data.events.filter(event => ['emergency_response', 'resident_purchase'].includes(event.kind)))`);
    assert.deepEqual(restored, result.recorded);
    const policePanel = await activity(run, result.officer);
    const firePanel = await activity(run, result.firefighter);
    const shopPanel = await activity(run, result.buyer);
    assert.deepEqual(policePanel.names, ['Carrot theft']);
    assert.deepEqual(firePanel.names, ['Building fire']);
    assert.equal(shopPanel.names.length, 2);
    assert.match(shopPanel.summary, /31 coins/);
    assert.match(firePanel.status, /saved on this device/);

    const owner = 'a0000000-0000-4000-8000-000000000001';
    const cloudTown = 'a0000000-0000-4000-8000-000000000002';
    const synced = await run(`(async () => {
      const tracker = pigTown.tracking, uploaded = new Set();
      const owner = ${JSON.stringify(owner)};
      const client = {
        async rpc(name, args) {
          if (name !== 'ingest_gameplay' || args.p_player_id !== owner || args.p_town_id !== __pc.G.tracking.town_id) throw Error('Invalid upload scope');
          for (const event of args.p_events) uploaded.add(event.id);
          return { data: { accepted: args.p_events.map(event => event.id) } };
        }
      };
      tracker.connect(() => ({ userId: owner, canSync: true, client }));
      await tracker.sync();
      tracker.connect(null);
      const rows = [];
      for (const pig of __pc.G.pigs) rows.push(...(await tracker.pigActivity(pig.trackingId)).rows);
      return { state: JSON.parse(pigTown.text()), rows: rows.filter(row => uploaded.has(row.event_id)) };
    })()`);
    assert.deepEqual(new Set(synced.rows.map(row => row.event_id)), new Set(result.recorded.map(event => event.id)));

    server = serve(cloudFixture(synced.state, synced.rows, owner, cloudTown, synced.state.tracking.town_id));
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    const cleanProfile = session.fromPartition('resident-history-clean-device');
    cleanProfile.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (request, reply) => reply({ cancel: !request.url.startsWith(origin + '/') }));
    const cleanWindow = new BrowserWindow({ show: false, webPreferences: { session: cleanProfile, backgroundThrottling: false } });
    const runClean = js => cleanWindow.webContents.executeJavaScript(js);
    await cleanWindow.loadURL(origin + '/?debug=1&paused=1');
    await poll(runClean, `!document.getElementById('askBox').hidden && document.getElementById('askYes').textContent === 'Play cloud town'`);
    const cloudLoaded = new Promise(resolve => cleanWindow.webContents.once('did-finish-load', resolve));
    await runClean(`document.getElementById('askYes').click()`);
    await cloudLoaded;
    await poll(runClean, `pigTown.assistantAccess().cloudTownLinked`);
    const before = await runClean(`(async () => {
      const data = await pigTown.tracking.exportData();
      return { town: data.town_id, hasActivity: data.events.some(event => ['emergency_response', 'resident_purchase'].includes(event.kind)) };
    })()`);
    assert.deepEqual(before, { town: synced.state.tracking.town_id, hasActivity: false });
    for (const [pig, local] of [[result.officer, policePanel], [result.firefighter, firePanel], [result.buyer, shopPanel]]) {
      const remote = await activity(runClean, pig);
      assert.deepEqual(remote.names, local.names);
      assert.equal(remote.summary, local.summary);
      assert.match(remote.status, /device and cloud records/);
    }
    await runClean(`document.getElementById('pigActivity').click()`);
    await poll(runClean, `document.getElementById('pigActivityList').children.length === 2`);
    await runClean(`window.supabase.createClient().auth.signOut()`);
    assert.equal(await runClean(`document.getElementById('pigActivityDialog').open`), false);
    assert.deepEqual((await activity(runClean, result.buyer)).names, []);
    console.log('Resident gameplay history restored to profiles locally and in a fresh profile through the authenticated mock cloud. Sign-out cleared cloud-only history from the profile.');
    cleanWindow.destroy();
    window.destroy();
  } catch (error) {
    console.error(error);
    code = 1;
  } finally {
    server?.close();
    app.exit(code);
  }
});
