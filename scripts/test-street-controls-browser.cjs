// Verify Street View's on-screen controls with a disposable, offline Electron town.
// Run with: npx electron scripts/test-street-controls-browser.cjs
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const data = mkdtempSync(path.join(tmpdir(), 'pigcity-street-controls-'));
app.setPath('userData', data);
app.on('quit', () => rmSync(data, { recursive: true, force: true }));
app.whenReady().then(async () => {
  let win;
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { backgroundThrottling: false } });
    const wc = win.webContents;
    const errors = [];
    wc.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed/.test(event.message)) errors.push(event.message);
    });
    const run = code => wc.executeJavaScript(code);
    const load = () => win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    const tick = () => run('__pc.streetTick(.10); __pc.streetState');
    const hidden = () => run("document.getElementById('streetControls').hidden");
    const click = id => run(`document.getElementById(${JSON.stringify(id)}).click()`);
    const press = (type, point, extra = {}) => wc.debugger.sendCommand('Input.dispatchMouseEvent', { type, ...point, ...extra });
    const touch = (type, touchPoints) => wc.debugger.sendCommand('Input.dispatchTouchEvent', { type, touchPoints });
    const direction = async name => run(`(() => {
      const button = document.querySelector('[data-street-key="${name}"]');
      button.scrollIntoView({ block: 'nearest' });
      const { left, top, width, height } = button.getBoundingClientRect();
      const x = Math.round(left + width / 2), y = Math.round(top + height / 2);
      if (document.elementFromPoint(x, y) !== button) throw Error('Direction is not reachable: ' + button.outerHTML);
      return { x, y };
    })()`);

    await load();
    await run(`document.getElementById('tutorial').hidden = true; __pc.pause();
      const middle = __pc.T * 10.5;
      Object.assign(__pc.cam(), __pc.iso(middle, middle));
      __pc.save();`);
    const readTown = () => run(`(() => {
      const { schema, coins, hay, water, veg, buildings, pigs } = JSON.parse(localStorage.getItem('pigcity-v1'));
      return { schema, coins, hay, water, veg, buildings, ids: pigs.map(pig => [pig.id, pig.trackingId]) };
    })()`);
    const originalTown = await readTown();
    assert.equal(await hidden(), true);
    await click('zStreet');
    const start = await tick();
    assert.equal(start.map, 'home');
    assert.equal(await hidden(), false);
    assert.equal(await run("document.getElementById('streetAction').disabled"), true);

    wc.debugger.attach('1.3');
    const right = await direction('arrowright');
    await press('mousePressed', right, { button: 'left', buttons: 1, clickCount: 1 });
    const movedRight = await tick();
    assert.ok(movedRight.x > start.x && movedRight.y < start.y, 'A held mouse button should walk right');
    await press('mouseMoved', { x: 4, y: 4 }, { buttons: 1 });
    await press('mouseReleased', { x: 4, y: 4 }, { button: 'left', clickCount: 1 });
    const released = await tick();
    assert.deepEqual(await tick(), released, 'Releasing the mouse off the button should stop walking');

    await run(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))`);
    const movedLeft = await tick();
    await run(`document.activeElement.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft', bubbles: true }))`);
    assert.ok(movedLeft.x < released.x && movedLeft.y > released.y, 'Arrow keys should still walk with the controls visible');

    await wc.debugger.sendCommand('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    const down = await direction('arrowdown');
    await touch('touchStart', [down]);
    const movedDown = await tick();
    assert.ok(movedDown.x > movedLeft.x && movedDown.y > movedLeft.y, 'A held touch should walk down');
    await touch('touchCancel', []);
    const canceled = await tick();
    assert.deepEqual(await tick(), canceled, 'A canceled touch should stop walking');

    await touch('touchStart', [down]);
    await click('streetExit');
    assert.equal(await hidden(), true);
    assert.equal(await tick(), null);
    await click('zStreet');
    const restarted = await tick();
    assert.deepEqual(await tick(), restarted, 'Exiting should clear a held direction before re-entry');
    await touch('touchEnd', []);
    await wc.debugger.sendCommand('Emulation.setTouchEmulationEnabled', { enabled: false });

    await run('__pc.save()');
    assert.deepEqual(await readTown(), originalTown, 'Street View should preserve saved resources, buildings and resident identities');
    await load();
    assert.equal(await hidden(), true, 'Reload should open the town without the Street View controls');
    assert.equal(await tick(), null);
    assert.deepEqual(await readTown(), originalTown);

    await run(`const home = __pc.G.buildings.find(building => building.type === 'hutch');
      Object.assign(__pc.cam(), __pc.iso((home.x + .5) * __pc.T, (home.y - .5) * __pc.T));`);
    await click('zStreet');
    await tick();
    assert.equal(await run("document.getElementById('streetAction').disabled"), false, 'A nearby cottage should enable Go inside');
    await click('streetAction');
    assert.equal(await run("document.querySelector('[data-v=inside]').getAttribute('aria-selected')"), 'true');
    assert.equal(await hidden(), true);
    await click('leaveBuilding');
    assert.equal(await hidden(), false, 'Leaving an interior should restore the Street View controls');
    await click('streetExit');

    assert.deepEqual(errors, []);
    console.log('Street View passed: mouse hold and release, keyboard, touch cancellation, exit, reload, and building visits.');
  } catch (error) {
    console.error(error);
    app.exit(1);
    return;
  } finally {
    if (win) win.destroy();
    app.quit();
  }
});
