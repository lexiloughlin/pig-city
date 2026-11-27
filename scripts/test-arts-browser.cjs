// Exercise the real game with a disposable browser profile and no network.
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

app.setPath('userData', mkdtempSync(path.join(tmpdir(), 'pigcity-arts-')));
app.whenReady().then(async () => {
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, reply) => reply({ cancel: true }));
    const w = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
    w.webContents.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed/.test(event.message)) errors.push(event.message);
    });
    await w.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    const run = async code => {
      try { return await w.webContents.executeJavaScript(code); }
      catch (error) { throw Error(errors.join('\n') || error.message); }
    };
    const setup = await run(`(() => {
      const pc = __pc;
      const clickTile = (type, x, y) => {
        pc.setTool(type);
        const p = pc.toScr(x + .15, y + .15);
        document.querySelector('canvas#c, #stage canvas').dispatchEvent(new MouseEvent('click', {clientX:p.x, clientY:p.y, bubbles:true}));
      };
      pc.pause(); pc.G.coins = 600;
      // Building tools yield to visible pigs, so keep the placement tiles clear.
      const positions = pc.G.pigs.map(p => [p.x, p.y]);
      for (const p of pc.G.pigs) p.x = p.y = -2000;
      pc.draw();
      clickTile('artstudio', 7, 3);
      clickTile('artgallery', 10, 5);
      pc.G.pigs.forEach((p, i) => { [p.x, p.y] = positions[i]; });
      const studio = pc.G.buildings.find(b => b.type === 'artstudio');
      const gallery = pc.G.buildings.find(b => b.type === 'artgallery');
      window.fixture = { studio, gallery };
      if (!studio || !gallery) return { placed: false };
      pc.goInside(studio); pc.enterRoom('Painting room'); pc.draw();
      pc.goInside(gallery); pc.enterRoom('Main exhibition'); pc.draw();
      pc.setView('home');
      return { placed: true, emma: pc.G.pigs.filter(p => p.emma && p.skin.beret).length, coins: pc.G.coins };
    })()`);
    assert.deepEqual(setup, { placed: true, emma: 1, coins: 400 });
    const result = await run(`(() => {
      const pc = __pc, { studio, gallery } = fixture;
      const pupil = pc.G.pigs.find(p => p.name === 'Toki');
      const worker = pc.G.pigs.find(p => p !== pupil && !p.emma);
      const child = pc.G.pigs.find(p => p !== pupil && p !== worker && !p.emma);
      child.age = 0;
      child.trait = 'fancy';
      child.leaveH = 7;
      child.backH = 20;
      pc.G.bank.acc[child.id] = { chk: 500, sav: 0, loan: null, score: 650, late: 0, inc: 0, wage: 0 };
      pc.hire(worker, gallery, true, 2);
      pc.openArts(studio, 'Studio');
      const book = [...document.querySelectorAll('#artsContent button')].find(b => b.textContent === 'Book with town coins');
      const select = book.parentElement.querySelector('select');
      select.value = pupil.id;
      book.click();
      document.querySelector('#artsDialog').close();
      for (let i = 0; i < 420; i++) {
        Object.assign(pc.G, {hay: 100, water: 100, veg: 100});
        pc.tick(.25);
      }
      const s = pc.G.arts;
      const session = Object.values(s.bookings).find(q => q.students.some(p => p.pig === pupil.id));
      const student = session?.students.find(p => p.pig === pupil.id);
      const childSession = Object.values(s.bookings).find(q => q.students.some(p => p.pig === child.id));
      const childBooking = childSession?.students.find(p => p.pig === child.id);
      return { state: session?.state, taught: session?.taught, artwork: student?.artwork, childBooking: !!childBooking, wages: pc.artAt(gallery).totals.wages, stock: Object.values(s.artwork).filter(w => w.status === 'available').length };
    })()`);
    assert.equal(result.state, 'completed');
    assert.equal(result.taught, true);
    assert.ok(result.artwork);
    assert.ok(result.childBooking);
    assert.ok(result.wages > 0);
    assert.ok(result.stock > 0);
    const purchase = await run(`(() => {
      const pc = __pc, { gallery } = fixture;
      pc.openArts(gallery, 'Gallery');
      const listing = Object.values(pc.G.arts.artwork).find(w => w.display === gallery.artProperty && w.status === 'available');
      const cash = pc.G.coins;
      const price = listing.ask;
      const buy = [...document.querySelectorAll('#artsContent button')].find(b => b.textContent.startsWith('Buy for'));
      buy.click();
      [...document.querySelectorAll('#artsContent nav button')].find(b => b.textContent === 'Collection').click();
      document.querySelector('#artsContent section select').selectedIndex = 1;
      [...document.querySelectorAll('#artsContent button')].find(b => b.textContent === 'Save display location').click();
      const home = pc.G.buildings.find(b => b.artProperty === listing.display);
      pc.goInside(home); pc.draw();
      pc.save();
      return { artwork: listing.id, owner: listing.owner, display: listing.display, charged: cash - pc.G.coins, price };
    })()`);
    assert.equal(purchase.owner, 'player');
    assert.ok(purchase.display);
    assert.equal(purchase.charged, purchase.price);
    const loaded = new Promise(resolve => w.webContents.once('did-finish-load', resolve));
    w.reload();
    await loaded;
    const restored = await run(`({ emma: __pc.G.pigs.filter(p => p.emma).length, art: __pc.G.arts.artwork[${purchase.artwork}] })`);
    assert.equal(restored.emma, 1);
    assert.equal(restored.art.owner, 'player');
    assert.equal(restored.art.display, purchase.display);
    const commissions = await run(`(() => {
      const pc = __pc;
      const studio = pc.G.buildings.find(b => b.type === 'artstudio');
      const gallery = pc.G.buildings.find(b => b.type === 'artgallery');
      pc.openArts(studio, 'Commissions');
      const cash = pc.G.coins;
      [...document.querySelectorAll('#artsContent button')].find(b => b.textContent === 'Place commission').click();
      document.querySelector('#artsDialog').close();
      const order = Object.values(pc.G.arts.commissions).find(q => q.customer === 'player');
      const paid = cash - pc.G.coins;
      for (let i = 0; i < 240; i++) {
        Object.assign(pc.G, {hay: 100, water: 100, veg: 100});
        pc.tick(.25);
      }
      const art = pc.G.arts.artwork[order.artwork];
      const account = pc.artAt(gallery);
      const teacher = pc.G.pigs.find(p => p.emma);
      const listing = PigArts.create(pc.G.arts, teacher, 2, 1, account.id);
      PigArts.list(listing, account.id, account);
      const customer = pc.G.pigs.find(p => p.name === 'Toki');
      const wallet = pc.artWallet(customer.id);
      wallet.balance = 100;
      const price = listing.ask, balance = pc.artAt(gallery).balance;
      const bought = pc.artBuy(gallery, listing, customer.id);
      return { state: order.state, owner: art?.owner, coats: art?.reference?.coats.length,
        paid, expected: order.price, escrow: order.balance, bought, citizenCharged: 100 - wallet.balance,
        credited: pc.artAt(gallery).balance - balance, price };
    })()`);
    assert.equal(commissions.state, 'delivered');
    assert.equal(commissions.owner, 'player');
    assert.equal(commissions.coats, 1);
    assert.equal(commissions.paid, commissions.expected);
    assert.equal(commissions.escrow, 0);
    assert.equal(commissions.bought, true);
    assert.equal(commissions.citizenCharged, commissions.price);
    assert.equal(commissions.credited, commissions.price);
    const auction = await run(`(() => {
      const pc = __pc, s = pc.G.arts;
      const gallery = pc.G.buildings.find(b => b.type === 'artgallery');
      const account = pc.artAt(gallery);
      const teacher = pc.G.pigs.find(p => p.emma);
      const work = PigArts.create(s, teacher, 1, 9, account.id);
      PigArts.list(work, account.id, account);
      pc.save();
      pc.G.clock = 8 * 240 + 100;
      s.lastEvent = { 0: 7, 5: 5, 8: 1 };
      pc.artTick();
      const event = s.exhibitions['9:6'];
      const lot = s.artwork[event?.lot];
      if (!lot) return { lot: false };
      pc.openArts(gallery, 'Events');
      const price = +document.querySelector('[aria-label="Auction bid"]').value;
      [...document.querySelectorAll('#artsContent button')].find(b => b.textContent === 'Place bid').click();
      document.querySelector('#artsDialog').close();
      const cash = pc.G.coins, charity = s.charity.balance;
      pc.G.clock = event.end;
      pc.artTick();
      pc.artTick();
      return { lot: true, owner: lot.owner, charged: cash - pc.G.coins, donated: s.charity.balance - charity, price };
    })()`);
    assert.equal(auction.lot, true);
    assert.equal(auction.owner, 'player');
    assert.equal(auction.charged, auction.price);
    assert.equal(auction.donated, Math.floor(auction.price * .1));
    const downtown = await run(`(() => {
      const pc = __pc;
      const studio = pc.G.buildings.find(b => b.type === 'artstudio');
      pc.G.buildings.splice(pc.G.buildings.indexOf(studio), 1);
      Object.assign(studio, { map: 'city', x: 6, y: 2 });
      pc.G.city.push(studio);
      const pupil = pc.G.pigs.find(p => p.name === 'Toki'), teacher = pc.G.pigs.find(p => p.emma);
      pupil.job = null; pupil.noJob = true;
      for (const pig of [pupil, teacher]) Object.assign(pig, { loc: 'home', trip: null, x: 1200, y: 500, car: { m: 'sport', c: '#e0483f' }, food: 100, water: 100, health: 100, joy: 100, artVisit: null });
      pc.G.arts.stock = 10;
      pc.G.lastDay = 10;
      pc.G.clock = 9 * 240;
      pc.artTick();
      pc.openArts(studio, 'Studio');
      const button = [...document.querySelectorAll('#artsContent button')].find(b => b.textContent === 'Book with town coins');
      button.parentElement.querySelector('select').value = pupil.id;
      button.click();
      document.querySelector('#artsDialog').close();
      let traveled = false;
      for (let i = 0; i < 155; i++) {
        Object.assign(pc.G, { hay: 100, water: 100, veg: 100 });
        pc.tick(.25);
        traveled ||= pupil.trip?.to === 'city';
      }
      const booking = Object.values(pc.G.arts.bookings).find(q => q.day === 10 && q.students.some(student => student.pig === pupil.id));
      return { traveled, state: booking?.state, taught: booking?.taught };
    })()`);
    assert.deepEqual(downtown, { traveled: true, state: 'completed', taught: true });
    const autonomous = await run(`(() => {
      const pc = __pc, s = pc.G.arts;
      const gallery = pc.G.buildings.find(b => b.type === 'artgallery');
      const buyer = pc.G.pigs.find(p => p.name === 'Toki');
      Object.assign(buyer, { loc: 'home', trip: null, job: null, noJob: true, artVisit: null, artGalleryDay: 0,
        x: gallery.x * pc.T - 21, y: (gallery.y + 2) * pc.T + 7,
        health: 100, food: 100, water: 100, joy: 100, trait: 'fancy' });
      pc.artWallet(buyer.id).balance = 1000;
      const account = pc.artAt(gallery);
      const teacher = pc.G.pigs.find(p => p.emma);
      const work = PigArts.create(s, teacher, 3, 10, account.id);
      PigArts.list(work, account.id, account);
      pc.save();
      pc.G.clock = 9 * 240 + 90;
      const before = pc.artAt(gallery).totals.visitors;
      for (let i = 0; i < 28; i++) pc.tick(.25);
      const artwork = Object.values(s.artwork).find(work => work.owner === buyer.id && work.history.length > 1 && work.history.at(-1).day === 10);
      return { arrived: buyer.artGalleryDay === 10, displayed: Boolean(artwork?.display), visitors: pc.artAt(gallery).totals.visitors - before };
    })()`);
    assert.equal(autonomous.arrived, true);
    assert.equal(autonomous.displayed, true);
    assert.ok(autonomous.visitors > 0);
    assert.deepEqual(errors, []);
    console.log('PASS arts browser: placement, interiors, scheduled lesson and artwork, wages, purchases, commissions, auction, downtown commute, autonomous collecting, display and reload');
    app.exit(0);
  } catch (error) {
    console.error(error, errors);
    app.exit(1);
  }
});
