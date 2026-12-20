/* Authored 14×14 Home Town blueprints. The west bridge entrance is tile (0,7). */
(function (root) {
  'use strict';
  const freeze = value => {
    if (value && typeof value === 'object') {
      for (const child of Object.values(value)) freeze(child);
      Object.freeze(value);
    }
    return value;
  };
  function blueprint(code, details) {
    return { code, version: 1, w: 14, h: 14, map: 'home', islandOnly: true,
      ...details, kind: details.character, blurb: details.summary };
  }
  const catalog = freeze({
    rosewood_gardens: blueprint('rosewood_gardens', {
      name: 'Rosewood Gardens', ic: '🌷', theme: 'garden_ring', character: 'residential', zone: 'res', crowd: 8,
      summary: 'A leafy garden-ring town with cottages, a flower-green centerpiece and local farms.',
      inspo: 'English garden villages and cottage greens',
      roads: [[0,7,3,1],[3,3,8,1],[3,10,8,1],[3,4,1,6],[10,4,1,6]],
      paths: [[0,2,14,1],[2,3,1,4],[2,8,1,3],[11,3,1,8],[0,6,2,1],[0,8,2,1],[0,11,14,1],[12,10,2,1],
        [4,4,6,1],[4,5,1,4],[9,5,1,4],[4,9,6,1],[6,5,1,1],[5,6,1,1],[7,6,2,1],[6,7,1,2],[7,8,1,1]],
      xwalks: [[3,4],[3,6],[3,8],[6,3],[7,10],[10,6],[10,8]],
      items: [
        ['hay',0,1],['water',1,1],['garden',2,1],['hutch',3,0,0],['school',6,0],['hutch',9,0,1],['hutch',12,0,4],
        ['tree',0,0],['flowers',5,0],['mailbox',5,1],['blossom',8,0],['flowers',8,1],['tree',11,1],
        ['hospital',0,3],['cafe',1,5],['lantern',0,5],['library',1,9],['vet',0,10],
        ['police',12,3],['flowers',12,5],['fire',12,6],['post',12,9],['store',13,9],['lantern',13,8],
        ['diner',0,12],['sitter',1,12],['townhall',3,12],['church',6,12],['hutch',9,12,2],['bank',12,12],
        ['bench',2,12],['blossom',5,12],['flowers',8,12],['mailbox',11,12],['tree',13,13],
        ['flowers',5,5],['blossom',8,5],['pond',6,6],['park',7,7],['bench',5,7],['blossom',5,8],['flowers',8,8]
      ],
      spots: [['coffee',1.5,6.5],['eat',.5,11.5],['shop',11.5,9.5],['play',7.5,8.5],['sit',5.5,6.5],['photo',6.5,5.5],['stroll',9.5,9.5],['stroll',4.5,4.5]],
      conns: [['W',7,'road'],['W',6,'path'],['W',8,'path']]
    }),
    maple_market: blueprint('maple_market', {
      name: 'Maple Market', ic: '🍁', theme: 'market_spine', character: 'shopping', zone: 'com', crowd: 12,
      summary: 'A lively market avenue with shopfronts, a produce plaza and neighborhood services.',
      inspo: 'Market towns with striped shop awnings and outdoor stalls',
      roads: [[0,7,14,1],[5,1,1,6],[9,8,1,5]],
      paths: [[0,6,5,1],[6,6,8,1],[0,8,9,1],[10,8,4,1],[4,1,1,5],[6,1,1,5],[8,9,1,4],[10,9,1,4],
        [0,2,4,1],[7,2,7,1],[0,11,8,1],[11,11,3,1],[10,3,1,2],[11,4,3,1]],
      xwalks: [[2,7],[8,7],[12,7],[5,2],[5,5],[9,10]],
      items: [
        ['hutch',0,0,1],['hutch',2,0,0],['hay',4,0],['water',7,1],['garden',8,1],['hutch',9,0,4],
        ['blossom',11,1],['flowers',12,1],['tree',13,1],
        ['hospital',0,3],['school',2,3],['cafe',0,5],['store',1,5],['post',2,5],['bikerack',3,5],
        ['police',7,3],['bench',9,3],['pond',11,3],['coffeecart',12,3],['table',13,3],
        ['clover-produce-stand',7,5],['diner',8,5],['clothes',9,5],['furniture',10,5],['toys',11,5],['salon',12,5],['planter',13,5],
        ['fire',0,9],['church',2,9],['townhall',4,9],['bank',6,9],['lantern',7,9],
        ['hutch',0,12,2],['hutch',3,12,3],['sitter',6,12],['library',7,12],['mailbox',2,12],['blossom',5,12],
        ['vet',11,9],['roomba',12,9],['park',13,9],['bench',11,10],['flowers',13,10],
        ['garden',11,12],['hay',12,12],['planter',13,12],['tree',13,13]
      ],
      spots: [['coffee',.5,6.5],['shop',1.5,6.5],['shop',7.5,6.5],['eat',8.5,6.5],['shop',10.5,6.5],['coffee',12.5,4.5],['photo',11.5,4.5],['stroll',6.5,2.5],['play',13.5,8.5]],
      conns: [['W',7,'road'],['E',7,'road'],['W',6,'path'],['E',6,'path'],['W',8,'path'],['E',8,'path']]
    }),
    riverside_quays: blueprint('riverside_quays', {
      name: 'Riverside Quays', ic: '⚓', theme: 'waterfront_promenade', character: 'shopping', zone: 'com', crowd: 10,
      summary: 'A coastal town with a harbor promenade, waterside cafés and a quiet residential lane.',
      inspo: 'Seaside villages, boardwalk gardens and a sheltered quay',
      roads: [[0,7,4,1],[4,1,1,12],[5,2,6,1],[5,10,9,1]],
      paths: [[3,1,1,6],[3,8,1,5],[5,1,3,1],[10,1,1,1],[5,3,6,1],[5,4,1,5],[5,9,9,1],[5,11,9,1],
        [0,6,3,1],[0,8,3,1],[0,2,3,1],[2,11,1,1],[11,1,1,8],[8,5,3,1],[7,6,1,3],[8,6,1,1],[8,8,3,1],[0,13,14,1]],
      xwalks: [[4,2],[4,6],[4,8],[4,11],[8,10],[12,10]],
      items: [
        ['hutch',0,0,4],['tree',2,0],['flowers',2,1],['hutch',0,3,0],['mailbox',2,4],['garden',0,5],['hay',1,5],['water',2,5],
        ['hospital',0,9],['sitter',2,9],['hutch',0,11,1],['mailbox',2,12],
        ['police',6,4],['fire',9,6],['school',12,3],['townhall',12,6],['church',8,0],
        ['hutch',12,0,3],['garden',6,0],['hay',7,0],['library',6,8],['post',6,6],
        ['store',6,7],['vet',8,4],['bank',10,4],['flowers',11,0],['tree',13,5],
        ['cafe',7,12],['diner',10,12],['clover-produce-stand',12,12],['table',8,12],['table',11,12],
        ['pond',6,12],['park',9,12],['bench',5,12],['palm',13,12],['lantern',8,7],['blossom',12,8]
      ],
      spots: [['coffee',7.5,11.5],['eat',10.5,11.5],['shop',12.5,11.5],['sit',5.5,11.5],['play',9.5,11.5],['photo',6.5,13.5],['stroll',11.5,13.5],['stroll',3.5,6.5]],
      conns: [['W',7,'road'],['E',10,'road'],['W',6,'path'],['W',8,'path'],['E',9,'path'],['E',11,'path']]
    }),
    sunset_creatives: blueprint('sunset_creatives', {
      name: 'Sunset Creatives', ic: '🎨', theme: 'creative_courtyards', character: 'entertainment', zone: 'com', crowd: 10,
      summary: 'A creative entertainment quarter with an arcade, library, sculpture courtyard, cafés and flower-lined homes.',
      inspo: 'Artist villages and pedestrian courtyards at sunset',
      roads: [[0,7,7,1],[6,2,1,5],[6,8,1,5],[7,2,5,1],[7,12,5,1]],
      paths: [[0,6,6,1],[0,8,6,1],[5,1,1,5],[5,9,1,4],[7,3,1,1],[7,11,5,1],
        [7,4,1,7],[8,7,6,1],[12,2,1,5],[12,8,1,4],[8,5,4,1],[8,9,4,1],[0,3,5,1],[0,11,5,1]],
      xwalks: [[2,7],[5,7],[6,4],[6,10],[8,2],[8,12]],
      items: [
        ['hutch',0,1,2],['hutch',2,1,4],['school',0,4],['hospital',2,4],['flowers',4,5],['mailbox',4,2],
        ['garden',4,4],['hay',5,0],['water',4,1],['tree',3,0],['blossom',0,0],
        ['police',0,9],['fire',2,9],['sitter',4,9],['hutch',0,12,1],['hutch',2,12,0],['post',4,12],
        ['playarcade',8,3],['popcorn-kiosk',9,3],['library',10,3],['planter',11,3],['bench',8,4],['statue',9,4],['flowers',10,4],['blossom',11,4],
        ['cafe',8,6],['table',9,6],['coffeecart',10,6],['blossom',11,6],
        ['toys',8,8],['table',9,8],['lantern',10,8],['flowers',11,8],['park',8,10],['bench',9,10],['diner',10,10],['lantern',11,10],
        ['townhall',8,0],['church',10,0],['clover-produce-stand',12,1],['hutch',12,12,3],
        ['bank',13,4],['clothes',13,5],['furniture',13,6],['salon',13,8],['store',13,9],['vet',13,10],
        ['flowers',13,2],['blossom',13,3],['lantern',13,11],['bench',11,13],['flowers',10,13],['tree',7,13]
      ],
      spots: [['coffee',8.5,7.5],['photo',8.5,5.5],['photo',11.5,5.5],['music',10.5,7.5],['dance',11.5,7.5],['play',8.5,9.5],['sit',9.5,9.5],['eat',10.5,9.5],['stroll',12.5,10.5]],
      conns: [['W',7,'road'],['W',6,'path'],['W',8,'path'],['E',7,'path']]
    }),
    capital_square: blueprint('capital_square', {
      name: 'Capital Square', ic: '🏛️', theme: 'civic_avenues', character: 'downtown', zone: 'down', crowd: 12,
      summary: 'A civic town centered on a landmark square, with broad avenues and working services.',
      inspo: 'Formal civic squares and tree-lined capital avenues',
      roads: [[0,7,14,1],[7,0,1,7],[7,8,1,6],[2,3,5,1],[8,11,5,1]],
      paths: [[0,6,7,1],[8,6,6,1],[0,8,7,1],[8,8,6,1],[6,0,1,3],[6,4,1,2],[6,9,1,5],[8,0,1,6],[8,9,1,2],[8,12,1,2],
        [0,2,6,1],[4,4,2,1],[9,10,4,1],[9,12,1,1],[12,12,1,1],[0,11,6,1],[9,2,5,1],[9,3,5,1],[9,4,1,2],[13,4,1,2]],
      xwalks: [[3,7],[7,5],[7,9],[11,7],[7,3],[7,11],[4,3],[10,11]],
      items: [
        ['hutch',0,0,0],['hutch',3,0,2],['mailbox',5,0],['tree',2,0],['flowers',5,1],
        ['police',0,4],['fire',2,4],['post',4,5],['cafe',5,5],['tree',0,3],['blossom',1,3],
        ['townhall',10,0],['church',12,0],['blossom',9,1],['flowers',4,10],['bench',9,0],
        ['statue',11,4],['pond',11,5],['flowers',10,4],['flowers',12,4],['bench',10,5],['bench',12,5],
        ['hospital',0,9],['school',2,9],['library',4,9],['vet',5,9],['hutch',0,12,4],['garden',3,12],['hay',4,12],['water',5,12],
        ['bank',9,9],['diner',10,9],['store',11,9],['clover-produce-stand',12,9],['lantern',13,9],
        ['hutch',10,12,1],['sitter',9,13],['park',13,12],['tree',13,13],['flowers',13,11],['tree',5,13]
      ],
      spots: [['photo',10.5,3.5],['photo',11.5,3.5],['stroll',9.5,5.5],['sit',12.5,6.5],['coffee',5.5,6.5],['work',9.5,8.5],['eat',10.5,8.5],['shop',11.5,8.5],['play',12.5,12.5]],
      conns: [['W',7,'road'],['E',7,'road'],['N',7,'road'],['S',7,'road'],['W',6,'path'],['W',8,'path'],['E',6,'path'],['E',8,'path']]
    })
  });
  const api = freeze({ catalog, codes: Object.keys(catalog) });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigCityLayouts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
