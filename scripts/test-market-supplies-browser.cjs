const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pigcity-market-')));
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
  let exitCode = 0;
  try {
    session.defaultSession.webRequest.onBeforeRequest(
      { urls: ['http://*/*', 'https://*/*'] },
      (_, reply) => reply({ cancel: true }),
    );
    const window = new BrowserWindow({
      show: false,
      webPreferences: { backgroundThrottling: false },
    });
    const errors = [];
    window.webContents.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed/.test(event.message)) errors.push(event.message);
    });
    await window.loadFile(path.join(__dirname, '../index.html'), {
      query: { debug: '1', paused: '1' },
    });
    const result = await window.webContents.executeJavaScript(`(() => {
      __pc.pause();
      const town = __pc.G;
      town.coins = 40;
      town.hay = 0;
      town.water = 1;
      town.veg = 2;
      for (const [button, resource, coins, quantity] of [
        ['buyHay', 'hay', 30, 5],
        ['buyWater', 'water', 24, 6],
        ['buyVeg', 'veg', 12, 5],
      ]) {
        document.getElementById(button).click();
        if (town.coins !== coins || town[resource] !== quantity) {
          throw Error(button + ' did not apply its supply bundle');
        }
      }
      town.coins = 9;
      town.hay = 0;
      document.getElementById('buyHay').click();
      if (town.coins !== 9 || town.hay !== 0) throw Error('Insufficient funds changed town balances');

      town.buildings = [{ type: 'sitter', x: 1, y: 1 }];
      town.pigs = [];
      town.city = [];
      town.coins = 16;
      town.hay = 0;
      town.water = 0;
      town.shopT = 0;
      __pc.tick(1 / 30);
      if (town.coins !== 0 || town.hay !== 5 || town.water !== 5) {
        throw Error('Sitter auto-restocking did not use both shared supply bundles');
      }
      return true;
    })()`);
    assert.equal(result, true);
    assert.deepEqual(errors, []);
    console.log('Manual and autonomous market supply checks passed');
    window.destroy();
  } catch (error) {
    console.error(error);
    exitCode = 1;
  } finally {
    app.exit(exitCode);
  }
});
