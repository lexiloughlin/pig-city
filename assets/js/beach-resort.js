/* Fixed beach resort blueprint and deterministic siting. Tile-relative coordinates. */
(function(root) {
  'use strict';
  const types = ['beachhotel', 'beachclub', 'beachpool', 'palm', 'beachsign'];
  const preset = {
    name: 'Wheek Beach Resort', ic: '🏖️', map: 'city', zone: 'com',
    character: 'beach', kind: 'beach_resort', islandOnly: true, crowd: 20,
    w: 14, h: 14,
    inspo: 'a sunny hotel beach, palm-lined pool club, cabanas and ocean-front dancing',
    blurb: 'a seaside hotel, beach club, pool, cabanas, palms and a sunset boardwalk',
    roads: [[0, 7, 14, 1]],
    paths: [[0, 3, 14, 1], [0, 5, 14, 1], [0, 9, 14, 1], [6, 0, 1, 14]],
    xwalks: [[6, 7]],
    items: [
      ['beachsign', 1, 4], ['beachhotel', 1, 1], ['beachclub', 10, 1],
      ['beachpool', 1, 9], ['cafe', 10, 9], ['showstage', 5, 5],
      ['palm', 0, 2], ['palm', 4, 1], ['palm', 8, 1], ['palm', 13, 2],
      ['palm', 0, 6], ['palm', 13, 6], ['palm', 3, 12], ['palm', 9, 12], ['palm', 13, 12],
      ['bench', 4, 3], ['bench', 9, 3], ['bench', 4, 11], ['bench', 9, 11],
      ['fountain', 6, 2], ['coffeecart', 7, 12], ['lantern', 3, 8], ['lantern', 10, 8]
    ],
    spots: [
      ['stay', 2.5, 3.5], ['swim', 3.5, 9.5], ['sunbathe', 4.5, 9.5],
      ['shop', 11.5, 3.5], ['dance', 11.5, 5.5], ['music', 6.5, 5.5],
      ['coffee', 10.5, 9.5], ['eat', 11.5, 10.5], ['photo', 7.5, 12.5],
      ['stroll', 5.5, 12.5], ['sit', 4.5, 11.5], ['play', 8.5, 8.5]
    ],
    conns: [
      ['W', 7, 'road'], ['E', 7, 'road'],
      ['W', 3, 'path'], ['E', 3, 'path'],
      ['W', 5, 'path'], ['E', 5, 'path'],
      ['W', 9, 'path'], ['E', 9, 'path']
    ]
  };

  function candidates(cols, rows, world, roadAt) {
    const sites = [];
    for (let y = 0; y < rows; y++) if (roadAt(cols - 1, y)) {
      sites.push({ x: cols + 2, y: y - 7, w: 14, h: 14, rot: 0, bridge: [[cols, y], [cols + 1, y]] });
    }
    for (let x = 0; x < cols; x++) if (roadAt(x, rows - 1)) {
      sites.push({ x: x - 6, y: rows + 2, w: 14, h: 14, rot: 1, bridge: [[x, rows], [x, rows + 1]] });
    }
    for (let x = 0; x < cols; x++) if (roadAt(x, 0)) {
      sites.push({ x: x - 7, y: -16, w: 14, h: 14, rot: 3, bridge: [[x, -2], [x, -1]] });
    }
    for (let y = 0; y < rows; y++) if (roadAt(0, y)) {
      sites.push({ x: -16, y: y - 6, w: 14, h: 14, rot: 2, bridge: [[-2, y], [-1, y]] });
    }
    return sites.filter(site =>
      site.x >= world.x0 &&
      site.y >= world.y0 &&
      site.x + site.w <= world.x1 &&
      site.y + site.h <= world.y1
    );
  }

  const api = { types, preset, candidates };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BeachResort = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
