// Run on a throwaway profile, with a localhost-only server; never sign in or access a real town.
const { app, BrowserWindow, session } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), http = require('node:http');
const root = path.resolve(__dirname, '..');
const types = { '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.webmanifest':'application/manifest+json', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2', '.m4a':'audio/mp4' };
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pig-city-phone-')));
app.on('window-all-closed', () => {});
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/+/, '') || 'index.html';
  const file = path.resolve(root, rel);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, {'content-type':types[path.extname(file)] || 'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});
app.whenReady().then(async () => {
  let code = 0, win;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']}, (details, done) => done({cancel:!details.url.startsWith(origin + '/')}));
    const errors = [];
    win = new BrowserWindow({show:false,width:390,height:844,useContentSize:true,webPreferences:{backgroundThrottling:false}});
    win.webContents.on('console-message', event => { if (/Uncaught|draw failed|update failed|ReferenceError|TypeError/.test(event.message)) errors.push(event.message); });
    // Use Chromium's mobile input emulation, not merely a small desktop window.
    const debug = win.webContents.debugger; debug.attach('1.3');
    await debug.sendCommand('Emulation.setTouchEmulationEnabled', {enabled:true,maxTouchPoints:5});
    await win.loadURL(origin + '/?debug=1&paused=1');
    const run = script => win.webContents.executeJavaScript(script);
    await wait(1500);
    await run(`(async () => {
      PigOpening.stop(); GuidedTour.stop(); document.getElementById('tutorial').hidden = true;
      __pc.pause(); __pc.setView('home');
      document.getElementById('phoneClose').click(); PigShell.setDock(false,false);
    })()`);
    for (const [width,height] of [[390,844],[320,568],[568,320],[430,932],[844,390]]) {
      await debug.sendCommand('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true,screenWidth:width,screenHeight:height});
      await wait(250);
      const metrics = await run(`(() => {
        const r = id => document.getElementById(id).getBoundingClientRect();
        const stage = r('stage'), dock = r('buildPanel'), side = r('side');
        const c = document.getElementById('c'), cr = r('c');
        return {phone:document.body.classList.contains('phone'), mapWidth:stage.width, mapHeight:stage.height,
          fits: stage.right <= innerWidth+1 && stage.bottom <= innerHeight+1 && dock.bottom <= side.top+2 &&
            (stage.bottom<=dock.top+2 || stage.right<=dock.left+2) &&
            document.documentElement.scrollWidth<=innerWidth+1,
          canvas:Math.abs(c.height-cr.height*c.width/cr.width)<=2};
      })()`);
      assert.ok(metrics.phone && metrics.fits && metrics.canvas && metrics.mapWidth>130 && metrics.mapHeight>=130, width+'x'+height+': '+JSON.stringify(metrics));
      const dock = await run(`(async () => {
        const $=id=>document.getElementById(id); $('dockToggle').click(); await new Promise(r=>setTimeout(r,80));
        const open=$('dockBody').getBoundingClientRect().height>0;
        $('dockToggle').click(); return open;
      })()`);
      assert.equal(dock,true,'build drawer did not open');
      console.log('PASS map and build drawer '+width+'x'+height);
    }
    await debug.sendCommand('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true,screenWidth:390,screenHeight:844});
    await wait(250);
    const panels = await run(`(async () => {
      const $=id=>document.getElementById(id); const next=()=>new Promise(resolve=>setTimeout(resolve,70));
      const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
      const r=id=>$(id).getBoundingClientRect();
      $('phoneMenu').click(); assert(r('helpBtn').width>0,'menu opens');
      $('gamesMenuBtn').click(); assert(r('playtimeInventory').width>0,'nested Games menu opens');
      $('phoneMenu').click(); assert(r('phoneActions').width===0,'menu closes');
      for(const label of ['Pig','Goals','Town','More']){
        $('railTab'+label).click(); await next();
        assert(r('rail'+label).height>0 && r('side').top>=0,label+' sheet opens');
        $('phoneClose').click(); await next();
        assert(r('rail'+label).height===0,label+' sheet closes');
      }
      $('zStreet').click(); assert(!$('streetControls').hidden,'street controls available');
      $('streetExit').click();
      assert(r('phoneRotate').width>0 && r('phoneCancel').width>0,'touch tool shortcuts available');
      return true;
    })()`);
    assert.ok(panels);
    // Real touch events: pinch on the middle of the map with no paint tool active.
    const before = await run(`({ z:__pc.cam().z, r:document.getElementById('c').getBoundingClientRect().toJSON() })`);
    const cx = Math.round(before.r.x+before.r.width/2), cy=Math.round(before.r.y+before.r.height/2);
    const points = dx=>[{x:cx-dx,y:cy,id:1},{x:cx+dx,y:cy,id:2}];
    await debug.sendCommand('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(22)});
    await debug.sendCommand('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(52)});
    await debug.sendCommand('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await wait(70);
    assert.notEqual(await run('__pc.cam().z'),before.z,'pinch did not change the game zoom');
    // Wait for the explicit offline asset manifest (including the newer game systems).
    const cache = await run(`(async()=>{
      await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('offline install timed out')),45000))]);
      const entry=await caches.match('/index.html');
      const groceries=await caches.match('/assets/js/grocery-catalog.js');
      return entry?.ok && groceries?.ok;
    })()`);
    assert.ok(cache,'Offline cache is missing game files');
    await debug.sendCommand('Emulation.clearDeviceMetricsOverride');
    await debug.sendCommand('Emulation.setTouchEmulationEnabled',{enabled:false});
    debug.detach();
    win.setContentSize(1280,800); await wait(300);
    assert.ok(await run(`!document.body.classList.contains('phone') && document.getElementById('phoneMenu').getBoundingClientRect().width===0 && document.getElementById('side').getBoundingClientRect().left>=document.getElementById('stage').getBoundingClientRect().right`),'desktop layout not restored');
    assert.deepEqual(errors, []);
    console.log('PASS phone menus, panels, touch pinch, offline asset cache and desktop restoration');
  } catch(error) { console.error(error); code=1; }
  finally { if(win)win.destroy(); server.close(); app.exit(code); }
});
