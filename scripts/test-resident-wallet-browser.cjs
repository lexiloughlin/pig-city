'use strict';
// Exercise resident opening balance, Pig Life wage/reward, spending and reopen in isolated Electron.
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pigcity-wallet-'));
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
      G.pigLife = G.pigLife || { residents: {} };
      G.pigLife.residents[pig.id] = G.pigLife.residents[pig.id] || { coins: 12, xp: 0 };
      G.pigLife.residents[pig.id].coins = 12;
      G.pigLife.residents[pig.id].xp = 0;
      const wallet = PigLife.wallet(G, pig);
      const wageId = '40000000-0000-4000-8000-000000000011';
      const wage = PigLife.awardWallet(G, pig, 16, 'wage', wageId);
      const replay = PigLife.awardWallet(G, pig, 16, 'wage', wageId);
      const rewardId = '40000000-0000-4000-8000-000000000012';
      PigLife.awardWallet(G, pig, 5, 'reward', rewardId);
      const spendId = '40000000-0000-4000-8000-000000000013';
      const spend = PigLife.spendWallet(G, pig, 4, 'purchase', spendId);
      __pc.save();
      return {
        opening: wallet.openingBalance,
        balance: wallet.balance,
        profileCoins: PigLife.profile(G, pig.id).coins,
        operations: wallet.operations,
        replayedCount: wallet.operations.filter(operation => operation.id === wageId).length,
        spendAfter: spend.walletAfter,
      };
    })()`);

    assert.equal(before.opening, 12);
    assert.equal(before.balance, 29);
    assert.equal(before.profileCoins, 29);
    assert.equal(before.replayedCount, 1);
    assert.equal(before.spendAfter, 29);
    assert.equal(before.operations.length, 3);

    const loaded = new Promise(resolve => wc.once('did-finish-load', resolve));
    win.reload();
    await loaded;

    const reopened = await run(`(() => {
      const G = __pc.G;
      __pc.pause();
      const pig = G.pigs[0];
      const wallet = G.pigLife?.wallets?.[pig.trackingId];
      return {
        opening: wallet?.openingBalance,
        balance: wallet?.balance,
        profileCoins: G.pigLife?.residents?.[pig.id]?.coins,
        operationCount: wallet?.operations?.length || 0,
      };
    })()`);
    assert.equal(reopened.opening, 12);
    assert.equal(reopened.balance, 29);
    assert.equal(reopened.profileCoins, 29);
    assert.equal(reopened.operationCount, 3);
    assert.deepEqual(errors, []);
    console.log('PASS resident wallet Electron: opening balance, wage, reward, replay, spending and reopen');
  } catch (error) {
    console.error(error);
    code = 1;
  } finally {
    if (win) win.destroy();
    app.exit(code);
  }
});
