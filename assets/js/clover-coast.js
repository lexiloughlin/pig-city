/* Fixed Clover Coast blueprint and deterministic siting. Coordinates are tile-relative. */
(function(root) {
  'use strict';
  const types = ['lighthouse', 'marina', 'seafoodshop', 'beachhome'];
  const preset = {
    name: 'Clover Coast', ic: '🌊', map: 'home', zone: 'com', character: 'coastal', kind: 'coast',
    islandOnly: true, crowd: 16, w: 12, h: 12,
    inspo: 'a friendly lighthouse harbor, beach cottages, seafood stalls, and ferry days',
    blurb: 'a working harbor, lighthouse, beach home, seafood shop, visitor paths, and a ferry connection',
    roads: [[0, 6, 12, 1]], paths: [[0, 5, 12, 1], [2, 3, 8, 1], [4, 4, 1, 8], [8, 4, 1, 6], [2, 8, 8, 1], [1, 10, 10, 1]],
    xwalks: [[4, 6], [8, 6]],
    items: [
      ['lighthouse', 1, 1], ['beachhome', 4, 1], ['marina', 8, 1], ['seafoodshop', 9, 7],
      ['cafe', 2, 7], ['palm', 0, 3], ['palm', 11, 3], ['palm', 2, 10], ['palm', 10, 10],
      ['bench', 5, 9], ['bench', 7, 9], ['table', 3, 5], ['table', 9, 5], ['fountain', 5, 5],
      ['flowers', 1, 8], ['flowers', 6, 10], ['lantern', 4, 7], ['lantern', 8, 8], ['coffeecart', 6, 7]
    ],
    spots: [
      ['sightsee', 2.5, 3.5], ['photo', 8.5, 3.5], ['stay', 5.5, 3.5], ['sail', 8.5, 5.5],
      ['shop', 9.5, 5.5], ['eat', 3.5, 5.5], ['coffee', 6.5, 5.5],
      ['stroll', 7.5, 3.5], ['sit', 10.5, 3.5], ['ferry', 1.5, 5.5]
    ],
    conns: [['W', 6, 'road'], ['E', 6, 'road']]
  };

  function candidates(cols, rows, world, roadAt) {
    const sites = [];
    for (let y = 0; y < rows; y++) if (roadAt(cols - 1, y)) sites.push({ x: cols + 2, y: y - 6, w: 12, h: 12, rot: 0, bridge: [[cols, y], [cols + 1, y]] });
    for (let x = 0; x < cols; x++) if (roadAt(x, rows - 1)) sites.push({ x: x - 5, y: rows + 2, w: 12, h: 12, rot: 1, bridge: [[x, rows], [x, rows + 1]] });
    for (let x = 0; x < cols; x++) if (roadAt(x, 0)) sites.push({ x: x - 6, y: -14, w: 12, h: 12, rot: 3, bridge: [[x, -2], [x, -1]] });
    for (let y = 0; y < rows; y++) if (roadAt(0, y)) sites.push({ x: -14, y: y - 5, w: 12, h: 12, rot: 2, bridge: [[-2, y], [-1, y]] });
    return sites.filter(s => s.x >= world.x0 && s.y >= world.y0 && s.x + s.w <= world.x1 && s.y + s.h <= world.y1);
  }

  const api = { types, preset, candidates };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CloverCoast = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
