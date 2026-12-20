// Run with: npx electron scripts/test-app-shell-browser.cjs
// Layout checks for the app shell (assets/js/app-shell.js + the shell section of assets/css/game.css):
// the page fits the window, the map keeps its size across build categories, the canvas is re-measured
// when the build menu shows or hides, and the side tabs, Games menu and guided tour work together.
const { app, BrowserWindow, session } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pig-city-shell-')));
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  let code = 0;
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    const errors = [];
    const win = new BrowserWindow({ show: false, width: 1280, height: 800, useContentSize: true });
    win.webContents.on('console-message', e => { if (/Uncaught|draw failed|update failed|ReferenceError|TypeError/.test(e.message)) errors.push(e.message); });
    await win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    const result = await win.webContents.executeJavaScript(`(async () => {
      const pc = __pc, $ = id => document.getElementById(id);
      const verify = (ok, message) => { if (!ok) throw Error(message); };
      const box = el => el.getBoundingClientRect();
      const settle = () => new Promise(resolve => setTimeout(resolve, 60));
      const canvasFits = () => { const c = $('c'), r = box(c), d = c.width / r.width; return Math.abs(c.height - r.height * d) <= 1; };
      pc.pause(); window.PigOpening.run = () => false; window.PigOpening.stop(); $('tutorial').hidden = true;
      localStorage.removeItem('pigcity-shell'); PigShell.setDock(true); PigShell.showRail('pig');
      pc.setView('home'); await settle();

      // 1. the window is the app: no page scrolling, and the map, build menu and side panel are all on screen
      const page = document.scrollingElement;
      verify(page.scrollHeight <= innerHeight + 1 && page.scrollWidth <= innerWidth + 1, 'The page scrolls: ' + page.scrollWidth + 'x' + page.scrollHeight + ' in ' + innerWidth + 'x' + innerHeight);
      for (const id of ['stage', 'buildPanel', 'side', 'viewtabs', 'res', 'pauseBtn', 'pigLifeToggle', 'helpBtn']) {
        const r = box($(id));
        verify(r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1, id + ' is not fully on screen');
      }
      verify(box($('stage')).height >= 300, 'The map is too short: ' + box($('stage')).height);
      verify(box($('stage')).bottom <= box($('buildPanel')).top, 'The build menu overlaps the map');
      const header = box($('stage')).top;
      verify(header <= 130, 'The header takes ' + Math.round(header) + 'px');

      // 2. switching build categories never resizes the map
      const before = box($('stage')).height, heights = [];
      for (const tab of [...document.querySelectorAll('#tabs .tab')]) { tab.click(); heights.push(box($('stage')).height); }
      verify(heights.length > 3 && heights.every(h => h === before), 'The map changed height across build categories: ' + heights.join(','));

      // 3. collapsing the build menu gives the map the space, and the canvas is re-measured in the same turn
      $('dockToggle').click();
      verify($('buildPanel').classList.contains('collapsed') && box($('stage')).height > before + 60, 'Collapsing the build menu did not grow the map');
      verify(canvasFits(), 'Canvas not re-measured after collapsing the build menu');
      verify(JSON.parse(localStorage.getItem('pigcity-shell')).dock === 'closed', 'Build menu preference not remembered');
      document.querySelector('#tabs .tab').click();
      verify(!$('buildPanel').classList.contains('collapsed') && box($('stage')).height === before && canvasFits(), 'Picking a category did not reopen the build menu');

      // 4. going inside hides the build menu (overview) and shows it again in a room: the canvas follows both times
      const home = pc.G.buildings.find(b => b.type === 'hutch');
      pc.goInside(home);
      verify($('buildPanel').hidden && canvasFits(), 'Canvas not re-measured in the home overview');
      pc.enterRoom('Living Room');
      verify(!$('buildPanel').hidden && canvasFits(), 'Canvas not re-measured inside a room');
      const cam = pc.cams.inside.z; verify(cam > 0, 'Room camera missing');
      verify(box($('stage')).top === header, 'Stepping into a room moved the map down');
      pc.setView('home');
      verify(box($('viewtabs')).height < 50, 'The places row wrapped onto a second line');

      // 5. side tabs: one pane at a time, remembered, and selecting a pig brings its tab forward
      const panes = () => [...document.querySelectorAll('.railpane')].filter(p => getComputedStyle(p).display !== 'none').map(p => p.dataset.railPane);
      verify(panes().join() === 'pig', 'Side panel should start on the pig tab: ' + panes());
      $('railTabMore').click();
      verify(panes().join() === 'more' && $('railTabMore').getAttribute('aria-selected') === 'true' && box($('exportBtn')).width > 0, 'Settings tab did not open');
      verify(JSON.parse(localStorage.getItem('pigcity-shell')).rail === 'more', 'Side tab not remembered');
      $('pigDismiss').click(); await settle();
      pc.selectPig(pc.G.pigs[1].id); await settle();
      verify(panes().join() === 'pig' && !$('pigInfo').hidden, 'Selecting a pig did not bring the pig tab forward');

      // 6. Games menu opens, closes on outside click and Escape, and its items still work
      verify($('gamesMenuList').hidden, 'Games menu should start closed');
      $('gamesMenuBtn').click();
      verify(!$('gamesMenuList').hidden && $('gamesMenuBtn').getAttribute('aria-expanded') === 'true' && box($('playtimeInventory')).width > 0, 'Games menu did not open');
      document.body.click();
      verify($('gamesMenuList').hidden, 'Games menu did not close on an outside click');
      $('gamesMenuBtn').click(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      verify($('gamesMenuList').hidden, 'Games menu did not close on Escape');
      $('gamesMenuBtn').click(); $('playtimeCenter').click();
      verify($('playtimeDialog').open && $('gamesMenuList').hidden, 'Mini-Games did not open from the menu');
      $('playtimeDialog').close();

      // 7. the guided tour can point at a control inside a side tab that is not showing
      PigShell.showRail('goals');
      verify(PigShell.reveal('#exportBtn') && panes().join() === 'more', 'reveal() did not bring the Settings tab forward');
      verify(!PigShell.reveal('#pauseBtn'), 'reveal() should ignore controls outside the side panel');

      // 8. big map hides the side panel and keeps the page fitted; Pig Life hides the build chrome
      $('zBig').click(); await settle();
      verify(getComputedStyle($('side')).display === 'none' && page.scrollHeight <= innerHeight + 1 && canvasFits(), 'Big map layout is wrong');
      $('zBig').click(); await settle();
      verify(getComputedStyle($('side')).display !== 'none' && canvasFits(), 'Leaving big map did not restore the side panel');
      return { header: Math.round(header), map: Math.round(before) };
    })()`);
    // narrow windows fall back to one scrolling column with every side pane reachable through the tabs
    win.setContentSize(700, 800);
    await new Promise(resolve => setTimeout(resolve, 300));
    const narrow = await win.webContents.executeJavaScript(`(() => {
      const $ = id => document.getElementById(id), r = $('stage').getBoundingClientRect(), s = $('side').getBoundingClientRect();
      const c = $('c'), cr = c.getBoundingClientRect();
      return { stacked: s.top >= r.bottom, scrolls: document.scrollingElement.scrollHeight > innerHeight, sideways: document.scrollingElement.scrollWidth > innerWidth + 1,
        canvas: Math.abs(c.height - cr.height * (c.width / cr.width)) <= 1 };
    })()`);
    assert.deepEqual(narrow, { stacked: true, scrolls: true, sideways: false, canvas: true });
    assert.deepEqual(errors, []);
    console.log(`App shell browser test passed (fits 1280x800 with a ${result.header}px header and ${result.map}px map, stable map across build categories, build menu collapse, room re-measure, side tabs, Games menu, tour reveal, big map, narrow layout).`);
  } catch (error) { console.error(error); code = 1; }
  app.exit(code);
});
