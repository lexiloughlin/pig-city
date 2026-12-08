const { app, BrowserWindow, session } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pig-city-resident-history-')));
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
  let code = 0;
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
      town.buildings.push(police, fire);
      const [officer, firefighter, buyer, shopper] = town.pigs;
      game.hire(officer, police, true);
      game.hire(firefighter, fire, true);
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
    assert.equal(responses.length, 2);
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
    console.log('Resident gameplay history retained police and fire outcomes, personal gallery and auction receipts, and discretionary spending across reload.');
    window.destroy();
  } catch (error) {
    console.error(error);
    code = 1;
  } finally {
    app.exit(code);
  }
});
