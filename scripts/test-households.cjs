const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { randomUUID } = require('node:crypto');

const source = fs.readFileSync(require('node:path').join(__dirname, '../assets/js/pig-life.js'), 'utf8');
const context = vm.createContext({ crypto: { randomUUID } });
vm.runInContext(source, context);
const PigLife = context.PigLife;

const pigId1 = '10000000-0000-4000-8000-000000000001';
const pigId2 = '10000000-0000-4000-8000-000000000002';
const propertyId = '20000000-0000-4000-8000-000000000001';
const town = {
  coins: 20,
  pigs: [{ id: 1, trackingId: pigId1 }, { id: 2, trackingId: pigId2 }],
};
const home = { type:'hutch', trackingId: propertyId, lvl: 1, lvl2: 1 };
town.buildings=[home];

const assignments = PigLife.reconcile(town, [home], () => 2, [], new Set());
assert.equal(assignments.length, 2);
assert.equal(assignments[0].propertyTrackingId, propertyId);

PigLife.upkeep(town, [home], 1);
const upkeep = town.households.upkeep[0];
assert.equal(upkeep.cleanliness, 97);
assert.equal(upkeep.maintenance, 99);
assert.equal(upkeep.taxOwedCoins, 3);

PigLife.generateChores(town, [home], 1);
assert.equal(town.households.chores.length, 2);
const firstChore = PigLife.completeChore(town, town.pigs[0], '2026-12-20T00:00:00Z');
assert.ok(firstChore.completed);
assert.equal(town.households.upkeep[0].cleanliness, 100);

town.lastHouseholdTaxDay = 1;
const paid = PigLife.payPropertyTax(town, propertyId);
assert.equal(paid, 3);
assert.equal(town.coins, 17);
assert.equal(town.households.upkeep[0].taxOwedCoins, 0);

// Replaying the same day must not duplicate taxes or decay.
PigLife.upkeep(town, [home], 2);
const afterDayTwo = JSON.stringify(town.households);
PigLife.upkeep(town, [home], 2);
assert.equal(JSON.stringify(town.households), afterDayTwo);
PigLife.generateChores(town, [home], 2);
PigLife.upkeep(town, [home], 3);
PigLife.generateChores(town, [home], 3);
const todayChore = town.households.chores.find(chore => chore.pigTrackingId === pigId2 && chore.gameDay === 3);
assert.ok(PigLife.completeChore(town, town.pigs[1], '2026-12-20T00:01:00Z', todayChore.choreId));
assert.equal(todayChore.completed, true);
assert.equal(town.households.chores.find(chore => chore.pigTrackingId === pigId2 && chore.gameDay === 1).completed, false);
assert.equal(PigLife.completeChore(town, town.pigs[1], '2026-12-20T00:01:01Z', todayChore.choreId), null);
const assessments = town.households.taxes.filter(t => t.status === 'owed');
town.coins = 2;
const beforeInsufficient = JSON.stringify(town);
assert.equal(PigLife.payPropertyTax(town, propertyId, assessments[0].assessmentId), 0);
assert.equal(JSON.stringify(town), beforeInsufficient);
town.coins = 20;
assert.equal(PigLife.payPropertyTax(town, propertyId, assessments[0].assessmentId), 3);
assert.equal(town.coins, 17);
assert.equal(assessments[0].status, 'paid');
assert.equal(assessments[1].status, 'owed');
assert.equal(upkeep.taxOwedCoins, 3);

// A verified receipt applies exact authoritative data once, without touching a different assessment.
const next = assessments[1];
const receipt = { assessment_id: next.assessmentId, property_tracking_id: propertyId, amount: 3, coins_after: 14, expected_version: 5, result_version: 6, assessment: { ...next, status: 'paid', paidAt: '2026-12-20T00:02:00Z' }, household_upkeep: { ...upkeep, taxOwedCoins: 0, taxPaidThroughDay: 3 } };
const malformed = { ...receipt, household_upkeep: { ...receipt.household_upkeep, taxOwedCoins: -1 } };
const beforeReceipt = JSON.stringify(town);
assert.throws(() => PigLife.acceptHouseholdReceipt(town, 'pay_town_property_tax', malformed), /refresh_required/);
assert.equal(JSON.stringify(town), beforeReceipt);
assert.equal(PigLife.acceptHouseholdReceipt(town, 'pay_town_property_tax', receipt).duplicate, false);
assert.equal(town.coins, 14);
assert.equal(upkeep.taxOwedCoins, 0);
assert.equal(PigLife.acceptHouseholdReceipt(town, 'pay_town_property_tax', { ...receipt, replayed: true }).duplicate, true);
assert.equal(town.coins, 14);

// A specific owner takes their reserved cottage; the prior resident is moved
// only if necessary, and the same assignments drive rendering and persistence.
const cottage = { type:'lexi-cottage',trackingId:'20000000-0000-4000-8000-000000000002',lexiHome:{version:1,preset:'lexi_founder_v1',residentTrackingId:pigId2} };
town.buildings.push(cottage);
const options = { reserved: new Map([[cottage, town.pigs[1]]]), preferred: new Map([[1, home], [2, cottage]]) };
const savedHomes = PigLife.reconcile(town, [home, cottage], () => 1, [], new Set([cottage]), options);
assert.equal(savedHomes.find(a => a.pigTrackingId === pigId2).propertyTrackingId, cottage.trackingId);
assert.equal(savedHomes.find(a => a.pigTrackingId === pigId1).propertyTrackingId, home.trackingId);
const beforeReadOnly = JSON.stringify(town);
PigLife.reconcile(town, [home, cottage], () => 1, [], new Set([cottage]), { ...options, readOnly: true });
assert.equal(JSON.stringify(town), beforeReadOnly);
const mansion = { type:'pigmansion',trackingId:'20000000-0000-4000-8000-000000000003' };
town.buildings.push(mansion);
const mansionHomes = PigLife.reconcile(town, [home, cottage, mansion], () => 1, [town.pigs[0]], new Set([cottage]), { ...options, preferred: new Map([[1, mansion], [2, cottage]]), priorityHomes: new Set([mansion]) });
assert.equal(mansionHomes.find(a => a.pigTrackingId === pigId1).propertyTrackingId, mansion.trackingId);
assert.equal(mansionHomes.find(a => a.pigTrackingId === pigId2).propertyTrackingId, cottage.trackingId);

const secondHome={type:'beachhome',trackingId:'20000000-0000-4000-8000-000000000004',lvl:1};
town.buildings.push(secondHome);
const chooseOptions={...options,preferred:new Map([[1,mansion],[2,cottage]]),priorityHomes:new Set([mansion])};
const selected=PigLife.chooseHome(town,town.pigs[0],secondHome.trackingId);
assert.equal(selected.propertyTrackingId,secondHome.trackingId);assert.equal(town.pigs[0].homeId,secondHome.trackingId);
const manuallyAssigned=PigLife.reconcile(town,town.buildings,()=>4,[town.pigs[0]],new Set([cottage]),chooseOptions);
assert.equal(manuallyAssigned.find(a=>a.pigTrackingId===pigId1).propertyTrackingId,secondHome.trackingId,'manual ordinary home precedes automatic mansion priority');
assert.equal(manuallyAssigned.find(a=>a.pigTrackingId===pigId2).propertyTrackingId,cottage.trackingId);
const protectedHome=JSON.stringify(town);
assert.equal(PigLife.chooseHome(town,town.pigs[1],home.trackingId),null,'cannot move founder out of reserved cottage');
assert.equal(PigLife.chooseHome(town,town.pigs[0],cottage.trackingId),null,'ordinary choice cannot target exclusive property');
assert.equal(JSON.stringify(town),protectedHome);
delete town.pigs[0].homeId;
assert.equal(PigLife.reconcile(town,town.buildings,()=>4,[town.pigs[0]],new Set([cottage]),chooseOptions).find(a=>a.pigTrackingId===pigId1).propertyTrackingId,mansion.trackingId,'automatic mansion priority remains available');

const assignmentReceipt={pig_tracking_id:pigId1,property_tracking_id:secondHome.trackingId,role:'resident',home_id:secondHome.trackingId,
  assignment:{pigTrackingId:pigId1,propertyTrackingId:secondHome.trackingId,role:'resident'},household_upkeep:{propertyTrackingId:secondHome.trackingId,cleanliness:94,maintenance:95,taxOwedCoins:3,taxPaidThroughDay:2}};
const priorAssignment=JSON.stringify(town);
for(const invalid of [{...assignmentReceipt,assignment:undefined},{...assignmentReceipt,home_id:null},{...assignmentReceipt,role:'owner'},
  {...assignmentReceipt,household_upkeep:{...assignmentReceipt.household_upkeep,maintenance:-1}}]){
  assert.throws(()=>PigLife.acceptHouseholdReceipt(town,'assign_town_household',invalid),/refresh_required/);
  assert.equal(JSON.stringify(town),priorAssignment);
}
assert.equal(PigLife.acceptHouseholdReceipt(town,'assign_town_household',assignmentReceipt).duplicate,false);
assert.equal(town.pigs[0].homeId,secondHome.trackingId);
assert.equal(town.households.assignments.find(a=>a.pigTrackingId===pigId1).propertyTrackingId,secondHome.trackingId);
assert.equal(town.households.assignments.find(a=>a.pigTrackingId===pigId2).propertyTrackingId,cottage.trackingId);
assert.equal(town.households.upkeep.find(u=>u.propertyTrackingId===secondHome.trackingId).maintenance,95);
const firstReceipt=JSON.stringify(town);
assert.equal(PigLife.acceptHouseholdReceipt(town,'assign_town_household',{...assignmentReceipt,replayed:true}).duplicate,true);
assert.equal(JSON.stringify(town),firstReceipt);
const mansionReceipt={...assignmentReceipt,property_tracking_id:mansion.trackingId,home_id:null,
  assignment:{...assignmentReceipt.assignment,propertyTrackingId:mansion.trackingId},household_upkeep:{...assignmentReceipt.household_upkeep,propertyTrackingId:mansion.trackingId}};
assert.equal(PigLife.acceptHouseholdReceipt(town,'assign_town_household',mansionReceipt).duplicate,false);
assert.equal(town.pigs[0].homeId,undefined,'nonordinary authoritative assignment clears the manual choice');

const fullHome={type:'hutch',trackingId:'20000000-0000-4000-8000-000000000005',lvl:1};
const fullTown={pigs:Array.from({length:5},(_,i)=>({id:i+1,trackingId:randomUUID()})),buildings:[fullHome]};
PigLife.reconcile(fullTown,[fullHome],()=>4,[],new Set());
const fullBefore=JSON.stringify(fullTown);
assert.equal(PigLife.chooseHome(fullTown,fullTown.pigs[4],fullHome.trackingId),null);
assert.equal(JSON.stringify(fullTown),fullBefore,'a full manual target never evicts occupants');
console.log('PASS household runtime: stable homes, idempotent assessments, exact chores, tax settlement, and receipt validation');
