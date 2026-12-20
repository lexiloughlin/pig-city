'use strict';
// Exercise real household UI and save/reload behavior with isolated Electron state.
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pigcity-households-'));
app.setPath('userData', profile);
app.on('quit', () => fs.rmSync(profile, { recursive: true, force: true }));

app.whenReady().then(async () => {
  let win;
  let code = 0;
  try {
    session.defaultSession.webRequest.onBeforeRequest(
      { urls: ['http://*/*', 'https://*/*'] },
      (_, done) => done({ cancel: true }),
    );
    win = new BrowserWindow({
      show: false,
      width: 1280,
      height: 900,
      webPreferences: { backgroundThrottling: false },
    });
    const wc = win.webContents;
    const errors = [];
    wc.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed|ReferenceError|TypeError/.test(event.message)) {
        errors.push(event.message);
      }
    });
    const run = js => wc.executeJavaScript(js);
    await win.loadFile(path.join(__dirname, '../index.html'), {
      query: { debug: '1', paused: '1' },
    });

    const setup = await run(`(() => {
      const pc = __pc;
      pc.pause();
      document.getElementById('tutorial').hidden = true;
      const G = pc.G;
      G.buildings = G.buildings.filter(b => b.type === 'hutch');
      if (G.buildings.length < 2) {
        G.buildings = [
          { type: 'hutch', x: 1, y: 1, t: 0, lvl: 1, rot: 0 },
          { type: 'hutch', x: 4, y: 1, t: 0, lvl: 1, rot: 0 },
        ];
      } else {
        G.buildings = G.buildings.slice(0, 2).map((b, i) => ({ ...b, x: i ? 4 : 1, y: 1, lvl: 1 }));
      }
      G.buildings.forEach((b, i) => {
        b.trackingId = ['10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000012'][i];
        b.room = { wall: 0, floor: 0, items: [] };
      });
      G.pigs = G.pigs.slice(0, 4);
      while (G.pigs.length < 9) {
        const i = G.pigs.length + 1;
        G.pigs.push({
          id: 100 + i,
          name: 'House Pig ' + i,
          trackingId: '20000000-0000-4000-8000-' + String(i).padStart(12, '0'),
          skin: { base: '#fff6e9', ear: '#dba294', eyePatch: '#b7835d', cheek: '#e3b48a', chin: '#fff6e9', blaze: '#fff6e9' },
          x: 260 + i * 10,
          y: 220,
          tx: 260 + i * 10,
          ty: 220,
          wait: 1,
          face: 1,
          food: 85,
          water: 85,
          joy: 80,
          health: 100,
          age: 999,
          bday: 1,
          trait: 'brave',
          fav: 0,
          car: { m: 'bug', c: '#9bcbd1' },
        });
      }
      G.pigs.forEach((p, i) => {
        p.trackingId = p.trackingId || ('20000000-0000-4000-8000-' + String(i + 1).padStart(12, '0'));
      });
      G.households = { assignments: [], upkeep: [], chores: [], taxes: [] };
      G.coins = 20;
      PigLife.households(G);
      const assignments = pc.residents();
      return {
        pigCount: G.pigs.length,
        homes: G.buildings.map(b => b.trackingId),
        capacities: G.buildings.map(b => pc.residents ? 4 : 0),
        assignedCount: [...assignments.values()].length,
        householdAssignments: G.households.assignments,
      };
    })()`);

    assert.equal(setup.pigCount, 9);
    assert.equal(setup.assignedCount, 8, 'two level-1 houses should hold exactly eight pigs');
    assert.equal(setup.householdAssignments.length, 8);

    const household = await run(`(() => {
      const G = __pc.G;
      const homes = G.buildings;
      PigLife.upkeep(G, homes, 1);
      PigLife.generateChores(G, homes, 1);
      const counts = Object.fromEntries(homes.map(home => [
        home.trackingId,
        G.households.assignments.filter(a => a.propertyTrackingId === home.trackingId).length,
      ]));
      __pc.selectPig(G.pigs[0].id);
      const firstAssignment = G.households.assignments.find(a => a.pigTrackingId === G.pigs[0].trackingId);
      const upkeep = G.households.upkeep.find(u => u.propertyTrackingId === firstAssignment.propertyTrackingId);
      return {
        counts,
        chores: G.households.chores,
        taxOwed: upkeep.taxOwedCoins,
        householdText: document.getElementById('pHousehold').textContent,
        choreHidden: document.getElementById('choreBtn').hidden,
        taxHidden: document.getElementById('houseTaxBtn').hidden,
      };
    })()`);

    assert.equal(household.counts[setup.homes[0]], 4);
    assert.equal(household.counts[setup.homes[1]], 4);
    assert.equal(household.chores.length, 8);
    assert.ok(household.taxOwed >= 3);
    assert.match(household.householdText, /Clean|Tax owed|Home|Cavy/);
    assert.equal(household.choreHidden, false);
    assert.equal(household.taxHidden, false);

    await run(`document.getElementById('choreBtn').click()`);
    const afterChore = await run(`(() => {
      const G = __pc.G;
      const pig = G.pigs[0];
      const assignment = G.households.assignments.find(a => a.pigTrackingId === pig.trackingId);
      const upkeep = G.households.upkeep.find(u => u.propertyTrackingId === assignment.propertyTrackingId);
      const completed = G.households.chores.find(c => c.pigTrackingId === pig.trackingId && c.completed);
      return { cleanliness: upkeep.cleanliness, completed: !!completed };
    })()`);
    assert.equal(afterChore.completed, true);
    assert.ok(afterChore.cleanliness >= 100);

    await run(`document.getElementById('houseTaxBtn').click()`);
    const afterTax = await run(`(() => {
      const G = __pc.G;
      const pig = G.pigs[0];
      const assignment = G.households.assignments.find(a => a.pigTrackingId === pig.trackingId);
      const upkeep = G.households.upkeep.find(u => u.propertyTrackingId === assignment.propertyTrackingId);
      return { coins: G.coins, owed: upkeep.taxOwedCoins };
    })()`);
    assert.equal(afterTax.owed, 0);
    assert.ok(afterTax.coins < 20);

    await run(`__pc.save()`);
    const loaded = new Promise(resolve => wc.once('did-finish-load', resolve));
    win.reload();
    await loaded;

    const reopened = await run(`(() => {
      const G = __pc.G;
      __pc.pause();
      const homes = G.buildings.filter(b => b.type === 'hutch').slice(0, 2);
      const assignments = G.households?.assignments || [];
      const chores = G.households?.chores || [];
      const upkeep = G.households?.upkeep || [];
      const secondHomeId = homes[1]?.trackingId;
      return {
        homeCount: homes.length,
        assignedCount: assignments.length,
        secondHomeResidents: assignments.filter(a => a.propertyTrackingId === secondHomeId).length,
        completedChoreCount: chores.filter(c => c.completed).length,
        upkeepCount: upkeep.length,
        coins: G.coins,
      };
    })()`);

    assert.equal(reopened.homeCount, 2);
    assert.equal(reopened.assignedCount, 8);
    assert.equal(reopened.secondHomeResidents, 4);
    assert.equal(reopened.completedChoreCount, 1);
    assert.equal(reopened.upkeepCount, 2);
    assert.ok(reopened.coins < 20);
    assert.deepEqual(errors, []);
    console.log('PASS household browser: two homes, 4-pig capacity each, assignments, chores, taxes, save and reopen');
  } catch (error) {
    console.error(error);
    code = 1;
  } finally {
    if (win) win.destroy();
    app.exit(code);
  }
});
