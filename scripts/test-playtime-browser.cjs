// Exercise the real client in an isolated, offline Electron profile.
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

app.setPath('userData', mkdtempSync(path.join(tmpdir(), 'pigcity-playtime-')));
app.whenReady().then(async () => {
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, reply) => reply({ cancel: true }));
  const window = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
  const errors = [];
  window.webContents.on('console-message', event => {
    if (/Uncaught|draw failed|update failed|init failed/.test(event.message)) errors.push(event.message);
  });
  const load = () => window.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
  const run = async code => {
    const result = await window.webContents.executeJavaScript(`(() => {
      try { return { value: ${code} }; } catch (e) { return { error: e.stack }; }
    })()`);
    if (result.error) throw Error(result.error + '\n' + errors.join('\n'));
    return result.value;
  };
  await load();
  const initial = await run(`(() => {
    const pc = __pc;
    pc.pause();
    const report = console.error.bind(console);
    console.error = (...args) => report(...args.map(arg => arg instanceof Error ? arg.stack : arg));
    document.querySelector('#tutorial').hidden = true;
    // The first-visit "Meet the pigs" intro selects a new pig every few seconds. Keep it from starting
    // (or end it) so the selection checks below do not depend on how long the input events take.
    window.PigOpening.run = () => false; window.PigOpening.stop();
    const dialog = document.querySelector('#playtimeDialog');
    const find = (text, scope = dialog) => [...scope.querySelectorAll('button')].find(b => b.textContent === text);
    const click = (text, scope) => {
      const button = find(text, scope);
      if (!button || button.disabled || button.closest('[hidden]')) throw Error('Unavailable button ' + text);
      button.click();
    };
    const key = (name, el = document.activeElement) =>
      el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    const place = (type, x) => {
      const city = !!pc.B[type].city;
      const b = { type, map: city ? 'city' : 'home', x, y: 3, lv: 1 };
      (city ? pc.G.city : pc.G.buildings).push(b);
      return b;
    };
    const venues = Object.fromEntries(
      ['artstudio', 'artgallery', 'dealer', 'casino', 'mochibakery', 'garden', 'police', 'school', 'resortpool', 'townhall', 'misomarket', 'wheekcoffee', 'flowers', 'playarcade', 'post', 'furniture', 'park']
        .map((type, i) => [type, place(type, 8 + i * 3)]));
    const open = (type, game, inside = false) => {
      const b = venues[type];
      pc.setView(b.map);
      if (inside) pc.goInside(b);
      else pc.select(b);
      const launcher = document.getElementById(inside ? 'insidePlaytime' : 'bPlaytime');
      if (launcher.closest('[hidden]')) throw Error('Missing venue launcher for ' + type);
      launcher.click();
      if (dialog.querySelector('h2').textContent !== game) click(game);
    };
    // Run game's animation clock deterministically without real-time sleeps.
    const queue = new Map();
    let id = 0, time = performance.now();
    performance.now = () => time;
    window.requestAnimationFrame = cb => { queue.set(++id, cb); return id; };
    window.cancelAnimationFrame = n => queue.delete(n);
    const step = (n, each) => {
      for (let i = 0; i < n; i++) {
        time += 20;
        for (const [id, cb] of [...queue]) if (queue.delete(id)) cb(time);
        each?.(i);
      }
    };
    Math.random = () => 0;
    const close = () => click('Return to town');
    const check = (value, message) => { if (!value) throw Error(message); };
    const status = () => dialog.querySelector('[role=status]').textContent;
    const done = game => { check(find('Play again'), game + ' did not finish'); return status(); };
    const select = pc.G.pigs.find(p => !p.emma);
    pc.selectPig(select.id);
    Object.assign(window, { test: { pc, dialog, find, click, open, close, step, key, done, check, venues, select } });
    return { coins: pc.G.coins, selection: select.id };
  })()`);
  const pointer = await run(`(() => {
    const {dialog, open} = test;
    open('artstudio', 'Emma’s Painting Studio', true);
    const canvas = dialog.querySelector('canvas');
    const rect = canvas.getBoundingClientRect();
    return { x: Math.round(rect.left + rect.width / 32), y: Math.round(rect.top + rect.height / 8) };
  })()`);
  const debuggerClient = window.webContents.debugger;
  debuggerClient.attach('1.3');
  await debuggerClient.sendCommand('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [pointer]
  });
  await debuggerClient.sendCommand('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await debuggerClient.sendCommand('Input.dispatchMouseEvent', {
    type: 'mousePressed', x: pointer.x, y: pointer.y + 28, button: 'left', clickCount: 1
  });
  await debuggerClient.sendCommand('Input.dispatchMouseEvent', {
    type: 'mouseReleased', x: pointer.x, y: pointer.y + 28, button: 'left', clickCount: 1
  });
  debuggerClient.detach();
  const artwork = await run(`(() => {
    const {pc, dialog, open, close, click, key, done, check, select} = test;
    const canvas = dialog.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const signed = y => ctx.getImageData(15, y, 1, 1).data[1] === 98;
    check(signed(45) && signed(75), 'Touch and mouse did not paint the canvas');
    canvas.focus();
    key('ArrowUp', canvas); key('ArrowUp', canvas); key('ArrowUp', canvas);
    for (let i = 0; i < 12; i++) { key(' ', canvas); key('ArrowRight', canvas); }
    click('Save to art collection');
    done('painting');
    const work = Object.values(pc.G.arts.artwork).find(w => w.playerCanvas);
    check(work.artist === select.id && work.owner === 'player', 'Artwork ownership');
    close();
    check(pc.selectedPig === select.id, 'Selection lost on return');
    open('artgallery', 'Emma’s Gallery');
    const gallery = document.querySelector('#artsDialog');
    check(gallery.open && gallery.textContent.includes(work.title), 'Gallery collection missing painting');
    check(gallery.querySelector('canvas').getContext('2d').getImageData(14, 14, 1, 1).data.some(Boolean), 'Artwork is blank');
    gallery.close();
    return work.id;
  })()`);
  const records = await run(`(() => {
    const {pc, dialog, open, close, click, key, step, done, check, venues} = test;
    open('dealer', 'Pig Kart Racing');
    click('Start race');
    step(1000);
    done('kart'); close();
    open('casino', 'Piggy Claw Machine');
    click('Drop claw');
    step(32);
    click('← Nudge'); click('← Nudge'); click('← Nudge'); click('← Nudge'); click('← Nudge'); click('← Nudge'); click('← Nudge');
    click('Drop claw');
    step(32);
    click('Nudge →');
    click('Drop claw');
    step(35);
    done('claw'); close();
    check(pc.G.playtime.items.starPlush === 1, 'Claw prize missing');
    const before = pc.G.coins;
    document.querySelector('#playtimeInventory').click();
    click('Display', [...dialog.querySelectorAll('main p')].find(p => p.textContent.includes('Star plush')));
    check(pc.G.buildings.some(b => b.house?.items.some(i => i.k === 'playtimeStar')), 'Prize not displayed');
    check(pc.G.coins === before, 'Display charged coins');
    close();
    open('mochibakery', 'Poke’s Piggy Bakery');
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < i + 2; j++) key('1');
      step(70); click('Take out of oven');
    }
    done('bakery'); close();
    check(venues.mochibakery.rev === 15 && pc.G.playtime.items.cake === 3, 'Bakery integration');
    open('garden', 'Mochi’s Garden Harvest');
    const veg = pc.G.veg;
    click('Start shift');
    for (let i = 1; i <= 6; i++) { key(String(i)); key(String(i)); }
    step(175);
    for (let i = 1; i <= 6; i++) key(String(i));
    done('farm'); close();
    check(pc.G.veg === veg + 12, 'Farming did not supply the town');
    open('police', 'Pig City Detective Agency');
    click('Mochi');
    dialog.querySelector('select').value = 'Mochi';
    click('Close the case');
    done('detective'); close();
    open('school', 'Pig Space Agency');
    key('3'); key('2'); key('1');
    click('Launch to the Moon');
    click('Scan next sector');
    key('1'); key('2'); key('4');
    done('space'); close();
    open('resortpool', 'Cavy Ice Skating');
    click('Start routine');
    for (let i = 0; i < 8; i++) { step(40); key('1'); }
    done('skating'); close();
    open('townhall', 'Festival Stage');
    for (let i = 0; i < 3; i++) {
      click('Ready to perform');
      for (let j = 0; j < i + 3; j++) key('1');
    }
    done('festival'); close();
    open('casino', 'Whack-a-Carrot');
    click('Start');
    key('1'); step(610);
    done('carrot'); close();
    open('misomarket', 'Pig City Supermarket');
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < 2 + round; i++) key('1');
      if (round === 1) click('Restock shelves');
      click('Bag groceries'); click((2 + round * 3) + ' coins');
    }
    done('market'); close();
    for (const [venue, game] of [['wheekcoffee', 'Cavy Café'], ['flowers', 'Flower Boutique']]) {
      open(venue, game);
      for (let i = 0; i < 9; i++) key('1');
      done(game); close();
    }
    const scores = {...pc.G.playtime.scores};
    const coins = pc.G.coins;
    open('dealer', 'Pig Kart Racing');
    click('Start race');
    click('Playtime menu');
    step(1200);
    close();
    check(pc.G.coins === coins, 'Leaving a round granted a reward');
    document.querySelector('#playtimeInventory').click();
    click('Sell for 4 coins');
    close();
    check(pc.G.playtime.items.cake === 2 && pc.G.coins === coins + 4, 'Inventory sale did not settle');
    return { scores, coins: pc.G.coins, veg: pc.G.veg, selection: pc.selectedPig,
      skills: pc.G.playtime.skills, tickets: pc.G.playtime.tickets, cropStock: pc.G.playtime.crops };
  })()`);
  assert.deepEqual(Object.keys(records.scores).sort(),
    ['bakery', 'cafe', 'carrot', 'claw', 'detective', 'farm', 'festival', 'flowers', 'kart', 'market', 'paint', 'skating', 'space']);
  assert.equal(records.selection, initial.selection);
  assert.ok(records.coins > initial.coins);
  await load();
  const saved = await run(`(() => {
    const town = __pc.G;
    return { scores: town.playtime.scores, coins: town.coins, veg: town.veg, skills: town.playtime.skills, tickets: town.playtime.tickets, cropStock: town.playtime.crops,
      painting: town.arts.artwork[${artwork}].playerCanvas,
      prize: town.buildings.some(b => b.house?.items.some(i => i.k === 'playtimeStar')),
      cloudRoundTrip: JSON.parse(window.pigTown.text()).playtime.scores };
  })()`);
  assert.deepEqual(saved.scores, records.scores);
  assert.deepEqual(saved.cloudRoundTrip, records.scores);
  assert.equal(saved.coins, records.coins);
  assert.equal(saved.veg, records.veg);
  assert.deepEqual(saved.skills, records.skills);
  assert.equal(saved.tickets, records.tickets);
  assert.deepEqual(saved.cropStock, records.cropStock);
  assert.match(saved.painting, /^[0-7]{192}$/);
  assert.equal(saved.prize, true);
  const expanded = await run(`(() => {
    const pc = __pc, dialog = document.querySelector('#playtimeDialog');
    const button = name => [...dialog.querySelectorAll('button')].find(b => b.textContent === name);
    const click = name => { const b = button(name); if (!b || b.disabled) throw Error('Unavailable: ' + name); b.click(); };
    const selectVenue = type => {
      const venue = [...pc.G.buildings, ...pc.G.city, ...(pc.G.park?.rides || [])].find(b => b.type === type);
      pc.setView(venue.map); pc.select(venue); document.querySelector('#bPlaytime').click();
    };
    const start = (type, title) => { selectVenue(type); click(title); };
    const key = k => dialog.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    const close = () => click('Return to town');
    const queue = new Map(); let id = 0, time = performance.now();
    performance.now = () => time;
    window.requestAnimationFrame = cb => { queue.set(++id, cb); return id; };
    window.cancelAnimationFrame = n => queue.delete(n);
    const step = count => { for (let i = 0; i < count; i++) { time += 20; for (const [n, cb] of [...queue]) if (queue.delete(n)) cb(time); } };
    Math.random = () => 0;
    const results = {};
    const done = id => { results[id] = Boolean(button('Play again')); close(); };
    for (const [id, label] of [['maze','Cavy Garden Maze'], ['snake','Vegetable Snake'], ['bricks','Piggy Brick Breaker'],
      ['rhythm','Wheek Street Rhythm'], ['platform','Guinea Pig Platformer'], ['blocks','Puzzle Blocks'], ['runner','Endless Runner']]) {
      start('playarcade', label); click('Start game');
      if (id === 'bricks') { click('Pause'); step(2500); if (button('Play again')) throw Error('Paused round advanced'); click('Resume'); }
      if (id === 'rhythm') for (let i = 0; i < 10; i++) { step(15); key('1'); }
      step(2500); done(id);
    }
    start('playarcade', 'Memory Match'); click('Start game');
    const cards = Array.from({ length: 12 }, (_, i) => i % 6);
    for (let i = 11; i > 0; i--) [cards[0], cards[i]] = [cards[i], cards[0]];
    for (let k = 0; k < 6; k++) cards.forEach((value, i) => { if (value === k) click('Card ' + (i + 1)); });
    done('memory');
    start('playarcade', 'Vegetable Match-3'); click('Start game');
    const board = dialog.querySelector('main canvas'), rect = board.getBoundingClientRect();
    for (let i = 0; i < 32 && !button('Play again'); i++) board.dispatchEvent(new PointerEvent('pointerdown', {
      clientX: rect.left + rect.width / 6 * (i % 2 + .5), clientY: rect.top + rect.height / 12 }));
    done('match');
    start('townhall', 'Pig City Construction Crew'); click('Start blueprint');
    ['Timber','Brick','Glass','Timber'].forEach((material, i) => { click(material); click('Slot ' + (i + 1)); });
    done('construction');
    pc.G.clock = 8 * 240;
    start('townhall', 'Pig City Construction Crew');
    const blueprint = dialog.querySelector('main select');
    blueprint.selectedIndex = 1; blueprint.dispatchEvent(new Event('change'));
    click('Start blueprint');
    ['Glass','Tile','Brick','Glass','Brick','Tile'].forEach((material, i) => { click(material); click('Slot ' + (i + 1)); });
    results.repaired = [...pc.G.buildings, ...pc.G.city].some(b => b.playtimeRepaired === 9);
    done('repairRound');
    start('post', 'Piggy Delivery Service'); click('Begin delivery'); key('1'); step(2300); done('delivery');
    for (const [id, name] of [['adventure', 'Miso’s Adventure Course'], ['berries', 'Toki’s Berry Rush']]) {
      start('park', name); click('Start game'); click('Right'); step(2200); done(id);
    }
    const designHome = { type: 'hutch', map: 'home', x: 15, y: 5 };
    pc.G.buildings.unshift(designHome);
    start('furniture', 'Piggy Interior Design');
    click('Bed · 24'); click('Tile 1'); click('Plant · 12'); click('Tile 4'); click('Rug · 10'); click('Tile 9');
    click('Save design');
    const designed = designHome.house;
    results.savedDesign = ['bed','plant','rug'].every(kind => designed.items.some(it => it.k === kind && !it.starter));
    if (!results.savedDesign) throw Error(dialog.querySelector('[role=status]').textContent);
    done('design');
    pc.setView('park');
    pc.G.park.rides.push({ type: 'pplush', map: 'park', x: 5, y: 5 });
    for (const [id, name] of [['rings','Ring Toss'], ['balloons','Balloon Popping'], ['bumper','Bumper Cars'],
      ['coaster','Coaster Reaction'], ['basketball','Carnival Basketball']]) {
      start('pplush', name); click('Start game');
      if (button('Throw')) { for (let i = 0; i < 6; i++) { step(18); click('Throw'); } }
      else if (button('Brace')) { for (let i = 0; i < 6; i++) { step(18); click('Brace'); } }
      else { step(60); click('Left'); }
      step(1900); done(id);
    }
    document.querySelector('#playtimeCenter').click();
    results.catalog = Boolean(button('Memory Match')) && Boolean(button('Whack-a-Carrot'));
    close();
    const arcade = pc.G.buildings.find(b => b.type === 'playarcade');
    pc.goInside(arcade); pc.enterRoom('Main room'); pc.draw();
    const scene = document.querySelector('#c'), r = scene.getBoundingClientRect();
    scene.dispatchEvent(new MouseEvent('click', { clientX: r.left + r.width * 71 * 1.6 / 640, clientY: r.top + r.height * 87 * 1.6 / 440 }));
    results.cabinet = dialog.open && dialog.querySelector('h2').textContent === 'Cavy Garden Maze';
    if (dialog.open) close();
    const data = PigPlaytime.state({});
    let earned = 0, tickets = 0, goods = 0;
    for (let i = 0; i < 24; i++) {
      const reward = PigPlaytime.track(data, { day: 1, game: 'rings', pigId: 1 }, 200, { coins: 20, quantity: 1, item: 'plush' });
      earned += reward.coins || 0; tickets += reward.tickets; goods += reward.item ? 1 : 0;
    }
    results.rewardLimits = earned === 100 && tickets === 450 && goods === 18 && data.recent.length === 12;
    results.progression = data.achievements.rings === 1 && data.boards.rings[1] === 200 && data.challenges.weekly.claimed;
    const nextDay = PigPlaytime.track(data, { day: 2, game: 'rings', pigId: 1 }, 200, { coins: 20 });
    results.reset = nextDay.coins === 20 && data.challenges.daily.period === 2 && data.challenges.weekly.claimed;
    return results;
  })()`);
  for (const [game, completed] of Object.entries(expanded)) assert.equal(completed, true, game);
  assert.deepEqual(errors, []);
  console.log('Playtime browser passed: original games, arcade and midway, town jobs, pause, art, rewards, and save reload.');
  app.exit(0);
}).catch(error => { console.error(error); app.exit(1); });
