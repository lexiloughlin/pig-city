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

  function begin(c, skin) {
    if (!skin.look) return;
    const s = SCALE[skin.look.body] || SCALE.classic;
    c.save(); c.scale(s[0], s[1]);
  }
  function end(c, skin) { if (skin.look) c.restore(); }

  // Fur silhouettes that sit behind the body.
  function back(c, skin) {
    const L = skin.look; if (!L) return;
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
    if (L.coat === 'long' || L.coat === 'curls') { c.beginPath(); c.ellipse(0, 0, 36, 22, 0, -.98, .98); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); }
    if (!wear.body || L.coat === 'long') {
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
    // back
    if (wear.back === 'backpack') {
      c.beginPath(); c.roundRect(-20, -31, 21, 15, 5); outline(c, tint, 1.8);
      c.beginPath(); c.roundRect(-16, -25, 13, 6, 2); outline(c, shade(tint, .85), 1.2);
      c.strokeStyle = shade(tint, .7); c.lineWidth = 2.4; c.beginPath(); c.moveTo(-2, -18); c.quadraticCurveTo(4, 0, -1, 18); c.stroke();
    }
    // neck
    if (wear.neck === 'scarf') {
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
    if (wear.head === 'sun_hat') {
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
    c.lineCap = 'butt';
  }

  const api = { begin, end, back, coat, clothes, ear, front, furry };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PigLooks = api;
})(typeof window !== 'undefined' ? window : globalThis);
