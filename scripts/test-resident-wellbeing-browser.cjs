'use strict';
// A private browser profile and loopback-only requests keep real towns/accounts untouched.
const {app, BrowserWindow, session} = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const root = path.resolve(__dirname, '..');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pigcity-wellbeing-')));
app.on('window-all-closed', () => {});
let server, window, releaseImage;
const timeout = setTimeout(() => { console.error('Wellbeing browser test timed out'); app.exit(1); }, 45000);

app.whenReady().then(async () => {
  let code = 0;
  try {
    // Hold window.load open while the actual first simulation steps run. This
    // reproduces the original race rather than testing only a fully loaded page.
    const slowImage = new Promise(resolve => { releaseImage = resolve; });
    let receiveStartup, firstPage = true;
    const startup = new Promise(resolve => { receiveStartup = resolve; });
    server = http.createServer(async (req, res) => {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/slow.gif') {
        await slowImage;
        res.writeHead(200, {'Content-Type': 'image/gif'});
        return res.end(Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'));
      }
      const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
      const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.m4a': 'audio/mp4'};
      res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
      let body = fs.readFileSync(file);
      if (url.pathname === '/' && firstPage) {
        firstPage = false;
        const probe = `<script>document.addEventListener('DOMContentLoaded', () => {
          let result;
          try {
            const p = __pc; p.pause();
            p.G.achievements.unlocked = Object.keys(GameSystems.ACHIEVEMENTS);
            p.G.currentTier = {tier: 0}; p.G.nextEventTime = Date.now() + 100000;
            p.tick(1 / 30, 31);
            result = {ready: document.readyState, message: document.getElementById('toast').textContent,
              namedElement: window.toast === document.getElementById('toast')};
          } catch (error) { result = {error: error.message}; }
          console.log('WELLBEING_STARTUP ' + JSON.stringify(result));
        });</script>`;
        body = Buffer.from(body.toString()
          .replace('<script src="assets/sprites/manifest.js">', '<img src="/slow.gif" hidden><script src="assets/sprites/manifest.js">')
          .replace('</body>', probe + '</body>'));
      }
      res.end(body);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    session.defaultSession.webRequest.onBeforeRequest({urls: ['http://*/*', 'https://*/*']}, (request, done) => {
      done({cancel: !request.url.startsWith(origin + '/')});
    });
    window = new BrowserWindow({show: false, width: 1280, height: 900, webPreferences: {backgroundThrottling: false}});
    const errors = [];
    window.webContents.on('console-message', (event, ...args) => {
      const message = event.message || args.join(' ');
      if (message.startsWith('WELLBEING_STARTUP ')) receiveStartup(JSON.parse(message.slice('WELLBEING_STARTUP '.length)));
      if (/Uncaught|game systems.*failed|draw failed|tracking initialization/.test(message)) errors.push(message);
    });
    const run = source => window.webContents.executeJavaScript(source);
    const loaded = window.loadURL(origin + '/?debug=1&paused=1');
    const early = await startup;
    assert.equal(early.error, undefined);
    assert.equal(early.ready, 'interactive', 'test must run before window.load');
    assert.match(early.message, /Hamlet/);
    assert.equal(early.namedElement, true, '#toast must not be replaced by a global function');
    releaseImage();
    await loaded;

    const fixture = await run(`(() => {
      const state = JSON.parse(pigTown.text());
      state.townName = 'Save preservation fixture';
      state.custom = {keep: ['unchanged', 42]};
      const pig = state.pigs[0];
      pig.name = 'Joy Test'; pig.joy = 0; pig.petCd = 0;
      pig.needs = {hunger: 70, energy: 70, happiness: 70, social: 70, custom: 19};
      return JSON.stringify(state);
    })()`);
    const reload = async () => {
      const ready = new Promise(resolve => window.webContents.once('did-finish-load', resolve));
      window.reload(); await ready;
    };
    await run(`__pc.lockSave(); localStorage.setItem('pigcity-v1', ${JSON.stringify(fixture)});`);
    await reload();
    const before = JSON.parse(fixture);
    const initial = JSON.parse(await run(`JSON.stringify(__pc.G)`));
    for (const field of ['townName', 'coins', 'hay', 'water', 'veg', 'custom', 'buildings', 'city', 'kin', 'bank', 'tracking']) {
      assert.deepEqual(initial[field], before[field], `Loading changed ${field}`);
    }
    assert.equal(initial.pigs.length, before.pigs.length);
    for (let i = 0; i < before.pigs.length; i++) {
      for (const key of ['id', 'name', 'trackingId', 'job', 'joy', 'food', 'water', 'health']) {
        assert.deepEqual(initial.pigs[i][key], before.pigs[i][key], `Loading changed pig ${key}`);
      }
    }
    const checkPanel = await run(`(() => {
      const p = __pc.G.pigs[0]; __pc.selectPig(p.id);
      const before = document.getElementById('pNeeds').textContent;
      const bars = document.getElementById('pBars').textContent;
      document.getElementById('petBtn').click();
      const after = document.getElementById('pNeeds').textContent;
      __pc.save();
      return {before, bars, after, joy: p.joy, mirror: p.needs.happiness, custom: p.needs.custom};
    })()`);
    assert.match(checkPanel.before, /Happiness: 🔴 0%/);
    assert.match(checkPanel.bars, /Joy0/);
    assert.match(checkPanel.after, /Happiness: 🔴 20%/);
    assert.equal(checkPanel.joy, 20);
    assert.equal(checkPanel.mirror, 20);
    assert.equal(checkPanel.custom, 19);
    await reload();
    const saved = await run(`({joy: __pc.G.pigs[0].joy, happiness: __pc.G.pigs[0].needs.happiness,
      id: __pc.G.pigs[0].trackingId, schema: __pc.G.schema, custom: __pc.G.custom})`);
    assert.equal(saved.joy, 20); assert.equal(saved.happiness, 20);
    assert.equal(saved.id, before.pigs[0].trackingId);
    assert.equal(saved.schema, before.schema);
    assert.deepEqual(saved.custom, before.custom);

    const notifications = await run(`(() => {
      const town = __pc.G, pig = town.pigs[0], messages = [];
      GameSystemsIntegration.initialize(town, {notify: message => { messages.push(message); pigTown.toast(message); }});
      town.currentTier = {tier: 0};
      town.achievements.unlocked = [];
      town.totalCoinsEarned = 10000;
      town.nextEventTime = Date.now() - 1000;
      GameSystems.selectRandomEvent = () => ({id: 'test-happiness', name: 'Happiness event', desc: 'Test notification', effect: 'happiness', value: 5});
      // A single resident makes the happiness-event target deterministic.
      GameSystemsIntegration.update(town, [pig], 1);
      __pc.selectPig(pig.id);
      return {messages, joy: pig.joy, needs: document.getElementById('pNeeds').textContent};
    })()`);
    assert.equal(notifications.messages.length, 3);
    assert.match(notifications.messages[0], /Happiness event/);
    assert.match(notifications.messages[1], /Hamlet/);
    assert.match(notifications.messages[2], /Achievement Unlocked/);
    assert.equal(notifications.joy, 25);
    assert.match(notifications.needs, /Happiness: 🔴 25%/);
    assert.deepEqual(errors, []);
    console.log('PASS browser: pre-load notifications, named #toast isolation, Joy 0 → pet 20 → event 25, matching panel, unchanged town/entities/jobs/resources, save/reload identity and schema');
  } catch (error) { console.error(error); code = 1; }
  finally {
    clearTimeout(timeout); releaseImage?.(); window?.destroy(); server?.close(); app.exit(code);
  }
});
