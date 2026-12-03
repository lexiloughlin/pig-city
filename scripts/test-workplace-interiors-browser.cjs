const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { app, BrowserWindow, session } = require('electron');

const profile = mkdtempSync(path.join(tmpdir(), 'pigcity-interiors-'));
app.setPath('userData', profile);
app.on('quit', () => rmSync(profile, { recursive: true, force: true }));

app.whenReady().then(async () => {
  let window;
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    window = new BrowserWindow({ show: false, width: 1240, height: 900 });
    const run = script => window.webContents.executeJavaScript(script);
    window.webContents.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed|ERR_FILE_NOT_FOUND/.test(event.message)) errors.push(event.message);
    });
    const open = () => window.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    await open();

    const outcome = await run(`(async () => {
      const pc = __pc;
      const interiors = PigWorkplaceInteriors;
      const $ = id => document.getElementById(id);
      const check = (condition, detail) => { if (!condition) throw new Error(detail); };
      pc.pause();
      $('tutorial').hidden = true;
      const types = Object.keys(pc.B).filter(type => interiors.fixtureFor(type));
      const temporaryBuildings = new Set();
      const prepare = type => {
        const map = pc.B[type].city ? 'city' : 'home';
        const buildings = map === 'city' ? pc.G.city : pc.G.buildings;
        const building = buildings.find(b => b.type === type) || { type, map, x: 1, y: 1, lvl: 1, t: 0 };
        if (!buildings.includes(building)) {
          buildings.push(building);
          temporaryBuildings.add(building);
        }
        return building;
      };
      const visit = building => {
        pc.setView(building.map || 'home');
        pc.select(building);
        check(!$('goInBtn').hidden, building.type + ': normal entry is available');
        $('goInBtn').click();
        check($('roomFixture').hidden, building.type + ': fixture hidden in overview');
        const room = $('roomChoices').querySelector('button');
        check(room, building.type + ': no room');
        room.click();
        check(!$('roomFixture').hidden, building.type + ': fixture button missing');
        check($('roomFixture').textContent === interiors.fixtureFor(building.type)[0], building.type + ': wrong fixture label');
        pc.draw();
        return room.textContent;
      };
      const clickFixture = type => {
        const [, x, y] = interiors.fixtureFor(type);
        const canvas = $('c');
        const box = canvas.getBoundingClientRect();
        canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: box.x + x * box.width / 400, clientY: box.y + y * box.height / 275 }));
      };
      const home = pc.G.buildings.find(b => b.type === 'hutch');
      pc.goInside(home);
      const homeBefore = JSON.stringify(home.house.items);
      const buildCount = pc.G.buildings.length + pc.G.city.length;
      const roomNames = [];
      for (const type of types) {
        const b = prepare(type);
        const savedRoom = JSON.stringify(b.room?.items ?? []);
        const name = visit(b);
        if (interiors.rooms[type]) roomNames.push(name);
        check(JSON.stringify(b.room.items) === savedRoom, type + ': opening changed placed furniture');
      }
      check(new Set(roomNames).size === roomNames.length, 'Room names must be distinct');
      check(JSON.stringify(pc.G.buildings.find(b => b.type === 'hutch').house.items) === homeBefore, 'Opening workplaces changed home furniture');
      check(pc.G.buildings.length + pc.G.city.length >= buildCount, 'A building was lost');
      visit(prepare('salon'));
      const before = JSON.stringify(pc.G);
      $('roomFixture').click();
      check($('fixtureFeedback').textContent.includes('rose'), 'Keyboard button did not activate the mirror');
      clickFixture('salon');
      check($('fixtureFeedback').textContent.includes('pearl'), 'Canvas fixture hit did not cycle the mirror');
      check(JSON.stringify(pc.G) === before, 'Mirror preview changed town state');
      visit(prepare('hospital'));
      $('roomFixture').click();
      check($('fixtureFeedback').textContent.includes('recovery beds occupied'), 'Hospital did not report actual occupancy');
      visit(prepare('cafe'));
      clickFixture('cafe');
      check($('playtimeDialog').open, 'The physical espresso bar did not open Café play');
      $('playtimeDialog').close();
      visit(prepare('bank'));
      $('roomFixture').click();
      check(!$('pcse').hidden, 'Analyst controls did not open the stock exchange');
      for (const buildings of [pc.G.buildings, pc.G.city]) {
        for (let i = buildings.length - 1; i >= 0; i--) {
          if (temporaryBuildings.has(buildings[i])) buildings.splice(i, 1);
        }
      }

      const furniture = { k: 'couch', x: 4, y: 2, r: 1, starter: true };
      home.house.items = [furniture];
      pc.goInside(home);
      pc.enterRoom('Living Room');
      const original = CanvasRenderingContext2D.prototype.drawImage;
      let hasPaintedCouch = false;
      try {
        CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
          if (image instanceof HTMLImageElement && image.src.endsWith('/rose-sofa.png') && this.filter !== 'none') {
            hasPaintedCouch = true;
          }
          return original.call(this, image, ...args);
        };
        for (let attempt = 0; attempt < 40; attempt++) {
          pc.draw();
          if (hasPaintedCouch) break;
          await new Promise(resolve => setTimeout(resolve, 25));
        }
      } finally {
        CanvasRenderingContext2D.prototype.drawImage = original;
      }
      check(hasPaintedCouch, 'Legacy couch did not render its painted finish');
      pc.save();
      return { types: types.length, themed: roomNames.length, furniture };
    })()`);
    assert.ok(outcome.types >= 35 && outcome.themed >= 20, JSON.stringify(outcome));
    await open();
    const restored = await run("JSON.stringify(__pc.G.buildings.find(b => b.type === 'hutch').house.items)");
    assert.deepEqual(JSON.parse(restored), [outcome.furniture]);
    assert.deepEqual(errors, []);
    console.log(`Workplace interiors passed (${outcome.types} real entry points, ${outcome.themed} new layouts, canvas and keyboard fixtures, painted legacy furniture and reload).`);
    window.destroy();
    app.quit();
  } catch (error) {
    console.error(error, errors);
    if (window) window.destroy();
    app.exit(1);
  }
});
