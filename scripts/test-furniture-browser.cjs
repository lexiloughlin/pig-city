const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const data = mkdtempSync(path.join(tmpdir(), 'pigcity-furniture-'));
app.setPath('userData', data);
app.on('quit', () => rmSync(data, { recursive: true, force: true }));
app.whenReady().then(async () => {
  const errors = [];
  let win;
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1280, height: 900 });
    const wc = win.webContents;
    wc.on('console-message', e => {
      if (/Uncaught|draw failed|update failed|init failed|ERR_FILE_NOT_FOUND/.test(e.message)) errors.push(e.message);
    });
    const run = code => wc.executeJavaScript(code);
    const game = path.join(__dirname, '../index.html');
    const open = () => win.loadFile(game, { query: { debug: '1', paused: '1' } });
    await open();
    const ids = {
      floor: ['garden-window-seat', 'rose-sofa', 'blossom-coffee-table', 'scalloped-rug', 'ivy-bookcase', 'paw-monstera'],
      bed: ['gingham-bed', 'paw-wardrobe', 'writing-desk'],
      kitchen: ['mint-fridge', 'rose-range', 'clawfoot-tub', 'rose-vanity']
    };
    await run(`void (window.f = (() => {
      const pc = __pc;
      pc.pause();
      document.querySelector('#tutorial').hidden = true;
      const home = pc.G.buildings.find(b => b.type === 'hutch');
      pc.goInside(home);
      pc.enterRoom('Living Room');
      const legacy = { k: 'lamp', x: 3, y: 0, starter: true };
      home.house.items = [legacy];
      pc.G.coins = 1000;
      const tab = k => document.querySelector('#tabs [data-c="' + k + '"]').click();
      const button = k => document.querySelector('#tools [data-k="' + k + '"]');
      const click = (x, y) => {
        pc.draw();
        const p = pc.toScr(x + .5, y + .5);
        document.querySelector('#c').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: p.x, clientY: p.y }));
      };
      const key = key => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      const at = k => home.house.items.find(it => it.k === k);
      const saved = () => JSON.parse(localStorage.getItem('pigcity-v1')).buildings.find(b => b.type === 'hutch').house.items;
      return { pc, home, legacy, tab, button, click, key, at, saved };
    })())`);
    for (const [category, keys] of Object.entries(ids)) {
      const count = await run(`(async () => {
        f.tab(${JSON.stringify(category)});
        const canvases = ${JSON.stringify(keys)}.map(k => f.button(k).querySelector('canvas'));
        for (let attempt = 0; attempt < 80; attempt++) {
          const ready = canvases.filter(cv => {
            const data = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
            return data.some((v, i) => i % 4 === 3 && v === 255) && data[3] === 0;
          });
          if (ready.length === canvases.length) return ready.length;
          await new Promise(resolve => setTimeout(resolve, 25));
        }
        return 0;
      })()`);
      assert.equal(count, keys.length, category + ' catalog thumbnails');
    }

    const result = await run(`(() => {
      const { pc, home, legacy, tab, button, click, key, at, saved } = f;
      const check = (value, message) => { if (!value) throw new Error(message); };
      tab('floor');
      button('rose-sofa').click();
      click(5, 1);
      check(!at('rose-sofa') && pc.G.coins === 1000, 'Outside room/footprint rejected');
      click(0, 0);
      const sofa = at('rose-sofa');
      check(sofa?.x === 0 && pc.G.coins === 964, 'Placed and charged once');

      tab('tool'); button('move').click(); click(0, 0); click(2, 0);
      check(sofa.x === 0 && pc.G.coins === 964, 'Blocked move preserves item and coins');
      click(1, 0);
      check(sofa.x === 1 && pc.G.coins === 964, 'Overlapping its own old tile is allowed');
      click(1, 0); key('r'); key('Escape'); click(4, 2);
      check(sofa.x === 1 && !sofa.r, 'Cancel leaves saved placement untouched');
      button('move').click(); click(1, 0); key('r'); click(4, 1);
      check(sofa.x === 4 && sofa.y === 1 && sofa.r === 1, 'Rotate while moving');
      button('turn').click(); click(4, 2);
      check(sofa.r === 1 && document.querySelector('#toast').textContent.includes("doesn't have room"), 'Doorway blocks a turn from the rotated footprint');
      button('move').click(); click(4, 2); click(4, 2);
      check(sofa.x === 4 && sofa.y === 2 && sofa.r === 1, 'Move the rotated sofa away from the doorway');
      button('turn').click(); click(4, 3);
      check(!sofa.r, 'Turn succeeds away from the doorway when selected on the second tile');

      tab('floor'); button('scalloped-rug').click(); click(4, 1);
      check(at('scalloped-rug') && pc.G.coins === 944, 'Rug can share furniture footprint');
      // Insert the back sprite last so insertion order would draw it over the sofa.
      const bookcase = { k: 'ivy-bookcase', x: 4, y: 0 };
      home.house.items.push(bookcase);
      const order = [];
      const original = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
        if (image instanceof HTMLImageElement) order.push(image.src.split('/').pop());
        return original.call(this, image, ...args);
      };
      try {
        pc.setHover(4, 1); pc.draw();
      } finally {
        CanvasRenderingContext2D.prototype.drawImage = original;
      }
      const rugLayer = order.indexOf('scalloped-rug.png');
      const bookcaseLayer = order.indexOf('ivy-bookcase.png');
      const sofaLayer = order.indexOf('rose-sofa.png');
      check(rugLayer >= 0 && bookcaseLayer > rugLayer && sofaLayer > bookcaseLayer, 'Rug and solid sprites drawn back to front');
      home.house.items.pop();
      tab('tool'); button('remove').click(); click(5, 2);
      check(!at('rose-sofa') && at('scalloped-rug') && pc.G.coins === 962, 'Remove refund and rug layering');
      check(home.house.items.includes(legacy), 'Existing item preserved');
      return saved();
    })()`);
    assert.deepEqual(result, [{ k: 'lamp', x: 3, y: 0, starter: true }, { k: 'scalloped-rug', x: 4, y: 1 }]);

    await open();
    const restored = await run(`(() => {
      __pc.pause();
      const home = __pc.G.buildings.find(b => b.type === 'hutch');
      __pc.goInside(home);
      return home.house.items;
    })()`);
    assert.deepEqual(restored, result);
    assert.deepEqual(errors, []);
    console.log('Furniture browser test passed (13 thumbnails, placement, collision, move, cancel, rotation, removal, reload).');
    win.destroy();
    app.quit();
  } catch (error) {
    console.error(error, errors);
    if (win) win.destroy();
    app.exit(1);
  }
});
