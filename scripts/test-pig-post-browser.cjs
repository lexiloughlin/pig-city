// Pig Post in the game page: the office opens with its own account, mail moves created -> accepted -> sorting ->
// out_for_delivery -> delivered with real staff, a carrier walks the round, gifts reach recipients, mail to a pig who
// has left is returned with its gift refunded, mail-order bales come back as a parcel, the mailbox shows the
// player's post, all three level layouts draw, functional furniture adds a station, closing an office keeps the
// mail, and the mail survives a reload. Run with: npx electron scripts/test-pig-post-browser.cjs
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const data = mkdtempSync(path.join(tmpdir(), 'pigcity-pig-post-'));
app.setPath('userData', data);
app.on('quit', () => rmSync(data, { recursive: true, force: true }));
app.whenReady().then(async () => {
  let win, code = 0;
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { backgroundThrottling: false } });
    const wc = win.webContents;
    wc.on('console-message', e => { if (/Uncaught|draw failed|update failed|init failed/.test(e.message)) errors.push(e.message); });
    const load = () => win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    await load();
    const result = await wc.executeJavaScript(`(async () => {
      const pc = __pc, G = pc.G, verify = (ok, message) => { if (!ok) throw Error(message); };
      const wait = ms => new Promise(r => setTimeout(r, ms));
      pc.pause();
      document.getElementById('tutorial').hidden = true;
      const PLAYER = { type: 'player', id: 'mayor', name: 'The Mayor' };
      G.coins = 1000; G.hay = 200;
      const b = { type: 'post', x: 12, y: 8, t: 0, trackingId: crypto.randomUUID() };
      G.buildings.push(b);
      const staff = G.pigs.filter(p => p.age >= 90).slice(0, 3);
      verify(staff.length === 3, 'Three adults to staff the office');
      const clockIn = () => { for (const [i, p] of staff.entries()) { p.job = { x: b.x, y: b.y, slot: i }; p.working = true; p.trip = null; } };
      clockIn();
      const someone = G.pigs.find(p => !staff.includes(p)) || G.pigs[G.pigs.length - 1];
      const item = id => G.postV1.items.find(m => m.id === id);
      // a letter and a coin gift from the player to a resident
      const coins0 = G.coins, sav0 = pc.bankAcc ? null : null;
      const letter = pc.sendMail('letter', PLAYER, { type: 'pig', id: someone.id, name: someone.name }, 'Hello from the mayor');
      verify(letter && letter.status === 'created' && G.coins === coins0 - 1, 'Posting a letter charges the 1 coin fee');
      const gift = pc.sendMail('gift', PLAYER, { type: 'pig', id: someone.id, name: someone.name }, 'A present', { item: 'hay', qty: 5 });
      verify(gift && G.hay === 195 && G.coins === coins0 - 4, 'A gift parcel takes the gift and the 3 coin fee up front');
      verify(!pc.sendMail('gift', PLAYER, { type: 'pig', id: someone.id, name: someone.name }, 'Too much', { item: 'hay', qty: 999 }), 'Cannot post goods you do not have');
      verify(G.coins === coins0 - 4 && G.hay === 195, 'A refused post takes nothing');
      // the office opens and the counter accepts
      G.time = 1000; pc.postTick(1); clockIn(); pc.postTick(1);
      verify(b.post && b.post.version === 1, 'The office opens with its own account');
      verify(item(letter.id).status !== 'created' && b.post.revenue === 4, 'Counter accepted both items and took the postage');
      // sorting, then a carrier walks the round (one second of post office time per step)
      const run = (done, seconds) => { for (let t = 0; t < seconds && !done(); t++) { G.time += 1; clockIn(); pc.postTick(1); for (const p of G.pigs.filter(q => q.mailRun)) for (let k = 0; k < 20 && p.mailRun; k++) pc.mailRunTick(p, .05); } };
      run(() => ['sorting', 'out_for_delivery', 'delivered'].includes(item(letter.id).status), 30);
      verify(item(letter.id).status !== 'accepted', 'Sorting started');
      run(() => item(letter.id).status !== 'sorting', 30);
      verify(['out_for_delivery', 'delivered'].includes(item(letter.id).status) && item(letter.id).carrier !== 'van', 'A carrier took the letter out on foot');
      run(() => item(letter.id).status === 'delivered' && item(gift.id).status === 'delivered', 600);
      verify(item(letter.id).status === 'delivered' && item(gift.id).status === 'delivered', 'Both items delivered');
      verify(G.hay === 200, 'The gift reached the household pantry');
      // returns: the recipient leaves before delivery
      const ghost = { type: 'pig', id: 'gone-pig', name: 'Gone Pig' };
      const lost = pc.sendMail('gift', PLAYER, { type: 'pig', id: someone.id, name: someone.name }, 'Bye', { item: 'coins', qty: 10 });
      const keep = G.pigs.indexOf(someone); G.pigs.splice(keep, 1);
      const before = G.coins;
      G.time += 1; clockIn(); pc.postTick(1); G.time += 1; pc.postTick(1);
      verify(item(lost.id).status === 'returned' && G.coins === before + 10, 'Mail to a pig who left is returned with its gift refunded');
      G.pigs.splice(keep, 0, someone);
      // mail to the player goes to the PO box by van
      const note = pc.sendMail('notice', { type: 'city', id: 'cityhall', name: 'Town Hall' }, PLAYER, 'Test notice');
      run(() => item(note.id).status === 'delivered', 120);
      verify(item(note.id).status === 'delivered', 'City notice delivered to the player');
      document.getElementById('mailBtn').click();
      verify(/Test notice/.test(document.getElementById('mailBox').textContent), 'Mailbox shows the notice');
      verify(item(note.id).read === true, 'Opening the mailbox marks mail read');
      const form = document.getElementById('mailForm'), beforeSend = G.coins;
      form.elements.namedItem('to').value = 'pig:' + someone.trackingId;
      form.elements.namedItem('text').value = 'Sent from the mailbox';
      form.requestSubmit();
      verify(G.coins === beforeSend - 1 && G.postV1.items.some(m => m.text === 'Sent from the mailbox' && m.to.id === someone.trackingId), 'Mailbox sends a paid letter to a stable resident identity');
      document.getElementById('mailClose').click();
      for (let attempt = 0; attempt < 20 && document.getElementById('mailBox').open; attempt++) await wait(20);
      verify(!document.getElementById('mailBox').open, 'Mailbox closed before opening another venue');
      // mail order to a Hay Mill
      const mill = { type: 'haymill', x: 3, y: 12, t: 0, trackingId: crypto.randomUUID() };
      G.buildings.push(mill); pc.millTick(5); mill.mill.bales = 3;
      const order = pc.sendMail('order', PLAYER, { type: 'business', id: mill.trackingId, name: 'Small Hay Mill' }, '2');
      run(() => item(order.id).status === 'delivered', 600);
      verify(item(order.id).status === 'delivered' && mill.mill.bales === 1, 'The mill filled the order from its bales');
      const parcel = G.postV1.items.find(m => m.kind === 'parcel' && m.from.id === mill.trackingId);
      verify(parcel && parcel.gift.item === 'hay' && parcel.gift.qty === 4, 'A parcel of hay is on its way back');
      // layouts and furniture
      for (const lv of [1, 2, 3]) {
        b.lvl = lv;
        verify(pc.workplaceLayout('post', b).stations.length === PigPost.LEVELS[lv].workers, 'Level ' + lv + ' has a station per worker');
        pc.select(b); document.getElementById('goInBtn').click(); await wait(400);
        verify(pc.curCats()[0][0] === 'post', 'Post furniture tab inside the office (level ' + lv + ', tab ' + pc.curCats()[0][0] + ', mailbox open ' + document.getElementById('mailBox').open + ', selected building ' + document.getElementById('bName').textContent + ', enter hidden ' + document.getElementById('goInBtn').hidden + ')');
        document.querySelector('[data-v="home"]').click(); await wait(200);
      }
      b.lvl = 1; b.room = b.room || { wall: 0, floor: 0, items: [] }; b.room.items = b.room.items || [];
      b.room.items.push({ k: 'post-sorting-desk', x: 2, y: 4 });
      verify(PigPost.staff(b).sorter === 2, 'A placed sorting desk adds a sorting station');
      pc.select(b); pc.renderPostBox(b);
      verify(/Neighborhood Post Office/.test(document.getElementById('millBox').textContent), 'Post panel shows the office');
      // closing keeps the mail
      const pending = pc.sendMail('letter', PLAYER, { type: 'pig', id: someone.id, name: someone.name }, 'Later');
      G.time += 1; clockIn(); pc.postTick(1);
      pc.closePost(b);
      verify(item(pending.id).status === 'created' && item(pending.id).office === null, 'Closing an office hands its mail back to wait');
      return { mail: JSON.parse(JSON.stringify(G.postV1)), office: JSON.parse(JSON.stringify(b.post)), officeId: b.trackingId };
    })()`);
    assert.ok(result.mail.items.length > 0);
    await wc.executeJavaScript('__pc.save()');
    await load();
    const after = await wc.executeJavaScript(`(() => ({mail: __pc.G.postV1, office: __pc.G.buildings.find(b => b.trackingId === ${JSON.stringify(result.officeId)})?.post}))()`);
    assert.deepEqual(after, { mail: result.mail, office: result.office }, 'Mail identities, status, read flags, and office accounts survive a reload');
    assert.deepEqual(errors, []);
    console.log('pig post browser: all checks passed');
  } catch (e) { console.error(e); code = 1; }
  finally { if (win) win.destroy(); app.exit(code); }
});
