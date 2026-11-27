/* Arcade and midway rules. Rendering and input are supplied by the Playtime dialog. */
(function (root) {
  'use strict';
  const machines = {
    maze: ['Cavy Garden Maze', 'Collect every seed. Avoid moving garden beetles.', 'seed'],
    snake: ['Vegetable Snake', 'Collect snacks, grow your trail and avoid crossing it.', 'carrot'],
    bricks: ['Piggy Brick Breaker', 'Move the paddle and clear the colored blocks.', 'brick'],
    memory: ['Memory Match', 'Turn over two cards at a time and find all six matching pairs.', 'berry'],
    match: ['Vegetable Match-3', 'Swap neighboring vegetables to line up three. Make six matches in 16 moves.', 'leaf'],
    rhythm: ['Wheek Street Rhythm', 'Hit the highlighted lane as its note crosses the gold line.', 'note'],
    platform: ['Guinea Pig Platformer', 'Cross the platforms and reach the flag. Jump with Space or the Jump button.', 'flag'],
    blocks: ['Puzzle Blocks', 'Slide and turn falling blocks. Complete two rows before the stack reaches the top.', 'brick'],
    runner: ['Endless Runner', 'Jump over crates as the trail speeds up. See how long you can last.', 'flag'],
    rings: ['Ring Toss', 'Release a ring as the aim marker passes over a peg. You have six throws.', 'ring'],
    balloons: ['Balloon Popping', 'Tap the rising balloons before they float away. Gold balloons are worth double.', 'balloon'],
    bumper: ['Bumper Cars', 'Drive into the pink bumpers. Avoid the stationary barriers as you collect points.', 'car'],
    coaster: ['Coaster Reaction', 'Press Brace when the pink car enters the gold reaction zone.', 'car'],
    basketball: ['Carnival Basketball', 'Release the ball near the center of the gold zone. Sink as many of six shots as you can.', 'ball'],
    adventure: ['Miso’s Adventure Course', 'Run and jump over tunnels, bridges and stepping stones. Collect crops and reach the flag.', 'flag'],
    berries: ['Toki’s Berry Rush', 'Catch fresh berries and gold stars. Rotten berries and falling crates reset your combo.', 'berry']
  };
  const arcade = ['maze', 'snake', 'bricks', 'memory', 'match', 'rhythm', 'platform', 'blocks', 'runner'];
  const midway = ['rings', 'balloons', 'bumper', 'coaster', 'basketball'];
  const colors = ['#a25984', '#df756b', '#e7ad54', '#729c76', '#618eb4', '#8775a8'];
  const produce = ['berry', 'carrot', 'leaf', 'seed', 'plum', 'ball'];
  function glyph(c, kind, x, y, size, variant = 0) {
    c.save(); c.translate(x, y); c.scale(size / 32, size / 32);
    c.lineWidth = 1.6; c.strokeStyle = '#51384f'; c.fillStyle = colors[variant % colors.length];
    const ellipse = (x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); c.stroke(); };
    const shape = points => { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); c.stroke(); };
    if (kind === 'berry' || kind === 'plum') {
      ellipse(0, 3, 10, 11); c.fillStyle = '#79a56d'; shape([[-8, -7], [-2, -11], [1, -15], [4, -8], [9, -8], [1, -3]]);
      c.fillStyle = '#fff4db'; for (const [sx, sy] of [[-4, 2], [3, 5], [-1, 9]]) c.fillRect(sx, sy, 2, 2);
    } else if (kind === 'carrot' || kind === 'leaf') {
      c.fillStyle = kind === 'carrot' ? '#ee9d59' : '#89ae75'; shape([[-10, -3], [1, -9], [10, -1], [-5, 15]]);
      c.fillStyle = '#799e69'; shape([[-3, -6], [-5, -14], [2, -10], [9, -14], [7, -5]]);
    } else if (kind === 'bed') {
      c.fillStyle = '#b3866b'; shape([[-13, 10], [-13, -8], [13, -8], [13, 10]]);
      c.fillStyle = '#fff5e5'; c.fillRect(-10, -6, 20, 6);
      c.fillStyle = '#c79ab9'; c.fillRect(-10, 0, 20, 7);
    } else if (kind === 'rug') {
      c.fillStyle = '#d18f9e'; ellipse(0, 1, 14, 10); c.fillStyle = '#f3c3c0'; ellipse(0, 1, 9, 6);
    } else if (kind === 'plant') {
      c.fillStyle = '#af786c'; shape([[-6, 4], [6, 4], [4, 13], [-4, 13]]);
      c.fillStyle = '#77a176'; ellipse(-4, -2, 4, 8); ellipse(5, -4, 4, 9);
    } else if (kind === 'table') {
      c.fillStyle = '#a57a61'; c.fillRect(-8, 0, 3, 12); c.fillRect(5, 0, 3, 12);
      c.fillStyle = '#d1a47d'; ellipse(0, -3, 13, 6);
    } else if (kind === 'cake') {
      c.fillStyle = '#c89263'; shape([[-11, 0], [11, 0], [8, 12], [-8, 12]]);
      c.fillStyle = '#f2a9bf'; ellipse(0, -3, 12, 5); ellipse(0, -7, 8, 4);
      c.fillStyle = '#ba536b'; ellipse(1, -12, 3, 3);
    } else if (kind === 'ring') {
      c.beginPath(); c.ellipse(0, 0, 11, 7, 0, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = c.fillStyle; c.stroke();
    } else if (kind === 'balloon') {
      ellipse(0, -3, 10, 11); c.beginPath(); c.moveTo(0, 8); c.quadraticCurveTo(-7, 12, 1, 16); c.stroke();
    } else if (kind === 'pig') {
      c.fillStyle = '#dfae8d'; ellipse(-2, 1, 14, 9); c.fillStyle = '#fff4df'; ellipse(7, 0, 8, 7);
      c.fillStyle = '#c3897b'; ellipse(5, -7, 3.8, 3); c.fillStyle = '#51384f'; c.fillRect(9, -3, 2, 2);
    } else if (kind === 'flag' || kind === 'note') {
      c.beginPath(); c.moveTo(-6, 13); c.lineTo(-6, -13); c.stroke(); shape([[-6, -13], [12, -8], [-6, -2]]);
      if (kind === 'note') ellipse(-9, 10, 5, 4);
    } else if (['brick', 'crate', 'car', 'parcel'].includes(kind)) {
      c.beginPath(); c.roundRect(-13, -9, 26, 18, 4); c.fill(); c.stroke();
      c.fillStyle = '#fff1c7'; c.fillRect(-4, -8, 8, 9);
      if (kind === 'car') { c.fillStyle = '#51384f'; ellipse(-8, 8, 3, 3); ellipse(8, 8, 3, 3); }
    } else {
      ellipse(0, 0, kind === 'seed' ? 5 : 10, kind === 'seed' ? 7 : 10);
      c.beginPath(); c.moveTo(-5, -4); c.quadraticCurveTo(0, 1, 5, 4); c.stroke();
    }
    c.restore();
  }
  function grid(api, width, height, select) {
    const [board, c] = api.canvas(420, 320, 'Game board');
    const dx = board.width / width, dy = board.height / height;
    const cell = (x, y, color) => { c.fillStyle = color; c.fillRect(x * dx + 1, y * dy + 1, dx - 2, dy - 2); };
    const icon = (kind, x, y, color) => glyph(c, kind, (x + .5) * dx, (y + .5) * dy, Math.min(dx, dy) * .85, color);
    if (select) board.onpointerdown = e => {
      const r = board.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * width), y = Math.floor((e.clientY - r.top) / r.height * height);
      if (x >= 0 && x < width && y >= 0 && y < height) select(y * width + x);
    };
    return { cell, icon, clear() { c.fillStyle = '#f5e6d2'; c.fillRect(0, 0, 420, 320); } };
  }
  function controls(api, names, move) {
    const keys = { Left: 'arrowleft', Right: 'arrowright', Up: 'arrowup', Down: 'arrowdown', Jump: ' ', Turn: 'arrowup', Brace: ' ', Throw: ' ' };
    const row = api.group();
    names.forEach(name => api.button(name, () => move(name), row));
    api.keys(key => {
      const name = names.find(name => keys[name] === key || name.toLowerCase() === key);
      if (!name) return false;
      move(name); return true;
    });
  }
  function memory(api) {
    const cards = Array.from({ length: 12 }, (_, i) => i % 6);
    for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
    const found = new Set();
    let open = [], turns = 0, wait = 0, clock = 0;
    const board = grid(api, 4, 3, choose), count = api.add('p', '');
    const keys = api.group();
    cards.forEach((_, i) => api.button('Card ' + (i + 1), () => choose(i), keys));
    function draw() {
      board.clear();
      cards.forEach((value, i) => {
        const x = i % 4, y = Math.floor(i / 4), visible = found.has(i) || open.includes(i);
        board.cell(x, y, visible ? '#fff5df' : '#b7a6ce');
        if (visible) board.icon(produce[value], x, y, value);
      });
      count.textContent = found.size / 2 + '/6 pairs · ' + turns + ' turns';
    }
    function choose(i) {
      if (open.length === 2 || found.has(i) || open.includes(i)) return;
      open.push(i); draw();
      if (open.length < 2) return;
      turns++;
      if (cards[open[0]] === cards[i]) { open.forEach(k => found.add(k)); open = []; api.beat(); draw(); }
      else wait = .7;
      if (found.size === 12) api.win(Math.max(35, 140 - turns * 4), 'All pairs found');
    }
    api.loop(dt => { clock += dt; if (clock >= 90) api.win(found.size * 8, 'Time’s up'); if (wait > 0 && (wait -= dt) <= 0) { open = []; draw(); } });
    draw();
  }
  function match(api) {
    const size = 6, cells = Array.from({ length: 36 }, (_, i) => (i % size + Math.floor(i / size) * 2) % 5);
    // Guaranteed opening swaps, with no matches before the first move.
    cells[0] = 1; cells[1] = 0; cells[2] = 1; cells[7] = 1;
    let moves = 16, count = 0, selected = -1, clock = 0;
    const board = grid(api, size, size, choose), meter = api.add('p', '');
    function matches() {
      const marked = new Set();
      for (let i = 0; i < cells.length; i++) for (const step of [1, size]) {
        if (step === 1 && i % size > size - 3) continue;
        if (cells[i] === cells[i + step] && cells[i] === cells[i + step * 2]) [i, i + step, i + step * 2].forEach(k => marked.add(k));
      }
      return marked;
    }
    function draw() {
      board.clear();
      cells.forEach((value, i) => {
        const x = i % size, y = Math.floor(i / size);
        board.cell(x, y, i === selected ? '#e4bcd4' : '#fff6e5'); board.icon(produce[value], x, y, value);
      });
      meter.textContent = count + '/6 matches · ' + moves + ' moves left';
    }
    const positions = api.group();
    cells.forEach((_, i) => { const b = api.button(String(i + 1), () => choose(i), positions); b.setAttribute('aria-label', 'Select grid space ' + (i + 1)); });
    function choose(i) {
      const old = selected;
      selected = i;
      if (old < 0 || Math.abs(i % size - old % size) + Math.abs(Math.floor(i / size) - Math.floor(old / size)) !== 1) { draw(); return; }
      selected = -1; moves--;
      [cells[old], cells[i]] = [cells[i], cells[old]];
      const marked = matches();
      if (!marked.size) [cells[old], cells[i]] = [cells[i], cells[old]];
      else {
        count++; api.beat();
        for (let pass = 0; pass < 12; pass++) {
          const remove = matches();
          if (!remove.size) break;
          for (let x = 0; x < size; x++) {
            const keep = [];
            for (let y = 0; y < size; y++) if (!remove.has(y * size + x)) keep.push(cells[y * size + x]);
            const missing = size - keep.length;
            for (let y = 0; y < size; y++) cells[y * size + x] = y < missing ? Math.floor(Math.random() * 5) : keep[y - missing];
          }
        }
      }
      draw();
      if (count === 6 || !moves) api.win(count * 20, count === 6 ? 'Orders filled' : 'Out of moves');
    }
    api.loop(dt => { clock += dt; if (clock >= 90) api.win(count * 20, 'Shift ended'); });
    draw();
  }
  function trackGrid(api, mode) {
    const width = 12, height = 9, board = grid(api, width, height), meter = api.add('p', '');
    const directions = { Left: [-1, 0], Right: [1, 0], Up: [0, -1], Down: [0, 1] };
    const player = [1, 1], obstacles = new Set([28, 40, 52, 55, 67, 69, 81]);
    const tokens = new Set(mode === 'maze' ? [16, 22, 37, 42, 45, 73, 92, 102] : [18]);
    let trail = [], dir = directions.Right, next = dir, clock = 0, tick = 0, score = 0;
    const index = ([x, y]) => y * width + x;
    function place() {
      for (let i = 0; i < width * height; i++) {
        const k = (i + score * 7 + 27) % (width * height);
        if (k !== index(player) && !trail.some(p => index(p) === k)) { tokens.add(k); break; }
      }
    }
    function move([dx, dy]) {
      const at = [player[0] + dx, player[1] + dy], k = index(at);
      if (mode === 'snake' && (at[0] < 0 || at[0] >= width || at[1] < 0 || at[1] >= height || trail.some(p => index(p) === k))) {
        api.win(score * 15, 'The trail ended'); return;
      }
      if (at[0] < 0 || at[0] >= width || at[1] < 0 || at[1] >= height || (mode === 'maze' && obstacles.has(k))) return;
      if (mode === 'snake') trail.unshift(player.slice());
      if (tokens.delete(k)) {
        score++; api.beat();
        if (mode === 'snake') place();
        else if (!tokens.size) api.win(score * 15, 'Garden cleared');
      }
      trail = trail.slice(0, score);
      player.splice(0, 2, ...at); draw();
    }
    function draw() {
      board.clear();
      if (mode === 'maze') {
        for (const k of obstacles) board.cell(k % width, Math.floor(k / width), '#819b76');
        board.icon('plum', 2 + Math.floor(clock * 2) % 8, 5, 5);
      }
      for (const k of tokens) board.icon(mode === 'maze' ? 'seed' : 'carrot', k % width, Math.floor(k / width), 2);
      trail.forEach(([x, y]) => board.cell(x, y, '#a8bb85'));
      board.icon('pig', ...player, 0);
      meter.textContent = score + ' collected · ' + Math.ceil(38 - clock) + 's left';
    }
    controls(api, Object.keys(directions), name => {
      const d = directions[name];
      if (mode === 'maze') move(d);
      else if (d[0] !== -dir[0] || d[1] !== -dir[1]) next = d;
    });
    api.loop(dt => {
      clock += dt; tick += dt;
      if (mode === 'snake' && tick > Math.max(.11, .32 - score * .012)) { tick = 0; dir = next; move(dir); }
      if (mode === 'maze' && player[1] === 5 && player[0] === 2 + Math.floor(clock * 2) % 8) api.win(score * 15, 'A beetle tagged you');
      if (clock >= 38) api.win(score * 15, 'Time’s up');
      draw();
    });
    draw();
  }
  function blocks(api) {
    const w = 8, h = 12, board = grid(api, w, h), cells = new Map(), score = api.add('p', '');
    const shapes = [[[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [1, 1], [1, 0]]];
    let x = 3, y = 0, shape = shapes[0], n = 0, rows = 0, timer = 0;
    const fits = (a, b, cellsInShape) => cellsInShape.every(([dx, dy]) => a + dx >= 0 && a + dx < w && b + dy >= 0 && b + dy < h && !cells.has((b + dy) * w + a + dx));
    function drop() {
      if (fits(x, y + 1, shape)) { y++; return; }
      shape.forEach(([dx, dy]) => cells.set((y + dy) * w + x + dx, n % 6));
      for (let row = h - 1; row >= 0; row--) {
        if (!Array.from({ length: w }, (_, i) => cells.has(row * w + i)).every(Boolean)) continue;
        for (let k = row * w + w - 1; k >= 0; k--) { if (cells.has(k - w)) cells.set(k, cells.get(k - w)); else cells.delete(k); }
        rows++; row++; api.beat();
      }
      x = 3; y = 0; shape = shapes[++n % shapes.length];
      if (rows >= 2 || !fits(x, y, shape)) api.win(rows * 45 + n, rows >= 2 ? 'Two rows cleared' : 'Stack full');
    }
    controls(api, ['Left', 'Right', 'Turn', 'Down'], name => {
      if (name === 'Down') drop();
      else if (name === 'Turn') {
        const height = Math.max(...shape.map(p => p[1]));
        const turned = shape.map(([dx, dy]) => [height - dy, dx]);
        if (fits(x, y, turned)) shape = turned;
      } else {
        const dx = name === 'Left' ? -1 : 1;
        if (fits(x + dx, y, shape)) x += dx;
      }
    });
    api.loop(dt => {
      timer += dt;
      if (timer > .65) { timer = 0; drop(); }
      board.clear();
      for (const [k, color] of cells) board.cell(k % w, Math.floor(k / w), colors[color]);
      shape.forEach(([dx, dy]) => board.cell(x + dx, y + dy, '#df9b65'));
      score.textContent = rows + '/2 rows cleared';
    });
  }
  function platform(api) {
    const [board, c] = api.canvas(440, 270, 'Side-view platform course');
    const meter = api.add('p', '');
    const route = api.level(['Meadow', 'Orchard', 'Rooftops']);
    let x = 24, y = 213, vy = 0, heading = 0, time = 0, grounded = true, score = 0, checkpoint = 0;
    const taken = new Set();
    const stages = [
      [[0, 240, 115], [140, 213, 105], [268, 186, 105], [388, 228, 115], [529, 200, 100], [650, 171, 130]],
      [[0, 240, 105], [130, 202, 95], [252, 164, 105], [378, 218, 100], [506, 181, 90], [624, 149, 142]],
      [[0, 240, 100], [128, 195, 93], [250, 149, 106], [385, 202, 80], [496, 165, 86], [610, 128, 155]]
    ];
    controls(api, ['Left', 'Right', 'Jump'], name => {
      if (name === 'Jump') {
        if (grounded) { vy = -290; grounded = false; api.beat(); }
        return;
      }
      heading = name === 'Left' ? -1 : 1;
    });
    api.button('Stop', () => { heading = 0; });
    api.loop(dt => {
      const ledges = stages[+route.value];
      if (time === 0) y = 226;
      time += dt;
      route.disabled = time > 1;
      const oldBottom = y + 14;
      x = Math.max(15, Math.min(790, x + heading * dt * 132));
      y += vy * dt; vy += dt * 590; grounded = false;
      ledges.forEach(([left, top, width], i) => {
        if (x >= left && x <= left + width && vy >= 0 && oldBottom <= top + 2 && y + 14 >= top) {
          y = top - 14; vy = 0; grounded = true;
          if (i >= 3) checkpoint = 3;
        }
        if (!taken.has(i) && Math.hypot(x - left - width / 2, y - top + 33) < 24) {
          taken.add(i); score += 10; api.beat();
        }
      });
      if (y > 285) { const [left, top] = ledges[checkpoint]; x = left + 24; y = top - 14; vy = 0; heading = 0; }
      const end = ledges.at(-1);
      const camera = Math.min(365, Math.max(0, x - 165));
      c.fillStyle = '#e4e4f3'; c.fillRect(0, 0, board.width, board.height);
      ledges.forEach(([left, top, width], i) => {
        c.fillStyle = '#a38875'; c.fillRect(left - camera, top, width, 17);
        c.fillStyle = '#9db486'; c.fillRect(left - camera, top, width, 5);
        if (!taken.has(i)) glyph(c, 'berry', left + width / 2 - camera, top - 33, 24, i);
      });
      glyph(c, 'flag', end[0] + end[2] - 22 - camera, end[1] - 28, 40, 3);
      api.actor(c, x - camera, y, 45, null, heading < 0 ? -1 : 1);
      meter.textContent = score + ' points · ' + Math.max(0, Math.ceil(45 - time)) + 's · ' + (checkpoint ? 'Checkpoint reached' : 'Start');
      if (grounded && x >= end[0] + end[2] - 36) api.win(score + 70, 'Flag reached');
      else if (time >= 45) api.win(score, 'Time’s up');
    });
  }
  function rhythm(api) {
    const [board, c] = api.canvas(420, 270, 'Three rhythm lanes');
    const notes = Array.from({ length: 16 }, (_, i) => ({ lane: (i * 7 + Math.floor(i / 3)) % 3, due: 1.4 + i * .68, done: false }));
    const meter = api.add('p', ''), row = api.group();
    let time = 0, score = 0, combo = 0;
    function accent(lane) {
      const next = notes.find(note => note.lane === lane && !note.done && Math.abs(note.due - time) <= .19);
      if (!next) { combo = 0; api.status('Wait for a note to reach the line'); return; }
      next.done = true; score += 10 + Math.min(12, ++combo); api.beat(); api.status('On the beat');
    }
    for (let lane = 0; lane < 3; lane++) api.button('Lane ' + (lane + 1), () => accent(lane), row);
    api.keys(k => { if (!/^[1-3]$/.test(k)) return false; accent(Number(k) - 1); return true; });
    board.onpointerdown = e => {
      const r = board.getBoundingClientRect();
      const lane = Math.floor((e.clientX - r.left) * 3 / r.width);
      if (lane >= 0 && lane < 3) accent(lane);
    };
    api.loop(dt => {
      time += dt;
      c.fillStyle = '#e4daf0'; c.fillRect(0, 0, 420, 270);
      for (let lane = 0; lane < 3; lane++) { c.fillStyle = '#c6b4da'; c.fillRect(lane * 140 + 7, 8, 126, 254); }
      c.fillStyle = '#f7ce73'; c.fillRect(7, 205, 406, 5);
      for (const note of notes) {
        if (note.done) continue;
        if (time > note.due + .2) { note.done = true; combo = 0; continue; }
        const y = 206 - (note.due - time) * 170;
        if (y > -20) glyph(c, 'note', note.lane * 140 + 70, y, 44, note.lane);
      }
      meter.textContent = score + ' points · Combo ' + combo;
      if (time > notes.at(-1).due + .3) api.win(score, 'Song complete');
    });
  }
  function motion(api, mode) {
    const [board, c] = api.canvas(440, 270, 'Interactive play field');
    const meter = api.add('p', '');
    const timed = ['rings', 'basketball', 'coaster'].includes(mode);
    const jumping = ['runner', 'adventure'].includes(mode);
    const side = mode === 'bricks' || mode === 'berries' || jumping || mode === 'bumper';
    const stage = jumping ? api.level(['Meadow', 'Orchard', 'Hilltop']) : api.level(['Easy', 'Standard', 'Fast']);
    let x = 220, y = jumping ? 224 : 234, vx = 0, vy = 0, clock = 0, score = 0, combo = 0, attempts = 0;
    let last = 0, progress = 0, checkpoint = 0, ground = true, bubbles = [], bx = 220, by = 214, bdx = 125, bdy = -145;
    const level = () => Number(stage.value);
    const blocks = Array.from({ length: 21 }, (_, i) => [43 + (i % 7) * 59, 52 + Math.floor(i / 7) * 26, i % 6]);
    const hit = (ax, ay, ox, oy, radius) => (ax - ox) ** 2 + (ay - oy) ** 2 < radius ** 2;
    const action = name => {
      if (name === 'Left' || name === 'Right') {
        const direction = name === 'Left' ? -1 : 1;
        x = Math.min(420, Math.max(20, x + direction * 25));
        if (mode === 'bumper') vx = direction * 110;
      }
      if (mode === 'bumper' && (name === 'Up' || name === 'Down')) y = Math.max(54, Math.min(244, y + (name === 'Up' ? -24 : 24)));
      if (name === 'Jump' && ground) { ground = false; vy = -255; }
      if (timed && (name === 'Throw' || name === 'Brace')) {
        if (clock - last < .22 || attempts >= 6) return;
        last = clock; attempts++;
        const marker = aim(), targets = mode === 'rings' ? [102, 220, 338] : [220];
        const landed = targets.some(t => Math.abs(marker - t) < (mode === 'rings' ? 27 : 42));
        if (landed) { score += 20; api.beat(); }
        api.status(landed ? 'Nice timing!' : 'Missed that one');
        if (attempts >= 6) api.win(score, attempts + ' attempts');
      }
    };
    const aim = () => 220 + Math.sin(clock * (3 + level())) * 170;
    if (side) controls(api, jumping ? ['Left', 'Right', 'Jump'] : mode === 'bumper' ? ['Left', 'Right', 'Up', 'Down'] : ['Left', 'Right'], action);
    if (timed) controls(api, [mode === 'coaster' ? 'Brace' : 'Throw'], action);
    function pointer(e) {
      const r = board.getBoundingClientRect(), px = (e.clientX - r.left) * board.width / r.width, py = (e.clientY - r.top) * board.height / r.height;
      if (mode === 'balloons') {
        const balloon = bubbles.find(b => hit(px, py, b.x, b.y, 21));
        if (balloon) { bubbles = bubbles.filter(b => b !== balloon); score += balloon.type === 2 ? 20 : 10; api.beat(); }
      } else if (mode === 'bricks' || mode === 'berries') x = Math.min(420, Math.max(20, px));
      else if (mode === 'bumper') { x = Math.min(420, Math.max(20, px)); y = Math.max(54, Math.min(244, py)); }
    }
    board.onpointerdown = pointer;
    board.onpointermove = e => { if (mode === 'berries' || mode === 'bricks') pointer(e); };
    if (mode === 'balloons') controls(api, ['Left', 'Right'], name => {
      const available = bubbles.filter(b => name === 'Left' ? b.x < 220 : b.x >= 220);
      if (!available.length) return;
      const balloon = available[0]; bubbles = bubbles.filter(b => b !== balloon); score += balloon.type === 2 ? 20 : 10; api.beat();
    });
    api.loop(dt => {
      clock += dt;
      const fast = level(), seconds = timed ? 36 : jumping ? 42 : 28;
      c.fillStyle = ['#eff1dc', '#e6dfef', '#f6e0d5'][fast]; c.fillRect(0, 0, 440, 270);
      c.fillStyle = '#b8c5a0'; c.fillRect(0, 243, 440, 27);
      if (timed) {
        c.fillStyle = '#f4c977';
        (mode === 'rings' ? [102, 220, 338] : [220]).forEach(t => { c.fillRect(t - 22, 80, 44, 110); glyph(c, mode === 'basketball' ? 'ring' : 'flag', t, 119, 34, 2); });
        glyph(c, mode === 'coaster' ? 'car' : mode === 'rings' ? 'ring' : 'ball', aim(), 158, 38, 0);
      } else if (mode === 'bricks') {
        bx += bdx * dt; by += bdy * dt;
        if (bx < 9 || bx > 431) { bx = Math.min(431, Math.max(9, bx)); bdx *= -1; }
        if (by < 15) bdy = Math.abs(bdy);
        if (bdy > 0 && by > 224 && by < 240 && Math.abs(bx - x) < 43) { bdy = -Math.abs(bdy); bdx = (bx - x) * 4.8; }
        const i = blocks.findIndex(b => Math.abs(bx - b[0]) < 26 && Math.abs(by - b[1]) < 10);
        if (i >= 0) { blocks.splice(i, 1); score += 8; bdy *= -1; api.beat(); }
        blocks.forEach(([ox, oy, color]) => glyph(c, 'brick', ox, oy, 40, color));
        c.fillStyle = '#9874a6'; c.fillRect(x - 40, 234, 80, 9);
        glyph(c, 'ball', bx, by, 14, 2);
        if (by > 272 || !blocks.length) api.win(score, blocks.length ? 'Ball dropped' : 'All bricks cleared');
      } else if (jumping) {
        progress += dt * (80 + fast * 20 + (mode === 'runner' ? clock * 3 : 0));
        if (!ground) { y += vy * dt; vy += dt * 530; if (y >= 224) { y = 224; ground = true; } }
        const length = 1100 + fast * 260, spacing = 140 - fast * 12;
        for (let i = Math.max(1, Math.floor(progress / spacing) - 2); i <= Math.floor((progress + 455) / spacing); i++) {
          const ox = i * spacing - progress, tall = i % 4 * 4;
          glyph(c, i % 3 === 1 && mode === 'adventure' ? 'ring' : 'crate', ox, 229 - tall, 38, i % 6);
          if (mode !== 'runner' && i > combo) glyph(c, 'carrot', ox, 168 - tall, 23, 2);
          if (mode !== 'runner' && i > combo && hit(x, y, ox, 168 - tall, 23)) { combo = i; score += 10; api.beat(); }
          if (hit(x, y, ox, 229 - tall, 26)) {
            if (mode === 'runner') { api.win(score, 'Trail ended'); return false; }
            progress = checkpoint; y = 224; vy = 0; ground = true; break;
          }
        }
        if (mode === 'runner') score = Math.floor(progress / 25);
        else {
          if (progress > checkpoint + 290 && !ground) checkpoint += 250;
          glyph(c, 'flag', length - progress + 220, 209, 40, 3);
          if (progress >= length) api.win(score + 70, 'Course complete');
        }
        api.actor(c, x, y, 48, mode === 'adventure' ? 'Miso Soup' : null);
      } else {
        if (clock - last > Math.max(.28, .88 - clock * .011 - fast * .12)) {
          last = clock; const type = Math.floor(Math.random() * 7), pos = 32 + Math.random() * 376;
          bubbles.push({ type, x: pos, y: mode === 'balloons' ? 265 : mode === 'bumper' ? 64 + Math.random() * 156 : 18 });
        }
        if (mode === 'bumper') { x = Math.min(420, Math.max(20, x + vx * dt)); vx *= .92; glyph(c, 'car', x, y, 49, 4); }
        if (mode === 'berries') api.actor(c, x, y, 50, 'Toki');
        bubbles = bubbles.filter(b => {
          if (mode !== 'bumper') b.y += dt * (mode === 'balloons' ? -52 : 64 + clock * 2 + fast * 15);
          const power = mode === 'berries' && b.type === 4;
          const hazard = b.type >= 5;
          glyph(c, mode === 'balloons' ? 'balloon' : mode === 'bumper' ? (hazard ? 'brick' : 'car') : hazard ? 'crate' : produce[b.type], b.x, b.y, 32, b.type % 6);
          if (mode !== 'balloons' && hit(x, y, b.x, b.y, 23)) {
            if (hazard) { combo = 0; score = Math.max(0, score - 8); api.status('Obstacle hit'); }
            else { combo += power ? 3 : 1; score += (power ? 20 : 5) + Math.min(15, combo * 2); api.beat(); if (power) api.status('Gold berry combo boost'); }
            return false;
          }
          if (mode === 'bumper' && bubbles.length > 10 && b === bubbles[0]) return false;
          return b.y >= -18 && b.y <= 276;
        });
      }
      meter.textContent = score + ' points · ' + Math.ceil(seconds - clock) + 's' + (timed ? ' · ' + attempts + ' attempts' : combo && !jumping ? ' · ×' + combo + ' combo' : '');
      if (clock >= seconds) api.win(score, 'Time’s up');
    });
  }
  function play(id, api) {
    api.add('p', machines[id][1]);
    api.button('Start game', e => {
      e.currentTarget.remove();
      if (id === 'memory') memory(api);
      else if (id === 'match') match(api);
      else if (id === 'snake' || id === 'maze') trackGrid(api, id);
      else if (id === 'blocks') blocks(api);
      else if (id === 'platform') platform(api);
      else if (id === 'rhythm') rhythm(api);
      else motion(api, id);
    });
  }
  root.PigPlaytimeArcade = { machines, arcade, midway, glyph, play };
})(globalThis);
