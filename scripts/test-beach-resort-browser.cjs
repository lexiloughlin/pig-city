// Wheek Beach Resort: atomic build, hotel/club/pool venues, activities,
// stable island/building identities, backup, duplicate prevention and reload.
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pig-city-beach-')));
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
  let win;
  try {
    session.defaultSession.webRequest.onBeforeRequest(
      { urls: ['http://*/*', 'https://*/*'] },
      (_, done) => done({ cancel: true }),
    );
    win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { backgroundThrottling: false } });
    const errors = [];
    win.webContents.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed/.test(event.message)) errors.push(event.message);
    });
    await win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });

    const result = await win.webContents.executeJavaScript(`(async () => {
      const pc = __pc;
      const check = (ok, message) => { if (!ok) throw Error(message); };
      document.getElementById('tutorial').hidden = true;
      pc.pause();
      const site = pc.planBeachResort();
      check(site, 'No beach resort site');
      const before = JSON.stringify(pc.G);
      try { pc.buildBeachResort(site); throw Error('Insufficient funds accepted'); }
      catch (error) { check(/need/.test(error.message), 'Wrong insufficient-funds error'); }
      check(JSON.stringify(pc.G) === before, 'Failed build changed town');

      pc.G.coins = 100000;
      const cost = pc.beachResortCost(site);
      const island = pc.buildBeachResort(site, 'Wheek Beach');
      check(island.kind === 'beach_resort', 'Beach island kind missing');
      check(island.trackingId, 'Beach island identity missing');
      check(pc.G.coins === 100000 - cost, 'Wrong beach resort charge');

      const hood = pc.hoods('city').find(h => h.island === island.id);
      check(hood && hood.preset === 'beach_resort', 'Beach resort district missing');
      check(pc.districtProfile(hood).kind === 'beach_resort', 'Beach resort profile missing');
      const grid = pc.walk('city', hood);
      for (const activity of ['stay', 'swim', 'sunbathe', 'shop', 'dance', 'music']) {
        check(pc.activitySpots('city', hood).some(spot => spot.k === activity), 'Missing beach activity ' + activity);
      }

      const hotel = pc.G.city.find(b => b.did === hood.id && b.type === 'beachhotel');
      const club = pc.G.city.find(b => b.did === hood.id && b.type === 'beachclub');
      const pool = pc.G.city.find(b => b.did === hood.id && b.type === 'beachpool');
      check(hotel && hotel.trackingId && club && club.trackingId && pool && pool.trackingId, 'Beach venues missing stable identities');
      pc.goIsland('city', island);
      pc.draw();

      const snapshot = JSON.stringify(pc.G);
      try { pc.buildBeachResort(site); throw Error('Duplicate accepted'); }
      catch (error) { check(/already exists/.test(error.message), 'Wrong duplicate error'); }
      check(JSON.stringify(pc.G) === snapshot, 'Duplicate build changed town');
      pc.save();

      return {
        id: island.id,
        trackingId: island.trackingId,
        cost,
        buildings: pc.G.city.filter(b => b.did === hood.id).length,
        activities: grid.spots.map(spot => spot.k),
      };
    })()`);

    const reloaded = await (async () => {
      await win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
      return win.webContents.executeJavaScript(`(() => {
        const island = __pc.G.islands.city.find(i => i.kind === 'beach_resort');
        return island ? { id: island.id, trackingId: island.trackingId, name: island.name } : null;
      })()`);
    })();

    if (!reloaded || reloaded.trackingId !== result.trackingId) throw Error('Beach resort did not reload with its stable identity');
    if (errors.length) throw Error(errors.join('\\n'));
    console.log(JSON.stringify({ passed: 'Beach resort atomic build, cost, hotel/club/pool, activities, stable identities, duplicate protection and reload', ...result, reloaded, errors }, null, 2));
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    if (win) win.destroy();
    app.exit(process.exitCode || 0);
  }
});
