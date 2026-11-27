/* Playtime jobs which read or change real town properties through the host. */
(function (root) {
  'use strict';
  const jobs = {
    delivery: ['Piggy Delivery Service', 'Choose a vehicle, then tap stops on the map. Shorter routes and a timely delivery earn better tips.', 'parcel'],
    construction: ['Pig City Construction Crew', 'Match the illustrated materials to blueprint slots. Tap or drag a material onto its matching slot.', 'brick'],
    design: ['Piggy Interior Design', 'Decorate a room to fit a resident’s request and budget. Save a successful layout to an actual home.', 'leaf']
  };
  const materials = ['Timber', 'Brick', 'Glass', 'Tile'];
  function delivery(api) {
    const destinations = api.destinations().slice(0, 5);
    if (!destinations.length) { api.add('p', 'Build a home or business to create a delivery destination.'); return; }
    const vehicle = api.level(['Walk', 'Bicycle', 'Van']);
    const [map, c] = api.canvas(440, 300, 'Town delivery map');
    const row = api.group(), status = api.add('p', '');
    const stops = new Set();
    let distance = 0, time = 0, active = false, position = api.origin;
    const xs = [position, ...destinations].map(p => p.x), ys = [position, ...destinations].map(p => p.y);
    const axis = (n, values, size) => 36 + (n - Math.min(...values)) / (Math.max(...values) - Math.min(...values) || 1) * (size - 72);
    const points = destinations.map((stop, i) => ({ x: axis(stop.x, xs, 400) + i * 5, y: axis(stop.y, ys, 255) + i * 4 }));
    const buttons = destinations.map((stop, i) => api.button((i + 1) + '. ' + stop.name, () => send(i), row));
    function draw() {
      c.fillStyle = '#d6e5bf'; c.fillRect(0, 0, 440, 300);
      c.lineWidth = 9; c.strokeStyle = '#ded4bd'; c.beginPath();
      points.forEach(({ x, y }, i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
      points.forEach(({ x, y }, i) => {
        api.glyph(c, 'parcel', x, y, 35, stops.has(i) ? 3 : 0);
        c.fillStyle = '#4c344a'; c.font = 'bold 16px sans-serif'; c.fillText(i + 1, x + 18, y + 4);
      });
      status.textContent = (active ? '' : 'Vans are fast but lose time on busy streets. ') + stops.size + '/' + destinations.length + ' delivered · ' + Math.max(0, Math.ceil(45 - time)) + 's left';
    }
    function finish() { api.win(Math.max(stops.size * 8, Math.round(stops.size * 24 - distance * .9 - time)), stops.size + ' delivered', { parcels: stops.size }); }
    function send(i) {
      if (!active || stops.has(i)) return;
      const stop = destinations[i], trip = Math.abs(stop.x - position.x) + Math.abs(stop.y - position.y);
      distance += trip;
      time += trip / [1.5, 2.2, 3.4][+vehicle.value] + (+vehicle.value === 2 ? 1 + (stop.traffic || 0) * 1.2 : .5);
      if (time > 45) { finish(); return; }
      stops.add(i); position = stop; buttons[i].disabled = true; api.beat(); draw();
      if (stops.size === destinations.length) finish();
    }
    row.hidden = true;
    api.button('Begin delivery', e => {
      e.currentTarget.remove(); active = true; vehicle.disabled = true; row.hidden = false;
      api.loop(dt => { time += dt; draw(); if (time >= 45) finish(); });
    });
    api.keys(k => { if (!/^[1-5]$/.test(k) || Number(k) > destinations.length) return false; send(Number(k) - 1); return true; });
    map.onpointerdown = e => {
      const r = map.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 440, y = (e.clientY - r.top) / r.height * 300;
      const i = points.findIndex(p => Math.hypot(p.x - x, p.y - y) < 24);
      if (i >= 0) send(i);
    };
    draw();
  }
  function construction(api) {
    const plan = api.level(['Garden shed', 'Shop repair', 'Bridge workshop']);
    const repairs = api.repairs();
    const repair = api.level(repairs.map(target => target.name));
    repair.setAttribute('aria-label', 'Building to repair');
    repair.hidden = true;
    plan.onchange = () => { repair.hidden = +plan.value !== 1; };
    const [board, c] = api.canvas(440, 210, 'Blueprint');
    const tools = api.group(), slots = api.group(), status = api.add('p', '');
    let selected = -1, blueprint, filled, errors = 0;
    function draw() {
      c.fillStyle = '#537689'; c.fillRect(0, 0, 440, 210);
      c.strokeStyle = '#a6bfcb'; c.lineWidth = 1;
      for (let i = 0; i < 440; i += 20) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 210); c.stroke(); }
      blueprint.forEach((kind, i) => {
        const x = 45 + (i % 5) * 85, y = 60 + Math.floor(i / 5) * 88;
        if (filled.has(i)) api.glyph(c, 'brick', x, y, 53, kind);
        else { c.strokeStyle = '#fff1d3'; c.strokeRect(x - 27, y - 18, 54, 36); }
        c.fillStyle = '#fff1d3'; c.font = '14px sans-serif'; c.fillText((i + 1) + ' ' + materials[kind], x - 25, y + 38);
      });
      status.textContent = filled.size + '/' + blueprint.length + ' fitted · ' + errors + ' mistakes';
    }
    function put(i) {
      if (filled.has(i) || selected < 0) return;
      if (blueprint[i] !== selected) { errors++; api.status('Try the material printed on this slot.'); }
      else { filled.add(i); api.beat(); }
      draw();
      if (filled.size === blueprint.length) api.win(Math.max(20, filled.size * 15 - errors * 4), 'Blueprint complete', {
        materials: 1, repair: +plan.value === 1 ? repairs[+repair.value]?.id : null
      });
    }
    api.button('Start blueprint', e => {
      if (+plan.value === 1 && !repairs.length) { api.status('No buildings need repairs today. Choose another blueprint.'); return; }
      e.currentTarget.remove(); plan.disabled = true; repair.disabled = true;
      blueprint = [[0, 1, 2, 0], [2, 3, 1, 2, 1, 3], [0, 1, 0, 3, 2, 1, 2, 3]][+plan.value];
      filled = new Set();
      materials.forEach((name, i) => {
        const tool = api.button(name, () => { selected = i; api.status(name + ' selected'); }, tools);
        tool.draggable = true; tool.ondragstart = event => {
          selected = i;
          event.dataTransfer?.setData('text/plain', String(i));
        };
      });
      blueprint.forEach((_, i) => {
        const button = api.button('Slot ' + (i + 1), () => put(i), slots);
        button.ondragover = e => e.preventDefault(); button.ondrop = e => { e.preventDefault(); put(i); };
      });
      api.keys(k => { if (!/^[1-8]$/.test(k) || +k > blueprint.length) return false; put(+k - 1); return true; });
      draw();
    });
  }
  function design(api) {
    const homes = api.homes();
    if (!homes.length) { api.add('p', 'Build a home to accept a design request.'); return; }
    const home = api.level(homes), styles = ['Garden', 'Lavender', 'Honey'];
    const client = api.customer || 'A resident';
    const desired = (api.day - 1) % styles.length;
    api.add('p', client + ' wants a ' + styles[desired] + ' design with a place to rest, greenery and a rug. Budget 54 coins.');
    const wall = api.level(styles), floor = api.level(['Natural boards', 'Pale boards', 'Warm tile']);
    const [board, c] = api.canvas(420, 280, 'Design floor plan');
    const palette = [['Bed', 'bed', 24], ['Plant', 'plant', 12], ['Rug', 'rug', 10], ['Table', 'table', 16]];
    const placed = new Map(), row = api.group(), cells = api.group(), summary = api.add('p', '');
    let selected = 0;
    const cost = () => [...placed.values()].reduce((sum, i) => sum + palette[i][2], 0);
    function draw() {
      c.fillStyle = ['#d4e4c4', '#e0d4ea', '#f5d6a0'][+wall.value]; c.fillRect(0, 0, 420, 280);
      c.strokeStyle = ['#b49179', '#d0b2a1', '#bd9670'][+floor.value];
      for (let i = 0; i < 12; i++) {
        const x = i % 4 * 105, y = Math.floor(i / 4) * 93;
        c.strokeRect(x, y, 105, 93);
        if (placed.has(i)) api.glyph(c, palette[placed.get(i)][1], x + 52, y + 45, 68, placed.get(i));
      }
      summary.textContent = cost() + '/54 coins · ' + placed.size + ' objects';
    }
    function put(i) {
      if (i < 0 || i >= 12) return;
      if (placed.get(i) === selected) placed.delete(i);
      else if (cost() - (placed.has(i) ? palette[placed.get(i)][2] : 0) + palette[selected][2] <= 54) placed.set(i, selected);
      else api.status('That arrangement exceeds the budget.');
      draw();
    }
    palette.forEach(([name, , price], i) => {
      const tool = api.button(name + ' · ' + price, () => { selected = i; }, row);
      tool.draggable = true; tool.ondragstart = event => {
        selected = i;
        event.dataTransfer?.setData('text/plain', String(i));
      };
    });
    for (let i = 0; i < 12; i++) {
      const button = api.button('Tile ' + (i + 1), () => put(i), cells);
      button.ondragover = e => e.preventDefault(); button.ondrop = e => { e.preventDefault(); put(i); };
    }
    board.onpointerdown = e => {
      const r = board.getBoundingClientRect();
      put(Math.floor((e.clientY - r.top) / r.height * 3) * 4 + Math.floor((e.clientX - r.left) / r.width * 4));
    };
    wall.onchange = floor.onchange = draw;
    api.button('Save design', () => {
      const types = new Set(placed.values());
      const score = [0, 1, 2].filter(type => types.has(type)).length * 23 + (+wall.value === desired ? 20 : 0) + (placed.size < 6 ? 11 : 0);
      if (score < 69) { api.status('Include a bed, plant and rug, or get closer to the requested style.'); return; }
      api.win(score, 'Design approved', { design: { home: +home.value, wall: +wall.value, floor: +floor.value, items: [...placed].map(([position, i]) => [position, palette[i][1]]) } });
    });
    draw();
  }
  function play(id, api) {
    api.add('p', jobs[id][1]);
    ({ delivery, construction, design })[id](api);
  }
  root.PigPlaytimeTown = { jobs, play };
})(globalThis);
