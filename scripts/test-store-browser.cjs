'use strict';
// Exercise the real product module and saved Pig Life bag in an isolated Electron town.
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pigcity-store-'));
app.setPath('userData', profile);
app.on('quit', () => fs.rmSync(profile, { recursive: true, force: true }));

app.whenReady().then(async () => {
  let win;
  let code = 0;
  try {
    session.defaultSession.webRequest.onBeforeRequest(
      { urls: ['http://*/*', 'https://*/*'] },
      (_, done) => done({ cancel: true }),
    );
    win = new BrowserWindow({
      show: false,
      width: 1280,
      height: 900,
      webPreferences: { backgroundThrottling: false },
    });
    const wc = win.webContents;
    const errors = [];
    wc.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed|ReferenceError|TypeError/.test(event.message)) {
        errors.push(event.message);
      }
    });
    await win.loadFile(path.join(__dirname, '../index.html'), {
      query: { debug: '1', paused: '1' },
    });
    const run = js => wc.executeJavaScript(js);

    const before = await run(`(() => {
      const G = __pc.G;
      __pc.pause();
      document.getElementById('tutorial').hidden = true;
      const pig = G.pigs[0];
      if (!pig.trackingId) pig.trackingId = crypto.randomUUID();
      const placeShop = (type, map, trackingId) => {
        const size = __pc.sz(type), roads = G.roads[map], paths = G.paths[map];
        for (let y = 2; y < 10; y++) for (let x = 2; x < 30; x++) {
          let clear = true;
          for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) {
            const tile = (x+i) + ',' + (y+j);
            if (__pc.at(map,x+i,y+j) || roads.includes(tile) || paths.includes(tile)) clear = false;
          }
          if (!clear) continue;
          const shop = { trackingId, type, x, y, t: 0, ...(map === 'city' ? {map} : {}) };
          (map === 'city' ? G.city : G.buildings).push(shop);
          return shop;
        }
        throw Error('No free plot for ' + type);
      };
      const shops = {
        berry_bun: placeShop('mochibakery','city','40000000-0000-4000-8000-000000000011'),
        hay_latte: placeShop('cafe','home','40000000-0000-4000-8000-000000000012'),
        ramen_bowl: placeShop('tokiramen','city','40000000-0000-4000-8000-000000000013'),
        veggie_basket: placeShop('misomarket','city','40000000-0000-4000-8000-000000000014'),
        flower_bouquet: placeShop('store','home','40000000-0000-4000-8000-000000000015'),
      };
      G.storeV1 = { version: 1, shops: {}, pigs: {}, moves: [] };
      const resident = PigLife.profile(G,pig.id);
      Object.assign(resident,{coins:100, meals:50, joy:70});
      Object.assign(PigLife.wallet(G,pig),{balance:100,openingBalance:100,operations:[]});
      const purchases = [];
      for (const [sku, shop] of Object.entries(shops)) {
        const sale = PigStoreInventory.buy(G, pig, shop, sku, crypto.randomUUID());
        if (!sale) throw Error('Could not buy ' + sku);
        purchases.push({ sku, amount: sale.amount, stock: PigStoreInventory.shopStock(G, shop)[sku], bag: PigStoreInventory.pigBag(G, pig)[sku] });
      }
      __pc.save();
      return { purchases, coinBalance: resident.coins, walletBalance:PigLife.wallet(G,pig).balance };
    })()`);

    assert.equal(before.purchases.length, 5);
    assert.equal(before.coinBalance, 100 - 4 - 5 - 7 - 6 - 8);
    assert.equal(before.walletBalance,before.coinBalance);
    const initial = { berry_bun: 6, hay_latte: 8, ramen_bowl: 5, veggie_basket: 8, flower_bouquet: 5 };
    for (const purchase of before.purchases) {
      assert.equal(purchase.stock, initial[purchase.sku] - 1);
      assert.equal(purchase.bag, 1);
    }

    const loaded = new Promise(resolve => wc.once('did-finish-load', resolve));
    win.reload();
    await loaded;

    const reopened = await run(`(() => {
      const G = __pc.G;
      __pc.pause();
      const pig = G.pigs[0];
      const bag = G.storeV1?.pigs?.[pig.trackingId] || {};
      const shopCount = Object.values(G.storeV1?.shops || {}).reduce((n, stock) => n + Object.keys(stock).length, 0);
      return { bag, shopCount, moves: G.storeV1?.moves?.length || 0 };
    })()`);
    assert.equal(reopened.shopCount, 5);
    assert.equal(reopened.moves, 5);
    assert.deepEqual(Object.keys(reopened.bag).sort(), ['berry_bun', 'flower_bouquet', 'hay_latte', 'ramen_bowl', 'veggie_basket'].sort());
    assert.deepEqual(errors, []);
    console.log('PASS store Electron: all five products, shop stock, personal bags, save and reopen');
  } catch (error) {
    console.error(error);
    code = 1;
  } finally {
    if (win) win.destroy();
    app.exit(code);
  }
});

function PigStoreInventoryCatalogCount(sku) {
  return { berry_bun: 6, hay_latte: 8, ramen_bowl: 5, veggie_basket: 8, flower_bouquet: 5 }[sku];
}
