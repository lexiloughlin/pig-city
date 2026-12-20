'use strict';
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pigcity-city-designs-'));
app.setPath('userData', profile);
app.on('window-all-closed', () => {});
app.on('quit', () => fs.rmSync(profile, { recursive: true, force: true }));

app.whenReady().then(async () => {
  let win, exitCode = 0;
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1440, height: 1000, webPreferences: { backgroundThrottling: false } });
    const wc = win.webContents;
    wc.on('console-message', event => { if (/Uncaught|init failed|draw failed|update failed/.test(event.message)) errors.push(event.message); });
    const run = code => wc.executeJavaScript(code);
    const load = () => win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    await load();
    await run(`__pc.pause(); PigOpening.run = () => false; PigOpening.stop(); document.getElementById('tutorial').hidden = true; __pc.G.progression.mode = 'sandbox';`);
    const result = await run(`(async () => {
      const p = __pc, $ = id => document.getElementById(id);
      const verify = (ok, message) => { if (!ok) throw Error(message); };
      const settle = () => new Promise(resolve => setTimeout(resolve, 30));
      const choose = code => {
        const control = [...document.querySelectorAll('#cityLayoutOptions .city-layout-radio')].find(input => input.value === code);
        verify(control, 'Missing design ' + code); control.click();
      };
      const designs = Object.keys(PigCityLayouts.catalog);
      verify(designs.length === 5, 'Five authored designs expected');
      const site = p.planSqueakville();
      verify(site, 'No initial shoreline site');
      const oldBuildings = JSON.stringify(p.G.buildings);
      const oldIds = p.G.pigs.map(pig => pig.trackingId).join(',');
      const oldCoins = p.G.coins;
      $('newTownBtn').click(); await settle();
      verify($('cityLayoutDialog').open, 'Layout chooser did not open');
      verify(document.querySelectorAll('#cityLayoutOptions .city-layout-radio').length === 6, 'Five new and one classic layout expected');
      choose('capital_square'); verify($('cityLayoutBuild').disabled, 'Insufficient funds allowed');
      $('cityLayoutCancel').click(); await settle();
      verify(p.G.coins === oldCoins && JSON.stringify(p.G.buildings) === oldBuildings && !p.G.islands.home.length, 'Cancel changed town');

      p.G.coins = 100000;
      $('newTownBtn').click(); await settle();
      choose('rosewood_gardens');
      const expected = p.squeakvilleCost(site, null, 'rosewood_gardens');
      const layout = p.presetLayout('rosewood_gardens', site.rot);
      $('cityLayoutName').value = 'Rosewood Test City';
      $('cityLayoutName').dispatchEvent(new Event('input', { bubbles: true }));
      verify(!$('cityLayoutBuild').disabled, 'Affordable build disabled');
      $('cityLayoutBuild').click(); await settle();
      const island = p.G.islands.home.find(i => i.designCode === 'rosewood_gardens');
      verify(island && island.name === 'Rosewood Test City' && island.designVersion === 1 && island.rotation === site.rot && island.trackingId, 'Saved island identity/design incorrect');
      verify(island.buildCost === expected && p.G.coins === 100000 - expected, 'Charge differs from saved price');
      const h = p.hoods('home').find(h => h.island === island.id);
      verify(h && h.preset === 'rosewood_gardens', 'District preset missing');
      const placed = p.G.buildings.filter(b => b.did === h.id);
      verify(placed.length === layout.items.length && placed.every(b => b.trackingId), 'Blueprint pieces missing stable identity');
      verify(placed.every((b,i) => b.type === layout.items[i].type && b.x === island.x + layout.items[i].x && b.y === island.y + layout.items[i].y), 'Built layout differs from preview');
      verify(JSON.stringify(p.G.buildings.slice(0, JSON.parse(oldBuildings).length)) === oldBuildings, 'Original buildings changed');
      verify(p.G.pigs.map(pig => pig.trackingId).join(',') === oldIds, 'Existing pigs changed');
      verify(site.bridge.every(tile => p.G.bridges.home.includes(tile.join(','))), 'Bridge missing');
      verify([...document.querySelectorAll('.vtab.isle')].some(t => t.textContent.includes('Rosewood Test City')), 'Island tab missing');
      const flags = p.walk('home',h);
      verify(flags.spots.length >= 3, 'Island activities unreachable');
      const checkpoint = PigSaveHistory.browser(localStorage).list().find(row => row.reason === 'before-construction');
      verify(checkpoint && JSON.parse(PigSaveHistory.browser(localStorage).read(checkpoint.id)).islands.home.length === 0, 'Pre-build checkpoint missing');
      const after = JSON.stringify(p.G);
      try { p.buildSqueakville(site, null, 'Duplicate', 'maple_market'); throw Error('Occupied site accepted'); }
      catch (error) { verify(/no longer clear/.test(error.message), 'Wrong occupied-site error: ' + error.message); }
      verify(JSON.stringify(p.G) === after, 'Rejected build changed town');
      for (const code of designs) for (let rotation=0; rotation<4; rotation++) {
        const rotated=p.presetLayout(code, rotation), visited=new Set(), roads=new Set(rotated.roads.map(t=>t.join(',')));
        for (const item of rotated.items) for (let dx=0;dx<p.sz(item.type);dx++) for(let dy=0;dy<p.sz(item.type);dy++) {
          const x=item.x+dx,y=item.y+dy,k=x+','+y;
          verify(x>=0 && y>=0 && x<rotated.w && y<rotated.h && !visited.has(k) && !roads.has(k), code+' collision at '+k);
          visited.add(k);
        }
      }
      p.save();
      return { id: island.id, trackingId: island.trackingId, buildings: placed.map(b => b.trackingId), cost: expected };
    })()`);

    if (process.argv[2]) {
      fs.mkdirSync(process.argv[2], { recursive: true });
      await run(`__pc.draw()`);
      fs.writeFileSync(path.join(process.argv[2], 'rosewood-built.png'), (await wc.capturePage()).toPNG());
    }
    await load();
    await run(`__pc.pause(); PigOpening.run = () => false; PigOpening.stop(); document.getElementById('tutorial').hidden = true;`);
    const restored = await run(`(()=>{const p=__pc,i=p.G.islands.home.find(i=>i.id===${result.id}),h=p.hoods('home').find(h=>h.island===i.id);return {trackingId:i.trackingId,designCode:i.designCode,designVersion:i.designVersion,buildCost:i.buildCost,buildings:p.G.buildings.filter(b=>b.did===h.id).map(b=>b.trackingId)};})()`);
    assert.deepEqual(restored, { trackingId: result.trackingId, designCode: 'rosewood_gardens', designVersion: 1, buildCost: result.cost, buildings: result.buildings });
    assert.deepEqual(errors, []);
    console.log('PASS City designs browser: chooser, funds, cancel, exact blueprint placement, linked bridge, original town preservation, stable identities, all rotations, rejected overlap and reload', result);
  } catch (error) {
    console.error(error, errors); exitCode = 1;
  } finally {
    win?.destroy();
    app.exit(exitCode);
  }
});
