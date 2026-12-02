const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const profile = mkdtempSync(path.join(tmpdir(), 'pigcity-interiors-'));
app.setPath('userData', profile);
app.on('quit', () => rmSync(profile, { recursive: true, force: true }));

app.whenReady().then(async () => {
  const errors = [];
  let window;
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    window = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { backgroundThrottling: false } });
    const run = source => window.webContents.executeJavaScript(source);
    window.webContents.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed|ERR_FILE_NOT_FOUND|sprite image failed/.test(event.message)) errors.push(event.message);
    });
    const open = () => window.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    await open();
    const result = await run(`(async () => {
      const pc = __pc, layouts = PigInteriorLayouts;
      pc.pause();
      document.querySelector('#tutorial').hidden = true;
      const check = (ok, message) => { if (!ok) throw Error(message); };
      const sprites = new Set(Object.values(PigFurnitureArt.home).concat(Object.values(PigFurnitureArt.props)).map(art => art.src));
      await Promise.all([...sprites].map(src => new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
          const context = canvas.getContext('2d');
          context.drawImage(image, 0, 0);
          const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
          try {
            check(data.some((v, i) => i % 4 === 3 && v === 0) && data.some((v, i) => i % 4 === 3 && v >= 220), 'Image needs visible, transparent artwork: ' + src);
            resolve();
          } catch (error) { reject(error); }
        };
        image.onerror = () => reject(Error('Missing artwork: ' + src));
        image.src = src;
      })));

      const town = pc.G;
      const beforeResidents = town.pigs.map(p => p.id);
      const legacy = town.buildings.find(b => b.type === 'hutch');
      legacy.house = { style: {}, sel: 'Living Room', items: [
        { id: 'saved-bed', k: 'bed', x: 0, y: 5, r: 1, owner: beforeResidents[0] },
        { id: 'saved-lamp', k: 'lamp', x: 4, y: 1 },
        { id: 'saved-clock', k: 'clock', x: 3, y: 0, wall: 'u' }
      ] };
      const original = structuredClone(legacy.house.items);
      pc.goInside(legacy);
      pc.enterRoom('Living Room');
      pc.draw();
      check(JSON.stringify(legacy.house.items) === JSON.stringify(original), 'Legacy furniture moved or changed on first open');
      const restoredKeys = [legacy.x, legacy.y];

      const fresh = x => { const b = { type: 'hutch', x, y: 2, t: 0, lvl: 1 }; town.buildings.push(b); return b; };
      const checked = fresh(34), empty = fresh(37), converted = fresh(31);
      converted.room = { wall: 4, floor: 1, items: [
        { id: 'one-room-lamp', k: 'lamp', x: 0, y: 4, owner: beforeResidents[0] },
        { id: 'one-room-bed', k: 'bed', x: 8, y: 5, r: 1 }
      ] };
      const oneRoom = structuredClone(converted.room);
      pc.goInside(converted);
      check(JSON.stringify(converted.room) === JSON.stringify(oneRoom), 'Pre-house save lost its original layout');
      check(oneRoom.items.every(item => converted.house.items.some(mapped => mapped.id === item.id && mapped.k === item.k && mapped.r === item.r)),
        'Pre-house furniture lost its keys, identity, or rotation');
      empty.house = { style: {}, sel: 'Living Room', items: [] };
      pc.goInside(empty);
      check(empty.house.items.length === 0, 'A deliberately empty house was refurnished');
      pc.goInside(checked);
      const oldStarter = checked.house.items.map(i => i.starterSlot);
      check(oldStarter.length >= 12 && oldStarter.every(Boolean), 'New home missing curated slots');
      town.coins = 20000;
      check(pc.upgrade(checked) && checked.lvl === 2, 'Level two upgrade failed');
      check(pc.upgrade(checked) && checked.lvl === 3, 'Level three upgrade failed');
      check(checked.house.items.length > oldStarter.length && oldStarter.every(id => checked.house.items.some(i => i.starterSlot === id)), 'Upgrade lost furniture or failed to add unlocked furnishing');
      pc.enterRoom('Dining Room');
      pc.draw();
      const upgradedCount = checked.house.items.length;

      const type = 'mochibakery';
      const bakery = { type, map: 'city', x: 5, y: 2, t: 0, lvl: 1 };
      town.city.push(bakery);
      pc.goInside(bakery);
      pc.enterRoom('Main room');
      const layout = layouts.work(type, 1);
      const props = layout.props.map(item => item[0]);
      check(props.includes('oven') && props.includes('display'), 'Bakery template lost functional stations');
      for (let step = 0; step < 3; step++) {
        const target = PigInteriorActions.station(type, step);
        check(layouts.routeWork(layout, layout.entry, target.approach), 'Cannot walk to bakery step ' + step);
      }
      const tab = key => document.querySelector('#tabs [data-c="' + key + '"]').click();
      const tool = key => document.querySelector('#tools [data-k="' + key + '"]');
      const click = (x, y) => {
        const c = document.querySelector('#c'), r = c.getBoundingClientRect();
        c.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + x / 400 * r.width, clientY: r.top + y / 275 * r.height }));
      };
      tab('floor');
      check(tool('plant') && !tool('bed') && !tool('tunnel'), 'Warehouse or residential furniture leaked into the bakery catalog');
      const money = town.coins;
      tool('plant').click();
      click(200, 244);
      check(bakery.room.items.length === 0 && town.coins === money, 'Door placement changed inventory or balance');
      click(25, 190);
      check(bakery.room.items.some(it => it.k === 'plant') && town.coins === money - 8, 'A clear workplace placement should cost eight coins');
      const placed = bakery.room.items[0];
      tab('tool'); tool('move').click(); click(25, 190); click(200, 244);
      check(placed.x === 0 && placed.y === 4 && town.coins === money - 8, 'Blocked movement changed saved furniture');
      click(25, 210);
      check(placed.x === 0 && placed.y === 5 && town.coins === money - 8, 'Workplace movement failed or charged again');
      const beforeUpgrade = structuredClone(bakery.room.items);
      check(pc.upgrade(bakery) && pc.upgrade(bakery), 'Bakery failed to reach level three');
      check(JSON.stringify(bakery.room.items) === JSON.stringify(beforeUpgrade), 'Workplace upgrade changed a player placement');
      check(layouts.work(type, 3).props.length > layout.props.length, 'Workplace level did not unlock fixtures');

      const gallery = { type: 'artgallery', map: 'city', x: 7, y: 3, t: 0, lvl: 1 };
      town.city.push(gallery);
      pc.goInside(gallery);
      pc.enterRoom('Gift shop & storage');
      tab('floor'); tool('plant').click(); click(25, 173);
      check(gallery.room.items[0]?.room === 'Gift shop & storage', 'New gallery items should belong to their room');
      pc.enterRoom('Main exhibition');
      tab('tool'); tool('remove').click(); click(25, 173);
      check(gallery.room.items.length === 1, 'A placement leaked across gallery rooms');

      const types = [...new Set(layouts.catalogTemplates().filter(t => t.unit === 'pixel').map(t => t.building))];
      for (const [i, type] of types.entries()) {
        const venue = { type, map: 'city', x: 10 + i % 24, y: 26, t: 0, lvl: 3 };
        town.city.push(venue);
        try {
          pc.goInside(venue);
          pc.draw();
          document.querySelector('#roomChoices button')?.click();
          pc.draw();
        } finally { town.city.pop(); }
      }
      pc.goInside(bakery); pc.enterRoom('Main room'); pc.draw();
      const start = performance.now();
      for (let i = 0; i < 100; i++) pc.draw();
      const frameMs = (performance.now() - start) / 100;
      pc.save();
      return { original, restoredKeys, beforeResidents, upgradedCount, beforeUpgrade, sprites: sprites.size, venues: types.length, frameMs };
    })()`);

    await open();
    const restored = await run(`(() => {
      const pc = __pc, town = pc.G;
      const [x, y] = ${JSON.stringify(result.restoredKeys)};
      return {
        original: town.buildings.find(b => b.type === 'hutch' && b.x === x && b.y === y)?.house.items,
        beforeResidents: town.pigs.map(p => p.id),
        upgradedCount: town.buildings.find(b => b.type === 'hutch' && b.x === 34)?.house.items.length,
        beforeUpgrade: town.city.find(b => b.type === 'mochibakery' && b.x === 5 && b.y === 2)?.room.items
      };
    })()`);
    for (const key of Object.keys(restored)) assert.deepEqual(restored[key], result[key], key + ' persisted across reload');
    assert.deepEqual(errors, []);
    console.log(`Interior overhaul passed (${result.sprites} transparent artwork files, ${result.venues} workplace types, new and saved layouts, upgrades, doorway and move, bakery routes, reload; ${result.frameMs.toFixed(2)} ms/draw).`);
    window.destroy();
    app.quit();
  } catch (error) {
    console.error(error, errors);
    if (window) window.destroy();
    app.exit(1);
  }
});
