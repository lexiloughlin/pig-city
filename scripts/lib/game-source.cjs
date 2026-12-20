// One place for tests and tools to read the game's source.
//
// The page's stylesheet lives in assets/css/game.css and its main script in assets/js/game-core.js
// (see scripts/split-index.cjs). readGameHtml() returns index.html with both put back inline, so a
// check written against the single-file page keeps working, and it also works on a branch whose
// index.html has not been split yet.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..', '..');
const CSS = 'assets/css/game.css', JS = 'assets/js/game-core.js';
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const exists = file => fs.existsSync(path.join(ROOT, file));

function readGameHtml() {
  let html = read('index.html');
  const escaped = file => file.replace(/[.]/g, '\\.');
  const link = new RegExp(`<link rel="stylesheet" href="${escaped(CSS)}(\\?[^"]*)?">`);
  if (link.test(html)) html = html.replace(link, () => '<style>\n' + read(CSS).replace(/url\((['"]?)\.\.\//g, 'url($1assets/') + '</style>');
  const tag = new RegExp(`<script src="${escaped(JS)}(\\?[^"]*)?"></script>`);
  if (tag.test(html)) html = html.replace(tag, () => '<script>\n' + read(JS) + '</script>');
  return html;
}
// The main game script on its own (the code inside the page's one inline <script>).
const readGameScript = () => exists(JS) ? read(JS) : (read('index.html').match(/<script>\n?(\(\(\) => \{[\s\S]*?)<\/script>/) || [, ''])[1];
const readGameCss = () => exists(CSS) ? read(CSS) : (read('index.html').match(/<style>\n?([\s\S]*?)<\/style>/) || [, ''])[1];


// Splits a single-file page into markup, stylesheet and game script. Returns null parts for anything
// that is not inline (so an already split page comes back unchanged).
function splitHtml(html) {
  const style = html.match(/<style>\n?([\s\S]*?)<\/style>/);
  const script = html.match(/<script>\n?(\(\(\) => \{\n[\s\S]*?\n\}\)\(\);\n)<\/script>/);
  let css = null, js = null;
  if (style) {
    css = style[1].replace(/url\((['"]?)assets\//g, 'url($1../'); // an external stylesheet resolves paths against itself
    html = html.replace(style[0], () => `<link rel="stylesheet" href="${CSS}">`);
  }
  if (script) { js = script[1]; html = html.replace(script[0], () => `<script src="${JS}"></script>`); }
  return { html, css, js };
}

module.exports = { readGameHtml, readGameScript, readGameCss, splitHtml, ROOT, CSS, JS };
