#!/usr/bin/env node
// Brings a branch's edits to the old single-file index.html into the split layout
// (index.html + assets/css/game.css + assets/js/game-core.js) with a three-way merge.
//
//   node scripts/port-index-patch.cjs <branch-or-commit>
//
// Typical use while merging an older branch:
//   git merge <branch>                      # index.html conflicts
//   git checkout --ours index.html          # keep the split page
//   node scripts/port-index-patch.cjs <branch>
//   npm test && git add -A && git commit
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { splitHtml, ROOT, CSS, JS } = require('./lib/game-source.cjs');

const ref = process.argv[2];
if (!ref) { console.error('Usage: node scripts/port-index-patch.cjs <branch-or-commit>'); process.exit(2); }
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const show = (rev, file) => { try { return git('show', `${rev}:${file}`); } catch (e) { return null; } };
// The three parts of the page as a revision sees them, whichever layout it uses.
function parts(rev) {
  const split = splitHtml(show(rev, 'index.html') || '');
  return { 'index.html': split.html, [CSS]: split.css !== null ? split.css : show(rev, CSS) || '', [JS]: split.js !== null ? split.js : show(rev, JS) || '' };
}
const head = git('rev-parse', 'HEAD').trim(), other = git('rev-parse', ref).trim();
const base = parts(git('merge-base', head, other).trim()), theirs = parts(other);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pig-city-port-'));
let conflicts = 0;
for (const file of ['index.html', CSS, JS]) {
  if (base[file] === theirs[file]) { console.log(`${file}: no changes on ${ref}`); continue; }
  const b = path.join(tmp, 'base'), t = path.join(tmp, 'theirs'), mine = path.join(ROOT, file);
  fs.writeFileSync(b, base[file]); fs.writeFileSync(t, theirs[file]);
  const run = spawnSync('git', ['merge-file', '-L', 'current', '-L', 'base', '-L', ref, mine, b, t], { cwd: ROOT, encoding: 'utf8' });
  if (run.status === 0) console.log(`${file}: merged cleanly`);
  else if (run.status > 0) { conflicts += run.status; console.log(`${file}: ${run.status} conflict${run.status === 1 ? '' : 's'} to resolve by hand (look for <<<<<<<)`); }
  else { console.error(run.stderr); process.exit(1); }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(conflicts ? `\n${conflicts} conflict${conflicts === 1 ? '' : 's'} left to resolve by hand.` : '\nDone.');
process.exit(conflicts ? 1 : 0);
