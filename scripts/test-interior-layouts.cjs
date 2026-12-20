const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const layouts = require('../assets/js/interior-layouts.js');
const navigation = require('../assets/js/house-navigation.js');
const art = require('../assets/js/art-studio.js');
const bakery = require('../assets/js/interior-actions.js');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
function source(start, end) {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `Missing ${start} in the game`);
  return html.slice(from, to);
}
const game = vm.runInNewContext(`
  ${source('  const F = {', '  const IN_CATS =')}
  ${source('  const JOBS = {', '  const MULT =')}
  ${source('  const WORKPLACES = {', '  const DESKS =')}
  const G = {coins: 0}, L = b => b.lvl, WALL_R = 2;
  ${source('  const ROOM_STYLE =', '  // ---------- furniture art (isometric)')}
  ({ F, enterable: [...new Set([...Object.keys(JOBS), ...Object.keys(WORKPLACES), 'hospital', 'vet', 'haymill'])].filter(type => canEnter({type})), planOf, furnishStarterRooms });`,
{ PigInteriorLayouts: layouts, PigHouseNavigation: navigation, PigArts: art });
const overlaps = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const range = [1, 2, 3];

for (const type of ['hutch', 'townhouse']) for (const lvl of range) {
  const building = { type, lvl };
  const plan = game.planOf(building);
  game.furnishStarterRooms(building, plan.rooms);
  const wanted = plan.rooms.flatMap(room => layouts.homeSlots(type, lvl, room.name));
  const items = building.house.items;
  assert.deepEqual(Array.from(items, item => item.starterSlot), wanted.map(slot => slot.id));
  assert.equal(new Set(wanted.map(slot => slot.id)).size, items.length, `${type} L${lvl} has duplicate slots`);
  assert.ok(items.every(item => item.starter));
  const routeMap = navigation.grid(plan, items, game.F);
  assert.ok(routeMap.reachable().every((visited, i) => routeMap.blocked[i] || visited >= 0), `${type} L${lvl} has unreachable floor tiles`);
  const doors = [...plan.doors, plan.entry];
  assert.ok(doors.every(({ dir, k, s }) => !routeMap.blocked[dir === 'u' ? s + (k - 1) * plan.W : k - 1 + s * plan.W]));
  assert.ok(wanted.some(item => item.k === 'gingham-bed'));
}

for (const type of game.enterable) {
  for (const level of range) assert.ok(layouts.work(type, level), `No workplace plan for ${type} L${level}`);
}

let stationCount = 0;
const templates = layouts.catalogTemplates();
assert.deepEqual(layouts.catalogTemplates(), templates, 'Catalog is deterministic');
assert.deepEqual(new Set(templates.filter(template => template.unit === 'pixel').map(template => template.building)), new Set(game.enterable));
for (const template of templates.filter(template => template.unit === 'pixel')) {
  const { building, level, room } = template;
  const description = `${building} L${level} ${room}`;
  const layout = layouts.work(building, level, room);
  assert.equal(layout.props.length, template.slots.length);
  assert.equal(new Set(template.slots.map(slot => slot.id)).size, layout.props.length, `${description} duplicates slots`);
  assert.ok(layouts.walkableWork(layout, ...layout.entry), `${description} blocks its entrance`);
  for (const [i, box] of layout.solid.entries()) {
    assert.ok(box[0] >= 0 && box[1] >= 80 && box[2] <= 400 && box[3] <= 275, `${description} has an out-of-bounds fixture`);
    assert.ok(!layout.solid.slice(i + 1).some(other => overlaps(box, other)), `${description} has overlapping floor fixtures`);
  }
  for (const [x, y] of layout.stations) {
    const route = layouts.routeWork(layout, layout.entry, [x, y]);
    assert.ok(route, `${description} cannot reach staff workstation ${x}, ${y}`);
    assert.deepEqual(route.at(-1), [x, y]);
    stationCount++;
  }
}

for (const level of range) {
  const layout = layouts.work('mochibakery', level);
  assert.ok(bakery.layout('mochibakery').solid.every(box => layout.solid.some(other => other.join() === box.join())));
  assert.deepEqual(layout.approaches, bakery.layout('mochibakery').stations.map(station => station.approach));
  for (const station of bakery.layout('mochibakery').stations) {
    assert.ok(layouts.routeWork(layout, layout.entry, station.approach), `Bakery shift lost access to ${station.id} at L${level}`);
  }
  assert.ok(layout.props.some(([kind, x, y]) => kind === 'oven' && x === 360 && y === 108));
}
assert.ok(layouts.work('hospital', 3).props.filter(([k]) => k === 'exam-table').length === 6);
assert.ok(layouts.work('salon', 3).stations.length > layouts.work('salon', 1).stations.length);
assert.equal(layouts.work('artstudio', 1, 'Pottery workshop').props.filter(([kind]) => kind === 'pottery-wheel').length, 4);
assert.equal(layouts.work('library', 1).props.filter(([kind]) => kind === 'bookshelf').length, 3);
assert.equal(layouts.work('school', 1).props.filter(([kind]) => kind === 'classroom-desk').length, 4);

const library = layouts.work('library', 1);
const F = game.F;
const existing = { k: 'espresso-machine', x: 4, y: 4, note: 'old workplace purchase' };
const legacy = [existing];
assert.ok(!layouts.canPlaceWork(library, 'espresso-machine', 4, 4, [], F), 'Library new equipment is limited to its approved collection');
assert.ok(layouts.canPlaceWork(library, 'espresso-machine', 4, 4, legacy, F, existing), 'Legacy library furniture remains movable');
assert.ok(!layouts.canPlaceWork(library, 'couch', 4, 5, [], F), 'Clear entrance cannot be filled');
assert.ok(!layouts.canPlaceWork(library, 'couch', 1, 2, [], F), 'Furniture cannot cover a fixed prop');
assert.ok(!layouts.canPlaceWork(library, 'lamp', 10, 3, [], F), 'Furniture cannot leave the room');
assert.ok(!layouts.canPlaceWork(library, 'lamp', 4, 4, legacy, F), 'Solid furniture cannot overlap another custom object');
assert.ok(layouts.canPlaceWork(library, 'rug', 4, 4, legacy, F), 'Underlay can share a footprint with furniture');
assert.ok(layouts.canPlaceWork(library, 'lamp', 4, 4, [], F), 'Control spot is free');
assert.ok(!layouts.canPlaceWork({ ...library, approaches: [[180, 180]] }, 'lamp', 4, 4, [], F), 'Active interaction approach cannot be filled');
assert.ok(!layouts.canPlaceWork(library, 'painting', 0, 0, [], F), 'Wall art cannot cover a window');
assert.ok(layouts.canPlaceWork(library, 'painting', 4, 0, [], F), 'Wall art can fill a clear wall segment');
assert.deepEqual(legacy, [{ k: 'espresso-machine', x: 4, y: 4, note: 'old workplace purchase' }]);

const upgraded = layouts.work('library', 3);
const old = [{ k: 'table', x: 6, y: 4 }];
const custom = layouts.respectCustom(upgraded, old, F);
assert.ok(upgraded.props.some(([, , , options]) => options.id === 'catalogue'));
assert.ok(!custom.props.some(([, , , options]) => options.id === 'catalogue'), 'Optional upgrade fixture must yield to existing furniture');
assert.deepEqual(old, [{ k: 'table', x: 6, y: 4 }]);
assert.equal(layouts.respectCustom(upgraded, old, F), custom, 'Scene cache reuses an unchanged adapted plan');
old[0].x = 5;
assert.equal(layouts.respectCustom(upgraded, old, F), upgraded, 'Moving the item restores the upgrade fixture');

console.log(`Interior layouts passed (${templates.length} plans, ${stationCount} station routes, 6 home plans, and legacy placement).`);
