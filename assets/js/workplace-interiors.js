/* Fixed scenery and fixture controls are runtime definitions. Player-placed room
   furniture and actions reached through these controls keep their existing save paths. */
(function (root) {
  'use strict';

  // The room is 400 × 275. A prop's y-position is its foot on the floor.
  const rooms = {
    cafe: {
      name: 'Tea room', wall: 1, floor: 0, color: '#667a52',
      props: [['window', 72, 25], ['lights', 200, 7], ['shelf', 313, 37, { w: 100, items: 'cups' }],
        ['counter', 296, 143, { w: 135, front: '#789565' }], ['espresso', 317, 125, { d: 144 }],
        ['display', 245, 136, { w: 40, small: true }], ['table', 78, 177], ['table', 130, 239], ['sofa', 317, 237], ['plant', 24, 222]],
      stations: [[257, 114, 1], [335, 114, -1], [177, 175, -1], [324, 181, -1]],
      seats: [[51, 169, 1, '☕'], [104, 169, -1, '☕'], [155, 230, -1, '🍵']]
    },
    salon: {
      name: 'Styling room', wall: 4, floor: 7, color: '#986591',
      props: [['lights', 200, 12], ['mirror', 70, 52], ['mirror', 200, 52], ['mirror', 330, 52],
        ['vanity', 70, 127], ['vanity', 200, 127], ['vanity', 330, 127], ['stool', 70, 164], ['stool', 200, 164],
        ['stool', 330, 164], ['shelf', 57, 238, { w: 80, items: 'jars' }], ['sofa', 315, 234], ['plant', 28, 264]],
      stations: [[92, 154, -1], [219, 153, -1], [353, 154, -1], [99, 219, -1]],
      seats: [[66, 155, 1, '✂️'], [203, 154, -1, '🪮'], [320, 225, -1, '📖']]
    },
    toys: {
      name: 'Toy shop', wall: 4, floor: 1, color: '#ad6374',
      props: [['shelf', 76, 36, { items: 'jars', w: 100 }], ['shelf', 324, 36, { items: 'cups', w: 100 }],
        ['rack', 65, 132, { label: 'PLUSH', icons: ['🧸', '🐰', '🐹'], color: '#b982a7' }],
        ['rack', 336, 132, { label: 'BUILD', icons: ['🧩', '🚂', '🪁'], color: '#879eaa' }],
        ['rug', 164, 216, { color: '#e2a7b4', w: 136 }], ['table', 164, 213], ['register', 322, 240]],
      stations: [[298, 215, 1], [93, 127, -1], [293, 139, 1], [177, 182, -1]],
      seats: [[141, 210, 1, '🧸'], [193, 203, -1, '🧩']]
    },
    diner: {
      name: 'Booths and grill', wall: 9, floor: 1, color: '#b34d58',
      props: [['window', 63, 28], ['menu', 340, 14, { title: 'DINER', lines: ['Hay fries', 'Veggie burger', 'Berry shake'] }],
        ['stove', 315, 115], ['counter', 289, 169, { w: 172, front: '#bf5f6c', top: '#fff3d5' }],
        ['register', 356, 150, { d: 170 }], ['stool', 230, 197], ['stool', 290, 197], ['stool', 349, 197],
        ['sofa', 65, 153], ['table', 65, 180], ['sofa', 84, 220], ['table', 84, 250], ['plant', 163, 234]],
      stations: [[243, 143, 1], [324, 143, -1], [312, 107, -1], [135, 174, -1]],
      seats: [[66, 154, 1, '🍔'], [89, 224, -1, '🥤'], [236, 188, -1, '🍟'], [292, 188, 1, '🍔']]
    },
    store: {
      name: 'Mercantile', wall: 8, floor: 0, color: '#8f6a43',
      props: [['shelf', 80, 36, { items: 'jars', w: 110 }], ['window', 318, 25], ['rack', 84, 154, { label: 'PANTRY', icons: ['🍯', '🫙', '🥫'] }],
        ['rack', 286, 129, { label: 'SUPPLIES', icons: ['🧺', '🌾', '🫖'], color: '#8a9f78' }],
        ['counter', 300, 222, { w: 120, front: '#aa7850' }], ['register', 314, 206, { d: 223 }], ['cart', 103, 251]],
      stations: [[265, 195, 1], [95, 121, -1], [251, 125, 1], [146, 207, -1]],
      seats: [[121, 163, -1, '🧺'], [252, 162, 1, '🌾']]
    },
    library: {
      name: 'Reading room', wall: 1, floor: 0, color: '#566b56',
      props: [['shelf', 75, 36, { w: 102, items: 'books' }], ['shelf', 325, 36, { w: 102, items: 'books' }],
        ['rack', 58, 140, { label: 'STORIES', icons: ['📕', '📗', '📘'], color: '#8b6e99' }],
        ['rack', 342, 142, { label: 'HISTORY', icons: ['📜', '📔', '📙'], color: '#7e9a83' }],
        ['rug', 199, 187, { w: 130, color: '#bbafce' }], ['table', 171, 193], ['table', 228, 193],
        ['counter', 110, 244, { w: 102, front: '#91a987' }], ['register', 112, 227, { d: 245 }]],
      stations: [[104, 215, 1], [80, 150, -1], [319, 159, 1]],
      seats: [[153, 184, 1, '📖'], [250, 184, -1, '📖']]
    },
    school: {
      name: 'Classroom', wall: 2, floor: 0, color: '#826944',
      props: [['banner', 77, 43, { text: 'READ · MAKE · SHARE' }], ['menu', 318, 18, { title: 'LESSON', lines: ['3 + 2 = 5', 'Map the town', 'Draw a pig'], chalk: true }],
        ['counter', 275, 128, { w: 108, front: '#a18369' }], ['rack', 56, 134, { label: 'ART BOX', icons: ['✏️', '🖍️', '🎨'] }],
        ['schoolDesk', 105, 191], ['schoolDesk', 208, 191], ['schoolDesk', 312, 191], ['schoolDesk', 105, 243],
        ['schoolDesk', 208, 243], ['schoolDesk', 312, 243]],
      stations: [[267, 106, 1], [166, 116, 1], [334, 121, -1], [67, 167, 1]],
      seats: [[103, 179, 1, '✏️'], [208, 184, -1, '🍎'], [307, 179, 1, '📘']]
    },
    police: {
      name: 'Dispatch room', wall: 2, floor: 4, color: '#4c668c',
      props: [['medal', 64, 45], ['banner', 320, 45, { text: 'WHEEK DISPATCH' }],
        ['counter', 291, 130, { w: 146, front: '#64869d' }], ['radio', 284, 114, { d: 132, color: '#6e8ea5' }],
        ['rack', 59, 154, { label: 'LOCKERS', icons: ['🧥', '🚨', '🔦'], color: '#768eaa' }], ['rope', 284, 204, { w: 143 }], ['sofa', 83, 245]],
      stations: [[252, 109, 1], [323, 110, -1], [84, 151, -1], [163, 180, 1]]
    },
    fire: {
      name: 'Equipment bay', wall: 7, floor: 4, color: '#a95454',
      props: [['window', 320, 22, { w: 87 }], ['banner', 75, 49, { text: 'KEEP THE BAY CLEAR' }],
        ['rack', 75, 153, { label: 'TURNOUT GEAR', icons: ['🧯', '🪖', '🧤'], color: '#bb7866' }],
        ['hoseReel', 284, 140], ['rug', 274, 220, { w: 130, color: '#c69853' }],
        ['counter', 105, 237, { w: 125, front: '#a76563' }], ['radio', 105, 221, { d: 238, color: '#bf7061' }]],
      stations: [[79, 214, 1], [147, 213, -1], [238, 147, 1], [318, 153, -1]]
    },
    // Pig Post: three layouts, one per level. stations: [x, y, face, activity, role]; role is counter, sorter or carrier.
    post: {
      name: 'Neighborhood Post Office', wall: 2, floor: 0, color: '#c7615c', sign: ['NEIGHBORHOOD POST OFFICE', '#c7615c', '#fff8ee'],
      props: [['window', 64, 25], ['furn', 330, 78, { k: 'post-postal-sign', w: 58 }],
        ['furn', 120, 164, { k: 'post-service-counter', w: 150 }], ['furn', 300, 160, { k: 'post-mail-cubbies', w: 82 }],
        ['furn', 250, 250, { k: 'post-sorting-desk', w: 130 }], ['furn', 60, 262, { k: 'post-waiting-bench', w: 104 }],
        ['furn', 372, 262, { k: 'post-mailbox', w: 34 }]],
      stations: [[120, 128, 1, 'Serving at the counter', 'counter'], [250, 214, -1, 'Sorting letters', 'sorter'], [330, 196, -1, 'Loading the delivery bag', 'carrier']],
      seats: [[46, 248, 1, '✉️'], [84, 248, -1, '📦']]
    },
    'post@2': {
      name: 'Expanded Post Office', wall: 2, floor: 0, color: '#c7615c', sign: ['EXPANDED POST OFFICE', '#c7615c', '#fff8ee'],
      props: [['window', 54, 25], ['furn', 350, 78, { k: 'post-stamp-display', w: 58 }],
        ['furn', 92, 158, { k: 'post-service-counter', w: 132 }], ['furn', 226, 158, { k: 'post-service-counter', w: 132 }],
        ['furn', 352, 166, { k: 'post-package-shelf', w: 92 }],
        ['furn', 110, 248, { k: 'post-sorting-desk', w: 124 }], ['furn', 236, 252, { k: 'post-mail-cubbies', w: 62 }],
        ['furn', 330, 262, { k: 'post-parcel-cart', w: 86 }], ['furn', 30, 262, { k: 'post-mailbox', w: 30 }]],
      stations: [[92, 124, 1, 'Serving at counter 1', 'counter'], [226, 124, 1, 'Serving at counter 2', 'counter'], [110, 212, -1, 'Sorting letters', 'sorter'],
        [300, 222, 1, 'Loading parcels', 'carrier'], [360, 226, -1, 'Loading the delivery bag', 'carrier']],
      seats: [[200, 232, 1, '✉️']]
    },
    'post@3': {
      name: 'Central Postal Distribution Center', wall: 2, floor: 0, color: '#c7615c', sign: ['CENTRAL POSTAL DISTRIBUTION CENTER', '#c7615c', '#fff8ee'],
      props: [['furn', 40, 78, { k: 'post-postal-sign', w: 50 }], ['furn', 360, 78, { k: 'post-stamp-display', w: 54 }],
        ['furn', 86, 146, { k: 'post-service-counter', w: 118 }], ['furn', 208, 146, { k: 'post-service-counter', w: 118 }], ['furn', 330, 150, { k: 'post-mail-cubbies', w: 70 }],
        ['furn', 80, 206, { k: 'post-sorting-desk', w: 114 }], ['furn', 204, 206, { k: 'post-sorting-desk', w: 114 }], ['furn', 330, 210, { k: 'post-wrapping-station', w: 104 }],
        ['furn', 52, 268, { k: 'post-package-shelf', w: 84 }], ['furn', 160, 268, { k: 'post-parcel-cart', w: 80 }], ['furn', 250, 268, { k: 'post-delivery-bag', w: 44 }],
        ['furn', 330, 270, { k: 'post-waiting-bench', w: 92 }]],
      stations: [[86, 114, 1, 'Serving at counter 1', 'counter'], [208, 114, 1, 'Serving at counter 2', 'counter'],
        [46, 214, 1, 'Sorting letters', 'sorter'], [170, 214, 1, 'Sorting parcels', 'sorter'],
        [292, 226, 1, 'Wrapping parcels', 'carrier'], [204, 262, -1, 'Loading parcels', 'carrier'], [280, 262, 1, 'Loading the delivery bag', 'carrier']],
      seats: [[316, 256, 1, '✉️'], [350, 256, -1, '📦']]
    },
    furniture: {
      name: 'Showroom', wall: 0, floor: 0, color: '#9e647c',
      props: [['window', 75, 26], ['window', 325, 26], ['rug', 110, 161, { color: '#ce95a5' }], ['sofa', 111, 146],
        ['table', 112, 188], ['vanity', 307, 151], ['rug', 305, 194, { color: '#d3adc9', w: 123 }],
        ['counter', 277, 236, { w: 140, front: '#cb91a3' }], ['register', 310, 219, { d: 237 }], ['plant', 43, 249]],
      stations: [[246, 206, 1], [307, 205, -1], [191, 154, -1], [111, 221, -1]],
      seats: [[96, 140, 1, '🛋️'], [128, 140, -1, '🪵']]
    },
    clothes: {
      name: 'Boutique', wall: 4, floor: 0, color: '#8d689e',
      props: [['lights', 200, 11], ['mirror', 323, 49], ['garmentRail', 86, 155], ['garmentRail', 218, 145, { color: '#94ad9d' }],
        ['screen', 330, 166], ['rug', 325, 216, { w: 105, color: '#ba9bc5' }],
        ['counter', 116, 237, { w: 116, front: '#a987b6' }], ['register', 114, 220, { d: 238 }]],
      stations: [[82, 212, 1], [143, 213, -1], [186, 161, 1], [278, 172, -1]],
      seats: [[70, 175, 1, '👒'], [337, 203, -1, '👗']]
    },
    bank: {
      name: 'Analyst hall', wall: 8, floor: 6, color: '#527467',
      props: [['medal', 68, 42], ['window', 322, 23], ['counter', 129, 148, { w: 146, front: '#8ba08c' }],
        ['terminal', 136, 129, { d: 149 }], ['table', 308, 159], ['sofa', 292, 212], ['plant', 372, 235], ['rope', 120, 218, { w: 129 }]],
      stations: [[88, 119, 1], [158, 119, -1], [268, 142, 1], [331, 143, -1]]
    },
    finoffice: {
      name: 'Trading office', wall: 2, floor: 6, color: '#486481',
      props: [['window', 63, 24], ['terminal', 309, 58, { w: 98 }], ['schoolDesk', 86, 135], ['terminal', 85, 119, { d: 136 }],
        ['schoolDesk', 302, 146], ['terminal', 303, 129, { d: 147 }], ['counter', 205, 211, { w: 104, front: '#a79270' }],
        ['plant', 25, 246], ['plant', 368, 237]],
      stations: [[85, 109, 1], [301, 116, -1], [165, 189, -1], [244, 185, 1]]
    },
    squealtopia: {
      name: 'Ride design lab', wall: 9, floor: 7, color: '#a36781',
      props: [['lights', 200, 8], ['banner', 78, 57, { text: 'RIDE DESIGN STUDIO' }],
        ['rack', 314, 130, { label: 'SCALE MODELS', icons: ['🎢', '🎡', '🎠'], color: '#b583a0' }],
        ['counter', 137, 158, { w: 195, front: '#ba829c' }], ['terminal', 123, 139, { d: 160 }],
        ['table', 272, 220], ['stool', 242, 234], ['stool', 302, 234], ['plant', 33, 241]],
      stations: [[69, 127, 1], [116, 124, 1], [173, 124, -1], [219, 125, -1], [286, 140, 1], [233, 210, 1], [312, 203, -1]]
    },
    resorthotel: {
      name: 'Resort lobby', wall: 0, floor: 6, color: '#8a557c',
      props: [['window', 73, 23, { w: 92 }], ['window', 330, 23, { w: 86 }],
        ['counter', 200, 151, { w: 165, front: '#ba879e' }], ['register', 192, 134, { d: 153 }],
        ['plant', 39, 151], ['plant', 361, 151], ['rug', 207, 216, { w: 149, color: '#ca99b7' }],
        ['sofa', 61, 227], ['sofa', 333, 226], ['cart', 161, 230]],
      stations: [[137, 125, 1], [194, 120, 1], [257, 123, -1], [314, 180, -1], [82, 177, 1]],
      seats: [[58, 219, 1, '🧳'], [319, 218, -1, '🛎️']]
    },
    casino: {
      name: 'Arcade floor', wall: 5, floor: 6, color: '#895789',
      props: [['lights', 200, 10], ['cabinet', 72, 140, { color: '#9472ae', icon: '★' }],
        ['cabinet', 144, 140, { color: '#74a391', icon: '●' }], ['cabinet', 258, 140, { color: '#d18c85', icon: '♦' }],
        ['cabinet', 330, 140, { color: '#9f7eae', icon: '♣' }], ['rug', 196, 198, { color: '#b47b90', w: 144 }],
        ['counter', 291, 241, { w: 110, front: '#b580a6' }], ['register', 300, 224, { d: 242 }], ['sofa', 73, 239]],
      stations: [[276, 210, 1], [320, 206, -1], [190, 154, 1], [79, 172, 1], [343, 161, -1]],
      seats: [[61, 229, 1, '🕹️'], [140, 152, -1, '⭐']]
    },
    resortpool: {
      name: 'Pool deck', wall: 1, floor: 1, color: '#4f8488',
      props: [['window', 69, 23, { w: 86 }], ['banner', 320, 43, { text: 'TOWELS · LOCKERS' }],
        ['pool', 186, 157], ['rack', 331, 148, { label: 'TOWELS', icons: ['🩴', '🛟', '🧺'], color: '#78a69d' }],
        ['sofa', 80, 240], ['stool', 186, 232], ['plant', 350, 236]],
      stations: [[293, 202, -1], [330, 168, -1], [73, 192, 1]],
      seats: [[85, 224, 1, '🕶️'], [258, 217, -1, '🧃']]
    },
    showstage: {
      name: 'Main stage', wall: 5, floor: 6, color: '#8c587d',
      props: [['lights', 200, 11], ['curtains', 200, 135], ['stage', 198, 162],
        ['stool', 78, 212], ['stool', 130, 212], ['stool', 220, 212], ['stool', 270, 212], ['stool', 322, 212],
        ['plant', 35, 245], ['plant', 367, 245]],
      stations: [[144, 136, 1], [242, 137, -1], [84, 140, 1], [310, 140, -1]],
      seats: [[78, 205, 1, '🎟️'], [130, 200, -1, '🎵'], [270, 200, 1, '👏'], [321, 203, -1, '🎵']]
    },
    hospital: {
      name: 'Recovery ward', wall: 2, floor: 1, color: '#638998',
      props: [['banner', 315, 45, { text: 'RECOVERY WARD' }], ['window', 65, 25], ['screen', 40, 147, { color: '#8eafa9' }],
        ['cot', 101, 145], ['cot', 198, 152], ['cot', 302, 150],
        ['counter', 290, 240, { w: 144, front: '#89a9ae' }], ['register', 289, 221, { d: 241 }], ['plant', 53, 247]]
    },
    vet: {
      name: 'Exam room', wall: 1, floor: 7, color: '#678b78',
      props: [['window', 71, 25], ['banner', 324, 45, { text: 'SMALL PAWS CLINIC' }],
        ['rack', 83, 157, { label: 'CARE SUPPLIES', icons: ['🩹', '🩺', '🧴'], color: '#83aa93' }],
        ['cot', 265, 172, { color: '#abc5a2', w: 136 }], ['table', 332, 211], ['plant', 39, 242]]
    },
    sitter: {
      name: 'Sitter playroom', wall: 0, floor: 7, color: '#a67389',
      props: [['lights', 200, 9], ['window', 80, 26], ['rack', 326, 137, { label: 'PLAYTIME', icons: ['🧸', '🪁', '🧩'], color: '#be8ba0' }],
        ['rug', 189, 207, { w: 149, color: '#c9abd2' }], ['sofa', 89, 152], ['table', 208, 184], ['plant', 332, 241]]
    },
    // Hay Mill: three layouts, one per upgrade level. 'furn' props are the illustrated furniture sprites.
    // stations: [x, y, face, activity]; workers stand at them in order and their activity is shown.
    haymill: {
      name: 'Small Hay Mill', wall: 8, floor: 0, color: '#9a793f', sign: ['SMALL HAY MILL', '#8f9f6e', '#fff8e6'],
      props: [['window', 72, 25], ['banner', 300, 46, { text: 'FRESHLY CUT HAY' }],
        ['furn', 128, 170, { k: 'mill-hay-processor', w: 150, station: 'processor' }], ['furn', 302, 174, { k: 'mill-hay-baler', w: 150, station: 'baler' }],
        ['furn', 64, 262, { k: 'mill-loose-hay', w: 104 }], ['furn', 205, 262, { k: 'mill-harvest-barrel', w: 40 }], ['furn', 334, 262, { k: 'mill-bale-stack', w: 94 }]],
      stations: [[66, 180, 1, 'Feeding the processor'], [238, 184, 1, 'Tying fresh bales']],
      seats: [[200, 226, 1, '🌾']]
    },
    'haymill@2': {
      name: 'Expanded Hay Mill', wall: 8, floor: 0, color: '#9a793f', sign: ['EXPANDED HAY MILL', '#8f9f6e', '#fff8e6'],
      props: [['window', 60, 25], ['window', 340, 25], ['banner', 200, 62, { text: 'FRESHLY CUT HAY · BALES DAILY' }],
        ['furn', 92, 162, { k: 'mill-hay-processor', w: 124, station: 'processor' }], ['furn', 214, 162, { k: 'mill-hay-processor', w: 124, station: 'processor' }],
        ['furn', 336, 176, { k: 'mill-hay-baler', w: 124, station: 'baler' }],
        ['furn', 82, 254, { k: 'mill-weighing-scale', w: 66, station: 'scale' }], ['furn', 196, 262, { k: 'mill-storage-rack', w: 100 }],
        ['furn', 322, 264, { k: 'mill-bale-stack', w: 92 }], ['furn', 26, 262, { k: 'mill-harvest-barrel', w: 34 }]],
      stations: [[42, 172, 1, 'Feeding processor 1'], [164, 172, 1, 'Feeding processor 2'], [286, 188, 1, 'Tying fresh bales'], [122, 252, -1, 'Weighing bales']],
      seats: [[262, 230, -1, '🌾']]
    },
    'haymill@3': {
      name: 'Agricultural Distribution Center', wall: 8, floor: 0, color: '#9a793f', sign: ['AGRICULTURAL DISTRIBUTION CENTER', '#8f9f6e', '#fff8e6'],
      props: [['window', 48, 22, { w: 52 }], ['banner', 200, 62, { text: 'WHOLESALE · PACKING · DELIVERY' }], ['window', 352, 22, { w: 52 }],
        ['furn', 78, 148, { k: 'mill-hay-processor', w: 108, station: 'processor' }], ['furn', 190, 148, { k: 'mill-hay-processor', w: 108, station: 'processor' }],
        ['furn', 314, 152, { k: 'mill-hay-baler', w: 116, station: 'baler' }], ['furn', 384, 150, { k: 'mill-inventory-shelf', w: 34 }],
        ['furn', 112, 208, { k: 'mill-hay-baler', w: 106, station: 'baler' }], ['furn', 232, 212, { k: 'mill-weighing-scale', w: 58, station: 'scale' }],
        ['furn', 326, 214, { k: 'mill-packaging-table', w: 104, station: 'packing' }],
        ['furn', 46, 268, { k: 'mill-delivery-crates', w: 80 }], ['furn', 150, 270, { k: 'mill-sales-counter', w: 108 }],
        ['furn', 262, 270, { k: 'mill-break-bench', w: 92 }], ['furn', 362, 270, { k: 'mill-storage-rack', w: 66 }]],
      stations: [[30, 158, 1, 'Feeding processor 1'], [142, 158, 1, 'Feeding processor 2'], [262, 164, 1, 'Tying fresh bales'],
        [64, 218, 1, 'Tying fresh bales'], [204, 222, 1, 'Weighing bales'], [282, 228, 1, 'Wrapping bales for delivery']],
      seats: [[250, 258, 1, '🍵']]
    },
    'lantern-night-market': {
      name: 'Market stalls', wall: 4, floor: 0, color: '#84669e',
      props: [['lanterns', 200, 15, { n: 8 }], ['rack', 70, 140, { label: 'TEA STALL', icons: ['🍵', '🧋', '🫖'], color: '#a36184' }],
        ['rack', 328, 137, { label: 'SNACK STALL', icons: ['🍡', '🥟', '🍘'], color: '#9779a8' }],
        ['rug', 206, 173, { w: 94, color: '#a784ba' }], ['counter', 194, 120, { w: 74, front: '#9b6584' }],
        ['register', 193, 104, { d: 121 }], ['table', 122, 225], ['table', 291, 224], ['plant', 27, 233]],
      stations: [[181, 101, 1], [96, 148, -1], [308, 145, 1], [127, 181, 1], [272, 178, -1]],
      seats: [[102, 215, 1, '🍵'], [141, 217, -1, '🥟'], [269, 218, 1, '🍡'], [310, 216, -1, '🧋']]
    },
    'popcorn-kiosk': {
      name: 'Popcorn counter', wall: 3, floor: 1, color: '#a5545b',
      props: [['banner', 83, 41, { text: 'FRESH POPCORN' }], ['window', 314, 24],
        ['counter', 152, 151, { w: 165, front: '#c77573', top: '#f7e4a9' }], ['popper', 113, 141, { d: 152 }],
        ['register', 205, 134, { d: 153 }], ['rack', 318, 147, { label: 'TOPPINGS', icons: ['🧂', '🍯', '🧈'], color: '#d39772' }],
        ['stool', 98, 212], ['stool', 160, 212], ['stool', 222, 212], ['plant', 354, 230]],
      stations: [[111, 115, 1], [203, 119, -1], [276, 146, 1], [171, 113, -1]],
      seats: [[99, 205, 1, '🍿'], [162, 205, -1, '🍿'], [222, 204, 1, '🍿']]
    },
    'clover-produce-stand': {
      name: 'Farm stand', wall: 1, floor: 0, color: '#5c835f',
      props: [['window', 72, 23, { w: 78 }], ['banner', 307, 49, { text: 'FROM THE FARM' }],
        ['bins', 91, 138, { w: 131 }], ['bins', 93, 208, { w: 133 }], ['bins', 264, 146, { w: 155 }],
        ['counter', 312, 229, { w: 114, front: '#7f9c73' }], ['register', 313, 211, { d: 230 }], ['plant', 207, 241]],
      stations: [[277, 204, 1], [334, 204, -1], [149, 128, -1], [176, 150, -1]],
      seats: [[49, 162, 1, '🥕'], [222, 165, 1, '🥬']]
    }
  };

  // These controls use the drawn fixture's position as the click target and share
  // the same action with the keyboard-friendly button outside the canvas.
  const fixtures = {
    cafe: ['Brew a café order', 317, 112, 'play', 'cafe'],
    salon: ['Try the styling mirror', 200, 102, 'mirror'],
    toys: ['Inspect the plush display', 65, 107, 'inspect', 'The toy chest holds hay-stuffed bears and squeaky carrots.'],
    diner: ['Take an order at the grill', 315, 96, 'play', 'bakery'],
    store: ['Read the mercantile ledger', 314, 192, 'sales'],
    library: ['Browse the story shelf', 58, 113, 'inspect', 'Tonight’s shelf pick is The Little Pig Who Read the Stars.'],
    school: ['Try the classroom challenge', 318, 43, 'play', 'space'],
    police: ['Open the case board', 284, 97, 'play', 'detective'],
    fire: ['Check the radio', 105, 207, 'staff'],
    post: ['Open the post office counter and mailbox', 200, 238, 'post'],
    furniture: ['Try a showroom design', 111, 131, 'play', 'design'],
    clothes: ['Try the fitting-room mirror', 323, 54, 'mirror'],
    bank: ['Read market prices', 136, 113, 'view', 'pcse'],
    finoffice: ['Open the broker terminal', 309, 46, 'view', 'pcse'],
    squealtopia: ['Open the park plans', 123, 124, 'view', 'park'],
    resorthotel: ['Check arrivals at reception', 192, 118, 'sales'],
    casino: ['Check the arcade admission desk', 300, 212, 'sales'],
    resortpool: ['Start the pool club challenge', 186, 150, 'play', 'skating'],
    showstage: ['Join the stage festival', 197, 132, 'play', 'festival'],
    hospital: ['Check the ward board', 315, 44, 'ward'],
    vet: ['Read the clinic board', 324, 44, 'inspect', 'Vet clinics help sick pigs recover faster. Hospital beds are managed separately.'],
    sitter: ['Check the sitter station', 326, 110, 'inspect', 'The sitter helps feed and care for the pigs while you tend the town.'],
    haymill: ['Open the mill ledger and counter', 200, 236, 'mill'],
    playarcade: ['Choose an arcade machine', 200, 37, 'play'],
    warehouse: ['Read the dispatch sheet', 200, 190, 'warehouse'],
    artstudio: ['Open the studio desk', 315, 139, 'arts', 'Studio'],
    artgallery: ['Browse the gallery collection', 199, 148, 'arts', 'Collection'],
    office: ['Read the team activity board', 320, 42, 'staff'],
    factory: ['Inspect the hay conveyor', 202, 164, 'hay'],
    market: ['Take the produce counter challenge', 336, 183, 'play', 'market'],
    sushi: ['Read the sushi menu', 200, 58, 'inspect', 'At the belt today: carrot rolls, cucumber onigiri and pea-flake tempura.'],
    dealer: ['Test-drive a showroom kart', 111, 160, 'play', 'kart'],
    pcse: ['Open the stock exchange', 104, 44, 'view', 'pcse'],
    bbb: ['Open the bank accounts', 330, 40, 'view', 'bank'],
    bronsonbank: ['Speak to a teller', 160, 128, 'view', 'bank'],
    adamlaw: ['Check today’s appointments', 200, 142, 'sales'],
    tokiramen: ['Read the ramen menu', 330, 41, 'inspect', 'Shoyu 6 · Miso 7 · Tonkotsu 8 · Gyoza 4.'],
    mochibakery: ['Check the pastry case', 160, 121, 'bakery'],
    misomarket: ['Work the grocery counter', 345, 231, 'play', 'market'],
    wheekcoffee: ['Practice behind the espresso bar', 320, 111, 'play', 'cafe'],
    'sizzle-hotpot': ['Inspect the simmering hotpot', 200, 105, 'inspect', 'A simmering broth with tofu, green leaves and carrots.'],
    'lantern-night-market': ['Browse the snack stall', 328, 112, 'inspect', 'Tea, dumplings and toasted rice crackers are on display beneath the lanterns.'],
    'popcorn-kiosk': ['Inspect the popcorn machine', 113, 113, 'inspect', 'Fresh kernels are popping in the glass case.'],
    'clover-produce-stand': ['Check the farm produce', 264, 126, 'supplies']
  };

  // Corporate towers add their own lobby-and-office rooms and reception controls.
  const towers = root.CorporateTowers || (typeof require === 'function' ? require('./corporate-towers') : null);
  if (towers) { Object.assign(rooms, towers.rooms); Object.assign(fixtures, towers.fixtures); }

  function fixtureFor(type) { return Object.hasOwn(fixtures, type) ? fixtures[type] : null; }
  function hit(type, x, y) {
    const f = fixtureFor(type);
    return f && Math.abs(x - f[1]) <= 26 && Math.abs(y - f[2]) <= 20 ? f : null;
  }

  const api = { rooms, fixtureFor, hit };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigWorkplaceInteriors = api;
})(globalThis);
