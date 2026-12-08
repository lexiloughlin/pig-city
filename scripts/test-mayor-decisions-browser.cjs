const { app, BrowserWindow, session } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pigcity-mayor-')));
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
  let exitCode = 0;
  const errors = [];
  let window;
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] },
      (_, done) => done({ cancel: true }));
    window = new BrowserWindow({ show: false, width: 1380, height: 1040, webPreferences: { backgroundThrottling: false } });
    window.webContents.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed/.test(event.message)) errors.push(event.message);
    });
    const run = script => window.webContents.executeJavaScript(script);
    await window.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    const result = await run(`(() => {
      const game = __pc;
      const town = game.G;
      const check = (condition, message) => { if (!condition) throw Error(message); };
      game.pause();
      check(town.mayorV1 === undefined, 'A legacy town should start without mayor history');
      town.coins = 180;
      town.hay = 0;
      const house = town.buildings.find(b => b.type === 'hutch');
      check(house && (house.lvl || 1) === 1, 'Test needs a starter cottage');
      document.querySelector('#mayorTab').click();
      check(town.mayorV1 === undefined, 'Opening Mayor should not change the checkpoint');
      const beforeBeds = document.querySelector('#mayorKpis .kpi:nth-child(2) .kv').textContent;
      const approve = document.querySelector('#mayorHomes button');
      check(approve && !approve.disabled, 'Valid housing quote was not available');
      approve.click();
      check(house.lvl === 2, 'The home upgrade did not reach the simulation');
      check(town.coins === 180 - town.mayorV1.decisions[0].amount, 'The game did not charge the quoted upgrade price');
      const afterBeds = document.querySelector('#mayorKpis .kpi:nth-child(2) .kv').textContent;
      check(Number(afterBeds.split('/')[1]) === Number(beforeBeds.split('/')[1]) + 2, 'Housing capacity did not increase');
      approve.click();
      check(house.lvl === 2, 'A detached upgrade button repeated an approved action');
      const stockBefore = town.coins;
      check(document.querySelector('#mayorSupplies li').textContent.includes('Low'), 'Low hay stock was not flagged');
      document.querySelector('#mayorSupplies button').click();
      check(town.hay === 5 && town.coins === stockBefore - 10, 'The supply purchase did not update the actual stock and wallet');
      const tax = document.querySelector('#mayorTaxRate');
      tax.value = '15';
      tax.dispatchEvent(new Event('change', { bubbles: true }));
      check(town.mayorV1.rate === 15, 'Tax choice did not reach the town');
      const cafe = { type: 'cafe', lvl: 1, x: 1, y: 1 };
      const coinsBefore = town.coins;
      const random = Math.random;
      try {
        Math.random = () => 0.05;
        check(!game.payShop('home', cafe, 1, 1), 'High-price visitor should walk away');
        check(town.coins === coinsBefore && !cafe.rev, 'Declined sale changed balances');
        Math.random = () => 0.8;
        check(game.payShop('home', cafe, 1, 1), 'Visitor purchase did not complete');
        check(Math.abs(town.coins - coinsBefore - 1.15) < 1e-8 && cafe.rev === 1, 'Tax should reach town wallet and preserve base shop revenue');
      } finally {
        Math.random = random;
      }
      check(town.mayorV1.taxCents === 15 && town.mayorV1.declined === 1, 'Visitor results were not recorded');
      const next = PigMayorDecisions.summary(town, town.mayorV1.day + 1);
      check(next.previousTaxCents === 15 && next.taxCents === 0 && next.sales === 0, 'Tax receipts did not roll over by simulation day');
      check(town.mayorV1.decisions.length === 3, 'Mayor history had the wrong number of entries');
      game.save();
      return { x: house.x, y: house.y, coins: town.coins };
    })()`);
    const reloaded = new Promise(resolve => window.webContents.once('did-finish-load', resolve));
    window.reload();
    await reloaded;
    const saved = await run(`(() => {
      const g = __pc.G;
      __pc.pause();
      __pc.setView('mayor');
      const home = g.buildings.find(b => b.type === 'hutch' && b.x === ${result.x} && b.y === ${result.y});
      return { level: home?.lvl, coins: g.coins, hay: g.hay, rate: g.mayorV1.rate,
        decisions: g.mayorV1.decisions.length, receipts: document.getElementById('mayorTaxReceipts').textContent };
    })()`);
    assert.equal(saved.level, 2);
    assert.equal(saved.coins, result.coins);
    assert.equal(saved.hay, 5);
    assert.equal(saved.rate, 15);
    assert.equal(saved.decisions, 3);
    assert.match(saved.receipts, /0.15 coins collected today.*1 declined due to tax/);
    const screenshot = process.env.PIGCITY_MAYOR_SCREENSHOT;
    if (screenshot) {
      await run(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))`);
      const frame = await run(`(() => {
        const box = document.getElementById('mayorView').getBoundingClientRect();
        return { x: Math.floor(box.left), y: Math.floor(box.top), width: Math.floor(box.width), height: 560 };
      })()`);
      fs.writeFileSync(screenshot, (await window.webContents.capturePage(frame)).toPNG());
    }
    await run(`(() => {
      __pc.lockSave();
      __pc.setView('mayor');
      const before = JSON.stringify(__pc.G.mayorV1);
      const supply = document.querySelector('#mayorSupplies button');
      const rate = document.querySelector('#mayorTaxRate');
      if (!supply.disabled || !rate.disabled) throw Error('Mayor controls are enabled with saving locked');
      supply.click();
      rate.value = '20';
      rate.dispatchEvent(new Event('change', { bubbles: true }));
      if (before !== JSON.stringify(__pc.G.mayorV1)) throw Error('A locked game accepted a decision');
    })()`);
    const starter = process.env.PIGCITY_MAYOR_STARTER;
    if (starter) {
      const previous = window;
      window = new BrowserWindow({ show: false, webPreferences: { partition: 'mayor-demo', backgroundThrottling: false } });
      await window.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
      previous.destroy();
      const demo = await run(`(() => {
        const game = __pc;
        game.pause();
        Object.assign(game.G, { townName: 'Cloverbrook', coins: 180, hay: 1, water: 2 });
        const cafe = { type: 'cafe', lvl: 1, x: 9, y: 11 };
        game.G.buildings.push(cafe);
        if (!game.hire(game.G.pigs[0], cafe, true)) throw Error('Demo café could not hire a barista');
        const snapshot = JSON.stringify(game.G);
        const original = Math.random;
        try {
          Math.random = () => .02;
          game.tick(1 / 30, 120);
          if (!cafe.cust) throw Error('Demo café did not serve visitors during simulation');
        } finally {
          Math.random = original;
        }
        return snapshot;
      })()`);
      fs.writeFileSync(starter, demo);
    }
    assert.deepEqual(errors, []);
    console.log('PASS mayor decisions in Electron: upgrades, real tax settlement and lost sales, restock, save/reload, and locked saves');
  } catch (error) {
    console.error(error, errors);
    exitCode = 1;
  } finally {
    window?.destroy();
    app.exit(exitCode);
  }
});
