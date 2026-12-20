'use strict';
// Real founder-management UI and production path, isolated in an empty Electron profile.
const assert = require('node:assert/strict');

async function assignAndHarvest() {
  const pc = __pc, G = pc.G;
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const equal = (a, b, message) => check(JSON.stringify(a) === JSON.stringify(b), message + ': ' + JSON.stringify({ a, b }));
  pc.pause(); window.PigOpening?.stop(); window.GuidedTour?.stop();
  document.getElementById('tutorial').hidden = true;
  const button = () => document.querySelector('#bDesc .founder-business button');
  const farm = G.buildings.find(b => b.type === 'hay');
  check(farm, 'No starter hay field');
  // A normal resident with the same display name is not entitled to the founder's ability.
  G.pigs[0].name = 'Lexi Loughlin';
  pc.select(farm);
  check(!button() && !farm.founderManager, 'A matching name without an account preset must not activate management');
  const { pig, created } = pigTown.character.apply(PigMainPig.lexiPreset(), { localId: 'local:founder-business-test' });
  check(created && PigMainPig.isLexi(pig) && pig.trackingId, 'The normal character bridge did not create a stable founder');
  check(pig.mainPig === 'local:founder-business-test' && pig.preset_code === 'lexi_founder_v1', 'Founder identity was not explicit');

  // Establish two identical fields in the paused fixture, with separate real tracking IDs.
  const spot = Array.from({length: 30}, (_, i) => [8 + i % 5, 5 + Math.floor(i / 5)]).find(([x,y]) => !pc.at('home', x, y));
  check(spot, 'No open field fixture plot');
  const control = { type: 'hay', x: spot[0], y: spot[1], lvl: 1, t: 0, trackingId: crypto.randomUUID() };
  G.buildings.push(control); farm.lvl = 1; farm.t = 0;
  G.economyBeta = true; G.clock = 0; G.event = null; G.weather = { k: 'sun', t: 1000 };
  check(PigFounderBusiness.rate(G, farm) === 1 && PigFounderBusiness.rate(G, control) === 1, 'Fresh fields must be unmanaged');
  const resources = () => [G.coins, G.hay, G.water, G.veg];
  const before = resources();
  pc.select(farm);
  check(button()?.textContent === 'Let Lexi manage this business' && !button().disabled, 'Management action missing from real building drawer');
  button().click();
  const assignment = structuredClone(farm.founderManager);
  check(assignment && assignment.manager_tracking_id === pig.trackingId && assignment.manager_citizen_id === pig.id && assignment.rate_bps === 1000, 'Wrong founder assignment identity or rate');
  check(button()?.textContent === 'Remove founder management', 'Building drawer did not reflect active assignment');
  check(document.querySelector('#bDesc .founder-business').textContent.includes('+10% harvests rate'), 'Active rate is not shown');
  equal(resources(), before, 'Management assignment changed resources or currency');
  check(PigFounderBusiness.rate(G, farm) === 1.1 && PigFounderBusiness.rate(G, control) === 1, 'Management must be scoped to one field');
  check(PigLooks.lexiPose(pig).kind === 'planning', 'Assignment should show planning, rather than claim successful production yet');
  pc.productionTick(0);
  check(PigLooks.lexiPose(pig).kind === 'planning', 'A non-producing tick must not celebrate a harvest');
  const harvested = b => PigFarms.site(G, b)?.harvested || 0;
  const start = [harvested(farm), harvested(control)];
  pc.productionTick(60); // 6 seconds per unit during spring, plus 10% throughput for the managed field.
  equal([harvested(farm) - start[0], harvested(control) - start[1]], [11, 10], 'Actual harvesting failed the 10% managed vs unmanaged comparison');
  check(PigLooks.lexiPose(pig).kind === 'popcorn', 'Actual managed harvest did not trigger the founder success pose');
  pc.select(control);
  check(button()?.textContent === 'Let Lexi manage this business' && !control.founderManager, 'An unrelated field inherited management');
  pc.save();
  const saved = JSON.parse(localStorage.getItem('pigcity-v1'));
  equal(saved.buildings.find(b => b.trackingId === farm.trackingId).founderManager, assignment, 'Assignment failed to persist through the normal save');
  const activity = await pigTown.tracking.exportData();
  const starts = activity.events.filter(e => e.kind === 'founder_management_started' && e.data.founder_assignment_id === assignment.assignment_id);
  check(starts.length === 1 && starts[0].entity_id === pig.trackingId && starts[0].data.building_id === farm.trackingId, 'Assignment history missing its stable owner/business identities');
  const managedHarvests = activity.events.filter(e => e.kind === 'farm_harvest' && e.data.building_id === farm.trackingId && e.data.founder_assignment_id === assignment.assignment_id);
  check(managedHarvests.length === 11 && managedHarvests.every(e => e.data.founder_rate_bps === 1000 && e.data.founder_manager_id === pig.trackingId), 'Real managed harvest observation history or modifier metadata is missing');
  const controlHarvests = activity.events.filter(e => e.kind === 'farm_harvest' && e.data.building_id === control.trackingId);
  check(controlHarvests.length === 10 && controlHarvests.every(e => !e.data.founder_assignment_id), 'Unmanaged harvest history has founder metadata');
  return { farmId: farm.trackingId, controlId: control.trackingId, citizenId: pig.id, trackingId: pig.trackingId, mainPig: pig.mainPig, assignment, startCounts: [harvested(farm), harvested(control)] };
}

async function reloadAndRelease(before) {
  const pc = __pc, G = pc.G;
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const equal = (a, b, message) => check(JSON.stringify(a) === JSON.stringify(b), message + ': ' + JSON.stringify({ a, b }));
  pc.pause(); window.PigOpening?.stop(); window.GuidedTour?.stop(); document.getElementById('tutorial').hidden = true;
  const farm = G.buildings.find(b => b.trackingId === before.farmId), control = G.buildings.find(b => b.trackingId === before.controlId), pig = G.pigs.find(p => p.id === before.citizenId);
  check(farm && control && pig, 'Reload lost a site or founder');
  check(pig.mainPig === before.mainPig && pig.trackingId === before.trackingId && PigMainPig.isLexi(pig), 'Reload changed the founder identity');
  equal(farm.founderManager, before.assignment, 'Management assignment changed across reload');
  check(PigFounderBusiness.rate(G, farm) === 1.1 && PigFounderBusiness.rate(G, control) === 1, 'Reload disabled or spread the modifier');
  check(PigLooks.lexiPose(pig).kind !== 'popcorn', 'Transient success animation was persisted');
  // A matching name and resident ID cannot keep the bonus if the explicit Main Pig marker is absent.
  const marker = pig.mainPig; delete pig.mainPig;
  check(PigFounderBusiness.rate(G, farm) === 1, 'A resident without an account marker retains founder management');
  pc.select(farm);
  check(document.querySelector('#bDesc .founder-business').textContent.includes('inactive'), 'Inactive assignment misreports the boost');
  pig.mainPig = marker;
  pc.select(farm);
  const release = document.querySelector('#bDesc .founder-business button');
  const resources = () => [G.coins, G.hay, G.water, G.veg];
  const wallet = resources();
  check(release?.textContent === 'Remove founder management' && !release.disabled, 'Restored assignment cannot be released through the building drawer');
  release.click();
  equal(resources(), wallet, 'Releasing management changed resources or currency');
  check(!farm.founderManager && PigFounderBusiness.rate(G, farm) === 1, 'The UI did not remove the ability');
  check(document.querySelector('#bDesc .founder-business button')?.textContent === 'Let Lexi manage this business', 'Removal did not update the drawer');
  farm.t = control.t = 0;
  const harvested = b => PigFarms.site(G, b)?.harvested || 0;
  const start = [harvested(farm), harvested(control)];
  equal(start, before.startCounts, 'Reload changed the durable per-field harvest quantities');
  pc.productionTick(60);
  equal([harvested(farm) - start[0], harvested(control) - start[1]], [10, 10], 'A removed assignment still boosts actual production');
  check(PigLooks.lexiPose(pig).kind !== 'popcorn', 'Unmanaged production should not celebrate as founder success');
  pc.save();
  const after = JSON.parse(localStorage.getItem('pigcity-v1'));
  check(!after.buildings.find(b => b.trackingId === farm.trackingId).founderManager, 'Removed assignment survived in the saved checkpoint');
  const activity = await pigTown.tracking.exportData();
  const end = activity.events.filter(e => e.kind === 'founder_management_ended' && e.data.founder_assignment_id === before.assignment.assignment_id);
  check(end.length === 1 && end[0].entity_id === pig.trackingId && end[0].data.building_id === farm.trackingId, 'End-of-management history was not recorded exactly once');
  check(activity.events.filter(e => e.kind === 'farm_harvest' && e.data.founder_assignment_id === before.assignment.assignment_id).length === 11, 'Unmanaged production added founder-modified history');
  return { managed: 11, unmanaged: 10, afterRelease: [10, 10] };
}

async function runElectron() {
  const { app, BrowserWindow, session } = require('electron');
  const { mkdtempSync, rmSync } = require('node:fs');
  const { tmpdir } = require('node:os');
  const path = require('node:path');
  const profile = mkdtempSync(path.join(tmpdir(), 'pigcity-founder-business-'));
  app.setPath('userData', profile);
  app.on('quit', () => rmSync(profile, { recursive: true, force: true }));
  await app.whenReady();
  let win, code = 0;
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { backgroundThrottling: false } });
    win.webContents.on('console-message', event => { if (/Uncaught|init failed|draw failed|update failed/.test(event.message)) errors.push(event.message); });
    const load = () => win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    await load();
    const baseline = await win.webContents.executeJavaScript(`(${assignAndHarvest.toString()})()`);
    await load();
    const result = await win.webContents.executeJavaScript(`(${reloadAndRelease.toString()})(${JSON.stringify(baseline)})`);
    assert.deepEqual(result, { managed: 11, unmanaged: 10, afterRelease: [10, 10] });
    assert.deepEqual(errors, []);
    console.log('PASS founder business browser: real assignment and release, 11 vs 10 harvests, stable save, owner marker, history and success animation');
  } catch (error) { console.error(error); code = 1; }
  finally { if (win) win.destroy(); app.exit(code); }
}
const launchedByElectron = !!process.versions.electron && process.type === 'browser' && process.argv.slice(1).some(arg => require('node:path').resolve(arg) === __filename);
if (require.main === module || launchedByElectron) runElectron().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { assignAndHarvest, reloadAndRelease };
