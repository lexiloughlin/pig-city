/* Pig City Christmas edition: Christmas Eve and Christmas Day 2026 (the player's local time), then it switches itself off.
   Drawing only. Nothing here is saved, sent to the database or added to a town, so no migration is needed.
   Preview any day with ?xmas=1, or turn it off with ?xmas=0. */
(() => {
  const START = new Date(2026, 11, 24).getTime(), END = new Date(2026, 11, 26).getTime();
  const force = new URLSearchParams(location.search).get('xmas');
  const on = () => force === '1' || (force !== '0' && Date.now() >= START && Date.now() < END);
  const INK = '#3b2a1a', BULBS = ['#e63946', '#ffd166', '#2a9d55', '#4cc9f0', '#f48fb1'];
  const TREES = { tree: 1, citytree: 1, blossom: 1 };
  const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  const tick = () => Math.floor(performance.now() / 500);

  // Santa hat, in drawPig units (body 36 x 22, facing right)
  function hat(c) {
    if (!on()) return;
    c.save(); c.translate(17, -19); c.rotate(-.12); c.lineWidth = 2; c.strokeStyle = INK; c.lineJoin = 'round';
    c.fillStyle = '#d62839'; c.beginPath(); c.moveTo(-12, 0); c.quadraticCurveTo(-6, -20, 6, -17); c.quadraticCurveTo(-1, -12, 12, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 14, 4.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    dot(c, 7, -17, 4.5, '#fff'); c.stroke(); c.restore();
  }

  // Christmas tree standing at (x, y)
  function tree(c, x, y, s = 1) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = 1.2; c.strokeStyle = '#1d4d2b';
    c.fillStyle = '#7b4a2a'; c.fillRect(-3, -7, 6, 8);
    for (const [base, w, top] of [[-5, 17, -26], [-17, 13, -36], [-28, 9, -44]]) {
      c.fillStyle = '#2f7d46'; c.beginPath(); c.moveTo(-w, base); c.lineTo(0, top); c.lineTo(w, base); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(-w * .8, base - 2); c.quadraticCurveTo(0, base + 3, w * .8, base - 2); c.stroke(); c.strokeStyle = '#1d4d2b';
    }
    [[-10, -9], [6, -11], [11, -7], [-5, -20], [5, -23], [-2, -32], [2, -13]].forEach(([bx, by], i) => dot(c, bx, by, 2, BULBS[(i + tick()) % BULBS.length]));
    c.fillStyle = '#ffd166'; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.5 : 6; c.lineTo(Math.cos(a) * r, -46 + Math.sin(a) * r); }
    c.closePath(); c.fill(); c.restore();
  }

  // String lights and a wreath on the two front walls of an n x n building whose top tile corner is o
  function lights(c, o, n, height) {
    const HW = 32, HH = 16, h = Math.max(14, Math.min(height * .55, 90));
    const left = [o.x - n * HW, o.y + n * HH - h], mid = [o.x, o.y + 2 * n * HH - h], right = [o.x + n * HW, o.y + n * HH - h];
    let i = tick();
    for (const [a, b] of [[left, mid], [mid, right]]) {
      const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2 + 8;
      c.strokeStyle = '#1d4d2b'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(cx, cy, ...b); c.stroke();
      const count = 3 + n * 3;
      for (let k = 0; k <= count; k++) {
        const t = k / count, u = 1 - t;
        dot(c, u * u * a[0] + 2 * u * t * cx + t * t * b[0], u * u * a[1] + 2 * u * t * cy + t * t * b[1] + 2, 2.2, BULBS[i++ % BULBS.length]);
      }
    }
    const wx = o.x - n * HW / 2, wy = o.y + 1.5 * n * HH - h * .5;
    c.strokeStyle = '#2f7d46'; c.lineWidth = 3.5; c.beginPath(); c.arc(wx, wy, 5.5, 0, Math.PI * 2); c.stroke(); dot(c, wx, wy + 6, 2.4, '#d62839');
  }

  // Falling snow, a garland of lights along the top and the greeting, over whichever scene is showing
  function overlay(c, dpr, w, h) {
    if (!on()) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, t = still ? 0 : performance.now() / 1000;
    c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < 90; i++) dot(c, (i * 137.5 + Math.sin(t + i) * 12) % w, (i * 71 + t * (18 + i % 5 * 7)) % h, 1 + i % 3 * .7, 'rgba(255,255,255,.85)');
    c.strokeStyle = '#1d4d2b'; c.lineWidth = 2;
    for (let x = 0, i = tick(); x < w; x += 70) {
      c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 35, 26, x + 70, 0); c.stroke();
      dot(c, x + 22, 14, 4, BULBS[i++ % BULBS.length]); dot(c, x + 48, 14, 4, BULBS[i++ % BULBS.length]);
    }
    c.font = '20px Chewy, "Comic Sans MS", sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#fff';
    c.strokeText('🎄 Merry Christmas, Pig City! 🎄', w / 2, 42); c.fillStyle = '#b81d2e'; c.fillText('🎄 Merry Christmas, Pig City! 🎄', w / 2, 42);
    c.restore();
  }
  window.PigXmas = { on, hat, tree, lights, overlay, isTree: type => !!TREES[type] };
})();
