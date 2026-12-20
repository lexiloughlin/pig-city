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
          trait: 'social',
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
    // Moving a pig: full homes are disabled; a home with a bed takes the pig offline.
    const thirdHome = '10000000-0000-4000-8000-000000000013';
    const offlineMove = await run(`(async () => {
      const G = __pc.G;
      const pig = G.pigs[0];
      __pc.selectPig(pig.id);
      const sel = document.getElementById('homeSel');
      const fullOption = [...sel.options].find(o => o.value === G.buildings[1].trackingId && !G.households.assignments.some(a => a.pigTrackingId === pig.trackingId && a.propertyTrackingId === o.value));
      G.buildings.push({ type: 'hutch', x: 7, y: 1, t: 0, lvl: 1, rot: 0, trackingId: '${thirdHome}', room: { wall: 0, floor: 0, items: [] } });
      __pc.residents();
      __pc.selectPig(pig.id);
      sel.value = '${thirdHome}';
      sel.dispatchEvent(new Event('change'));
      await new Promise(r => setTimeout(r, 50));
      return {
        hasAutomatic: sel.options[0].value === '' && /Automatic/.test(sel.options[0].text),
        fullDisabled: !!fullOption && fullOption.disabled,
        homeId: pig.homeId,
        assignment: G.households.assignments.find(a => a.pigTrackingId === pig.trackingId)?.propertyTrackingId,
        livesIn: __pc.residents().get(pig.id)?.trackingId,
      };
    })()`);
    assert.equal(offlineMove.hasAutomatic, true);
    assert.equal(offlineMove.fullDisabled, true, 'a full home cannot be chosen');
    assert.equal(offlineMove.homeId, thirdHome);
    assert.equal(offlineMove.assignment, thirdHome);
    assert.equal(offlineMove.livesIn, thirdHome, 'the pig sleeps in the chosen home');

    await run(`__pc.save()`);
    const reloadedMove = new Promise(resolve => wc.once('did-finish-load', resolve));
    win.reload();
    await reloadedMove;
    const afterMoveReload = await run(`(() => {
      const G = __pc.G; __pc.pause();
      const pig = G.pigs[0];
      return { homeId: pig.homeId, livesIn: __pc.residents().get(pig.id)?.trackingId,
        assignment: G.households.assignments.find(a => a.pigTrackingId === pig.trackingId)?.propertyTrackingId };
    })()`);
    assert.deepEqual(afterMoveReload, { homeId: thirdHome, livesIn: thirdHome, assignment: thirdHome });

    // Signed-in writes: a network failure is retried with the same operation ID and
    // expected version; a server rejection is not retried and the next try starts fresh.
    const cloud = await run(`(async () => {
      document.getElementById('tutorial').hidden = true;
      const G = __pc.G, calls = [], accepted = [];
      let mode = 'flaky', pending = null, version = 5;
      const townId = '90000000-0000-4000-8000-000000000001';
      window.pigCloud = {
        rpcContext: () => ({ townId, expectedVersion: version }),
        hasPendingCommand: () => !!pending,
        async townCommand(name, args) {
          const recovered = !!pending && pending.args.p_operation_id !== args.p_operation_id;
          pending ||= { name, args: { ...args, p_town_id: townId, p_expected_version: version } };
          const request = pending.args;
          calls.push({ name: pending.name, args: { ...request } });
          if (mode === 'down' || (mode === 'flaky' && calls.length === 1)) throw new TypeError('Failed to fetch');
          if (mode === 'reject') {
            pending = null;
            throw Object.assign(new Error('home_full: property has no open beds'), { code: 'P0001' });
          }
          const sim = structuredClone(G);
          const receipt = { town_id: townId, operation_id: request.p_operation_id, expected_version: version, result_version: version + 1, property_tracking_id: request.p_property_tracking_id, replayed: false };
          if (pending.name === 'assign_town_household') {
            const resident = sim.pigs.find(p => p.trackingId === request.p_pig_tracking_id);
            receipt.assignment = PigLife.chooseHome(sim, resident, request.p_property_tracking_id);
            if (!receipt.assignment) { pending = null; throw Object.assign(new Error('home_full: property has no open beds'), { code: 'P0001' }); }
            Object.assign(receipt, { pig_tracking_id: resident.trackingId, home_id: resident.homeId, role: 'resident' });
          } else {
            const assessment = sim.households.taxes.find(t => t.assessmentId === request.p_assessment_id);
            const paid = PigLife.payPropertyTax(sim, request.p_property_tracking_id, request.p_assessment_id);
            Object.assign(receipt, { assessment_id: request.p_assessment_id, assessment, amount: paid, coins_after: sim.coins });
          }
          receipt.household_upkeep = sim.households.upkeep.find(row => row.propertyTrackingId === request.p_property_tracking_id);
          const result = pigTown.applyStoreReceipt(pending.name, receipt, request);
          accepted.push(receipt.operation_id);
          version = receipt.result_version; pending = null;
          return { receipt, result, recovered };
        },
      };
      const pig = G.pigs[5];
      const pick = async value => {
        __pc.selectPig(pig.id);
        const sel = document.getElementById('homeSel');
        sel.value = value; sel.dispatchEvent(new Event('change'));
        for (let i = 0; i < 100 && sel.disabled; i++) await new Promise(r => setTimeout(r, 50));
        await new Promise(r => setTimeout(r, 50));
      };
      await pick('${thirdHome}');
      const move = { calls: calls.splice(0), accepted: accepted.splice(0), homeId: pig.homeId };
      mode = 'reject';
      const other = G.pigs[6];
      __pc.selectPig(other.id);
      const otherSel = document.getElementById('homeSel');
      const open = [...otherSel.options].find(o => o.value && !o.disabled && o.value !== G.households.assignments.find(a => a.pigTrackingId === other.trackingId)?.propertyTrackingId).value;
      otherSel.value = open; otherSel.dispatchEvent(new Event('change'));
      await new Promise(r => setTimeout(r, 200));
      const rejected = { calls: calls.splice(0), homeId: other.homeId || null };
      __pc.selectPig(other.id);
      otherSel.value = open; otherSel.dispatchEvent(new Event('change'));
      await new Promise(r => setTimeout(r, 200));
      rejected.fresh = calls.splice(0);

      // Property tax: three failed sends, then a later click resends the same request.
      mode = 'down';
      const homes = G.buildings.filter(b => b.type === 'hutch');
      PigLife.upkeep(G, homes, 9);
      const taxPig = G.pigs[3];
      __pc.selectPig(taxPig.id);
      document.getElementById('houseTaxBtn').click();
      await new Promise(r => setTimeout(r, 3300));
      const failedTax = calls.splice(0);
      mode = 'ok';
      document.getElementById('houseTaxBtn').click();
      await new Promise(r => setTimeout(r, 200));
      return { move, rejected, failedTax, retriedTax: calls.splice(0), accepted };
    })()`);
    assert.equal(cloud.move.calls.length, 2, 'one retry after the network failure');
    assert.equal(cloud.move.calls[0].name, 'assign_town_household');
    assert.deepEqual(cloud.move.calls[1].args, cloud.move.calls[0].args, 'the retry resends the identical request');
    assert.equal(cloud.move.calls[0].args.p_property_tracking_id, thirdHome);
    assert.equal(cloud.move.calls[0].args.p_expected_version, 5);
    assert.deepEqual(cloud.move.accepted, [cloud.move.calls[0].args.p_operation_id]);
    assert.equal(cloud.move.homeId, thirdHome);
    assert.equal(cloud.rejected.calls.length, 1, 'server rejections are not retried');
    assert.equal(cloud.rejected.homeId, null, 'a rejected move does not change the pig');
    assert.equal(cloud.rejected.fresh.length, 1);
    assert.notEqual(cloud.rejected.fresh[0].args.p_operation_id, cloud.rejected.calls[0].args.p_operation_id);
    assert.equal(cloud.failedTax.length, 3, 'two automatic retries');
    assert.equal(new Set(cloud.failedTax.map(c => c.args.p_operation_id)).size, 1);
    assert.equal(cloud.retriedTax.length, 1);
    assert.equal(cloud.retriedTax[0].name, 'pay_town_property_tax');
    assert.deepEqual(cloud.retriedTax[0].args, cloud.failedTax[0].args, 'a later click resends the pending tax payment');

    assert.deepEqual(errors, []);
    console.log('PASS household browser: two homes, 4-pig capacity each, assignments, chores, taxes, moving pigs, same-operation retries, save and reopen');
  } catch (error) {
    console.error(error);
    code = 1;
  } finally {
    if (win) win.destroy();
    app.exit(code);
  }
});
