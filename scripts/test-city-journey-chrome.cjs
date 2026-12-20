'use strict';
// City Journey in a real browser (headless Chrome through Playwright): the same page scripts as the Electron
// run in scripts/test-city-journey-browser.cjs. Playwright is not a dependency of this repo:
//   PIGCITY_PLAYWRIGHT=/path/to/node_modules/playwright [PIGCITY_CHROME=/usr/bin/google-chrome] node scripts/test-city-journey-chrome.cjs
// Without Playwright the check is skipped. Each case uses a fresh, throwaway browser profile.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { CASES } = require('./city-journey-page-scripts.cjs');

let chromium;
try { ({ chromium } = require(process.env.PIGCITY_PLAYWRIGHT || 'playwright')); }
catch (e) { console.log('city journey (Chrome): Playwright not installed; skipped'); process.exit(0); }

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const rel = path.posix.normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^\/+/, '') || 'index.html';
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(404); res.end(); return; }
  fs.readFile(file, (error, data) => { if (error) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(data); });
});

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/index.html?debug&paused`;
  const browser = await chromium.launch({ executablePath: process.env.PIGCITY_CHROME || undefined, args: ['--no-sandbox'] });
  try {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) for (const test of CASES) {
      const context = await browser.newContext({ viewport });
      await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort()); // no network: the game must not need it
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });
      await page.addInitScript(save => {
        if (sessionStorage.getItem('pigcity-test-seeded')) return;
        sessionStorage.setItem('pigcity-test-seeded', '1');
        for (const key of ['pigcity-seen', 'pigcity-seen2', 'pigcity-seen3']) localStorage.setItem(key, '1');
        if (save) localStorage.setItem('pigcity-v1', save);
      }, test.save);
      await page.goto(url); await page.waitForFunction(() => window.__pc && window.PigCityJourney && window.PigCityJourney.started);
      const label = `${test.name} @ ${viewport.width}px`;
      const result = await page.evaluate(test.script).catch(e => { throw Error(label + ': ' + e.message.split('\n')[0]); });
      assert.ok(result.ok, label);
      if (test.reload) {
        if (test.navigates) await page.waitForEvent('load'); // the case itself reloads the page (a new town)
        else { await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await page.reload(); }
        await page.waitForFunction(() => window.__pc && window.PigCityJourney && window.PigCityJourney.started);
        const again = await page.evaluate(test.reload).catch(e => { throw Error(label + ' (after reload): ' + e.message.split('\n')[0]); });
        assert.ok(again.ok, label + ' (after reload)');
      }
      assert.deepEqual(errors, [], label + ': page errors');
      await context.close();
    }
    console.log('city journey (Chrome): all checks passed');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
