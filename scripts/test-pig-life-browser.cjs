// Verify Pig Life through real DOM controls in an isolated Electron town.
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

app.setPath('userData', mkdtempSync(path.join(tmpdir(), 'pigcity-life-')));
app.whenReady().then(async () => {
  const errors = [];
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
  const window = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
  window.webContents.on('console-message', event => {
    if (/Uncaught|draw failed|update failed/.test(event.message)) errors.push(event.message);
  });
  const run = code => window.webContents.executeJavaScript(code);
  const load = () => window.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
  await load();
  const helpers = `(() => {
    const pc = __pc;
    const $ = id => document.getElementById(id);
    const action = label => {
      const b = [...$('lifeActions').children].find(button => button.textContent === label);
      if (!b || b.disabled) throw Error('Action unavailable: ' + label + ' · ' + $('lifeActions').textContent);
      b.click();
    };
    const keys = (name, type) => window.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true }));
    function move(axis, target) {
      const positive = pc.lifeState()[axis] < target;
      const buttons = axis === 'x' ? (positive ? ['s', 'd'] : ['w', 'a']) : (positive ? ['s', 'a'] : ['w', 'd']);
      buttons.forEach(k => keys(k, 'keydown'));
      for (let i = 0; i < 500 && (positive ? pc.lifeState()[axis] < target : pc.lifeState()[axis] > target); i++) pc.stepLife(.02);
      buttons.forEach(k => keys(k, 'keyup'));
      if (Math.abs(pc.lifeState()[axis] - target) > 3) throw Error('Route blocked on ' + axis + ': ' + JSON.stringify(pc.lifeState()));
    }
    const start = async id => {
      $('pigLifeToggle').click();
      $('pigLifeResident').value = id;
      $('pigLifeChooser').querySelector('[value=play]').click();
      for (let i = 0; i < 60 && !pc.lifeState(); i++) {
        await new Promise(resolve => setTimeout(resolve, 25));
      }
    };
    const shift = (startLabel, tasks) => {
      action(startLabel);
      tasks.forEach(task => { action(task); pc.stepLife(.6); });
    };
    return { pc, $, action, keys, move, shift, start };
  })()`;
  await run(`void (window.lifeTest = ${helpers})`);
  const first = await run(`(async () => {
    const { pc, $, move, action, start, shift } = lifeTest;
    const pig = pc.G.pigs.find(p => pc.residents().get(p.id)?.x === 1);
    const home = pc.residents().get(pig.id);
    pc.goInside(home); pc.setView('home');
    const layout = () => JSON.stringify(pc.G.buildings.map(({ type, x, y, lvl, house, room }) => ({ type, x, y, lvl, house, room })));
    const town = layout(), explorerCam = { ...pc.cam() };
    await start(pig.id);
    if (pc.lifeState()?.inside !== 'hutch') throw Error('First session did not start at home');
    pc.pause();
    pc.draw();
    action('Leave building');
    const aiBefore = JSON.stringify(pig);
    pc.tick(.1, 10);
    const aiPaused = JSON.stringify(pig) === aiBefore;
    if (!aiPaused) throw Error('Controlled pig changed: ' + Object.keys(pig).filter(k => JSON.stringify(pig[k]) !== JSON.stringify(JSON.parse(aiBefore)[k])));
    move('x', 180); move('y', 271);
    const point = pc.iso(pc.lifeState().x, pc.lifeState().y);
    for (let i = 0; i < 15; i++) pc.stepLife(.05);
    const cameraFollowed = Math.abs(pc.cam().x - point.x) < 20;
    const treasuryBeforeShifts = pc.G.coins;
    shift('Start produce shift', ['Water the greens', 'Sort the harvest', 'Pack a produce basket']);
    const p = pc.G.pigLife.residents[pig.id];
    const level2 = PigLife.level(p) === 2 && p.coins === 12;
    shift('Start bakery shift', ['Measure ingredients', 'Bake berry buns', 'Box the buns']);
    const paidWages = treasuryBeforeShifts-pc.G.coins===28 && PigLife.wallet(pc.G,pig).balance===28
      && PigLife.wallet(pc.G,pig).operations.every(op=>op.kind==='wage');
    const returned = p.tutorial === 'rest';
    move('y', 128); move('x', 80);
    action([...$('lifeActions').children].find(b => b.textContent.startsWith('Enter ')).textContent);
    action('Rest in your cottage');
    const rest = p.energy === 100 && p.tutorial === 'done';
    const xp = p.xp, coins = p.coins;
    pc.draw(); pc.save();
    $('pigLifeToggle').click();
    const restoredCam = Math.abs(pc.cam().x - explorerCam.x) < .001 && Math.abs(pc.cam().z - explorerCam.z) < .001;
    const intactTown = layout() === town;
    pc.tick(.25, 24);
    return { id: pig.id, aiPaused, aiResumed: JSON.stringify(pig) !== aiBefore, cameraFollowed,
      level2, returned, rest, restoredCam, intactTown, paidWages, xp, coins, exited: pc.lifeState() === null };
  })()`);
  for (const key of ['aiPaused', 'aiResumed', 'cameraFollowed', 'level2', 'returned', 'rest', 'restoredCam', 'intactTown', 'paidWages', 'exited']) assert.equal(first[key], true, key);
  assert.equal(first.coins, 28);
  assert.ok(first.xp >= 80);
  await load();
  await run(`void (window.lifeTest = ${helpers})`);
  const reload = await run(`(async () => {
    const { pc, $, start, action, move, shift } = lifeTest;
    const p = pc.G.pigLife.residents[${first.id}], xp = p.xp, coins = p.coins, energy = p.energy;
    const openedExplorer = pc.lifeState() === null;
    await start(${first.id});
    pc.pause();
    const resumedCottage = pc.lifeState().inside === 'hutch';
    action('Leave building');
    move('x', 180); move('y', 271);
    action('Pick up parcel');
    const route = p.parcel;
    move('y', 128);
    const treasuryBeforeReward=pc.G.coins;
    action('Deliver parcel');
    const delivered = p.deliveries === 1 && !p.parcel && pc.G.coins===treasuryBeforeReward;
    move('y', 271);
    const buns = ['Measure ingredients', 'Bake berry buns', 'Box the buns'];
    shift('Start bakery shift', buns);
    const level4 = PigLife.level(p) === 4;
    move('y', 128); move('x', 80);
    action([...$('lifeActions').children].find(b => b.textContent.startsWith('Enter ')).textContent);
    action('Place cottage pillows');
    const pillows = pc.residents().get(${first.id}).house.items.some(it => it.k === 'pillow');
    action('Leave building');
    move('x', 180); move('y', 271);
    shift('Start bakery shift', buns);
    shift('Start bakery shift', buns);
    const level5 = PigLife.level(p) === 5;
    shift('Help at the festival', ['Hang the bunting', 'Arrange the picnic tables', 'Welcome the guests']);
    const festival = $('lifeFeedback').textContent.includes('Festival shift complete');
    pc.save();
    $('pigLifeToggle').click();
    return { xp, coins, energy, openedExplorer, resumedCottage, route, delivered, level4, pillows, level5, festival };
  })()`);
  assert.deepEqual([reload.xp, reload.coins, Math.round(reload.energy)], [first.xp, first.coins, 100]);
  assert.equal(reload.openedExplorer, true);
  assert.equal(reload.resumedCottage, true);
  assert.ok(reload.route);
  for (const key of ['delivered', 'level4', 'pillows', 'level5', 'festival']) assert.equal(reload[key], true, key);
  const island = await run(`(async () => {
    const { pc, $, start, move } = lifeTest;
    const site = pc.planSqueakville();
    pc.G.coins = 10000;
    const island = pc.buildSqueakville(site);
    const middle = { x: island.x + island.w / 2, y: island.y + island.h / 2 };
    const [near, far] = site.bridge.toSorted((a, b) => Math.hypot(a[0] - middle.x, a[1] - middle.y) -
      Math.hypot(b[0] - middle.x, b[1] - middle.y));
    const [dx, dy] = [near[0] - far[0], near[1] - far[1]];
    const p = pc.G.pigLife.residents[${first.id}];
    delete p.inside;
    p.position = { map: 'home', x: (far[0] - dx + .5) * pc.T, y: (far[1] - dy + .5) * pc.T };
    await start(${first.id});
    pc.pause();
    move(dx ? 'x' : 'y', ((dx ? near[0] + dx : near[1] + dy) + .5) * pc.T);
    pc.draw();
    const point = pc.lifeState();
    const insideIsland = point.x >= island.x * pc.T && point.x < (island.x + island.w) * pc.T &&
      point.y >= island.y * pc.T && point.y < (island.y + island.h) * pc.T;
    const discovered = p.discoveries['island:home:' + island.id];
    $('pigLifeToggle').click();
    return { insideIsland, discovered };
  })()`);
  assert.deepEqual(island, { insideIsland: true, discovered: true });
  assert.deepEqual(errors, []);
  console.log('Pig Life passed: chooser, WASD, camera, produce and unlocked bakery shifts, personal pay, cottage rest, isolated AI, Explorer, reload, delivery, pillows, festival milestones, and Squeakville bridge crossing.');
  app.exit(0);
}).catch(error => { console.error(error); app.exit(1); });
