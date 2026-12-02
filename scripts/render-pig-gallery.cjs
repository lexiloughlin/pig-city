// Writes an HTML page that draws sample Main Pigs with the game's own drawPig, for a visual check.
// Usage: node scripts/render-pig-gallery.cjs > /tmp/pig-gallery.html
const fs = require('fs'), path = require('path');
const rootDir = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const start = html.indexOf('  function drawPig(c, skin, o = {}) {'), end = html.indexOf('  function drawPoop', start);
if (start < 0 || end < 0) throw Error('drawPig not found');
const read = f => fs.readFileSync(path.join(rootDir, f), 'utf8');
process.stdout.write(`<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fdf3ea;font:13px sans-serif">
<canvas id="c" width="1500" height="1150"></canvas>
<script>${read('assets/js/pig-looks.js')}</script><script>${read('assets/js/main-pig.js')}</script>
<script>
const WHITE = '#fbf6ee', INK = '#3b2a1a';
function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
${html.slice(start, end)}
const c = document.getElementById('c').getContext('2d'), M = PigMainPig;
const cell = (i, cfg, label, o) => { const x = 110 + (i % 6) * 245, y = 90 + Math.floor(i / 6) * 180;
  c.save(); c.translate(x, y); c.scale(2.3, 2.3); drawPig(c, M.toSkin(cfg), o || {}); c.restore();
  c.fillStyle = '#3b2a1a'; c.textAlign = 'center'; c.font = '15px sans-serif'; c.fillText(label, x, y + 80); };
const base = extra => { const d = M.defaults(); d.name = 'x'; Object.assign(d.appearance, extra && extra.appearance); const e = Object.assign({}, extra); delete e.appearance; return Object.assign(d, e); };
let i = 0;
for (const b of M.BREEDS) cell(i++, base({ breed: b.code }), b.name);
i = 12;
for (const p of M.PATTERNS) cell(i++, base({ appearance: { coat_pattern: p.code, markings: [], primary_color: '#e6b866', secondary_color: '#3d271b', tertiary_color: '#fbf6ee' } }), p.name);
i = 24;
const outfits = [{ head: 'sun_hat', neck: 'scarf' }, { head: 'crown', neck: 'necklace', body: 'dress' }, { head: 'flower_crown', body: 'sweater' },
  { head: 'party_hat', neck: 'bow_tie', face: 'sunglasses' }, { body: 'business_suit', face: 'glasses' }, { body: 'pajamas', head: 'bow' },
  { body: 'jacket', back: 'backpack', head: 'beret' }];
outfits.forEach((equipment, k) => cell(i++, base({ equipment, breed: ['american', 'teddy', 'crested', 'rex', 'american', 'abyssinian', 'silkie'][k], favorite_color: M.WEAR_COLORS[k] }), Object.values(equipment).join(' + ')));
cell(i++, base({ breed: 'peruvian', appearance: { ear_shape: 'droopy', body_shape: 'chunky', primary_color: '#1e1b20', secondary_color: '#fbf6ee' } }), 'dark, droopy, chunky');
cell(i++, base({ appearance: { ear_shape: 'round', body_shape: 'slim', hair_tuft: 'spiky', eye_color: '#2f5d8a' } }), 'round ears, slim, spiky');
cell(i++, base({ appearance: { hair_tuft: 'swoop', body_shape: 'round', markings: ['cheek', 'eye_patch', 'chin'] } }), 'swoop, round, marks');
cell(i++, base({ breed: 'texel', equipment: { head: 'bow' } }), 'asleep', { sleep: true });
</script>`);
