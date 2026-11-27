/* Pig City Playtime. Games own their round state and report once through the town adapter. */
(function (root) {
  'use strict';
  const arcade = root.PigPlaytimeArcade, townJobs = root.PigPlaytimeTown;
  const palette = ['#fff3dd', '#3e2f52', '#df627f', '#eaa944', '#6b9e74', '#5795bd', '#9a79bd', '#fffdf7'];
  const items = {
    plush: ['🧸 Cavy plush', 5], starPlush: ['🌟 Star plush', 12], cake: ['🧁 Bakery box', 4],
    ore: ['💎 Moon crystal', 5], ribbon: ['🎀 Festival ribbon', 4], drink: ['☕ Café drink', 3],
    bow: ['Festival bow', 0], bouquet: ['💐 Fresh bouquet', 4], trophy: ['🏆 Kart trophy', 8], skate: ['❄️ Silver skate pin', 5]
  };
  const venues = {
    artstudio: ['paint'], artgallery: ['gallery'], dealer: ['kart'],
    casino: ['claw', 'carrot', ...arcade.arcade], playarcade: arcade.arcade,
    pplush: ['claw', 'carrot', ...arcade.midway, 'kart'], pcoaster: ['kart', 'coaster'],
    post: ['delivery'], furniture: ['design'], townhall: ['festival', 'construction'], factory: ['construction'],
    park: ['adventure', 'berries'], pplay: ['adventure', 'berries'], garden: ['farm', 'berries'],
    mochibakery: ['bakery'], diner: ['bakery'],
    police: ['detective'], school: ['space'], resortpool: ['skating'], showstage: ['festival'],
    misomarket: ['market'], market: ['market'], wheekcoffee: ['cafe'],
    cafe: ['cafe'], flowers: ['flowers']
  };
  const labels = {
    paint: 'Emma’s Painting Studio', gallery: 'Emma’s Gallery', kart: 'Pig Kart Racing',
    claw: 'Piggy Claw Machine', bakery: 'Poke’s Piggy Bakery', farm: 'Mochi’s Garden Harvest',
    detective: 'Pig City Detective Agency', space: 'Pig Space Agency', skating: 'Cavy Ice Skating',
    festival: 'Festival Stage', carrot: 'Whack-a-Carrot', market: 'Pig City Supermarket',
    cafe: 'Cavy Café', flowers: 'Flower Boutique'
  };
  const newer = { ...arcade.machines, ...townJobs.jobs };
  for (const [id, [name]] of Object.entries(newer)) labels[id] = name;
  const midway = new Set([...arcade.midway, 'claw', 'carrot', 'kart']);
  const skillFor = id => ({
    farm: 'Gardening', berries: 'Gardening', bakery: 'Cooking', cafe: 'Cooking',
    paint: 'Painting', adventure: 'Athletics', runner: 'Athletics', kart: 'Athletics',
    market: 'Customer service', delivery: 'Customer service', construction: 'Construction',
    detective: 'Problem solving', design: 'Design'
  })[id] || 'Arcade';
  const dailyChallenges = [
    ['Harvest 12 crops', 12, 8, (round, score, reward) => Object.values(reward.crops || {}).reduce((sum, n) => sum + n, 0)],
    ['Deliver five parcels', 5, 12, (round, score, reward) => reward.parcels || 0],
    ['Save an Emma painting', 1, 10, (round, score, reward) => Number(!!reward.painting)],
    ['Finish three arcade games with points', 3, 8, (round, score) => Number(score > 0 && arcade.arcade.includes(round.game))]
  ];
  const challengesAt = day => [
    ['daily', day, ...dailyChallenges[(day - 1) % dailyChallenges.length]],
    ['weekly', Math.floor((day - 1) / 7), 'Earn 100 midway tickets', 100, 20, (round, score, reward, tickets) => tickets]
  ];
  const gamesAt = venue => Object.hasOwn(venues, venue?.type) ? venues[venue.type] : [];
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

  function state(town) {
    const record = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const data = town.playtime = record(town.playtime);
    for (const key of ['scores', 'items', 'venueEarnings', 'skills', 'achievements', 'awards', 'challenges', 'crops', 'boards']) data[key] = record(data[key]);
    if (!Array.isArray(data.recent)) data.recent = [];
    return data;
  }
  function track(data, round, score, requested) {
    const day = round.day, reward = { ...requested };
    const daily = data.awards.day === day ? data.awards : (data.awards = { day, coins: 0, rounds: 0 });
    const count = daily.rounds++;
    reward.coins = Math.min(Math.max(0, 100 - daily.coins), Math.max(0, reward.coins || 0));
    if (count >= 18) {
      for (const key of ['coins', 'veg', 'item', 'items', 'crops', 'materials']) delete reward[key];
    }
    daily.coins += reward.coins || 0;
    const tickets = midway.has(round.game) && count < 18 ? Math.min(25, Math.floor(score / 8)) : 0;
    data.tickets = (data.tickets || 0) + tickets;
    const character = round.pigId;
    if (score > 0 && character != null && count < 18) {
      const skills = data.skills[character] ||= {}, skill = skillFor(round.game);
      skills[skill] = (skills[skill] || 0) + Math.min(12, Math.max(1, Math.floor(score / 12)));
    }
    data.recent.unshift({ game: round.game, score, day, pigId: character });
    data.recent.length = Math.min(data.recent.length, 12);
    const board = data.boards[round.game] ||= {};
    if (character != null) board[character] = Math.max(board[character] || 0, score);
    if (score >= 100) data.achievements[round.game] ||= day;
    for (const [id, period, , target, prize, progress] of challengesAt(day)) {
      let row = data.challenges[id];
      if (!row || row.period !== period) row = data.challenges[id] = { period, progress: 0, claimed: false };
      row.progress += count < 18 ? progress(round, score, reward, tickets) : 0;
      if (row.progress >= target && !row.claimed) { row.claimed = true; reward.challengeCoins = (reward.challengeCoins || 0) + prize; }
    }
    return { ...reward, tickets };
  }

  function paintGrid(ctx, cells, x, y, w, h) {
    for (let i = 0; i < 192; i++) {
      ctx.fillStyle = palette[cells[i]] || palette[0];
      const left = Math.round(i % 16 * w / 16), top = Math.round(Math.floor(i / 16) * h / 12);
      ctx.fillRect(x + left, y + top, Math.round((i % 16 + 1) * w / 16) - left,
        Math.round((Math.floor(i / 16) + 1) * h / 12) - top);
    }
  }

  function mount(dialog, host) {
    const body = dialog.querySelector('main'), title = dialog.querySelector('h2');
    const status = dialog.querySelector('[role=status]'), best = dialog.querySelector('[data-best]');
    let session, frame, key, paused = false;
    const pauseButton = dialog.querySelector('[data-pause]');
    pauseButton.onclick = () => {
      paused = !paused;
      body.inert = paused;
      pauseButton.textContent = paused ? 'Resume' : 'Pause';
    };
    function stop() {
      cancelAnimationFrame(frame);
      frame = null;
      key = null; paused = false; body.inert = false; pauseButton.hidden = true; pauseButton.textContent = 'Pause';
    }
    function add(tag, content, parent = body) {
      const el = document.createElement(tag);
      el.textContent = content;
      parent.append(el);
      return el;
    }
    function button(label, action, parent) {
      const el = add('button', label, parent);
      el.type = 'button';
      el.className = 'btn ghost';
      el.onclick = event => { if (!paused) action(event); };
      return el;
    }
    function group() { return add('div', '', body); }
    function canvas(w, h, label) {
      const board = add('canvas', '');
      board.width = w; board.height = h;
      board.setAttribute('aria-label', label);
      return [board, board.getContext('2d')];
    }
    function numbered(keys, index) {
      if (!/^[1-9]$/.test(index)) return;
      const button = keys[+index - 1];
      if (button && !button.closest('[hidden]')) button.click();
    }
    function loop(update) {
      let previous = performance.now();
      function step(now) {
        const dt = Math.min(.05, (now - previous) / 1000);
        previous = now;
        if (dialog.open && (paused || update(dt) !== false) && session && !session.done) frame = requestAnimationFrame(step);
      }
      pauseButton.hidden = false;
      frame = requestAnimationFrame(step);
    }
    function result(score, reward = {}, note = '') {
      const round = session;
      if (!dialog.open || !round || round.done) return;
      round.done = true;
      stop();
      const message = host.finish(round, Math.round(score), reward);
      status.textContent = [note, message].filter(Boolean).join(' · ');
      best.textContent = 'Best score ' + (host.best(round.game) || 0);
      body.querySelectorAll('button, input, select').forEach(el => { el.disabled = true; });
      body.querySelectorAll('canvas').forEach(el => { el.inert = true; });
      button('Play again', () => start(round.game)).focus();
    }
    function start(game) {
      stop();
      const { venue, town, hub } = session;
      session = { venue, town, hub, game, day: host.day(), pigId: host.pig(), done: false };
      body.replaceChildren();
      title.textContent = labels[game];
      best.textContent = 'Best score ' + (host.best(game) || 0);
      status.textContent = '';
      if (games[game]) games[game]();
      else {
        const api = {
          add, button, group, canvas, loop, day: session.day, origin: venue,
          customer: host.pigName(session.pigId), homes: host.homes, repairs: host.repairs,
          destinations: () => host.destinations(venue), glyph: arcade.glyph, actor: host.actor,
          beat: host.beat, status: message => { status.textContent = message; },
          keys: callback => { key = callback; },
          level(options) {
            const select = add('select', '');
            select.setAttribute('aria-label', 'Choose an option');
            options.forEach((label, i) => select.add(new Option(label, i)));
            return select;
          },
          win(score, note, extras) { result(score, { coins: Math.min(14, Math.floor(score / 12)), ...extras }, note); }
        };
        (townJobs.jobs[game] ? townJobs : arcade).play(game, api);
      }
      Array.from(body.querySelectorAll('button, input, [tabindex]')).find(el => !el.closest('[hidden]'))?.focus();
    }
    function shelf() {
      stop();
      title.textContent = 'Playtime Inventory';
      best.textContent = '';
      body.replaceChildren();
      const data = host.inventory();
      add('p', (data.tickets || 0) + ' midway tickets · ' + (data.materials || 0) + ' building vouchers');
      if (data.awards?.day === host.day()) add('small', 'Today’s coin rewards ' + data.awards.coins + '/100 · Prize rounds ' + Math.min(18, data.awards.rounds) + '/18');
      for (const [id, price] of [['plush', 20], ['starPlush', 50], ['bow', 35]]) {
        const redeem = button('Redeem ' + items[id][0] + ' · ' + price + ' tickets', () => { status.textContent = host.redeem(id, price); shelf(); });
        redeem.disabled = (data.tickets || 0) < price;
      }
      for (const [crop, quantity] of Object.entries(data.crops || {})) if (quantity > 0) add('p', crop + ' × ' + quantity);
      let hasItems = false;
      for (const [id, [name, price]] of Object.entries(items)) {
        if (!(data.items?.[id] > 0)) continue;
        hasItems = true;
        const row = add('p', name + ' × ' + data.items[id]);
        if (id === 'bow') {
          button('Dress selected pig', () => { status.textContent = host.equip(id); shelf(); }, row);
        } else button('Sell for ' + price + ' coins', () => {
          status.textContent = host.sell(id);
          shelf();
        }, row);
        if (id === 'plush' || id === 'starPlush') {
          const homes = host.homes();
          if (homes.length) {
            const select = add('select', '', row);
            select.setAttribute('aria-label', 'Display home');
            for (const [i, name] of homes.entries()) select.add(new Option(name, i));
            button('Display', () => {
              status.textContent = host.display(id, +select.value);
              shelf();
            }, row);
          }
        }
      }
      if (!hasItems) add('p', 'Prizes and products from mini-games appear here.');
      const scores = Object.entries(data.scores || {}).filter(([id]) => Object.hasOwn(labels, id));
      if (scores.length) {
        add('h3', 'Town records');
        for (const [id, score] of scores) add('p', labels[id] + ' · ' + score);
      }
      button('Back', menu).focus();
    }
    function menu() {
      stop();
      if (!session) return;
      body.replaceChildren();
      best.textContent = '';
      status.textContent = '';
      title.textContent = session.hub ? 'Pig City Playtime' : host.name(session.venue);
      const allVenues = session.hub ? host.venues() : [session.venue];
      const data = host.inventory();
      if (session.hub) {
        const profile = data.skills?.[host.pig()] || {};
        if (Object.keys(profile).length) add('p', Object.entries(profile).map(([skill, xp]) => skill + ' Lv. ' + (1 + Math.floor(xp / 25))).join(' · '));
        for (const [id, period, label, target] of challengesAt(host.day())) {
          const record = data.challenges?.[id];
          add('p', label + ' · ' + Math.min(target, record?.period === period ? record.progress : 0) + '/' + target);
        }
        if (Object.keys(data.achievements || {}).length) add('p', 'Trophies · ' + Object.keys(data.achievements).map(id => labels[id]).filter(Boolean).join(', '));
        if (data.recent?.length) add('p', 'Recently played · ' + [...new Set(data.recent.map(r => labels[r.game]))].slice(0, 4).join(', '));
      }
      const available = new Map();
      for (const venue of allVenues) for (const game of gamesAt(venue)) if (!available.has(game)) available.set(game, venue);
      const cards = add('div', '', body);
      cards.className = 'playtime-cards';
      const entries = session.hub ? Object.keys(labels) : [...available.keys()];
      for (const game of entries) {
        const venue = available.get(game), card = add('section', '', cards);
        const icon = add('canvas', '', card); icon.width = 72; icon.height = 54;
        arcade.glyph(icon.getContext('2d'), newer[game]?.[2] || ({ farm: 'leaf', paint: 'flag', kart: 'car', claw: 'pig', carrot: 'carrot' })[game] || 'seed', 36, 27, 46);
        const launch = button(labels[game], () => {
          session.venue = venue;
          if (game === 'gallery') { dialog.close(); host.gallery(venue); }
          else start(game);
        }, card);
        if (newer[game]) add('small', newer[game][1], card);
        if (!venue) {
          launch.disabled = true;
          const category = Object.keys(venues).find(type => venues[type].includes(game));
          add('small', 'Build ' + host.venueType(category) + ' to unlock', card);
        } else {
          add('small', host.name(venue) + ' · Best ' + (host.best(game) || 0), card);
          const board = Object.entries(data.boards?.[game] || {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
          if (board.length) add('small', board.map(([id, score]) => (host.pigName(+id) || 'Former resident') + ' ' + score).join(' · '), card);
        }
      }
      button('Playtime inventory', shelf);
    }
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    dialog.querySelector('[data-menu]').onclick = menu;
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      stop();
      session = null;
    });
    dialog.addEventListener('keydown', event => {
      event.stopPropagation();
      if (!paused && !event.target.closest('select, input, textarea') && event.key !== 'Escape' && key?.(event.key.toLowerCase())) event.preventDefault();
    });

    function painting() {
      const cells = Array(192).fill(0);
      const themes = [
        ['Orchard sunset', [2, 3, 4]], ['Harbor at dusk', [1, 5, 6]], ['Spring garden', [2, 4, 7]]
      ];
      const [theme, colors] = themes[(session.day - 1) % themes.length];
      add('p', 'Emma’s lesson · ' + theme + '. Fill at least 12 squares and use today’s three colors for a higher score.');
      const name = add('input', '');
      name.maxLength = 44; name.placeholder = 'Painting title'; name.setAttribute('aria-label', 'Painting title');
      const [board, ctx] = canvas(480, 360, 'Painting canvas. Arrow keys move the brush and Space paints.');
      board.tabIndex = 0;
      board.style.touchAction = 'none';
      let color = colors[0], x = 0, y = 0, previous = null, size = 1, fillMode = false, numberedChallenge = false;
      const history = [], redo = [];
      function checkpoint() {
        history.push(cells.slice()); if (history.length > 32) history.shift(); redo.length = 0;
      }
      function paint(x, y) {
        const start = y * 16 + x, old = cells[start];
        if (fillMode) {
          if (old === color) return;
          const queue = [start]; cells[start] = color;
          for (const i of queue) {
            for (const j of [i % 16 ? i - 1 : -1, i % 16 < 15 ? i + 1 : -1, i - 16, i + 16]) {
              if (cells[j] === old) { cells[j] = color; queue.push(j); }
            }
          }
        } else {
          for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) {
            if (x + dx < 16 && y + dy < 12) cells[(y + dy) * 16 + x + dx] = color;
          }
        }
      }
      function draw(cursor = false) {
        paintGrid(ctx, cells, 0, 0, 480, 360);
        if (numberedChallenge) {
          ctx.font = '12px sans-serif'; ctx.fillStyle = '#51384f';
          cells.forEach((value, i) => { if (value !== target(i)) ctx.fillText(String(target(i)), i % 16 * 30 + 11, Math.floor(i / 16) * 30 + 19); });
        }
        if (cursor) {
          ctx.strokeStyle = '#3e2f52'; ctx.lineWidth = 2;
          ctx.strokeRect(x * 30 + 1, y * 30 + 1, 28, 28);
        }
      }
      function stroke(e) {
        const rect = board.getBoundingClientRect();
        x = clamp(Math.floor((e.clientX - rect.left) * 16 / rect.width), 0, 15);
        y = clamp(Math.floor((e.clientY - rect.top) * 12 / rect.height), 0, 11);
        const [sx, sy] = previous || [x, y], steps = Math.max(Math.abs(x - sx), Math.abs(y - sy), 1);
        for (let i = 0; i <= steps; i++) paint(Math.round(sx + (x - sx) * i / steps), Math.round(sy + (y - sy) * i / steps));
        previous = [x, y];
        draw();
      }
      board.onpointerdown = e => {
        if (session?.done || e.button !== 0) return;
        board.setPointerCapture(e.pointerId);
        previous = null; checkpoint();
        stroke(e);
      };
      board.onpointermove = e => { if (!session?.done && board.hasPointerCapture(e.pointerId)) stroke(e); };
      board.onblur = () => draw();
      const swatches = group();
      const colorsByName = ['Eraser', 'Ink', 'Rose', 'Gold', 'Leaf', 'Blue', 'Lavender', 'White'];
      const swatchButtons = palette.map((fill, i) => {
        const b = button(colorsByName[i], () => {
          color = i;
          for (const [j, option] of swatchButtons.entries()) option.setAttribute('aria-pressed', String(j === color));
        }, swatches);
        b.setAttribute('aria-pressed', String(i === color));
        b.style.borderBottom = '5px solid ' + fill;
        return b;
      });
      key = k => {
        if (document.activeElement !== board) return false;
        const offsets = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
        if (offsets[k]) {
          const [dx, dy] = offsets[k];
          x = clamp(x + dx, 0, 15); y = clamp(y + dy, 0, 11);
        } else if (k === ' ') { checkpoint(); paint(x, y); }
        else if (/^[1-8]$/.test(k)) swatchButtons[+k - 1].click();
        else return false;
        draw(true);
        return true;
      };
      const brush = add('select', '');
      brush.setAttribute('aria-label', 'Brush size');
      [1, 2, 3].forEach(value => brush.add(new Option('Brush size ' + value, value)));
      brush.onchange = () => { size = +brush.value; };
      button('Fill', e => { fillMode = !fillMode; e.currentTarget.setAttribute('aria-pressed', fillMode); });
      button('Undo', () => { if (history.length) { redo.push(cells.slice()); cells.splice(0, 192, ...history.pop()); draw(); } });
      button('Redo', () => { if (redo.length) { history.push(cells.slice()); cells.splice(0, 192, ...redo.pop()); draw(); } });
      const target = i => colors[(Math.floor(i / 16 / 4) + Math.floor(i % 16 / 6)) % 3];
      let commission = false;
      button('Accept Emma’s commission', () => {
        commission = true; numberedChallenge = true;
        status.textContent = 'Emma needs at least 75% of the numbered squares matched.';
        draw();
      });
      button('Paint by number', () => {
        commission = false;
        numberedChallenge = !numberedChallenge;
        status.textContent = numberedChallenge ? 'Match the numbers to the color buttons.' : 'Free painting';
        draw();
      });
      button('Clear canvas', () => { checkpoint(); cells.fill(0); draw(); });
      button('Save to art collection', () => {
        const count = cells.filter(Boolean).length;
        if (count < 12) { status.textContent = 'Fill at least 12 squares before saving.'; return; }
        const score = numberedChallenge
          ? Math.round(cells.filter((value, i) => value === target(i)).length / 1.92)
          : Math.min(70, count) + colors.filter(i => cells.includes(i)).length * 10;
        if (commission && score < 75) { status.textContent = 'Match at least 75% of the squares to complete this commission.'; return; }
        result(score, { coins: 4 + Math.floor(score / 20) + (commission ? 10 : 0), painting: { cells: cells.join(''), title: name.value.trim() || theme } });
      });
      draw();
    }

    function kart() {
      add('p', 'Arrow keys or the steering buttons change lanes. Dodge cones, grab boosts and beat the five city racers to the finish.');
      const tracks = add('select', '');
      tracks.setAttribute('aria-label', 'Race track');
      tracks.add(new Option('Orchard Circuit', 'orchard'));
      if (host.best('kart') >= 450) tracks.add(new Option('Lantern Speedway', 'lantern'));
      const [board, ctx] = canvas(480, 330, 'Three-lane kart course');
      const hud = add('p', '');
      const controls = group();
      let lane = 1, distance = 0, elapsed = 0, boost = 0, penalty = 0, gate = 0, speed = 42;
      const rivals = [['Mochi', 40], ['Poke', 38], ['Miso', 43], ['Toki', 36], ['Emma', 41]];
      let course = [], finish = 640, lantern = false;
      function layout() {
        lantern = tracks.value === 'lantern';
        finish = lantern ? 710 : 640;
        const spacing = lantern ? 36 : 43;
        course = Array.from({ length: lantern ? 16 : 12 }, (_, i) => ({
          at: 95 + i * spacing, lane: Math.floor(Math.random() * 3), boost: i % 3 === 1
        }));
        draw();
      }
      tracks.onchange = layout;
      const steer = dx => { lane = clamp(lane + dx, 0, 2); };
      const left = button('← Left', () => steer(-1), controls);
      const right = button('Right →', () => steer(1), controls);
      key = k => {
        if (k === 'arrowleft' || k === 'a') left.click();
        else if (k === 'arrowright' || k === 'd') right.click();
        else return false;
        return true;
      };
      function draw() {
        ctx.fillStyle = lantern ? '#665476' : '#96bd82'; ctx.fillRect(0, 0, 480, 330);
        ctx.fillStyle = '#5c5365'; ctx.fillRect(90, 0, 300, 330);
        ctx.fillStyle = '#d9cadd';
        for (const x of [190, 290]) for (let y = -40 + distance % 40; y < 330; y += 40) ctx.fillRect(x, y, 3, 19);
        ctx.font = '28px sans-serif'; ctx.textAlign = 'center';
        for (const g of course.slice(gate)) {
          const y = 260 - (g.at - distance) * 2.8;
          if (y >= 0) arcade.glyph(ctx, g.boost ? 'seed' : 'crate', 140 + g.lane * 100, y - 8, 35, g.boost ? 2 : 1);
        }
        rivals.forEach(([name, pace], i) => {
          const relative = Math.min(pace * elapsed, finish) - distance;
          const y = 244 - relative * 2.8 - Math.max(0, 27 - elapsed * 9) - i % 2 * 20;
          if (y < 14 || y > 316) return;
          const x = 115 + (i % 3) * 100 + Math.floor(i / 3) * 50;
          ctx.fillStyle = '#fff4db'; ctx.font = '14px sans-serif';
          arcade.glyph(ctx, 'car', x, y - 12, 34, i);
          ctx.fillText(name, x, y + 16);
        });
        arcade.glyph(ctx, 'car', 140 + lane * 100, 250, 51, 1);
        const y = 247 - (finish - distance) * 2.8;
        if (y >= 0) {
          for (let i = 0; i < 20; i++) {
            ctx.fillStyle = i % 2 ? '#fff' : '#222';
            ctx.fillRect(90 + i * 15, y, 15, 12);
          }
        }
        const place = 1 + rivals.filter(([, pace]) => pace * elapsed > distance).length;
        hud.textContent = 'Position ' + place + '/6 · ' + Math.floor(distance / finish * 100) + '% · ' + speed + ' km/h';
      }
      const startButton = button('Start race', () => {
        startButton.disabled = tracks.disabled = true;
        left.focus();
        loop(dt => {
          elapsed += dt;
          boost = Math.max(0, boost - dt); penalty = Math.max(0, penalty - dt);
          speed = penalty ? 22 : boost ? 63 : 42;
          distance = Math.min(finish, distance + speed * dt);
          while (course[gate]?.at <= distance) {
            const g = course[gate++];
            if (g.lane === lane) {
              if (g.boost) boost = 1.4;
              else penalty = 1.45;
            }
          }
          draw();
          if (distance < finish) return;
          const ahead = rivals.filter(([, pace]) => pace * elapsed >= finish).sort((a, b) => b[1] - a[1]);
          const place = ahead.length + 1;
          result((7 - place) * 100 + Math.max(0, 60 - elapsed), { coins: 15 - place * 2, item: place === 1 ? 'trophy' : null },
            'Finished ' + place + '/6 in ' + elapsed.toFixed(1) + 's'
              + (ahead.length ? ' · Winner ' + ahead[0][0] : '')
              + (place <= 2 && tracks.options.length === 1 ? ' · Lantern Speedway unlocked' : ''));
          return false;
        });
      }, controls);
      layout();
    }

    function claw() {
      add('p', 'Aim over a plush and drop when the claw is near the middle of its swing. You have three drops.');
      const [board, ctx] = canvas(480, 240, 'Claw cabinet with five prize positions');
      const msg = add('p', '');
      const controls = group();
      let aim = 240, time = 0, drops = 3, score = 0, common = 0, rare = 0, lowered = 0;
      const prizes = Array.from({ length: 5 }, (_, i) => ({ x: 64 + 88 * i, rare: i === 2 }));
      const move = dx => { aim = clamp(aim + dx, 35, 445); };
      const clawX = () => aim + Math.sin(time * 4) * 22;
      function draw() {
        ctx.fillStyle = '#e7dae9'; ctx.fillRect(0, 0, 480, 240);
        ctx.fillStyle = '#9e729b'; ctx.fillRect(0, 205, 480, 35);
        ctx.strokeStyle = '#523c5c'; ctx.lineWidth = 4;
        const x = clawX();
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 51 + lowered); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 14, 75 + lowered); ctx.lineTo(x - 17, 61 + lowered);
        ctx.lineTo(x, 51 + lowered); ctx.lineTo(x + 17, 61 + lowered); ctx.lineTo(x + 14, 75 + lowered); ctx.stroke();
        for (const prize of prizes) {
          if (prize.rare) arcade.glyph(ctx, 'ring', prize.x, 179, 49, 2);
          arcade.glyph(ctx, 'pig', prize.x, 181, 39);
        }
        msg.textContent = drops + ' drops left · ' + score + ' points';
      }
      const drop = button('Drop claw', () => {
        if (!drops || lowered) return;
        lowered = 1;
        drops--;
        const x = clawX();
        const index = prizes.findIndex(p => Math.abs(p.x - x) <= (p.rare ? 8 : 16));
        if (index !== -1) {
          const [prize] = prizes.splice(index, 1);
          if (prize.rare) { rare++; score += 35; } else { common++; score += 15; }
          status.textContent = prize.rare ? 'Star plush caught!' : 'Cavy plush caught!';
        } else status.textContent = 'The claw came up empty.';
      }, controls);
      button('← Nudge', () => move(-12), controls);
      button('Nudge →', () => move(12), controls);
      function aimAt(e) {
        const r = board.getBoundingClientRect();
        aim = clamp((e.clientX - r.left) * 480 / r.width, 35, 445);
      }
      board.style.touchAction = 'none';
      board.onpointerdown = e => { board.setPointerCapture(e.pointerId); aimAt(e); };
      board.onpointermove = e => { if (board.hasPointerCapture(e.pointerId) || e.pointerType === 'mouse') aimAt(e); };
      key = k => {
        if (k === 'arrowleft') move(-12);
        else if (k === 'arrowright') move(12);
        else return false;
        return true;
      };
      loop(dt => {
        if (lowered) {
          lowered += dt * 205;
          if (lowered >= 123) {
            lowered = 0;
            if (!drops) {
              draw();
              result(score, { coins: Math.floor(score / 10), items: { plush: common, starPlush: rare } }, status.textContent);
              return false;
            }
          }
        } else time += dt;
        draw();
      });
      draw();
    }

    function orders(kind) {
      const configs = {
        bakery: ['Mix the recipe in order, then take it out of the oven in the green zone.', ['Flour', 'Butter', 'Berries', 'Sugar'], ['Berry tart', 'Butter cookie', 'Mochi cupcake'], 'cake'],
        cafe: ['Add the drink ingredients in the order shown.', ['Espresso', 'Milk', 'Vanilla', 'Ice'], ['Iced latte', 'Vanilla espresso', 'House special'], 'drink'],
        market: ['Scan the items in the customer’s shopping list in order.', ['Carrots', 'Hay', 'Berries', 'Cucumber'], ['Express checkout', 'Lunch basket', 'Weekly shop']],
        flowers: ['Arrange the flowers in the order requested.', ['Rose', 'Daisy', 'Fern', 'Tulip'], ['Thank-you bouquet', 'Spring bouquet', 'Wedding bouquet'], 'bouquet']
      };
      const [help, ingredients, baseRecipes, prize] = configs[kind];
      const recipes = kind === 'bakery' && host.best(kind) >= 90 ? [...baseRecipes, 'Strawberry celebration cake'] : baseRecipes;
      const patience = kind === 'bakery' || kind === 'market';
      const [display, c] = canvas(420, 120, 'Illustrated ingredients and prepared goods');
      const ingredientArt = kind === 'bakery' ? ['seed', 'brick', 'berry', 'seed'] : kind === 'market' ? ['carrot', 'leaf', 'berry', 'seed'] : ['ball', 'leaf', 'seed', 'berry'];
      add('p', help + ' Use the buttons or keys 1–4.');
      const order = add('h3', '');
      const progress = add('p', '');
      const controls = group();
      const oven = add('meter', '');
      oven.min = 0; oven.max = 3; oven.low = 1.1; oven.high = 2.1; oven.optimum = 1.6; oven.hidden = true;
      oven.setAttribute('aria-label', 'Baking time');
      const counter = add('section', '');
      const cash = add('p', '', counter), cashKeys = group(); counter.append(cashKeys);
      counter.hidden = true;
      const bag = button('Bag groceries', () => {
        bag.hidden = true;
        cashKeys.hidden = false;
        change = 2 + round * 3;
        cash.textContent = 'Total ' + (12 + round * 4) + ' · Paid ' + (12 + round * 4 + change) + ' · Choose the change';
        changeKeys.forEach((b, i) => { b.textContent = String(change + i - 1) + ' coins'; });
      }, counter);
      const changeKeys = Array.from({ length: 3 }, (_, i) => button('', () => served(i === 1), cashKeys));
      const shelves = button('Restock shelves', () => { stocked = true; shelves.hidden = true; status.textContent = 'Shelves stocked.'; }, counter);
      let round = 0, correct = 0, score = 0, step = 0, recipe = [], baking = false, time = 0, waiting = 0, mistakes = 0, change = 0, stocked = false;
      function drawProduct(prepared = false) {
        c.fillStyle = '#f0dbc3'; c.fillRect(0, 0, 420, 120);
        recipe.forEach((ingredient, i) => {
          const type = ingredients.indexOf(ingredient);
          arcade.glyph(c, ingredientArt[type], 44 + i * 61, 48, 48, type);
          if (i < step) { c.fillStyle = '#678b68'; c.fillRect(29 + i * 61, 81, 32, 4); }
        });
        if (prepared) arcade.glyph(c, kind === 'bakery' ? 'cake' : 'parcel', 370, 58, 76, round);
      }
      function next() {
        step = 0; mistakes = 0; waiting = 0; counter.hidden = true;
        if (round === recipes.length) {
          result(score, { coins: correct * 5, item: correct ? prize : null, quantity: correct }, correct + '/' + recipes.length + ' orders delivered');
          return;
        }
        recipe = Array.from({ length: 2 + round }, () => pick(ingredients));
        order.textContent = recipes[round] + ' · ' + recipe.join(' → ');
        progress.textContent = 'Order ' + (round + 1) + '/' + recipes.length;
        drawProduct();
        keys.forEach(b => { b.disabled = false; });
      }
      function served(ok) {
        baking = false;
        oven.hidden = take.hidden = true;
        if (ok) { correct++; score += 25 + round * 5 - Math.min(10, mistakes * 2) + (stocked ? 5 : 0); host.beat(); }
        stocked = false;
        round++;
        next();
        if (round < recipes.length) keys[0].focus();
      }
      function bake() {
        baking = true; time = 0; oven.value = 0;
        oven.hidden = take.hidden = false;
        keys.forEach(b => { b.disabled = true; });
        take.focus();
        progress.textContent = 'Take it out after 1.1 seconds and before 2.1 seconds.';
      }
      const keys = ingredients.map((ingredient, i) => button((i + 1) + ' · ' + ingredient, () => {
        if (ingredient !== recipe[step]) {
          step = 0; mistakes++; drawProduct();
          status.textContent = 'Wrong item. Start this order again.';
        } else {
          step++; drawProduct(step === recipe.length);
          status.textContent = step + '/' + recipe.length + ' added';
          if (step === recipe.length) {
            if (kind === 'bakery') bake();
            else if (kind === 'market') {
              keys.forEach(b => { b.disabled = true; });
              counter.hidden = false; bag.hidden = false; cashKeys.hidden = true;
              shelves.hidden = round !== 1;
              cash.textContent = ['An easygoing shopper', 'A shopper who wants the shelves stocked', 'A shopper in a hurry'][round];
              bag.focus();
            } else served(true);
          }
        }
      }, controls));
      const take = button('Take out of oven', () => {
        if (!baking) return;
        status.textContent = time >= 1.1 ? 'Baked to order.' : 'The pastry needed more time.';
        served(time >= 1.1);
      });
      take.hidden = true;
      key = k => { numbered(keys, k); return /^[1-4]$/.test(k); };
      next();
      if (patience) loop(dt => {
        if (baking) {
          time += dt; oven.value = time;
          if (time > 2.1) { status.textContent = 'The pastry burned.'; served(false); }
          return;
        }
        waiting += dt;
        const limit = Math.max(8, 22 - round * 4);
        progress.textContent = 'Order ' + (round + 1) + '/' + recipes.length + ' · ' + Math.max(0, Math.ceil(limit - waiting)) + 's patience';
        if (waiting >= limit) { status.textContent = 'The customer left.'; served(false); }
      });
    }

    function farming() {
      const crops = [['Lettuce', 'leaf', 2], ['Strawberries', 'berry', 2.5], ['Carrots', 'carrot', 3], ['Cucumbers', 'seed', 3.4]];
      const weather = host.weather();
      const order = crops[session.day % crops.length][0];
      const level = host.best('farm') >= 90 ? 2 : 1;
      add('p', 'Plant, water and harvest six plots. Today’s produce order needs three ' + order.toLowerCase() +
        '. Weather · ' + weather + '. Play with keys 1–6 or tap a plot.');
      const chooseCrop = add('select', '');
      chooseCrop.setAttribute('aria-label', 'Crop to plant');
      crops.forEach(([name], i) => chooseCrop.add(new Option(name, i)));
      const [board, c] = canvas(420, 225, 'Garden plots');
      const timer = add('p', '');
      const plots = Array.from({ length: 6 }, () => ({ stage: 0, ripe: 0, crop: 0, weed: false }));
      const controls = group(), harvested = {};
      let elapsed = 0, total = 0;
      const keys = plots.map((plot, i) => button('', () => {
        if (plot.weed) { plot.weed = false; plot.ripe = elapsed + .5; draw(); return; }
        if (plot.stage === 0) plot.crop = +chooseCrop.value;
        if (plot.stage === 1) {
          plot.ripe = elapsed + crops[plot.crop][2] * (weather === 'rain' ? .75 : weather === 'snow' ? 1.35 : 1) + i / 8;
          plot.weed = level > 1 && i % 3 === 1;
        }
        if (plot.stage === 2 && elapsed < plot.ripe) return;
        if (plot.stage === 2) {
          const crop = crops[plot.crop][0]; harvested[crop] = (harvested[crop] || 0) + 1; total++; host.beat();
        }
        plot.stage++; draw();
        if (total === plots.length) finish();
        else if (plot.stage === 3) keys.find(b => !b.disabled)?.focus();
      }, controls));
      function draw() {
        c.fillStyle = weather === 'snow' ? '#eee9e4' : '#d6e5b9'; c.fillRect(0, 0, 420, 225);
        plots.forEach(({ stage, ripe, crop, weed }, i) => {
          const label = weed ? 'Pull weeds' : ['Plant', 'Water', elapsed >= ripe ? 'Harvest' : 'Growing…', 'Picked'][stage];
          keys[i].textContent = (i + 1) + ' · ' + label;
          keys[i].disabled = stage === 3;
          const x = 73 + i % 3 * 137, y = 66 + Math.floor(i / 3) * 107;
          c.fillStyle = '#b89273'; c.beginPath(); c.roundRect(x - 49, y - 38, 98, 64, 14); c.fill();
          if (stage && stage < 3) arcade.glyph(c, weed ? 'leaf' : crops[crop][1], x, y - 4, stage === 2 && elapsed >= ripe ? 46 : 30, crop + 1);
          c.fillStyle = '#51384f'; c.font = '14px sans-serif'; c.fillText(String(i + 1), x - 38, y + 14);
        });
        timer.textContent = Math.max(0, Math.ceil(18 - elapsed)) + 's · ' + total + '/6 picked';
      }
      function finish() {
        const fulfilled = harvested[order] >= 3;
        result(total * 15, { coins: total + (fulfilled ? 8 : 0), veg: total * 2, crops: harvested }, fulfilled ? 'Produce order filled' : total + ' crops harvested');
      }
      key = k => { numbered(keys, k); return /^[1-6]$/.test(k); };
      button('Start shift', e => {
        e.currentTarget.hidden = true; controls.hidden = false; keys[0].focus();
        loop(dt => { elapsed += dt; draw(); if (elapsed >= 18) finish(); });
      });
      board.onpointerdown = e => {
        if (controls.hidden) return;
        const r = board.getBoundingClientRect();
        const x = Math.floor((e.clientX - r.left) / r.width * 3);
        const y = Math.floor((e.clientY - r.top) / r.height * 2);
        keys[y * 3 + x]?.click();
      };
      controls.hidden = true; draw();
    }

    function detective() {
      const people = ['Mochi', 'Poke', 'Miso', 'Toki', 'Emma'];
      const places = ['the bakery', 'the garden', 'the café', 'the gallery', 'Town Hall'];
      const lost = pick(['a ribbon', 'a recipe book', 'a basket of berries', 'a gallery key']);
      const assignments = people.map(name => ({ name, place: pick(places), time: pick(['morning', 'afternoon', 'evening']), color: pick(['blue', 'gold', 'pink']) }));
      const witness = pick(assignments);
      for (const guest of assignments) {
        if (guest !== witness && guest.place === witness.place && guest.time === witness.time && guest.color === witness.color)
          guest.color = witness.color === 'gold' ? 'pink' : 'gold';
      }
      add('p', 'Someone found ' + lost + ' at ' + witness.place + ' in the ' + witness.time + '. A ' + witness.color + ' coat was spotted. Interview the witnesses and choose who found it.');
      const interviews = group();
      const statement = add('p', 'Choose a witness to interview.');
      const notebook = add('ul', '');
      notebook.setAttribute('aria-label', 'Detective notebook');
      const searches = group();
      const searched = new Set();
      places.forEach(place => button('Search ' + place, () => {
        if (searched.has(place)) return;
        searched.add(place);
        add('li', place === witness.place ? 'Evidence at ' + place + ' matches the reported coat color.' : 'No matching evidence at ' + place + '.', notebook);
        host.beat();
      }, searches));
      const heard = new Set();
      const accused = add('select', '');
      accused.setAttribute('aria-label', 'Who found the missing item?');
      accused.add(new Option('Choose who found it', ''));
      for (const guest of assignments) {
        accused.add(new Option(guest.name, guest.name));
        button(guest.name, () => {
          const evidence = guest.name + ' was at ' + guest.place + ' in the ' + guest.time + ' wearing a ' + guest.color + ' coat.';
          if (!heard.has(guest.name)) add('li', evidence, notebook);
          heard.add(guest.name);
          statement.textContent = evidence;
        }, interviews);
      }
      button('Close the case', () => {
        if (!heard.size || !accused.value) { status.textContent = 'Interview a witness and choose an answer.'; return; }
        const solved = accused.value === witness.name;
        result(solved ? 100 - heard.size * 5 : 0, { coins: solved ? 12 : 0 },
          solved ? witness.name + ' returned ' + lost + '.' : witness.name + ' had the missing item.');
      });
    }

    function space() {
      add('p', 'Assemble the lunar rocket from bottom to top. Use buttons or keys 1–3.');
      const parts = ['Booster', 'Fuel stage', 'Crew capsule'];
      const order = [0, 1, 2];
      if (session.day % 2) order.reverse();
      const assembly = add('p', 'Launch pad ready.');
      let stage = 0;
      const rack = group();
      const buttons = order.map((part, i) => button((i + 1) + ' · ' + parts[part], () => {
        if (part !== stage) { status.textContent = 'That part belongs higher on the rocket.'; return; }
        buttons[i].disabled = true;
        assembly.textContent = parts.slice(0, ++stage).join(' → ');
        status.textContent = '';
        if (stage === parts.length) launch.focus();
        else buttons.find(b => !b.disabled).focus();
      }, rack));
      const launch = button('Launch to the Moon', () => {
        if (stage < parts.length) { status.textContent = 'Finish assembling the rocket first.'; return; }
        body.replaceChildren();
        lunarSurvey();
        body.querySelector('button')?.focus();
      });
      key = k => { numbered(buttons, k); return /^[1-3]$/.test(k); };
    }

    function lunarSurvey() {
      add('p', 'Scan the Moon’s nine regions. Crystals glow near a landing beacon. You have fuel for five digs.');
      const target = Math.floor(Math.random() * 9);
      const ore = Array.from({ length: 9 }, (_, i) => Math.abs(i % 3 - target % 3) + Math.abs(Math.floor(i / 3) - Math.floor(target / 3)) <= 1);
      const area = group();
      const keys = [];
      let fuel = 5, found = 0, scans = 2;
      const meter = add('p', '');
      const scan = button('Scan next sector', () => {
        scans--;
        const available = keys.map((b, i) => ({ b, i })).filter(({ b }) => !b.disabled && !b.dataset.scanned);
        if (available.length) {
          const { b, i } = pick(available);
          b.dataset.scanned = 'true';
          b.textContent += ore[i] ? ' · Signal' : ' · Quiet';
        }
        scan.disabled = !scans;
        if (!scans) keys.find(b => !b.disabled)?.focus();
        draw();
      });
      for (let i = 0; i < 9; i++) keys.push(button(String(i + 1), () => {
        fuel--;
        found += Number(ore[i]);
        keys[i].disabled = true;
        keys[i].textContent = ore[i] ? '💎 Crystal' : 'Dust';
        draw();
        if (!fuel || found === ore.filter(Boolean).length) result(found * 20 + fuel * 5, { coins: found * 2, item: 'ore', quantity: found });
        else keys.find(b => !b.disabled)?.focus();
      }, area));
      area.classList.add('playtime-grid');
      function draw() { meter.textContent = fuel + ' fuel · ' + scans + ' scans · ' + found + ' crystals recovered'; }
      key = k => { numbered(keys, k); return /^[1-9]$/.test(k); };
      draw();
    }

    function skating() {
      add('p', 'Follow the routine. Press 1, 2 or 3, or tap the matching move, when the marker reaches the middle of the rink.');
      const moves = ['Spin', 'Jump', 'Glide'];
      const routine = Array.from({ length: 8 }, () => pick(moves));
      const [board, ctx] = canvas(480, 115, 'Timing rink with a green landing zone in the center');
      const call = add('p', '');
      const controls = group();
      let index = 0, elapsed = 0, score = 0, landed = 0, played = false;
      function advance(move) {
        if (!played || index >= routine.length) return;
        if (routine[index] === move && Math.abs(elapsed - .8) <= .23) {
          score += Math.abs(elapsed - .8) < .12 ? 25 : 15;
          landed++;
          status.textContent = 'Clean landing!';
        } else status.textContent = 'Missed that move.';
        elapsed = 0;
        index++;
        if (index === routine.length) result(score, { coins: landed * 2, item: landed >= 6 ? 'skate' : null }, landed + '/8 moves landed');
      }
      const keys = moves.map((move, i) => button((i + 1) + ' · ' + move, () => advance(move), controls));
      key = k => { numbered(keys, k); return /^[1-3]$/.test(k); };
      function draw() {
        call.textContent = routine[index] ? 'Move ' + (index + 1) + '/8 · ' + routine[index] : 'Routine complete';
        ctx.fillStyle = '#d9edf5'; ctx.fillRect(0, 0, 480, 115);
        ctx.fillStyle = '#9bcdaa'; ctx.fillRect(176, 10, 128, 95);
        const x = 16 + 264 * elapsed;
        arcade.glyph(ctx, 'pig', x, 60, 43);
        ctx.strokeStyle = '#6c87a2'; ctx.beginPath(); ctx.moveTo(x - 16, 75); ctx.lineTo(x + 14, 75); ctx.stroke();
      }
      button('Start routine', e => {
        played = true;
        e.currentTarget.hidden = true;
        controls.hidden = false;
        keys[0].focus();
        loop(dt => {
          const before = elapsed;
          elapsed += dt;
          if (before < .8 && elapsed >= .8) host.beat();
          if (elapsed >= 1.6) advance(null);
          draw();
          return index < routine.length;
        });
      });
      controls.hidden = true;
      draw();
    }

    function festival() {
      const names = ['Hay Festival', 'Lantern Night', 'Orchard Fair'];
      const acts = ['Drums', 'Ribbon dance', 'Lanterns', 'Final bow'];
      const theme = names[(session.day - 1) % names.length];
      add('p', theme + ' · Memorize the running order and cue the acts with buttons or keys 1–4.');
      const prompt = add('h3', '');
      const controls = group();
      let round = 1, cue = 0, lineup = [], memorizing = true;
      const keys = acts.map((act, i) => button((i + 1) + ' · ' + act, () => {
        if (memorizing) return;
        if (lineup[cue++] !== act) { finish(round - 1); return; }
        if (cue < lineup.length) { prompt.textContent = 'Cue ' + (cue + 1) + '/' + lineup.length; return; }
        if (round === 3) finish(3);
        else { round++; prepare(); }
      }, controls));
      const ready = button('Ready to perform', () => {
        memorizing = false;
        ready.hidden = true;
        controls.hidden = false;
        prompt.textContent = 'Cue 1/' + lineup.length;
        keys[0].focus();
      });
      function prepare() {
        cue = 0;
        lineup = Array.from({ length: round + 2 }, () => pick(acts));
        prompt.textContent = lineup.join(' → ');
        controls.hidden = true; ready.hidden = false; memorizing = true;
        ready.focus();
      }
      function finish(completed) {
        result(completed * 40, { coins: completed * 4, item: completed === 3 ? 'ribbon' : null }, completed + '/3 sets completed');
      }
      key = k => { if (!memorizing) numbered(keys, k); return /^[1-4]$/.test(k); };
      prepare();
    }

    function carrots() {
      add('p', 'Catch the carrot before it moves. Tap a hole or press its number (1–9). Empty holes cost a point.');
      const area = group();
      area.classList.add('playtime-grid');
      const timer = add('p', '');
      let live = 0, elapsed = 0, next = .8, score = 0, started = false;
      const keys = Array.from({ length: 9 }, (_, i) => button('', () => {
        if (!started) return;
        if (i === live) { score++; move(); }
        else score = Math.max(0, score - 1);
        draw();
      }, area));
      const illustrations = keys.map((button, i) => {
        button.setAttribute('aria-label', 'Hole ' + (i + 1));
        const icon = add('canvas', '', button); icon.width = 66; icon.height = 50;
        return icon.getContext('2d');
      });
      function move() { live = (live + 1 + Math.floor(Math.random() * 8)) % 9; next = elapsed + .8; }
      function draw() {
        illustrations.forEach((c, i) => {
          c.clearRect(0, 0, 66, 50);
          c.fillStyle = '#b89171'; c.beginPath(); c.ellipse(33, 33, 25, 13, 0, 0, Math.PI * 2); c.fill();
          if (i === live) arcade.glyph(c, 'carrot', 33, 19, 37, 2);
          c.fillStyle = '#fff8df'; c.font = '14px sans-serif'; c.fillText(String(i + 1), 49, 38);
          keys[i].setAttribute('aria-label', 'Hole ' + (i + 1) + (i === live ? ' has a carrot' : ' is empty'));
        });
        timer.textContent = Math.ceil(12 - elapsed) + 's · ' + score + ' carrots';
      }
      key = k => { numbered(keys, k); return /^[1-9]$/.test(k); };
      button('Start', e => {
        started = true;
        e.currentTarget.hidden = true; area.hidden = false; keys[0].focus();
        loop(dt => {
          elapsed += dt;
          if (elapsed >= 12) { result(score, { coins: Math.min(12, score), veg: Math.min(10, score) }); return false; }
          if (elapsed >= next) move();
          draw();
        });
      });
      area.hidden = true;
      draw();
    }

    const games = {
      paint: painting, kart, claw, farm: farming, detective, space, skating, festival, carrot: carrots,
      bakery: () => orders('bakery'), cafe: () => orders('cafe'), market: () => orders('market'),
      flowers: () => orders('flowers')
    };
    return (venue, town, game) => {
      if (dialog.open) return;
      session = { venue, town, hub: !venue };
      host.enter();
      dialog.showModal();
      if (game === 'gallery' && gamesAt(venue).includes(game)) { dialog.close(); host.gallery(venue); }
      else if (game && gamesAt(venue).includes(game)) start(game);
      else if (venue === false) { session.venue = null; shelf(); }
      else { menu(); body.querySelector('button:not(:disabled)')?.focus(); }
    };
  }

  root.PigPlaytime = { gamesAt, items, state, track, paintGrid, mount };
})(globalThis);
