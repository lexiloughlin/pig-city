/* Breed coats, coat patterns, ear shapes and clothing for pigs whose skin has a `look` (see main-pig.js).
   drawPig in index.html calls these at fixed points, so the editor preview and the town draw the same pig.
   Pigs without skin.look are drawn exactly as before. Units match drawPig: body ellipse 36 x 22 at the origin, facing right. */
(function (root) {
  'use strict';
  const INK = '#3b2a1a', WHITE = '#fbf6ee', TAU = Math.PI * 2;
  const SCALE = { classic: [1, 1], round: [.94, 1.1], slim: [1.05, .9], chunky: [1.09, 1.08] };
  const ell = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const shade = (h, k) => 'rgb(' + rgb(h).map(v => Math.max(0, Math.min(255, Math.round(v * k)))).join(',') + ')';
  const fade = (h, a) => 'rgba(' + rgb(h).join(',') + ',' + a + ')';
  // Fixed pseudo-random points so a pig's spots never move between frames.
  function scatter(n, seed) {
    const out = []; let s = seed;
    const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) out.push([-34 + next() * 46, -19 + next() * 38, next()]);
    return out;
  }
  const DOTS = scatter(20, 11), TICKS = scatter(90, 29), STRIPES = scatter(9, 53);
  const outline = (c, fill, width = 2.2) => { c.fillStyle = fill; c.fill(); c.lineWidth = width; c.strokeStyle = INK; c.stroke(); };

  const LEXI = 'lexi_founder_v1';
  const isLexi = skin => skin?.look?.preset_code === LEXI;
  // Pose and animation state belongs to the live resident object. No frame or wall-clock value is saved.
  const lexiAnimations = new WeakMap();
  const actionKinds = new Set(['popcorn', 'delivery', 'kiss', 'typing', 'painting', 'phone', 'water', 'coffee', 'planning', 'blanket']);
  const nowMs = () => globalThis.performance?.now?.() ?? Date.now();
  function triggerLexi(pig, kind, duration = 2400) {
    if (!pig?.mainPig || pig.preset_code !== LEXI || !isLexi(pig.skin) || !actionKinds.has(kind)) return false;
    const now = nowMs();
    const previous = lexiAnimations.get(pig);
    if (previous && previous.kind === kind && previous.end > now) return false;
    const length = Number.isFinite(duration) ? Math.max(250, Math.min(10000, duration)) : 2400;
    lexiAnimations.set(pig, { kind, start: now, end: now + length });
    return true;
  }
  function lexiPose(pig, context = {}) {
    if (!pig || !isLexi(pig.skin)) return null;
    const time = nowMs(), animation = lexiAnimations.get(pig);
    const active = animation && time < animation.end;
    if (animation && !active) lexiAnimations.delete(pig);
    const progress = active ? Math.max(0, Math.min(1, (time - animation.start) / (animation.end - animation.start))) : 0;
    const motion = !context.reducedMotion;
    let kind = active && animation.kind;
    if (!kind) {
      if (context.sleep || context.overwhelmed) kind = 'blanket';
      else if (context.painting) kind = 'painting';
      else if (context.typing) kind = 'typing';
      else if (context.coffee) kind = 'coffee';
      else if (context.planning) kind = 'planning';
    }
    const excited = kind === 'popcorn' || kind === 'delivery';
    const jump = motion && excited && active ? Math.abs(Math.sin(progress * Math.PI * 3)) * 10 * (1 - progress) : 0;
    return { kind: kind || null, progress, time: time / 1000, moving: motion && !!context.moving, motion, jump, sleep: !!context.sleep, project: !!context.project };
  }
  const rose = '#b96888';
  function softly(c, fill, stroke = '#a87d5a', width = 1.6) {
    c.fillStyle = fill; c.fill(); c.strokeStyle = stroke; c.lineWidth = width; c.stroke();
  }
  function lexiHair(c, skin) {
    c.beginPath(); c.moveTo(18, -21);
    c.bezierCurveTo(-4, -33, -37, -28, -44, -9);
    c.bezierCurveTo(-49, 0, -45, 10, -48, 17);
    c.quadraticCurveTo(-50, 28, -39, 27);
    c.quadraticCurveTo(-35, 32, -28, 26);
    c.quadraticCurveTo(-24, 32, -15, 27);
    c.quadraticCurveTo(-10, 33, -1, 27);
    c.quadraticCurveTo(7, 30, 12, 25);
    c.bezierCurveTo(21, 22, 25, 10, 21, 0); c.closePath();
    softly(c, skin.base, '#b18c60', 2.1);
    // Layers of long, soft locks with a cream highlight on each edge.
    for (const [x, y] of [[-40, -7], [-34, 5], [-40, 17], [-27, 20], [-14, 22], [0, 22]]) {
      c.beginPath(); c.moveTo(x + 5, y - 9); c.bezierCurveTo(x - 5, y - 3, x + 4, y + 5, x - 1, y + 7);
      c.strokeStyle = '#c69b65'; c.lineWidth = 1.6; c.stroke();
      c.beginPath(); c.moveTo(x + 3, y - 9); c.bezierCurveTo(x - 6, y - 3, x + 2, y + 5, x - 3, y + 7);
      c.strokeStyle = '#fff1da'; c.lineWidth = 1.6; c.stroke();
    }
    c.strokeStyle = '#caa573'; c.lineWidth = 1.1;
    for (const [x, y] of [[-38, 23], [-27, 24], [-14, 25]]) {
      c.beginPath(); c.arc(x, y, 2.7, -.25, Math.PI * 1.65); c.stroke();
    }
  }
  function lexiDress(c) {
    c.save();
    c.beginPath(); c.moveTo(-35, -12); c.quadraticCurveTo(-18, -19, 6, -13);
    c.quadraticCurveTo(13, -3, 8, 12); c.lineTo(2, 25); c.lineTo(-36, 25); c.closePath();
    c.clip(); c.fillStyle = '#f9d1e0'; c.fillRect(-42, -24, 56, 56);
    c.fillStyle = 'rgba(213,109,149,.27)';
    for (let x = -40; x < 15; x += 8) c.fillRect(x, -28, 4, 60);
    for (let y = -24; y < 28; y += 8) c.fillRect(-42, y, 56, 4);
    c.fillStyle = '#ffeef4'; c.fillRect(-41, 19, 54, 4);
    for (let x = -38; x < 11; x += 6) { ell(c, x, 24, 3.4, 3); c.fill(); }
    c.strokeStyle = rose; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-35, -12); c.quadraticCurveTo(-17, -18, 6, -13); c.quadraticCurveTo(13, -3, 8, 12); c.stroke();
    c.restore();
    c.fillStyle = '#fff7f9'; ell(c, 7, -10, 4, 3.5, .45); c.fill();
  }
  function lexiEyes(c, skin, o) {
    if (!isLexi(skin)) return false;
    const sleeping = o.sleep || o.lexi?.kind === 'blanket' && o.lexi.sleep;
    c.lineCap = 'round'; c.strokeStyle = '#4b2b24'; c.lineWidth = 1.7;
    if (sleeping || o.sad) {
      c.beginPath(); c.moveTo(19, -6); c.quadraticCurveTo(24, sleeping ? -1 : -10, 30, -6); c.stroke();
      c.beginPath(); c.moveTo(33, -8); c.quadraticCurveTo(36, sleeping ? -5 : -10, 37, -8); c.stroke();
    } else {
      ell(c, 32.5, -9.2, 3.3, 4.8, .12); softly(c, '#42291f', '#4b2b24', .8);
      ell(c, 23.5, -7.8, 5.8, 6.6, -.13); softly(c, '#553220', '#39251e', 1);
      ell(c, 24.4, -8.1, 3.6, 4.7); c.fillStyle = skin.eye || '#39251e'; c.fill();
      c.fillStyle = '#fffaf4'; ell(c, 25.5, -10.4, 1.8, 1.9); c.fill(); ell(c, 21.8, -5.2, .8, .8); c.fill();
      ell(c, 33.3, -10.6, 1, 1.2); c.fill();
      c.strokeStyle = '#3d2520'; c.lineWidth = 1.35; c.beginPath();
      c.moveTo(19.4, -12); c.quadraticCurveTo(16.2, -13.3, 16.4, -15.2);
      c.moveTo(21.5, -14); c.quadraticCurveTo(19.3, -16, 19.8, -17.1);
      c.moveTo(24.4, -14.6); c.lineTo(24.5, -17.2); c.stroke();
    }
    c.lineCap = 'butt'; return true;
  }
  function lexiMuzzle(c, skin, o) {
    if (!isLexi(skin)) return false;
    c.fillStyle = 'rgba(229,133,154,.48)'; ell(c, 19.5, 4.7, 5.2, 3.2); c.fill(); ell(c, 32, 5, 3.1, 2.1); c.fill();
    ell(c, 35.4, 1.7, 3.6, 2.5, -.1); softly(c, skin.nose || '#ed9daf', '#ba7584', .75);
    c.fillStyle = '#fff1f2'; ell(c, 36, .8, 1.3, .7); c.fill();
    c.lineCap = 'round'; c.strokeStyle = '#9a6b65'; c.lineWidth = 1.25;
    c.beginPath(); c.moveTo(34.8, 4.3); c.quadraticCurveTo(33, 8.7 + (o.chew || 0), 29.5, 6.6); c.stroke();
    c.strokeStyle = '#be9a88'; c.lineWidth = .9; c.beginPath();
    c.moveTo(35, 2.7); c.lineTo(44, .3); c.moveTo(35, 4.1); c.lineTo(44, 6); c.stroke(); c.lineCap = 'butt';
    return true;
  }
  function lexiBow(c, o) {
    const pose = o.lexi, bounce = pose?.moving ? Math.sin(pose.time * 11) * 1.8 : 0;
    c.save(); c.translate(12, -24 + bounce); c.rotate((pose?.moving ? Math.sin(pose.time * 10) * .13 : 0) - .12);
    c.beginPath(); c.moveTo(-1, 1); c.quadraticCurveTo(-8, 7, -13, 10); c.lineTo(-13, 4); c.lineTo(-17, 2); c.quadraticCurveTo(-7, 2, -3, -2); c.closePath(); softly(c, '#e6adca', '#b87594', 1.3);
    c.beginPath(); c.moveTo(1, 0); c.quadraticCurveTo(9, 8, 10, 13); c.lineTo(13, 8); c.lineTo(17, 8); c.quadraticCurveTo(9, 2, 4, -3); c.closePath(); softly(c, '#edb9d1', '#b87594', 1.3);
    c.beginPath(); c.moveTo(-2, 0); c.bezierCurveTo(-9, -10, -19, -9, -18, -1); c.bezierCurveTo(-19, 7, -11, 8, -2, 2); c.closePath(); softly(c, '#ffddeb', '#c3819b', 1.4);
    c.beginPath(); c.moveTo(2, 0); c.bezierCurveTo(10, -10, 19, -8, 18, 0); c.bezierCurveTo(18, 7, 11, 8, 2, 2); c.closePath(); softly(c, '#ffddeb', '#c3819b', 1.4);
    c.strokeStyle = '#fff5fa'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-14, -4); c.quadraticCurveTo(-9, -5, -4, 0); c.moveTo(14, -4); c.quadraticCurveTo(9, -5, 4, 0); c.stroke();
    ell(c, 0, .4, 4.2, 4); softly(c, '#f4afd0', '#bf7b9a', 1.2); c.restore();
  }
  function lexiCross(c) {
    c.strokeStyle = '#bd8a35'; c.lineWidth = 1.65; c.beginPath(); c.moveTo(9, -16); c.quadraticCurveTo(19, -4, 14, 13); c.stroke();
    c.strokeStyle = '#f7d77e'; c.lineWidth = 1; c.stroke();
    c.lineCap = 'round'; c.strokeStyle = '#a57526'; c.lineWidth = 3.1; c.beginPath(); c.moveTo(14, 9); c.lineTo(14, 19); c.moveTo(10.7, 13); c.lineTo(17.3, 13); c.stroke();
    c.strokeStyle = '#f4ce6b'; c.lineWidth = 1.8; c.stroke(); c.lineCap = 'butt';
  }
  function lexiBag(c) {
    c.beginPath(); c.roundRect(-32, 6, 21, 15, 5); softly(c, '#f6ebdc', '#b58b78', 1.5);
    c.beginPath(); c.roundRect(-30, 8, 17, 7, 3); softly(c, '#fff9ef', '#dbb9a4', .8);
    for (let i = 0; i <= 7; i++) {
      const a = Math.PI + i / 7 * Math.PI, x = -21.5 + Math.cos(a) * 10.5, y = 8 + Math.sin(a) * 10;
      ell(c, x, y, 1.9, 1.9); softly(c, '#fffdf5', '#cba997', .6);
    }
    ell(c, -21.5, 14.5, 1.7, 1.7); softly(c, '#e6bd5d', '#a87e32', .7);
  }
  function lexiBracelets(c) {
    c.strokeStyle = '#b38a40'; c.lineWidth = 1.8; c.beginPath(); c.arc(16.2, 18.6, 4.4, -.3, Math.PI + .2); c.stroke();
    c.strokeStyle = '#f6d682'; c.lineWidth = 1.1; c.beginPath(); c.arc(19, 18.2, 4, -.2, Math.PI + .15); c.stroke();
  }
  function lexiHeart(c, x, y, size) {
    c.save(); c.translate(x, y); c.scale(size, size); c.beginPath(); c.moveTo(0, 2);
    c.bezierCurveTo(-7, -2, -6, -8, -2, -7); c.quadraticCurveTo(0, -7, 0, -5);
    c.quadraticCurveTo(0, -7, 3, -7); c.bezierCurveTo(7, -8, 7, -2, 0, 2); c.closePath(); softly(c, '#f5a1bd', '#c8708e', .8); c.restore();
  }
  function lexiPlanner(c, x = 28, y = 13) {
    c.save(); c.translate(x, y); c.rotate(-.12); c.beginPath(); c.roundRect(0, 0, 18, 12, 2.2); softly(c, '#fff4e7', '#b78980', 1.1);
    c.fillStyle = '#f2a9c4'; c.fillRect(0, 0, 5, 12); c.strokeStyle = '#dca6b5'; c.lineWidth = .65;
    for (let i = 3; i < 11; i += 3) { c.beginPath(); c.moveTo(7, i); c.lineTo(15, i); c.stroke(); }
    c.restore();
  }
  function lexiProps(c, o) {
    const pose = o.lexi || {}, kind = pose.kind;
    if (kind === 'blanket' || o.sleep) {
      c.beginPath(); c.moveTo(-39, 5); c.quadraticCurveTo(-16, -6, 11, 3); c.quadraticCurveTo(24, 13, 12, 25); c.quadraticCurveTo(-20, 31, -42, 25); c.closePath();
      softly(c, '#f7c7dc', '#c1849f', 1.5); c.save(); c.clip(); c.strokeStyle = '#fff0f7'; c.lineWidth = 1.2;
      for (let k = -50; k < 30; k += 10) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + 12, 30); c.stroke(); c.beginPath(); c.moveTo(k, 30); c.lineTo(k + 14, 0); c.stroke(); }
      c.restore();
      if (o.sleep) {
        // Her closed laptop and open notes remain next to a real rest pose.
        c.save(); c.translate(24, 15); c.rotate(.14); c.beginPath(); c.roundRect(0, 0, 19, 11, 2); softly(c, '#edbdcf', '#b47d94', 1.1);
        ell(c, 9, 5.5, 2.2, 1.6); c.fillStyle = '#fff1f6'; c.fill(); c.restore();
        lexiPlanner(c, 31, 19);
      } else if (pose.project) lexiPlanner(c, 28, 14);
    } else if (kind === 'typing') {
      c.save(); c.translate(24, 9); c.beginPath(); c.roundRect(5, -14, 21, 14, 2); softly(c, '#efb0c8', '#9b7085', 1.4);
      c.fillStyle = '#fff7fb'; c.fillRect(8, -11, 15, 8); c.strokeStyle = '#e0a2bb'; c.lineWidth = .8;
      for (let i = -9; i < -3; i += 2.2) { c.beginPath(); c.moveTo(10, i); c.lineTo(21, i); c.stroke(); }
      c.beginPath(); c.moveTo(5, 0); c.lineTo(26, 0); c.lineTo(30, 7); c.lineTo(1, 7); c.closePath(); softly(c, '#f8d5df', '#a8798e', 1.4);
      c.strokeStyle = '#ca8da4'; c.lineWidth = .8; for (let x = 7; x < 26; x += 3.6) { c.beginPath(); c.moveTo(x, 2); c.lineTo(x + .9, 4.5); c.stroke(); }
      const tap = pose.motion ? Math.sin(pose.time * 15) * 2 : 0;
      ell(c, 2, 3 + tap, 3, 2); softly(c, '#f0b3a6', '#b78273', .8); ell(c, 13, 3 - tap, 3, 2); softly(c, '#f0b3a6', '#b78273', .8); c.restore();
    } else if (kind === 'phone') {
      c.save(); c.translate(33, 10); c.rotate(.2); c.beginPath(); c.roundRect(0, -13, 9, 16, 2.2); softly(c, '#e99fbd', '#a46a85', 1.2); c.fillStyle = '#fff2f7'; c.fillRect(1.7, -10.7, 5.6, 9); ell(c, 4.5, 1.4, 1, .7); c.fill(); c.restore();
    } else if (kind === 'water') {
      c.save(); c.translate(35, 12); c.beginPath(); c.roundRect(-2, -12, 10, 17, 4); softly(c, '#ffdce8', '#b7758b', 1); c.fillStyle = '#a5be82'; c.fillRect(0, -14, 6, 3);
      c.fillStyle = '#f18da7'; ell(c, 3, -2, 2.8, 3); c.fill(); c.fillStyle = '#fff7e9'; for (const [x, y] of [[2, -3], [4, -2], [3, 0]]) { ell(c, x, y, .38, .55); c.fill(); } c.restore();
    } else if (kind === 'coffee') {
      c.save(); c.translate(34, 12); c.beginPath(); c.moveTo(-3, -11); c.lineTo(10, -11); c.lineTo(8, 6); c.lineTo(-1, 6); c.closePath(); softly(c, '#c5a080', '#966d58', 1.1); c.fillStyle = '#f4dbc4'; c.fillRect(-1, -10, 9, 5); c.fillStyle = '#fff9f3'; c.fillRect(-4, -13, 15, 3); c.strokeStyle = '#d88fae'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(6, -12); c.lineTo(9, -18); c.stroke(); c.restore();
    } else if (kind === 'planning') lexiPlanner(c);
    else if (kind === 'painting') {
      const sweep = pose.motion ? Math.sin(pose.time * 8) * .3 : 0;
      c.save(); c.translate(32, 8); c.rotate(-.65 + sweep); c.strokeStyle = '#a77b53'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, 4); c.lineTo(0, -15); c.stroke();
      c.strokeStyle = '#d7b37a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -14); c.lineTo(0, -17); c.stroke(); ell(c, 0, -19.3, 1.9, 3.2); softly(c, '#de8dac', '#9e657d', .6); c.restore();
      ell(c, 32, 15, 8, 5, -.22); softly(c, '#fdf0dc', '#b38a62', 1);
      for (const [x, y, color] of [[27, 13, '#e99fbd'], [32, 12, '#a2c7b0'], [36, 15, '#c2b0e0']]) { ell(c, x, y, 1.7, 1.7); c.fillStyle = color; c.fill(); }
    } else if (kind === 'kiss') {
      const p = pose.motion ? pose.progress : .3; lexiHeart(c, 26, -22 - p * 17, 1 - p * .25); lexiHeart(c, 33, -17 - p * 10, .65);
    } else if (kind === 'delivery') {
      c.beginPath(); c.roundRect(29, 10, 14, 13, 2); softly(c, '#f9d1df', '#b87c91', 1.2); c.fillStyle = '#f6f0e4'; c.fillRect(34.5, 10, 3, 13); c.fillRect(29, 15, 14, 3);
      lexiHeart(c, 32, -18, .7);
    }
    if (kind === 'popcorn' || kind === 'delivery') {
      const t = pose.motion ? pose.progress * 8 : 0;
      c.fillStyle = '#e4b54c';
      for (const [x, y] of [[-37, -27], [36, -24], [41, -12]]) { const yy = y - Math.sin(t) * 3; c.beginPath(); c.moveTo(x, yy - 3); c.lineTo(x + 1.1, yy - 1.1); c.lineTo(x + 3, yy); c.lineTo(x + 1.1, yy + 1.1); c.lineTo(x, yy + 3); c.lineTo(x - 1.1, yy + 1.1); c.lineTo(x - 3, yy); c.lineTo(x - 1.1, yy - 1.1); c.closePath(); c.fill(); }
    }
  }


  function begin(c, skin) {
    if (!skin.look) return;
    const s = SCALE[skin.look.body] || SCALE.classic;
    c.save(); c.scale(s[0] * (isLexi(skin) ? .93 : 1), s[1] * (isLexi(skin) ? .95 : 1));
  }
  function end(c, skin) { if (skin.look) c.restore(); }

  // Fur silhouettes that sit behind the body.
  function back(c, skin) {
    const L = skin.look; if (!L) return;
    if (isLexi(skin) && L.coat === 'long') { lexiHair(c, skin); return; }
    const ring = (points, bump) => {
      c.beginPath();
      for (let i = 0; i <= points; i++) {
        const a = i / points * TAU, k = Math.cos(a) > .7 ? 1 : bump(i); // the face stays smooth
        const x = Math.cos(a) * 36 * k, y = Math.sin(a) * 22 * k;
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.closePath(); outline(c, skin.base);
    };
    if (L.coat === 'rosettes') ring(22, i => i % 2 ? 1.02 : 1.17);
    else if (L.coat === 'plush') ring(64, i => i % 2 ? 1.03 : 1.1);
    else if (L.coat === 'wavy') {
      c.beginPath();
      for (let i = 0; i < 26; i++) {
        const a0 = i / 26 * TAU, a1 = (i + 1) / 26 * TAU, am = (a0 + a1) / 2;
        if (!i) c.moveTo(Math.cos(a0) * 36, Math.sin(a0) * 22);
        const k = Math.cos(am) > .7 ? 1.01 : 1.15;
        c.quadraticCurveTo(Math.cos(am) * 36 * k, Math.sin(am) * 22 * k, Math.cos(a1) * 36, Math.sin(a1) * 22);
      }
      c.closePath(); outline(c, skin.base);
    } else if (L.coat === 'curls') {
      for (let i = 0; i < 17; i++) {
        const a = i / 17 * TAU; if (Math.cos(a) > .82) continue; // keep the face clear
        ell(c, Math.cos(a) * 35, Math.sin(a) * 21, 7.5, 7); outline(c, skin.base, 2);
      }
    } else if (L.coat === 'long') {
      // a curtain of hair over the back and down past the feet
      c.beginPath(); c.moveTo(14, -23);
      c.bezierCurveTo(-18, -32, -50, -20, -47, 6);
      c.bezierCurveTo(-46, 16, -44, 24, -40, 27);
      for (let x = -40; x < 20; x += 8) c.quadraticCurveTo(x + 4, 22, x + 8, 27);
      c.bezierCurveTo(24, 22, 22, 12, 18, 6);
      c.closePath(); outline(c, skin.base);
    }
  }

  // Patterns painted on the body. Called inside the body clip, right after the base colour.
  function coat(c, skin) {
    const L = skin.look; if (!L) return;
    if (L.pattern === 'spotted') {
      c.fillStyle = L.c2; for (const [x, y, rx, ry, r] of [[-20, -9, 11, 9, .3], [-3, 11, 10, 7, -.2], [-31, 9, 8, 8, 0], [5, -13, 8, 6, .4]]) { ell(c, x, y, rx, ry, r); c.fill(); }
      c.fillStyle = L.c3; ell(c, -10, -1, 5, 4, .5); c.fill();
    } else if (L.pattern === 'dalmatian') {
      c.fillStyle = L.c2; for (const [x, y, r] of DOTS) { ell(c, x, y, 1.8 + r * 1.9, 1.6 + r * 1.5, r * 3); c.fill(); }
    } else if (L.pattern === 'agouti') {
      c.fillStyle = fade(L.c3, .45); ell(c, -4, 17, 34, 9); c.fill();
      c.strokeStyle = fade(L.c2, .6); c.lineWidth = 1.1; c.beginPath();
      for (const [x, y, r] of TICKS) { c.moveTo(x, y); c.lineTo(x - 2.4, y + 1.2 + r); }
      c.stroke();
    } else if (L.pattern === 'brindle') {
      c.strokeStyle = fade(L.c2, .8); c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath();
      STRIPES.forEach(([, y, r], i) => { const x = -32 + i * 5.2; c.moveTo(x + r * 3, -17 + r * 6); c.quadraticCurveTo(x - 4, y * .3, x - 1 + r * 2, 15 - r * 7); });
      c.stroke(); c.lineCap = 'butt';
    }
    if (L.coat === 'hairless') {
      c.strokeStyle = 'rgba(120,70,60,.28)'; c.lineWidth = 1.2; c.beginPath();
      for (const x of [9, 4, -22]) { c.moveTo(x, -15); c.quadraticCurveTo(x + 4, 0, x, 15); }
      c.stroke();
    }
  }

  // Outfits. Called inside the body clip after the markings, so clothes follow the body's shape.
  function clothes(c, skin) {
    const L = skin.look, item = L && L.wear.body; if (!item) return;
    const tint = L.tint || '#f4a7c0', torso = () => c.fillRect(-40, -30, 51, 60);
    if (isLexi(skin) && item === 'lexi_gingham_dress') { lexiDress(c); return; }
    if (item === 'sweater') {
      c.fillStyle = tint; torso();
      c.fillStyle = shade(tint, .82); c.fillRect(7, -30, 4, 60); c.fillRect(-40, -3, 47, 5);
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.beginPath();
      for (let x = -36; x < 7; x += 4) { c.moveTo(x, 14); c.lineTo(x, 24); }
      c.stroke();
    } else if (item === 'dress') {
      c.fillStyle = tint; torso();
      c.fillStyle = 'rgba(255,255,255,.75)'; for (const [x, y] of DOTS.slice(0, 14)) { ell(c, x * .92 - 3, y, 1.5, 1.5); c.fill(); }
      c.fillStyle = WHITE; for (let y = -22; y <= 22; y += 6.5) { ell(c, 10.5, y, 3.2, 3.6); c.fill(); }
    } else if (item === 'jacket') {
      c.fillStyle = '#5b7ba6'; torso();
      c.fillStyle = skin.base; c.beginPath(); c.moveTo(11, -24); c.lineTo(0, 6); c.lineTo(11, 24); c.closePath(); c.fill();
      c.strokeStyle = '#3f5a80'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(11, -24); c.lineTo(0, 6); c.lineTo(11, 24); c.moveTo(-16, -22); c.lineTo(-16, 22); c.stroke();
      c.fillStyle = '#e9b93b'; for (const y of [-6, 6]) { ell(c, -3, y, 1.5, 1.5); c.fill(); }
    } else if (item === 'business_suit') {
      c.fillStyle = '#2b3552'; torso();
      c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 1; c.beginPath();
      for (let x = -36; x < 10; x += 6) { c.moveTo(x, -24); c.lineTo(x, 24); }
      c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(5, -18); c.lineTo(11, 10); c.lineTo(11, -18); c.closePath(); c.fill();
      c.fillStyle = tint; c.beginPath(); c.moveTo(7.5, -16); c.lineTo(10.5, -16); c.lineTo(11, 2); c.lineTo(9, 6); c.lineTo(7, 2); c.closePath(); c.fill();
    } else if (item === 'pajamas') {
      c.fillStyle = WHITE; torso();
      c.fillStyle = fade(tint, .85); for (let x = -38; x < 9; x += 9) c.fillRect(x, -30, 4.5, 60);
      c.fillStyle = shade(tint, .8); c.fillRect(8, -30, 3, 60);
    }
  }

  // Ears other than the standard petal ear. Returns true when it drew the ear.
  function ear(c, skin) {
    const L = skin.look; if (!L || L.ear === 'petal') return false;
    c.fillStyle = skin.ear;
    if (L.ear === 'round') ell(c, 16.5, -19, 7.5, 7, -.3); else ell(c, 14.5, -13.5, 5, 9, .55);
    c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    return true;
  }

  // Coats with their own fur outline do not get the plain body outline.
  const furry = skin => !!skin.look && ['rosettes', 'plush', 'wavy', 'curls', 'long'].includes(skin.look.coat);

  // Everything that sits on top: coat details, crest, fringe, tufts and accessories.
  function front(c, skin, o) {
    const L = skin.look; if (!L) return;
    const line = skin.dark ? 'rgba(255,255,255,.4)' : 'rgba(59,42,26,.4)', tint = L.tint || '#f4a7c0', wear = L.wear;
    c.lineCap = 'round';
    if (!isLexi(skin) && (L.coat === 'long' || L.coat === 'curls')) { c.beginPath(); c.ellipse(0, 0, 36, 22, 0, -.98, .98); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); }
    if (!isLexi(skin) && (!wear.body || L.coat === 'long')) {
      c.strokeStyle = line; c.lineWidth = 1.3; c.beginPath();
      if (L.coat === 'rosettes') for (const [x, y] of [[-20, -6], [-4, 6], [-27, 9]]) { c.moveTo(x + 4, y); c.arc(x, y, 4, 0, 4.4); c.moveTo(x + 1.6, y); c.arc(x, y, 1.6, 0, 3.6); }
      if (L.coat === 'wavy') for (const [x, y] of [[-24, -8], [-10, -10], [-18, 4], [-3, 4], [-28, 10]]) { c.moveTo(x, y); c.bezierCurveTo(x + 2, y - 3, x + 4, y + 3, x + 7, y); }
      if (L.coat === 'curls') for (const [x, y] of [[-24, -7], [-11, -9], [-18, 5], [-5, 6], [-30, 6], [0, -6]]) { c.moveTo(x + 3, y); c.arc(x, y, 3, 0, 5); }
      if (L.coat === 'long') for (const x of [-34, -24, -14, -4, 6]) { c.moveTo(x + 10, -18); c.bezierCurveTo(x + 2, -8, x - 2, 8, x, 24); }
      c.stroke();
    }
    if (L.coat === 'wavy') { c.strokeStyle = skin.dark ? '#cfc6c8' : INK; c.lineWidth = 1; c.beginPath(); for (const y of [-3, 4]) { c.moveTo(45, y); c.arc(46.5, y - 1.5, 1.6, 1.6, 6); } c.stroke(); }
    if (L.coat === 'hairless') { c.fillStyle = shade(skin.base, .8); for (const [x, y] of [[31, -3], [33, -5], [29, -1], [34, -2]]) { ell(c, x, y, .9, .9); c.fill(); } }
    if (L.swept) { c.strokeStyle = line; c.lineWidth = 1.3; c.beginPath(); for (const y of [-19, -15, -11]) { c.moveTo(22, y); c.quadraticCurveTo(6, y - 8, -8, y - 2); } c.stroke(); }
    if (L.fringe) {
      c.beginPath(); c.moveTo(9, -22); c.quadraticCurveTo(20, -27, 31, -17);
      c.quadraticCurveTo(27, -14, 24, -15.5); c.quadraticCurveTo(21, -12.5, 18, -15); c.quadraticCurveTo(14, -13, 9, -22);
      c.closePath(); outline(c, skin.head || skin.base, 1.8);
    }
    if (L.crest) {
      ell(c, 20, -17, 6.5, 4.6, -.25); outline(c, L.c2, 1.6);
      c.strokeStyle = 'rgba(59,42,26,.45)'; c.lineWidth = 1; c.beginPath(); c.arc(20, -17, 2.2, 0, 4.6); c.stroke();
    }
    if (L.tuft && L.tuft !== 'none' && !wear.head) {
      c.beginPath();
      if (L.tuft === 'tuft') { c.moveTo(13, -21); c.quadraticCurveTo(15, -30, 19, -22); c.quadraticCurveTo(22, -29, 24, -20); }
      else if (L.tuft === 'swoop') { c.moveTo(11, -20); c.quadraticCurveTo(18, -31, 29, -21); c.quadraticCurveTo(21, -24, 17, -19); }
      else { c.moveTo(11, -20); c.lineTo(13, -28); c.lineTo(16, -22); c.lineTo(19, -30); c.lineTo(21, -22); c.lineTo(25, -27); c.lineTo(25, -19); }
      c.closePath(); outline(c, skin.head || skin.base, 1.8);
    }
    if (isLexi(skin) && L.coat === 'long') {
      c.beginPath(); c.ellipse(0, 0, 36, 22, 0, -.98, .98); c.lineWidth = 1.8; c.strokeStyle = '#a87d5a'; c.stroke();
      // A creamy swept fringe and loose curls stay visible over the outfit.
      c.beginPath(); c.moveTo(-32, -14); c.bezierCurveTo(-18, -29, 5, -25, 17, -20); c.quadraticCurveTo(22, -18, 16, -14); c.bezierCurveTo(5, -22, -14, -14, -21, -4); c.quadraticCurveTo(-27, -7, -32, -14); c.closePath();
      softly(c, skin.base, '#b88f64', 1.3);
      c.strokeStyle = '#fff3db'; c.lineWidth = 1.45; c.beginPath();
      c.moveTo(-29, -13); c.bezierCurveTo(-15, -23, 1, -23, 13, -19); c.moveTo(-27, -10); c.bezierCurveTo(-14, -17, -7, -21, 4, -19); c.stroke();
    }
    // back
    if (isLexi(skin) && wear.back === 'lexi_pearl_handbag') lexiBag(c);
    else if (wear.back === 'backpack') {
      c.beginPath(); c.roundRect(-20, -31, 21, 15, 5); outline(c, tint, 1.8);
      c.beginPath(); c.roundRect(-16, -25, 13, 6, 2); outline(c, shade(tint, .85), 1.2);
      c.strokeStyle = shade(tint, .7); c.lineWidth = 2.4; c.beginPath(); c.moveTo(-2, -18); c.quadraticCurveTo(4, 0, -1, 18); c.stroke();
    }
    // neck
    if (isLexi(skin) && wear.neck === 'lexi_gold_cross') lexiCross(c);
    else if (wear.neck === 'scarf') {
      c.strokeStyle = INK; c.lineWidth = 8.4; c.beginPath(); c.moveTo(9, -19); c.quadraticCurveTo(16, 0, 9, 19); c.stroke();
      c.strokeStyle = tint; c.lineWidth = 6; c.stroke();
      c.beginPath(); c.moveTo(9, 13); c.lineTo(3, 27); c.lineTo(10, 28); c.lineTo(13, 16); c.closePath(); outline(c, tint, 1.4);
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(4.5, 24); c.lineTo(10.5, 25); c.stroke();
    } else if (wear.neck === 'necklace') {
      c.fillStyle = '#e9b93b'; c.strokeStyle = INK; c.lineWidth = .8;
      for (let t = 0; t <= 1.001; t += .125) { const y = -17 + t * 34, x = 9 + Math.sin(t * Math.PI) * 5; ell(c, x, y, 1.5, 1.5); c.fill(); c.stroke(); }
      ell(c, 15, 4, 2.6, 2.6); outline(c, tint, 1);
    } else if (wear.neck === 'bow_tie') {
      c.beginPath(); c.moveTo(13, 11); c.lineTo(6, 6); c.lineTo(6, 16); c.closePath(); outline(c, tint, 1.4);
      c.beginPath(); c.moveTo(13, 11); c.lineTo(20, 6); c.lineTo(20, 16); c.closePath(); outline(c, tint, 1.4);
      ell(c, 13, 11, 2, 2); outline(c, shade(tint, .8), 1);
    }
    // face
    if (wear.face === 'sunglasses' && !o.sad) {
      c.beginPath(); c.roundRect(19, -11.5, 12, 8.5, 3.5); outline(c, '#2a2330', 1.4);
      c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(19, -8); c.lineTo(12, -10); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(22, -9.5); c.lineTo(25, -9.5); c.stroke();
    }
    // head (bow and beret are drawn by drawPig itself)
    if (isLexi(skin) && wear.head === 'lexi_satin_bow') lexiBow(c, o);
    else if (wear.head === 'sun_hat') {
      ell(c, 17, -20.5, 17, 4.6, -.14); outline(c, '#f1dba3', 1.6);
      c.beginPath(); c.moveTo(7, -20.5); c.quadraticCurveTo(9, -34, 18, -33); c.quadraticCurveTo(27, -33, 27, -23.5); c.closePath(); outline(c, '#f1dba3', 1.6);
      c.strokeStyle = tint; c.lineWidth = 3; c.beginPath(); c.moveTo(8, -22.5); c.quadraticCurveTo(17, -25, 27, -24.5); c.stroke();
    } else if (wear.head === 'crown') {
      c.beginPath(); c.moveTo(9, -19.5); c.lineTo(8, -31); c.lineTo(12.5, -25); c.lineTo(16.5, -33); c.lineTo(20.5, -25.5); c.lineTo(25, -32); c.lineTo(25.5, -21); c.closePath(); outline(c, '#f2c744', 1.6);
      c.fillStyle = tint; ell(c, 16.8, -23.5, 1.8, 1.8); c.fill();
    } else if (wear.head === 'flower_crown') {
      const petals = [tint, '#fff3b0', '#f7b2c4', '#bfe3c0', '#d9c2f0'];
      c.strokeStyle = '#5f8f2e'; c.lineWidth = 2; c.beginPath(); c.moveTo(7, -18.5); c.quadraticCurveTo(17, -27, 29, -19); c.stroke();
      [[8, -19.5], [13, -23], [18.5, -24.3], [24, -22.5], [28.5, -19.5]].forEach(([x, y], i) => {
        c.fillStyle = petals[i]; for (let k = 0; k < 5; k++) { ell(c, x + Math.cos(k * 1.257) * 2.1, y + Math.sin(k * 1.257) * 2.1, 1.7, 1.7); c.fill(); }
        c.fillStyle = '#f2c744'; ell(c, x, y, 1.2, 1.2); c.fill();
      });
    } else if (wear.head === 'party_hat') {
      c.beginPath(); c.moveTo(9.5, -20); c.lineTo(15.5, -39); c.lineTo(24.5, -22); c.closePath(); outline(c, tint, 1.6);
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(12, -27); c.lineTo(21, -27.5); c.moveTo(13.6, -33); c.lineTo(18.4, -33.3); c.stroke();
      ell(c, 15.5, -40, 2.6, 2.6); outline(c, '#fff3b0', 1.2);
    }
    if (isLexi(skin)) { lexiBracelets(c); lexiProps(c, o); }
    c.lineCap = 'butt';
  }

  const api = { begin, end, back, coat, clothes, ear, front, furry, isLexi, lexiEyes, lexiMuzzle, lexiPose, triggerLexi };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PigLooks = api;
})(typeof window !== 'undefined' ? window : globalThis);
