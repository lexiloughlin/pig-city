/* Authored room templates for Pig City. Town saves continue to own all player placements. */
(function (root) {
  'use strict';
  const version = 1;
  const actions = typeof module !== 'undefined' && module.exports ? require('./interior-actions.js') : root.PigInteriorActions;
  const width = 400, height = 275, floorTop = 80, tile = 40;
  const entry = [200, 245];
  const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const isInside = ([left, top, right, bottom], x, y) => x >= left && x < right && y >= top && y < bottom;
  const overlaps = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  const wall = (id, kind, x, y, w, options = {}) => [kind, x, y, { ...options, id, w, layer: 'wall' }];
  const fixture = (id, kind, x, y, w, depth, options = {}) => [kind, x, y, {
    ...options, id, w, layer: 'floor', solid: [x - w / 2, y - depth / 2, x + w / 2, y + depth / 2]
  }];
  const detail = (id, kind, x, y, w, options = {}) => [kind, x, y, { ...options, id, w, layer: 'overlay' }];
  const props = (...rows) => rows;
  const leftWindow = wall('left-window', 'window', 56, 27, 62);
  const rightWindow = wall('right-window', 'window', 344, 27, 62);
  const lamp = (id, x, y) => fixture(id, 'lamp', x, y, 24, 12);
  const plant = (id, x, y) => fixture(id, 'plant', x, y, 26, 14);
  const counter = (id, x, y, w = 80, options) => fixture(id, 'counter', x, y, w, 22, options);
  const table = (id, x, y, w = 48) => fixture(id, 'table', x, y, w, 19);
  const bench = (id, x, y, w = 72) => fixture(id, 'bench', x, y, w, 18);
  const desk = (id, x, y, w = 68) => fixture(id, 'desk-computer', x, y, w, 22);
  const bookcase = (id, x, y, w = 66) => fixture(id, 'bookshelf', x, y, w, 18);
  const wallArt = (id, x, y) => wall(id, 'painting', x, y, 39);
  const register = (id, x, y) => detail(id, 'register', x, y, 26, { d: y + 9 });
  const standardDecor = ['plant', 'lamp', 'rug', 'window', 'clock', 'painting', 'lights'];
  const furnishings = {
    dining: ['table', 'couch', 'ramen-bowl', 'latte-and-pastry'],
    bakery: ['table', 'pastry-case', 'mochi-tray', 'latte-and-pastry', 'espresso-machine'],
    café: ['table', 'couch', 'espresso-machine', 'pastry-case', 'latte-and-pastry'],
    market: ['table', 'produce-crates', 'market-register', 'market-cooler', 'market-greens'],
    retail: ['table', 'market-register'],
    office: ['couch', 'table'],
    casual: ['couch', 'table', 'toybox'],
    utility: ['table']
  };
  const station = (x, y, face = 1) => [x, y, face];
  const seats = (...points) => points.map(([x, y, face = 1]) => [x, y, face]);
  const sign = (label, color = '#82616c', ink = '#fffaf1') => [label, color, ink];
  function room(label, style, collection, scene, stations = [], visitors = [], additions = [], color) {
    return { sign: sign(label, color), style, collection, props: scene, stations, seats: visitors, additions };
  }
  function addition(level, prop, office = null, visitor = null) { return { level, prop, office, visitor }; }

  const foodLayouts = {
    'sizzle-hotpot': {
      sign: ['SIZZLE HOTPOT STALL 🍲', '#bd626e', '#fff'],
      props: [['window', 72, 38, { w: 70 }], ['window', 328, 38, { w: 70 }],
        ['counter', 200, 143, { w: 248, front: '#bd626e' }], ['pot', 200, 133], ['register', 288, 133],
        ['table', 100, 226], ['table', 300, 226], ['plant', 24, 234]],
      stations: [[112, 122, 1], [176, 122, 1], [224, 122, -1], [288, 122, -1], [330, 122, -1]],
      seats: [[76, 216, 1, '🍲'], [124, 216, -1, '🍲'], [276, 216, 1, '🍲'], [324, 216, -1, '🍲']]
    },
    'lantern-night-market': {
      sign: ['LANTERN NIGHT MARKET 🏮', '#84669e', '#fff'],
      props: [['window', 72, 38, { w: 70 }], ['window', 328, 38, { w: 70 }],
        ['counter', 200, 143, { w: 248, front: '#84669e' }], ['display', 200, 133], ['register', 288, 133],
        ['table', 100, 226], ['table', 300, 226], ['plant', 24, 234]],
      stations: [[112, 122, 1], [176, 122, 1], [224, 122, -1], [288, 122, -1], [330, 122, -1]],
      seats: [[76, 216, 1, '🏮'], [124, 216, -1, '🏮'], [276, 216, 1, '🏮'], [324, 216, -1, '🏮']]
    },
    'popcorn-kiosk': {
      sign: ['POPCORN KIOSK 🍿', '#cb776f', '#fff'],
      props: [['window', 72, 38, { w: 70 }], ['window', 328, 38, { w: 70 }],
        ['counter', 200, 143, { w: 248, front: '#cb776f' }], ['display', 200, 133], ['register', 288, 133],
        ['table', 100, 226], ['table', 300, 226], ['plant', 24, 234]],
      stations: [[112, 122, 1], [176, 122, 1], [224, 122, -1], [288, 122, -1], [330, 122, -1]],
      seats: [[76, 216, 1, '🍿'], [124, 216, -1, '🍿'], [276, 216, 1, '🍿'], [324, 216, -1, '🍿']]
    },
    'clover-produce-stand': {
      sign: ['CLOVER PRODUCE STAND 🥕', '#648662', '#fff'],
      props: [['window', 72, 38, { w: 70 }], ['window', 328, 38, { w: 70 }],
        ['counter', 200, 143, { w: 248, front: '#648662' }], ['bins', 200, 133], ['register', 288, 133],
        ['bins', 110, 220, { w: 130 }], ['bins', 290, 220, { w: 130 }]],
      stations: [[112, 122, 1], [176, 122, 1], [224, 122, -1], [288, 122, -1], [330, 122, -1]],
      seats: []
    },
    tokiramen: {
      sign: ['TOKI RAMEN 🍜', '#d9483b', '#fff'],
      props: [['lanterns', 200, 12, { n: 6 }], ['window', 52, 22, { w: 56 }], ['menu', 330, 22, { title: 'MENU', lines: ['Shoyu 6', 'Miso 7', 'Tonkotsu 8', 'Gyoza 4'] }],
        ['stove', 80, 104], ['pot', 80, 96], ['stove', 150, 104], ['pot', 150, 96], ['shelf', 270, 60, { w: 70, items: 'bowls' }],
        ['counter', 200, 150, { w: 300, top: '#c79a6a', front: '#9a6a44' }], ['bowls', 200, 136, { n: 6, w: 280, d: 151 }],
        ['stool', 80, 190], ['stool', 128, 190], ['stool', 176, 190], ['stool', 224, 190], ['stool', 272, 190], ['stool', 320, 190],
        ['table', 90, 248], ['table', 310, 248], ['plant', 22, 250], ['plant', 378, 250]],
      stations: [[90, 128, 1], [170, 128, 1], [250, 128, -1], [330, 128, -1]],
      seats: [[80, 178, -1, '🍜'], [128, 178, 1, '🍜'], [176, 178, -1, '🥢'], [224, 178, 1, '🍜'], [272, 178, -1, '🍜'], [320, 178, 1, '🥟'], [66, 240, 1, '🍜'], [114, 240, -1, '🍵'], [286, 240, 1, '🍜'], [334, 240, -1, '🥟']]
    },
    mochibakery: {
      sign: ['MOCHI BAKERY 🍡', '#f48fb1', '#fff'], closedAt: [158, 266],
      props: [['shelf', 80, 52, { w: 110, items: 'bread' }], ['shelf', 330, 52, { w: 90, items: 'jars' }], ['window', 200, 22, { w: 70 }],
        ['counter', 80, 104, { w: 70, variant: 'bakery' }], ['bowls', 80, 94, { n: 3, w: 60, d: 105 }],
        ['oven', 360, 108], ['display', 160, 150, { w: 200 }], ['counter', 300, 181, { w: 68, variant: 'bakery' }], ['register', 315, 169, { d: 182 }], ['table', 90, 238], ['table', 330, 238], ['plant', 22, 250], ['plant', 378, 200]],
      stations: [[120, 128, 1], [220, 128, -1], [300, 122, 1]],
      seats: [[66, 230, 1, '🍡'], [114, 230, -1, '🧁'], [306, 230, 1, '🍡'], [354, 230, -1, '🍮']]
    },
    misomarket: {
      sign: ['MISO MARKET 🥬', '#3f9a6a', '#fff'], closedAt: [200, 268],
      props: [['cooler', 60, 50, { w: 90 }], ['cooler', 340, 50, { w: 90 }], ['banner', 200, 56, { text: 'FRESH TODAY' }],
        ['bins', 120, 140, { w: 140 }], ['bins', 290, 140, { w: 140 }], ['bins', 120, 200, { w: 140 }], ['bins', 290, 200, { w: 140 }],
        ['counter', 330, 252, { w: 100, top: '#e9e1d6', front: '#3f9a6a' }], ['register', 345, 243], ['cart', 40, 255], ['plant', 22, 120]],
      stations: [[300, 238, 1], [100, 116, 1], [205, 176, -1], [310, 116, -1], [150, 236, 1]],
      seats: [[70, 172, 1, '🥕'], [200, 172, -1, '🥬'], [300, 172, 1, '🍎'], [60, 232, -1, '🫑'], [230, 232, 1, '🍋']]
    },
    adamlaw: {
      sign: ['ADAM & ASSOCIATES ⚖️', '#2a2f45', '#e6c46a'], closedAt: [200, 262],
      props: [['columns', 200, 0, { xs: [24, 376] }], ['scales', 200, 45], ['banner', 200, 75, { text: 'JUSTICE FOR ALL PIGS' }],
        ['shelf', 86, 34, { w: 110, items: 'books' }], ['shelf', 314, 34, { w: 110, items: 'books' }],
        ['counter', 200, 150, { w: 210, variant: 'bank' }], ['sofa', 70, 240], ['table', 320, 246], ['plant', 22, 170], ['plant', 378, 170]],
      stations: [[200, 128, 1], [120, 128, 1], [280, 128, -1], [330, 196, -1]],
      seats: [[52, 236, 1, '📜'], [90, 236, -1, '☕'], [296, 238, 1, '📝'], [344, 238, -1, '⚖️']]
    },
    bronsonbank: {
      sign: ['BRONSON BANK 🏦', '#1f2a4d', '#e6c46a'], closedAt: [200, 262],
      props: [['columns', 200, 0, { xs: [24, 376] }], ['vault', 330, 40], ['medal', 70, 40], ['tellers', 160, 150, { w: 240, n: 3 }],
        ['rope', 160, 208, { w: 180 }], ['sofa', 330, 240], ['plant', 22, 250], ['plant', 260, 252]],
      stations: [[80, 122, 1], [160, 122, 1], [240, 122, -1], [330, 196, -1], [60, 200, 1]],
      seats: [[90, 200, 1, '💰'], [135, 200, 1, '🧾'], [180, 200, 1, '💳'], [312, 236, 1, '📰'], [350, 236, -1, '☕']]
    },
    wheekcoffee: {
      sign: ['WHEEK COFFEE ☕', '#7a4b2e', '#fbeec8'], closedAt: [210, 266],
      props: [['shelf', 90, 52, { w: 110, items: 'cups' }], ['menu', 300, 22, { title: 'COFFEE', lines: ['Latte 3', 'Mocha 3', 'Hay Tea 2', 'Cake 2'], chalk: true }], ['lights', 200, 8],
        ['counter', 290, 150, { w: 170, variant: 'coffee' }], ['espresso', 320, 128], ['display', 240, 146, { w: 50, small: true }],
        ['sofa', 80, 180, { d: 160 }], ['table', 150, 245], ['table', 270, 248], ['table', 60, 248], ['plant', 378, 250], ['plant', 22, 140]],
      stations: [[250, 122, 1], [330, 122, -1], [210, 126, 1]],
      seats: [[60, 166, 1, '☕'], [102, 166, -1, '🧁'], [126, 238, 1, '☕'], [174, 238, -1, '🥐'], [246, 240, 1, '☕'], [294, 240, -1, '🍰'], [40, 240, 1, '☕'], [84, 240, -1, '🧋']]
    }
  };

  // These plans cover every enterable building, including venues that previously shared a generic counter.
  // The fixtures live outside town save data, with customer and worker positions authored independently.
  const rooms = {
    cafe: room('Hay Latte Café', [9, 0], 'café', props(leftWindow, wall('menu', 'menu', 340, 21, 74, { title: 'HAY LATTE', lines: ['Hay latte', 'Oat cookie', 'Clover tea'], chalk: true }),
      counter('coffee-bar', 271, 141, 143, { variant: 'coffee' }), detail('espresso', 'espresso', 302, 122, 52), detail('pastry', 'display', 226, 126, 51, { small: true }),
      table('window-table', 80, 173), table('corner-table', 309, 220), plant('ferns', 42, 232)),
      [station(226, 117), station(275, 117, -1)], seats([55, 163], [105, 164, -1], [284, 211], [334, 211, -1]),
      [addition(2, table('patio-table', 116, 227), station(324, 117, -1), [92, 217]), addition(3, bench('reading-bench', 345, 187, 62), station(153, 152), [346, 173])], '#8d654c'),
    diner: room('Poke’s Diner', [0, 7], 'dining', props(leftWindow, wall('menu', 'menu', 340, 20, 70, { title: 'DINER MENU', lines: ['Carrot burger', 'Sweet fries', 'Berry soda'], chalk: true }),
      fixture('range', 'stove', 69, 108, 55, 17), counter('service', 120, 157, 145, { front: '#bc626a' }),
      fixture('booth-a', 'booth', 295, 164, 99, 27), fixture('booth-b', 'booth', 320, 219, 99, 27), plant('potted-ivy', 54, 229)),
      [station(88, 132), station(145, 132, -1)], seats([271, 150], [320, 150, -1], [297, 204]),
      [addition(2, table('extra-table', 106, 219), station(170, 132, -1), [104, 207]), addition(3, fixture('counter-fridge', 'cooler', 349, 106, 65, 20), station(301, 118), [343, 203, -1])], '#b85c66'),
    salon: room('Fluff Salon', [4, 5], 'office', props(wall('mirror-a', 'mirror', 62, 43, 49), wall('mirror-b', 'mirror', 153, 43, 49), wallArt('botanical-print', 340, 41),
      fixture('styling-a', 'salon-chair', 62, 130, 47, 28), fixture('styling-b', 'salon-chair', 153, 130, 47, 28), counter('reception', 320, 128, 83), register('reception-register', 320, 111),
      bench('waiting', 80, 226), plant('entry-plant', 357, 230)),
      [station(62, 153), station(153, 153, -1)], seats([62, 209], [96, 209, -1]),
      [addition(2, fixture('styling-c', 'salon-chair', 243, 130, 47, 28), station(243, 153), [243, 111]), addition(3, fixture('wash-basin', 'sink', 298, 196, 52, 22), station(298, 217, -1), [81, 206])], '#8366a2'),
    toys: room('Toy Shop', [4, 7], 'casual', props(leftWindow, rightWindow,
      fixture('stuffed-toys', 'toy-shelf', 67, 115, 82, 20), fixture('little-games', 'toy-shelf', 172, 115, 70, 20),
      counter('checkout', 324, 143, 96), register('register', 324, 126), fixture('try-a-toy', 'table', 97, 211, 56, 23)),
      [station(285, 119), station(351, 119, -1)], seats([70, 190], [124, 189, -1]),
      [addition(2, fixture('toy-display', 'toy-shelf', 294, 213, 82, 20), station(294, 190), [319, 194, -1]),
        addition(3, bench('parents-seat', 116, 246, 69), station(141, 139), [101, 232])], '#a46d93'),
    library: room('Wheek Library', [1, 0], 'office', props(leftWindow, wall('clock', 'clock', 339, 41, 30),
      bookcase('fiction', 54, 107), bookcase('history', 134, 107), bookcase('reference', 253, 107), counter('circulation', 337, 143, 91),
      table('reading-table', 103, 204, 69), bench('window-seat', 325, 225)),
      [station(306, 119), station(359, 119, -1)], seats([78, 187], [129, 187, -1], [324, 208]),
      [addition(2, bookcase('picture-books', 41, 158, 52), null, [66, 146]), addition(3, desk('catalogue', 268, 176, 55), station(268, 156), [268, 197])], '#5b805e'),
    school: room('Piglet Schoolhouse', [3, 7], 'office', props(wall('chalkboard', 'menu', 200, 37, 124, { title: 'TODAY’S LESSON', lines: ['Draw a seedling', 'Count to ten'], chalk: true }), leftWindow, rightWindow,
      desk('teacher-desk', 96, 120, 75), ...[104, 280].flatMap((x, i) => [172, 216].map((y, j) => fixture(`pupil-${i}-${j}`, 'classroom-desk', x, y, 54, 19))),
      bookcase('classroom-books', 353, 116, 52)),
      [station(97, 101), station(270, 123, -1)], seats([104, 157], [280, 157], [104, 202], [280, 202]),
      [addition(2, fixture('pupil-extra', 'classroom-desk', 334, 216, 45, 19), station(350, 183), [334, 202]),
        addition(3, fixture('art-class', 'easel', 45, 169, 40, 18), station(46, 146), [47, 186])], '#9d6758'),
    hospital: room('Pig Hospital', [2, 1], 'office', props(leftWindow, rightWindow, counter('reception', 110, 142, 105, { front: '#9bb4b5' }),
      fixture('examination-a', 'exam-table', 282, 126, 80, 27), fixture('examination-b', 'exam-table', 333, 172, 69, 25), fixture('examination-c', 'exam-table', 273, 214, 69, 25), bench('waiting-bench', 78, 225),
      fixture('medical-cabinet', 'cupboard', 39, 111, 31, 17, { variant: 'medical' })), [], seats([59, 195], [98, 195, -1]),
      [addition(2, fixture('examination-d', 'exam-table', 117, 181, 65, 20), null, [118, 162]),
        addition(3, fixture('examination-e', 'exam-table', 342, 223, 61, 21), null, [344, 201]), addition(3, fixture('examination-f', 'exam-table', 119, 105, 66, 17), null, [164, 110])], '#6d9699'),
    vet: room('Pig Vet Clinic', [1, 1], 'office', props(leftWindow, wallArt('pet-print', 325, 40),
      fixture('exam', 'exam-table', 291, 125, 88, 27), fixture('pharmacy', 'cupboard', 60, 114, 57, 20, { variant: 'medical' }),
      counter('check-in', 123, 164, 95), bench('waiting', 105, 222), plant('fern', 350, 225)), [], seats([86, 206], [121, 206, -1]),
      [addition(2, fixture('recovery-cot', 'exam-table', 312, 188, 78, 20), null, [310, 169]), addition(3, lamp('reading-lamp', 62, 202))], '#6e9b83'),
    bank: room('Masaki Capital', [8, 6], 'office', props(leftWindow, wall('safe-vault', 'vault', 332, 40, 75),
      fixture('teller-window', 'tellers', 134, 151, 162, 24, { n: 2 }), fixture('queue', 'rope', 117, 193, 123, 10), bench('waiting', 310, 223),
      plant('entry-plant', 52, 237)), [station(88, 127), station(158, 127, -1)], seats([75, 209], [121, 209], [309, 207]),
      [addition(2, desk('adviser-office', 297, 151), station(297, 129), [320, 166]), addition(3, desk('adviser-two', 337, 185, 62), station(337, 167, -1))], '#4e677e'),
    finoffice: room('Hay Street Office', [8, 6], 'office', props(leftWindow, rightWindow, desk('broker-a', 84, 144), desk('broker-b', 173, 144),
      bookcase('files', 345, 107, 61), bench('visitor-bench', 90, 230)), [station(84, 120), station(173, 120, -1)], seats([90, 214]),
      [addition(2, desk('broker-c', 292, 172), station(292, 146)), addition(3, desk('broker-d', 328, 223), station(328, 199, -1))], '#5f7477'),
    store: room('General Store', [3, 0], 'retail', props(leftWindow,
      fixture('dry-goods', 'merchandise-rack', 77, 115, 85, 22), fixture('pantry', 'merchandise-rack', 152, 171, 63, 22),
      counter('till', 315, 144, 105), register('register', 315, 124), fixture('local-produce', 'bins', 299, 221, 88, 23)),
      [station(280, 120), station(345, 120, -1)], seats([119, 146], [301, 196]),
      [addition(2, fixture('basket-stand', 'cart', 57, 210, 45, 18), station(86, 162), [153, 194]), addition(3, bookcase('spices', 245, 104, 65), station(245, 126), [256, 143])], '#8c694e'),
    furniture: room('Cozy Hutch Showroom', [0, 0], 'retail', props(leftWindow, rightWindow, fixture('sofa-display', 'sofa', 97, 121, 106, 27),
      table('coffee-table', 97, 165, 52), lamp('lamp-display', 167, 129), counter('ordering', 312, 153, 96), register('register', 311, 135),
      fixture('bench-display', 'bench', 96, 226, 89, 24)), [station(281, 124), station(341, 124, -1)], seats([67, 152], [118, 151, -1]),
      [addition(2, fixture('chair-display', 'armchair', 303, 221, 53, 24), station(266, 194), [302, 202]), addition(3, bookcase('accessories', 342, 103, 62), station(344, 204, -1), [134, 203])], '#a46d83'),
    clothes: room('Fluff & Thread', [4, 5], 'retail', props(wall('try-on-mirror', 'mirror', 57, 42, 52), rightWindow,
      fixture('clothes-a', 'clothes-rack', 79, 124, 86, 22), fixture('clothes-b', 'clothes-rack', 77, 179, 77, 22),
      counter('checkout', 312, 145, 96), register('register', 312, 130), bench('fitting-bench', 309, 224)),
      [station(282, 120), station(344, 120, -1)], seats([286, 208], [333, 209, -1]),
      [addition(2, fixture('fabric-display', 'merchandise-rack', 251, 108, 56, 21), station(146, 133), [248, 126]),
        addition(3, fixture('tailoring-desk', 'craft-table', 120, 231, 72, 21), station(122, 212), [145, 199])], '#976b94'),
    police: room('Pig Police Station', [2, 6], 'office', props(leftWindow, rightWindow, desk('watch-desk', 84, 132), desk('case-desk', 181, 132),
      fixture('records', 'cupboard', 330, 112, 66, 22), counter('reporting', 309, 180, 105), bench('waiting', 83, 221)),
      [station(83, 107), station(181, 107, -1)], seats([84, 205]),
      [addition(2, desk('dispatch-desk', 117, 175), station(118, 153)), addition(3, desk('interview-desk', 330, 227, 65), station(330, 207, -1), [268, 203])], '#526b9b'),
    fire: room('Pig Fire Station', [6, 4], 'utility', props(leftWindow, wallArt('station-insignia', 334, 33),
      fixture('gear-lockers', 'cupboard', 71, 114, 88, 20), fixture('hose-tools', 'dispatch-shelf', 168, 113, 70, 21),
      desk('alarm-desk', 318, 142), bench('boot-bench', 80, 208)), [station(94, 141), station(317, 118, -1)], [],
      [addition(2, fixture('training-treadmill', 'gym-treadmill', 299, 205, 69, 26), station(323, 180)),
        addition(3, bench('equipment-check', 112, 244, 67), station(145, 211, -1))], '#b26457'),
    post: room('Pig Post Office', [2, 0], 'utility', props(leftWindow, rightWindow,
      fixture('letter-slots', 'mail-shelf', 82, 115, 93, 21), fixture('parcel-sorting', 'dispatch-shelf', 189, 115, 77, 21),
      counter('stamps', 296, 152, 130), register('till', 311, 134), bench('queue-bench', 65, 226)),
      [station(276, 127), station(324, 127, -1)], seats([285, 176], [323, 176, -1]),
      [addition(2, counter('parcel-counter', 116, 174, 73), station(119, 151), [120, 196]), addition(3, lamp('queue-lamp', 341, 229), station(177, 150, -1))], '#607da5'),
    haymill: room('Hay Mill', [3, 4], 'utility', props(leftWindow, wallArt('harvest-print', 329, 39),
      fixture('hay-sorter', 'dispatch-shelf', 86, 111, 106, 22), fixture('drying-rack', 'dispatch-shelf', 316, 113, 106, 22),
      counter('weighing-table', 95, 178, 115), fixture('supply-crate', 'bins', 305, 214, 97, 20)), [], [],
      [addition(2, fixture('spare-tools', 'cupboard', 48, 227, 52, 20)), addition(3, desk('harvest-records', 303, 164, 68))], '#927457'),
    squealtopia: room('Squealtopia HQ', [4, 5], 'casual', props(leftWindow, rightWindow, desk('park-design', 81, 124), desk('operations', 163, 124),
      counter('guest-services', 316, 132, 112), register('guest-services-till', 318, 116), table('model-building', 90, 212, 72),
      fixture('model-ride', 'arcade-cabinet', 312, 205, 53, 22)), [station(81, 103), station(163, 103, -1), station(275, 108), station(342, 108, -1)], seats([73, 190], [109, 190, -1]),
      [addition(2, desk('guest-surveys', 264, 174, 65), station(264, 149)), addition(3, desk('event-staff', 110, 248, 70), station(103, 232), [325, 228]),
        addition(3, plant('stage-plant', 362, 234), station(343, 174, -1))], '#a477a4'),
    resorthotel: room('Wheek Palms Resort', [0, 6], 'office', props(leftWindow, rightWindow, counter('front-desk', 137, 131, 158), register('front-desk-till', 130, 112),
      fixture('lobby-sofa', 'sofa', 299, 166, 104, 23), table('lobby-table', 295, 214), plant('lobby-palm', 61, 230)),
      [station(80, 108), station(134, 108), station(190, 108, -1)], seats([265, 148], [329, 148, -1]),
      [addition(2, bench('extra-lobby-bench', 100, 203), station(89, 162), [101, 187]), addition(3, desk('tour-desk', 329, 111, 75), station(328, 133, -1), [319, 198])], '#bc8388'),
    casino: room('Lucky Cavy Arcade', [8, 6], 'casual', props(wall('gold-print', 'painting', 53, 37, 50), rightWindow,
      counter('admission', 92, 132, 102), register('admission-till', 93, 117),
      ...[252, 334].flatMap((x, i) => [126, 203].map((y, j) => fixture(`cabinet-${i}-${j}`, 'arcade-cabinet', x, y, 53, 22))),
      bench('waiting', 92, 216)), [station(60, 110), station(118, 108, -1), station(287, 148, -1)], seats([251, 144], [333, 144], [251, 223]),
      [addition(2, fixture('prizes', 'display', 120, 176, 70, 18), station(124, 192), [87, 201]), addition(3, fixture('premium-game', 'arcade-cabinet', 356, 245, 46, 16), station(356, 224, -1), [334, 225])], '#816495'),
    resortpool: room('Palm Pool Club', [1, 1], 'casual', props(leftWindow, rightWindow, counter('towel-counter', 95, 116, 104),
      fixture('life-guard', 'pool-lounger', 300, 115, 84, 27), fixture('lounger-a', 'pool-lounger', 87, 182, 84, 28),
      fixture('lounger-b', 'pool-lounger', 303, 187, 85, 28), plant('entrance-palm', 45, 237)), [station(96, 138)], seats([87, 159], [302, 162]),
      [addition(2, fixture('lounger-c', 'pool-lounger', 113, 229, 82, 23), station(113, 209), [150, 214]), addition(3, counter('refreshments', 322, 232, 100), station(325, 209, -1), [278, 212])], '#548f89'),
    showstage: room('Starlight Show Stage', [8, 5], 'casual', props(wall('curtain-a', 'curtains', 61, 34, 75), wall('curtain-b', 'curtains', 339, 34, 75),
      fixture('microphone', 'stage-mic', 145, 125, 30, 15), fixture('piano', 'piano', 293, 128, 92, 24),
      bench('left-row-one', 95, 175, 92), bench('right-row-one', 302, 175, 92), bench('left-row-two', 95, 222, 92), bench('right-row-two', 302, 222, 92)),
      [station(166, 133), station(261, 149, -1)], seats([65, 157], [129, 157], [276, 157], [333, 157]),
      [addition(2, lamp('spotlight-a', 46, 119), station(220, 114), [66, 203]), addition(3, lamp('spotlight-b', 360, 120), station(329, 145, -1), [328, 203])], '#826184')
  };

  // The original vendor layouts remain at the same coordinates, including Mochi's station targets.
  const foodStyles = {
    'sizzle-hotpot': [[3, 0], 'dining'], 'lantern-night-market': [[4, 0], 'dining'],
    'popcorn-kiosk': [[3, 0], 'casual'], 'clover-produce-stand': [[1, 0], 'market'],
    tokiramen: [[3, 0], 'dining'], mochibakery: [[0, 7], 'bakery'], misomarket: [[1, 1], 'market'],
    adamlaw: [[8, 6], 'office'], bronsonbank: [[8, 6], 'office'], wheekcoffee: [[9, 0], 'café']
  };
  const foodExtras = {
    'sizzle-hotpot': [addition(2, plant('right-palm', 376, 237)), addition(3, bench('extra-waiting', 342, 175, 62), null, [345, 163])],
    'lantern-night-market': [addition(2, fixture('snack-rack', 'merchandise-rack', 56, 112, 42, 17)), addition(3, bench('event-bench', 332, 180, 57), null, [338, 169])],
    'popcorn-kiosk': [addition(2, fixture('popcorn-warmer', 'popcorn-machine', 43, 111, 41, 18)), addition(3, bench('showtime-bench', 338, 179, 66), null, [341, 167])],
    'clover-produce-stand': [addition(2, fixture('shopping-basket', 'cart', 41, 247, 41, 15)), addition(3, fixture('seasonal-greens', 'market-greens', 348, 183, 53, 19), null, [337, 171])],
    tokiramen: [addition(2, fixture('drink-fridge', 'cooler', 355, 103, 53, 19)), addition(3, bench('waiting-bench', 203, 220, 66), null, [211, 203])],
    mochibakery: [addition(2, fixture('pantry-cabinet', 'cupboard', 34, 186, 41, 17)), addition(3, bench('tasting-bench', 233, 220, 65), null, [231, 234])],
    misomarket: [addition(2, fixture('basket-stack', 'cart', 130, 251, 47, 17)), addition(3, fixture('seasonal-display', 'merchandise-rack', 235, 110, 58, 16), null, [222, 127])],
    adamlaw: [addition(2, desk('assistant-desk', 327, 115, 61)), addition(3, bookcase('records-bookcase', 101, 199, 63), null, [89, 183])],
    bronsonbank: [addition(2, desk('loan-office', 330, 142, 69)), addition(3, bench('additional-consultation', 116, 244, 61), null, [114, 228])],
    wheekcoffee: [addition(2, fixture('coffee-merchandise', 'merchandise-rack', 70, 119, 69, 18)), addition(3, bench('tasting-seat', 356, 201, 60), null, [352, 184])]
  };
  const foodFloorSize = {
    counter: [200, 26], stool: [18, 14], table: [42, 18], stove: [55, 19], display: [160, 25],
    oven: [54, 26], cooler: [88, 28], bins: [140, 24], cart: [29, 24], tellers: [240, 28], rope: [160, 9],
    sofa: [88, 24], plant: [20, 11]
  };
  // Existing frontage is author-supplied and in a different projection from residential tile footprints.
  for (const [type, [style, collection]] of Object.entries(foodStyles)) {
    const layout = foodLayouts[type];
    const counts = new Map();
    rooms[type] = {
      ...layout, style, collection, additions: foodExtras[type],
      props: layout.props.map(([k, x, y, options = {}]) => {
        const count = (counts.get(k) || 0) + 1; counts.set(k, count);
        const id = k + '-' + count, size = foodFloorSize[k];
        if (y < floorTop) return wall(id, k, x, y, options.w || 60, options);
        if (!size || (k === 'display' && options.small) || (k === 'display' && type === 'lantern-night-market') || (k === 'display' && type === 'popcorn-kiosk') || (k === 'bins' && y < 140)) return detail(id, k, x, y, options.w || 45, options);
        return fixture(id, k, x, y, options.w || size[0], size[1], options);
      })
    };
  }
  rooms['sizzle-hotpot'].approvedExtra = ['hotpot-station', 'hotpot-platter'];
  rooms['lantern-night-market'].approvedExtra = ['mochi-tray', 'hotpot-platter', 'market-greens'];
  rooms['clover-produce-stand'].approvedExtra = ['mochi-tray'];
  const bakery = actions.layout('mochibakery');
  rooms.mochibakery.fixedSolid = bakery.solid;
  rooms.mochibakery.approaches = bakery.stations.map(station => station.approach);

  // Keep live market boards, production/inventory status, mini-games and original art inside their scenes.
  // These rows describe the physical furniture around those live surfaces for editing and movement.
  const officeStations = [[80, 150], [200, 150], [320, 150], [80, 232], [200, 232], [320, 232]];
  const bankStations = [[96, 150], [230, 140], [330, 140], [70, 236], [180, 236], [290, 236]];
  const workDesks = (coordinates, count = coordinates.length) => coordinates.slice(0, count).map(([x, y], i) => desk(`work-desk-${i + 1}`, x, y, 72));
  const special = {
    office: room('Wheek Tech HQ', [2, 1], 'office', props(...workDesks(officeStations, 4), fixture('water-station', 'cooler', 371, 244, 22, 15)),
      officeStations.slice(0, 4).map(([x,y]) => station(x - 14, y - 22)), [], officeStations.slice(4).map(([x,y],i) => addition(i + 2, desk(`work-desk-${i + 5}`, x, y, 72), station(x - 14, y - 22)))),
    pcse: room('PCSE Tower', [5, 6], 'office', props(...workDesks(officeStations, 3), fixture('charging-cavy', 'sculpture', 363, 245, 47, 16)),
      officeStations.slice(0, 3).map(([x,y]) => station(x - 14, y - 22)), [], officeStations.slice(3,5).map(([x,y],i) => addition(i + 2, desk(`work-desk-${i + 4}`, x, y, 72), station(x - 14, y - 22)))),
    bbb: room('Bron Corp', [8, 6], 'office', props(wall('safe-vault', 'vault', 330, 41, 76), ...workDesks(bankStations, 4), fixture('bullion', 'dispatch-shelf', 361, 248, 56, 16)),
      bankStations.slice(0, 4).map(([x,y]) => station(x - 16, y - 22)), [], bankStations.slice(4).map(([x,y],i) => addition(i + 2, desk(`work-desk-${i + 5}`, x, y, 72), station(x - 16, y - 22)))),
    factory: room('Hay Factory', [6, 4], 'utility', props(fixture('hay-conveyor', 'conveyor', 200, 180, 322, 19), fixture('controls', 'cupboard', 25, 139, 46, 62)),
      [station(80,160),station(160,160),station(240,160)], [], [addition(2, null, station(320,160)), addition(3, null, station(120,238,-1))]),
    market: room('Veggie Market', [1, 1], 'market', props(wall('local-produce', 'shelf', 135, 43, 235, { items: 'jars' }),
      fixture('carrot-bin', 'bins', 120, 143, 100, 22), fixture('greens-bin', 'bins', 279, 143, 100, 22), counter('register', 321, 221, 93), register('market-register', 339, 203),
      fixture('market-crates', 'bins', 101, 217, 110, 21)), [station(322,195,-1),station(97,119),station(272,119)], seats([86,168],[291,170]),
      [addition(2, fixture('produce-scale', 'register', 357, 117, 33, 16), station(352,137), [122,191]), addition(3, fixture('seasonal-goods','merchandise-rack', 58, 108, 51, 19), station(96,158), [258,192])]),
    sushi: room('Sushi Spot', [3, 0], 'dining', props(fixture('sushi-counter', 'conveyor', 200, 185, 322, 20),
      ...[60,130,200,270,340].map((x,i) => fixture(`stool-${i + 1}`, 'stool', x, 230, 21, 14))),
      [station(90,162),station(170,162,-1)], [], [addition(2, null, station(250,162)), addition(3, null, station(330,162,-1))]),
    dealer: room('Zoomies Motors', [7, 5], 'office', props(fixture('sport-showcase', 'car-display', 110, 196, 118, 27), fixture('road-showcase', 'car-display', 300, 210, 118, 27), counter('sales-desk',285,129,110)),
      [station(205,218,-1),station(318,112,-1)], [], [addition(2,null,station(250,112)),addition(3,null,station(60,240))]),
    warehouse: room('Wheek Distribution', [8,4], 'utility', props(...[68,200,332].map((x,i)=> fixture(`stock-rack-${i + 1}`,'dispatch-shelf',x,135,106,28)),
      counter('dispatch-desk',200,208,128),register('dispatch-register',200,192)), [station(200,185)], []),
    playarcade: room('Wheek Street Arcade', [4,7], 'casual', props(...Array.from({length:9}, (_,i)=>fixture(
      `arcade-${i + 1}`,'arcade-cabinet',71 + i % 3 * 127,Math.max(101,87+Math.floor(i / 3)*69),60,22))), [], [])
  };
  for (const [type, layout] of Object.entries(special)) rooms[type] = { ...layout, render: type === 'market' };
  rooms.bbb.entry = [233, 245];
  const studioTeachingFixtures = [
    wall('studio-window', 'window', 58, 27, 68), wall('pigment-jars', 'shelf', 333, 56, 95, { items: 'jars' }),
    fixture('tool-shelf', 'bookshelf', 340, 114, 68, 18), counter('wash-station', 55, 111, 63),
    table('samples', 320, 246, 75)
  ];
  const galleryExhibitFixtures = [
    wall('gallery-lights', 'lights', 200, 10, 360, { n: 6 }),
    fixture('viewing-sofa', 'sofa', 200, 219, 88, 23), plant('entry-fern', 36, 229), plant('palm', 366, 229),
    ...Array.from({ length: 5 }, (_, i) => fixture(`sculpture-pedestal-${i + 1}`, 'pedestal', 57 + i * 76, 134, 42, 18,
      { when: 'sculpture-on-display' }))
  ];
  const artReceptionFixtures = [
    wall('reception-window', 'window', 73, 26, 68), wall('reception-wallshelf', 'shelf', 322, 54, 98, { items: 'jars' }),
    counter('reception-counter', 234, 137, 166), register('till', 268, 124), fixture('waiting-sofa', 'sofa', 80, 221, 88, 23),
    plant('palm', 366, 234), fixture('art-shop', 'merchandise-rack', 303, 219, 90, 18)
  ];
  const artRoomSets = {
    artstudio: {
      'Painting room': room('Painting room', [0,7], 'office', props(...studioTeachingFixtures,
        ...[[142,156],[242,156],[142,225],[242,225]].map(([x,y],i)=>fixture(`easel-${i+1}`,'easel',x,y,37,17))),
        [station(69,143),station(175,150),station(275,149,-1),station(324,221,-1)], seats([114,147],[270,147,-1],[114,216],[270,216,-1])),
      'Pottery workshop': room('Pottery workshop', [0,7], 'office', props(...studioTeachingFixtures,
        ...[[142,156],[242,156],[142,225],[242,225]].map(([x,y],i)=>fixture(`wheel-${i+1}`,'pottery-wheel',x,y,55,18))),
        [station(84,216),station(45,235)], seats([114,147],[270,147,-1],[114,216],[270,216,-1])),
      'Reception': room('Reception', [0,7], 'office', artReceptionFixtures, [station(225,219),station(341,120,-1)])
    },
    artgallery: {
      'Main exhibition': room('Main exhibition', [8,6], 'office', galleryExhibitFixtures, [station(275,149,-1),station(225,202)]),
      'Featured collection': room('Featured collection', [8,6], 'office', galleryExhibitFixtures, [station(69,143),station(324,221,-1)]),
      'Gift shop & storage': room('Gift shop & storage', [8,6], 'retail', artReceptionFixtures, [station(175,150),station(84,202),station(341,120,-1)])
    }
  };

  // Room rectangles are shared with the house renderer. Each slot is local to its room.
  const homePlans = {
    1: { W: 12, H: 9, rooms: [['Living Room', 0, 0, 6, 5], ['Kitchen', 6, 0, 6, 4], ['Bedroom', 0, 5, 6, 4], ['Bathroom', 6, 4, 3, 5], ['Playroom', 9, 4, 3, 5]] },
    2: { W: 14, H: 10, rooms: [['Living Room', 0, 0, 6, 5], ['Kitchen', 6, 0, 4, 4], ['Bathroom', 10, 0, 4, 4], ['Bedroom', 0, 5, 6, 5], ['Playroom', 6, 4, 8, 6]] },
    3: { W: 16, H: 11, rooms: [['Living Room', 0, 0, 6, 5], ['Kitchen', 6, 0, 5, 4], ['Dining Room', 11, 0, 5, 4], ['Bedroom', 0, 5, 6, 6], ['Bathroom', 6, 4, 4, 3], ['Media Room', 6, 7, 4, 4], ['Playroom', 10, 4, 6, 7]] }
  };
  const tier = level => Number.isInteger(level) && level >= 1 && level <= 3 ? level : 1;
  const homePlan = level => homePlans[tier(level)];
  const home = (id, k, x, y, minLevel = 1, options = {}) => ({ id, k, x, y, minLevel, ...options });
  const homeRooms = {
    'Living Room': () => [home('sofa', 'rose-sofa', 0, 0), home('coffee-table', 'blossom-coffee-table', 1, 2),
      home('bookcase', 'ivy-bookcase', 3, 0), home('lamp', 'lamp', 0, 4), home('monstera', 'paw-monstera', 5, 0),
      home('rug', 'scalloped-rug', 1, 1, 2, { under: true }), home('wall-art', 'wallart', 4, 0, 2, { wall: 'u' }),
      home('armchair', 'armchair', 4, 3, 3)],
    Kitchen: () => [home('fridge', 'mint-fridge', 0, 0), home('range', 'rose-range', 2, 0), home('sink', 'sink', 3, 0),
      home('dry-goods', 'cabinet', 0, 2, 2), home('kitchen-island', 'kitchenIsland', 2, 2, 3, { r: 1 })],
    Bedroom: (_, h) => [home('bed', 'gingham-bed', 0, 0), home('nightstand', 'nightstand', 0, 2),
      home('bedroom-plant', 'paw-monstera', 5, h - 1), home('wardrobe', 'paw-wardrobe', 4, 0, 2),
      home('writing-desk', 'writing-desk', 0, h - 1, 3), home('family-portrait', 'portrait2', 3, 0, 3, { wall: 'u' })],
    Bathroom: (w, h) => [w === 3 ? home('bath', 'clawfoot-tub', 0, 3, 1, { r: 1 }) : home('bath', 'clawfoot-tub', 2, 0),
      w === 3 ? home('toilet', 'toilet', 2, 0) : home('toilet', 'toilet', w - 1, h - 1),
      w === 3 ? home('vanity', 'rose-vanity', 2, 4) : home('vanity', 'rose-vanity', 0, h - 1),
      home('mirror', 'mirror2', 2, 0, 2, { wall: 'u' })],
    Playroom: (w, h) => [home('toybox', 'toybox', w === 3 ? 0 : 2, 0),
      home('tunnel', 'tunnel', w === 3 ? 2 : 1, w === 3 ? 1 : h - 2, 1, { r: 1 }),
      home('playroom-plant', 'paw-monstera', w - 1, w === 3 ? h - 1 : 0), home('games', 'boardgames', 2, 2, 2),
      home('cushions', 'cushions', w - 2, 2, 3)],
    'Dining Room': () => [home('dining-table', 'diningTable', 1, 1, 3), home('left-chair', 'diningChair', 1, 2, 3),
      home('right-chair', 'diningChair', 3, 2, 3), home('dining-plant', 'paw-monstera', 4, 0, 3)],
    'Media Room': () => [home('television', 'tv', 0, 0, 3), home('media-sofa', 'rose-sofa', 0, 3, 3),
      home('media-plant', 'paw-monstera', 3, 0, 3)]
  };
  function homeSlots(type, level, name) {
    if (type !== 'hutch' && type !== 'townhouse') return [];
    const room = homePlan(level).rooms.find(([label]) => label === name);
    if (!room) return [];
    return homeRooms[name](room[3], room[4]).filter(item => item.minLevel <= tier(level));
  }

  const cache = new Map();
  function work(type, level = 1, name) {
    const multi = has(artRoomSets, type) ? artRoomSets[type] : null;
    const roomName = multi ? (has(multi, name) ? name : Object.keys(multi)[0]) : 'Main room';
    const source = multi ? multi[roomName] : has(rooms, type) ? rooms[type] : null;
    if (!source) return null;
    level = tier(level);
    const key = `${type}:${level}:${roomName}`;
    if (!cache.has(key)) {
      const adds = source.additions.filter(item => item.level <= level);
      const extraProps = adds.flatMap(({ level, prop }) => {
        if (!prop) return [];
        const [kind, x, y, options] = prop;
        return [[kind, x, y, { ...options, minLevel: level }]];
      });
      const props = [...source.props, ...extraProps];
      const solid = source.fixedSolid
        ? [...source.fixedSolid, ...extraProps.flatMap(([, , , options]) => options.solid ? [options.solid] : [])]
        : props.flatMap(([, , , options]) => options.solid ? [options.solid] : []);
      const stations = [...source.stations, ...adds.flatMap(({ office }) => office ? [office] : [])];
      const seats = [...source.seats, ...adds.flatMap(({ visitor }) => visitor ? [[visitor[0], visitor[1], visitor[2] || 1]] : [])];
      const approved = [...new Set([...standardDecor, ...furnishings[source.collection], ...(source.approvedExtra || [])])];
      cache.set(key, {
        roomName, style: source.style, sign: source.sign, closedAt: source.closedAt,
        props, stations, seats, solid, approaches: source.approaches, entry: source.entry || entry, approved, render: !multi && source.render !== false
      });
    }
    return cache.get(key);
  }

  function itemBox(item, def) {
    const w = (item.r ? def.d : def.w) || 1;
    const d = (item.r ? def.w : def.d) || 1;
    return [item.x * tile, item.y * tile, (item.x + w) * tile, (item.y + d) * tile];
  }
  function customSolids(items, definitions) {
    return items.flatMap(item => {
      const def = definitions[item.k];
      return !def || def.under || def.cat === 'wall' ? [] : [itemBox(item, def)];
    });
  }
  const placementsSignature = items => items.map(item => `${item.k}:${item.x}:${item.y}:${item.r || 0}`).join('|');
  const adaptations = new WeakMap();
  function respectCustom(layout, items, definitions) {
    if (!layout?.render || !items?.length) return layout;
    const signature = placementsSignature(items);
    const prior = adaptations.get(items);
    if (prior && prior.layout === layout && prior.signature === signature && prior.definitions === definitions) return prior.result;
    const custom = customSolids(items, definitions);
    const hidden = new Set(layout.props.flatMap(([, , , options]) => options.minLevel && options.solid &&
      custom.some(box => overlaps(box, options.solid)) ? [options.solid] : []));
    const result = hidden.size ? { ...layout,
      props: layout.props.filter(([, , , options]) => !hidden.has(options.solid)),
      solid: layout.solid.filter(box => !hidden.has(box))
    } : layout;
    adaptations.set(items, { layout, signature, definitions, result });
    return result;
  }
  const walkable = (solid, x, y) => x >= 18 && x <= 382 && y >= 98 && y <= 251 && !solid.some(box => isInside(box, x, y));
  function walkableWork(layout, x, y, items = [], definitions = {}) {
    return walkable(layout?.solid || [], x, y) && !items.some(item => {
      const def = definitions[item.k];
      return def && !def.under && def.cat !== 'wall' && isInside(itemBox(item, def), x, y);
    });
  }
  function routeWork(layout, from, to, items = [], definitions = {}) {
    const solid = [...(layout?.solid || []), ...customSolids(items, definitions)];
    if (!walkable(solid, ...from) || !walkable(solid, ...to)) return null;
    // Test full segments, not just terminal grid points, so thin obstacles cannot be crossed.
    function clear(a, b) {
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
      for (let i = 1; i <= steps; i++) if (!walkable(solid, a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps)) return false;
      return true;
    }
    if (clear(from, to)) return [to];
    const step = 8, columns = 46, rows = 20;
    const position = i => [20 + i % columns * step, 98 + Math.floor(i / columns) * step];
    const closest = point => {
      const x = Math.round((point[0] - 20) / step), y = Math.round((point[1] - 98) / step);
      for (const [dx, dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]) {
        if (x + dx < 0 || x + dx >= columns || y + dy < 0 || y + dy >= rows) continue;
        const index = (y + dy) * columns + x + dx;
        if (clear(point, position(index))) return index;
      }
      return -1;
    };
    const start = closest(from), end = closest(to);
    if (start < 0 || end < 0) return null;
    const previous = new Int16Array(columns * rows).fill(-1), queue = [start];
    previous[start] = start;
    for (let i = 0; i < queue.length && previous[end] < 0; i++) {
      const vertex = queue[i], x = vertex % columns, y = Math.floor(vertex / columns);
      for (const next of [x > 0 ? vertex - 1 : -1, x < columns - 1 ? vertex + 1 : -1, y > 0 ? vertex - columns : -1, y < rows - 1 ? vertex + columns : -1]) {
        if (next < 0 || previous[next] >= 0 || !clear(position(vertex), position(next))) continue;
        previous[next] = vertex; queue.push(next);
      }
    }
    if (previous[end] < 0) return null;
    const points = [to];
    for (let i = end; i !== start; i = previous[i]) points.push(position(i));
    points.push(position(start)); points.reverse();
    // Coalesce corners visible from the previous point to keep movement natural.
    const result = [];
    let last = from;
    for (let i = 0; i < points.length; i++) {
      if (i + 1 < points.length && clear(last, points[i + 1])) continue;
      last = points[i]; result.push(last);
    }
    return result;
  }
  const placementChecks = new WeakMap();
  function canPlaceWork(layout, k, x, y, items, definitions, ignore, rotation = 0) {
    const signature = placementsSignature(items);
    const recent = placementChecks.get(items);
    if (recent && recent.layout === layout && recent.k === k && recent.x === x && recent.y === y &&
      recent.ignore === ignore && recent.rotation === rotation && recent.signature === signature && recent.definitions === definitions) return recent.fits;
    const fits = checkPlacement(layout, k, x, y, items, definitions, ignore, rotation);
    placementChecks.set(items, { layout, k, x, y, ignore, rotation, signature, definitions, fits });
    return fits;
  }
  function checkPlacement(layout, k, x, y, items, definitions, ignore, rotation) {
    const def = definitions[k];
    if (!def || (!ignore && layout && !layout.approved.includes(k)) || !Number.isInteger(x) || !Number.isInteger(y)) return false;
    const candidate = { k, x, y, r: rotation }, box = itemBox(candidate, def);
    if (x < 0 || box[2] > width) return false;
    if (def.cat === 'wall') {
      if (y !== 0) return false;
      return !items.some(other => {
        const d = definitions[other.k];
        return other !== ignore && d?.cat === 'wall' && overlaps(itemBox(other, d), box);
      }) && !layout?.props.some(([, px, , options]) => options.layer === 'wall' && px - options.w / 2 < box[2] && px + options.w / 2 > box[0]);
    }
    if (box[1] < floorTop || box[3] > height) return false;
    if (items.some(other => {
      const d = definitions[other.k];
      return other !== ignore && d && d.cat !== 'wall' && !!d.under === !!def.under && overlaps(itemBox(other, d), box);
    })) return false;
    if (def.under) return true;
    const entrance = layout?.entry || entry;
    const aisle = [entrance[0] - 26, 230, entrance[0] + 26, height];
    if (overlaps(aisle, box) || layout?.solid.some(solid => overlaps(solid, box))) return false;
    const oldTargets = [...(layout?.stations || []), ...(layout?.seats || []), ...(layout?.approaches || [])];
    if (oldTargets.some(([px, py]) => isInside(box, px, py))) return false;
    const next = [...items.filter(item => item !== ignore), candidate];
    return oldTargets.every(([x, y]) => {
      const target = [x, y];
      return !routeWork(layout, entrance, target, items, definitions) || !!routeWork(layout, entrance, target, next, definitions);
    });
  }

  function catalogTemplates() {
    const templates = [];
    for (const level of [1, 2, 3]) {
      for (const building of ['hutch', 'townhouse']) for (const [room, , , gridWidth, gridHeight] of homePlan(level).rooms) {
        const slots = homeSlots(building, level, room).map(({ id, k, x, y, r = 0, wall, under }) => ({
          id, k, x, y, rotation: r, scale: 1, layer: wall ? 'wall' : under ? 'under' : 'floor', options: wall ? { wall } : {}
        }));
        templates.push({ building, level, room, gridWidth, gridHeight, unit: 'tile', slots, approved: [...new Set(slots.map(slot => slot.k))] });
      }
      for (const building of [...Object.keys(rooms), ...Object.keys(artRoomSets)]) {
        const names = has(artRoomSets, building) ? Object.keys(artRoomSets[building]) : ['Main room'];
        for (const room of names) {
          const layout = work(building, level, room);
          const slots = layout.props.map(([kind, x, y, { id, layer, ...options }]) => ({
            id, k: 'prop-' + kind, x, y, rotation: options.rotation || 0, scale: options.scale || 1,
            layer: layer === 'overlay' ? 'accessory' : layer, options
          }));
          const approved = [...new Set([...layout.approved, ...slots.map(slot => slot.k)])];
          const { stations, seats, solid, approaches, entry, style, sign, render, closedAt } = layout;
          const navigation = { stations, seats, solid, approaches, entry, style, sign, render, closedAt };
          templates.push({ building, level, room, gridWidth: width, gridHeight: height, unit: 'pixel', slots, approved, navigation });
        }
      }
    }
    return templates;
  }

  const api = { version, work, homePlan, homeSlots, respectCustom, canPlaceWork, walkableWork, routeWork, catalogTemplates };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigInteriorLayouts = api;
})(globalThis);
