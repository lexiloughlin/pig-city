// Exercise selection in the real browser with an isolated save and no network.
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

app.setPath('userData', mkdtempSync(path.join(tmpdir(), 'pigcity-selection-')));
app.whenReady().then(async () => {
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    const win = new BrowserWindow({ show: false, width: 1280, height: 900 });
    const wc = win.webContents;
    wc.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed/.test(event.message)) errors.push(event.message);
    });
    const run = code => wc.executeJavaScript(code);
    await win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    await run(`void (window.fixture = (() => {
      const pc = __pc, c = document.querySelector('#c');
      const focus = (p, z) => Object.assign(pc.cam(), pc.iso(p.x, p.y), { z });
      const target = id => {
        const hit = pc.pigTargetPoints().find(h => h.id === id);
        if (!hit) throw Error('Pig was not rendered: ' + id);
        const r = c.getBoundingClientRect();
        return { x: hit.x + r.left, y: hit.y + r.top, r, sx: hit.sx / devicePixelRatio, sy: hit.sy / devicePixelRatio };
      };
      const click = (id, y = 0, x = 0) => {
        document.querySelector('#pigDismiss').click();
        const p = target(id);
        const point = { bubbles: true, clientX: p.x + x * p.sx, clientY: p.y + y * p.sy };
        c.dispatchEvent(new PointerEvent('pointerdown', { ...point, pointerId: 9, pointerType: 'mouse' }));
        c.dispatchEvent(new PointerEvent('pointerup', { ...point, pointerId: 9, pointerType: 'mouse' }));
        c.dispatchEvent(new MouseEvent('click', point));
        return pc.selectedPig;
      };
      document.querySelector('#tutorial').hidden = true;
      pc.pause();
      const pigs = pc.G.pigs;
      for (const p of pigs) Object.assign(p, { x: -2000, y: -2000 });
      return { pc, c, focus, target, click, pigs };
    })())`);
    const named = await run(`(() => {
      const { pc, focus, click, pigs } = fixture;
      const outcomes = [];
      for (const p of pigs) {
        Object.assign(p, { x: 350, y: 350, face: 1, nap: 4 });
        for (const z of [.28, 2.9]) {
          focus(p, z); pc.draw();
          outcomes.push(click(p.id, p.emma ? -26 : -17, 17) === p.id);
        }
        p.x = p.y = -2000;
      }
      return outcomes;
    })()`);
    assert.ok(named.length >= 10);
    assert.ok(named.every(Boolean));

    const occlusion = await run(`(() => {
      const { pc, focus, click, pigs } = fixture;
      const p = pigs[0], house = pc.G.buildings.find(b => b.type === 'hutch');
      Object.assign(p, { x: (house.x + .5) * pc.T, y: (house.y + .5) * pc.T, nap: 0, face: 1 });
      focus(p, 2); pc.draw();
      const hidden = click(p.id) !== p.id;
      p.x = (house.x + 2.15) * pc.T;
      p.y = (house.y + 1.8) * pc.T;
      focus(p, 2); pc.draw();
      return { hidden, exposed: click(p.id) === p.id };
    })()`);
    assert.deepEqual(occlusion, { hidden: true, exposed: true });

    const overlap = await run(`(() => {
      const { pc, focus, click, pigs } = fixture;
      const [a, b] = pigs;
      Object.assign(a, { x: 345, y: 346 });
      Object.assign(b, { x: 346, y: 347 });
      focus(a, 1.3); pc.draw(); click(b.id);
      const buttons = [...document.querySelectorAll('#pigPicker button')];
      const order = buttons.map(button => button.textContent);
      buttons[0]?.click();
      return { order, expected: [b.name, a.name], chosen: pc.selectedPig === b.id };
    })()`);
    assert.deepEqual(overlap.order, overlap.expected);
    assert.equal(overlap.chosen, true);

    const first = await run(`(() => {
      const { pc, focus, target, pigs } = fixture;
      pigs[1].x = pigs[1].y = -2000;
      const p = pigs[0];
      p.x += 50; p.y += 30; p.hop = .37;
      document.querySelector('#pigDismiss').click();
      document.querySelector('#bClose').click();
      focus(p, 1.6); pc.draw();
      const { x, y } = target(p.id);
      return { x: Math.round(x), y: Math.round(y), id: p.id };
    })()`);
    wc.debugger.attach('1.3');
    const mouse = (type, x, y, properties = {}) => wc.debugger.sendCommand('Input.dispatchMouseEvent', { type, x, y, ...properties });
    await mouse('mouseMoved', first.x, first.y);
    assert.equal(await run("fixture.c.style.cursor"), 'pointer',
      await run(`document.elementFromPoint(${first.x}, ${first.y})?.outerHTML.slice(0, 240)`));
    await mouse('mousePressed', first.x, first.y, { button: 'left', buttons: 1, clickCount: 1 });
    await mouse('mouseMoved', first.x + 25, first.y + 12, { buttons: 1 });
    await mouse('mouseReleased', first.x + 25, first.y + 12, { button: 'left', clickCount: 1 });
    assert.equal(await run('__pc.selectedPig'), null);
    await run('fixture.focus(fixture.pigs[0], 1.6); __pc.draw()');
    await wc.debugger.sendCommand('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    await wc.debugger.sendCommand('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: first.x, y: first.y }] });
    await wc.debugger.sendCommand('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await run('__pc.selectedPig'), first.id);
    await run("document.querySelector('#pigDismiss').click()");
    const touch = (type, touchPoints) => wc.debugger.sendCommand('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', [{ x: first.x, y: first.y, id: 1 }, { x: first.x + 45, y: first.y, id: 2 }]);
    await touch('touchMove', [{ x: first.x - 23, y: first.y, id: 1 }, { x: first.x + 65, y: first.y, id: 2 }]);
    await touch('touchEnd', []);
    assert.equal(await run('__pc.selectedPig'), null);

    const scenes = await run(`(() => {
      const { pc, focus, click, pigs } = fixture;
      const p = pigs[0], results = {};
      pc.startStreet(); pc.draw();
      results.street = pc.pigTargetPoints().some(h => h.id === p.id) && click(p.id) === p.id;
      pc.stopStreet();
      pc.setView('city');
      Object.assign(p, { loc: 'city', x: 380, y: 320 }); focus(p, 1.3);
      const office = pc.G.city.find(b => b.type === 'office');
      pc.hire(p, office, true); pc.draw();
      results.city = click(p.id) === p.id;
      pc.goInside(office); pc.enterRoom('Main room'); pc.draw();
      results.business = click(p.id) === p.id;
      const home = pc.G.buildings.find(b => b.type === 'hutch');
      for (const other of pigs) if (other !== p) other.loc = 'city';
      p.loc = 'home'; p.job = null;
      pc.goInside(home); pc.enterRoom('Playroom'); pc.tick(.016, 6); pc.draw();
      results.home = [[-16, 17], [0, 0], [-8, -27], [4, 20]].some(([y, x]) => click(p.id, y, x) === p.id);
      p.loc = 'park'; pc.setView('park'); pc.tick(.016, 6); pc.draw();
      results.park = pc.pigTargetPoints().some(h => h.id === p.id) && click(p.id) === p.id;
      pc.G.coins = 100000;
      const island = pc.buildVacationIsland(pc.planVacationIsland(), 'Selection Island');
      pc.goIsland('city', island);
      p.loc = 'city'; p.trip = null;
      const paths = pc.hoods('city').find(h => h.island === island.id).paths;
      results.island = paths.slice(-12).some(key => {
        const [x, y] = key.split(',').map(Number);
        p.x = (x + .5) * pc.T; p.y = (y + .5) * pc.T;
        focus(p, 1.6); pc.draw();
        return click(p.id) === p.id;
      });
      p.loc = 'home'; pc.setView('home');
      const child = { ...p, id: 99991, name: 'Clover', age: 0, x: 370, y: 350, nap: 5, facing: 1 };
      p.x = p.y = -2000; pigs.push(child);
      focus(child, 2.5); pc.draw();
      pc.setTool('bulldoze');
      const buildingCount = pc.G.buildings.length;
      results.newChild = click(child.id, 0, 28) === child.id && pc.G.buildings.length === buildingCount;
      pc.setTool(null);
      pc.save();
      return results;
    })()`);
    assert.deepEqual(scenes, { street: true, city: true, business: true, home: true, park: true, island: true, newChild: true });
    const loaded = new Promise(resolve => wc.once('did-finish-load', resolve));
    win.reload();
    await loaded;
    assert.equal(await run(`(() => {
      const p = __pc.G.pigs.find(q => q.id === 99991);
      Object.assign(__pc.cam(), __pc.iso(p.x, p.y), { z: 1.5 });
      __pc.draw();
      const h = __pc.pigTargetPoints().find(q => q.id === p.id);
      const c = document.querySelector('#c'), r = c.getBoundingClientRect();
      c.dispatchEvent(new MouseEvent('click', { clientX: h.x + r.left, clientY: h.y + r.top }));
      return __pc.selectedPig;
    })()`), 99991);
    assert.deepEqual(errors, []);
    console.log('PASS pig selection: named pigs, sprite edges, zoom, painter order, overlap menu, drag, tap, pinch, street, city, interiors, park, island, new citizens and reload');
    app.exit(0);
  } catch (error) {
    console.error(error, errors);
    app.exit(1);
  }
});
