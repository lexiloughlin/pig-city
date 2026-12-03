const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { SCHEMA } = require('../assets/js/simulation');

const data = mkdtempSync(path.join(tmpdir(), 'pigcity-food-'));
app.setPath('userData', data);
app.on('quit', () => rmSync(data, { recursive: true, force: true }));
app.whenReady().then(async () => {
  let win;
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1280, height: 900 });
    const run = source => win.webContents.executeJavaScript(source);
    win.webContents.on('console-message', e => {
      if (/Uncaught|draw failed|update failed|init failed|ERR_FILE_NOT_FOUND|sprite image failed/.test(e.message)) errors.push(e.message);
    });
    const open = () => win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    await open();
    const pigIds = await run(`(() => {
      __pc.pause();
      const save = { ...__pc.G, schema: 6, coins: 3000 };
      const home = save.buildings.find(b => b.type === 'hutch');
      home.house = { items: [{ k: 'rose-sofa', x: 0, y: 0 }], style: {}, sel: 'Living Room' };
      __pc.lockSave();
      localStorage.setItem('pigcity-v1', JSON.stringify(save));
      return save.pigs.map(p => p.id);
    })()`);
    await open();
    const actual = await run(`(async () => {
      const pc = __pc;
      pc.pause();
      document.querySelector('#tutorial').hidden = true;
      const verify = (ok, msg) => { if (!ok) throw Error(msg); };
      const tab = id => document.querySelector('#tabs [data-c="' + id + '"]').click();
      const button = id => document.querySelector('#tools [data-k="' + id + '"]');
      const pixels = cv => cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      const thumbnails = async cards => {
        const canvases = cards.map(card => card.querySelector('canvas'));
        for (let n = 0; n < 60; n++) {
          if (canvases.every(cv => pixels(cv).some((v, i) => i % 4 === 3 && v > 200))) return;
          await new Promise(resolve => setTimeout(resolve, 25));
        }
        throw Error('A catalog thumbnail never drew');
      };
      const dispatch = (x, y) => document.querySelector('#c').dispatchEvent(
        new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
      const mapClick = (x, y) => {
        const p = pc.toScr(x + .5, y + .5);
        dispatch(p.x, p.y);
      };
      const build = async (type, map, cat, x, y) => {
        pc.setView(map);
        Object.assign(pc.cam(), pc.iso(x * pc.T, y * pc.T));
        tab(cat);
        await thumbnails([button(type)]);
        verify(!button(type).disabled, 'Build tool disabled with ' + pc.G.coins + ' coins');
        button(type).click();
        mapClick(x, y);
        const b = pc.at(map, x, y);
        verify(b?.type === type, 'Could not place ' + type + ' at ' + x + ',' + y + ' · ' + document.querySelector('#toast').textContent + ' · ' + b?.type + ' · ' + button(type).getAttribute('aria-pressed'));
        const canvas = document.createElement('canvas');
        canvas.width = 240; canvas.height = 240;
        const c = canvas.getContext('2d');
        const draw = c.drawImage.bind(c);
        let painted = false;
        c.drawImage = (image, ...args) => {
          painted ||= image instanceof HTMLImageElement && image.src.includes('/cozy-food/');
          draw(image, ...args);
        };
        pc.isoBuilding(c, b, { x: 120, y: 100 });
        verify(!painted && pixels(canvas).some((v, i) => i % 4 === 3 && v > 200), 'Procedural venue did not render: ' + type);
        return b;
      };
      const detail = document.querySelector('#detailBtn');
      if (detail.getAttribute('aria-pressed') === 'true') detail.click();
      const hotpot = await build('sizzle-hotpot', 'city', 'cbiz', 4, 2);
      const night = await build('lantern-night-market', 'city', 'cdown', 7, 2);
      verify(pc.at('city', 8, 3) === night, 'Night Market uses a 2×2 lot');
      await build('popcorn-kiosk', 'home', 'town', 9, 2);
      await build('clover-produce-stand', 'home', 'town', 14, 2);
      const worker = pc.G.pigs.find(p => !p.emma);
      verify(pc.hire(worker, hotpot, true), 'Hotpot Stall is a workplace');
      pc.goInside(hotpot);
      document.querySelector('#roomChoices button').click();
      tab('food');
      await thumbnails([...document.querySelectorAll('#tools button')]);
      verify(document.querySelectorAll('#tools button').length === 12, 'All food props are in the workplace catalog');
      button('ramen-bowl').click();
      const r = document.querySelector('#c').getBoundingClientRect();
      dispatch(r.left + r.width * .25, r.top + r.height * .8);
      verify(hotpot.room.items.some(i => i.k === 'ramen-bowl'), 'Food piece can be placed in a restaurant');
      pc.draw();

      const home = pc.G.buildings.find(b => b.type === 'hutch');
      pc.goInside(home);
      pc.enterRoom('Living Room');
      tab('food');
      await thumbnails([...document.querySelectorAll('#tools button')]);
      button('mochi-tray').click();
      mapClick(2, 2);
      verify(home.house.items.some(i => i.k === 'mochi-tray'), 'Food piece can be placed in a house');
      verify(home.house.items.some(i => i.k === 'rose-sofa'), 'Furniture carried over from schema 6');
      return pc.G.pigs.map(p => p.id);
    })()`);
    assert.deepEqual(actual, pigIds);
    await open();
    const saved = await run(`(() => {
      const history = PigSaveHistory.browser(localStorage);
      const checkpoint = history.list().find(entry => entry.reason === 'before-migration');
      if (!checkpoint) throw Error('Schema 6 migration did not archive a checkpoint');
      return {
        schema: __pc.G.schema,
        backedUp: JSON.parse(history.read(checkpoint.id)).schema,
        home: __pc.G.buildings.find(b => b.type === 'hutch').house.items.map(i => i.k),
        work: __pc.G.city.find(b => b.type === 'sizzle-hotpot').room.items.map(i => i.k),
        night: __pc.G.city.some(b => b.type === 'lantern-night-market')
      };
    })()`);
    assert.deepEqual(saved, { schema: SCHEMA, backedUp: 6, home: ['rose-sofa', 'mochi-tray'], work: ['ramen-bowl'], night: true });
    assert.deepEqual(errors, []);
    console.log('Food browser test passed (four venues, procedural exteriors, hiring, 12 illustrated props, house and workplace placement, save migration and reload).');
    win.destroy();
    app.quit();
  } catch (error) {
    console.error(error, errors);
    if (win) win.destroy();
    app.exit(1);
  }
});
