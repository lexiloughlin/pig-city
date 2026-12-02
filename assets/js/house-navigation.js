(function (root) {
  'use strict';

  function grid(plan, items, definitions) {
    const { W: width, H: height, rooms, doors, entry } = plan;
    const key = (x, y) => x + y * width;
    const point = i => [i % width + .5, Math.floor(i / width) + .5];
    const tile = (x, y) => {
      const u = Math.floor(x), v = Math.floor(y);
      return u >= 0 && v >= 0 && u < width && v < height ? key(u, v) : -1;
    };
    const roomAt = new Uint8Array(width * height);
    rooms.forEach((room, i) => {
      for (let y = room.y; y < room.y + room.h; y++) {
        for (let x = room.x; x < room.x + room.w; x++) roomAt[key(x, y)] = i + 1;
      }
    });
    const connections = new Map();
    for (const door of doors) {
      const a = door.dir === 'u' ? key(door.s, door.k - 1) : key(door.k - 1, door.s);
      const b = door.dir === 'u' ? key(door.s, door.k) : key(door.k, door.s);
      if (!connections.has(a)) connections.set(a, new Set());
      if (!connections.has(b)) connections.set(b, new Set());
      connections.get(a).add(b);
      connections.get(b).add(a);
    }
    const blocked = new Uint8Array(width * height);
    for (const item of items) {
      const def = definitions[item.k];
      if (!def || item.wall || def.under || def.cat === 'wall') continue;
      const w = item.r ? def.d || 1 : def.w || 1;
      const d = item.r ? def.w || 1 : def.d || 1;
      for (let y = item.y; y < item.y + d; y++) {
        for (let x = item.x; x < item.x + w; x++) {
          const i = tile(x, y);
          if (i >= 0) blocked[i] = 1;
        }
      }
    }
    const entrance = key(entry.s, height - 1);
    function search(start, occupiedTarget = -1) {
      const previous = new Int16Array(width * height).fill(-1);
      const queue = [start];
      if (start < 0 || !roomAt[start]) return previous;
      previous[start] = start;
      for (let i = 0; i < queue.length; i++) {
        const at = queue[i];
        // A sleeping or sitting destination can be entered, but cannot be used as a shortcut.
        if (at === occupiedTarget && at !== start) continue;
        const x = at % width, y = Math.floor(at / width);
        for (const next of [x ? at - 1 : -1, x + 1 < width ? at + 1 : -1, y ? at - width : -1, y + 1 < height ? at + width : -1]) {
          if (next < 0 || !roomAt[next] || previous[next] !== -1 || (blocked[next] && next !== occupiedTarget)) continue;
          if (roomAt[at] !== roomAt[next] && !connections.get(at)?.has(next)) continue;
          previous[next] = at;
          queue.push(next);
        }
      }
      return previous;
    }
    function route(from, to, { occupied = false, nearest = false } = {}) {
      const start = tile(...from);
      let end = tile(...to);
      if (start < 0 || end < 0 || !roomAt[end]) return null;
      const previous = search(start, occupied ? end : -1);
      if (nearest && previous[end] < 0) {
        const room = roomAt[end];
        let distance = Infinity;
        end = -1;
        for (let i = 0; i < previous.length; i++) {
          if (previous[i] < 0 || roomAt[i] !== room || blocked[i]) continue;
          const [x, y] = point(i), d = Math.hypot(x - to[0], y - to[1]);
          if (d < distance) { distance = d; end = i; }
        }
      }
      if (end < 0 || previous[end] < 0) return null;
      const path = [];
      for (let i = end; i !== start; i = previous[i]) path.push(point(i));
      // Center the pig before crossing a door, even if it started at an off-center bed pose.
      if (path.length) path.push(point(start));
      return path.reverse();
    }
    return { blocked, entrance, point, route, reachable: () => search(entrance) };
  }

  function canPlace(plan, items, definitions, candidate, ignore) {
    if (definitions[candidate.k].under) return true;
    const previous = grid(plan, items, definitions);
    const next = grid(plan, [...items.filter(item => item !== ignore), candidate], definitions);
    const before = previous.reachable(), after = next.reachable();
    // Old layouts can have unreachable areas. A new edit must preserve the clear paths they still have.
    return before.every((parent, i) => parent < 0 || next.blocked[i] || after[i] >= 0);
  }

  const api = { grid, canPlace };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigHouseNavigation = api;
})(globalThis);
