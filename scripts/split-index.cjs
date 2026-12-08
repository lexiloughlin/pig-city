#!/usr/bin/env node
// Moves the inline stylesheet and the inline game script out of index.html into
// assets/css/game.css and assets/js/game-core.js, byte for byte, so index.html holds markup only.
//
//   node scripts/split-index.cjs            split index.html in place (safe to re-run: no-op once split)
//   node scripts/split-index.cjs --check    exit 1 if index.html still carries inline game code
//
// The move is mechanical. A branch that still edits the old single-file page is brought over with
// scripts/port-index-patch.cjs. Tests read the game through scripts/lib/game-source.cjs, which
// works for both layouts.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { splitHtml, ROOT, CSS, JS } = require('./lib/game-source.cjs');

const page = path.join(ROOT, 'index.html');
const { html, css, js } = splitHtml(fs.readFileSync(page, 'utf8'));
const inlineLeft = [css !== null && 'stylesheet', js !== null && 'game script'].filter(Boolean);

if (process.argv.includes('--check')) {
  if (inlineLeft.length) { console.error(`index.html still has an inline ${inlineLeft.join(' and ')}. Run: node scripts/split-index.cjs`); process.exit(1); }
  console.log(`index.html is split: styles in ${CSS}, game code in ${JS}`);
  process.exit(0);
}
if (!inlineLeft.length) { console.log('Nothing to do: index.html is already split.'); process.exit(0); }
for (const [file, text, label] of [[CSS, css, 'stylesheet'], [JS, js, 'game script']]) {
  if (text !== null && fs.existsSync(path.join(ROOT, file))) {
    console.error(`${file} already exists and index.html has an inline ${label} too.\nBring the inline edits over with scripts/port-index-patch.cjs instead of overwriting.`);
    process.exit(1);
  }
}
for (const [file, text, label] of [[CSS, css, 'CSS'], [JS, js, 'game code']]) {
  if (text === null) continue;
  fs.mkdirSync(path.join(ROOT, path.dirname(file)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, file), text);
  console.log(`Moved ${text.split('\n').length - 1} lines of ${label} to ${file}`);
}
fs.writeFileSync(page, html);
