// Disposable profile; never reads/writes the player's browser storage or Mac save.
const {app, BrowserWindow, session} = require('electron');
const SCHEMA=require('../assets/js/simulation').SCHEMA;
const fs=require('node:fs'), path=require('node:path'), os=require('node:os'), assert=require('node:assert/strict');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'pigcity-simulation-')));
app.on('window-all-closed',()=>{});
app.whenReady().then(async()=>{let code=0;try {
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(_,cb)=>cb({cancel:true}));
  const w=new BrowserWindow({show:false,webPreferences:{backgroundThrottling:false}}), errors=[];
  w.webContents.on('console-message',(e,...args)=>{const m=e.message||args.join(' ');if(/Uncaught|draw failed|update failed|init failed/.test(m))errors.push(m);});
  await w.loadFile(path.resolve(process.argv[2]||path.join(__dirname,'../index.html')),{query:{debug:'1',paused:'1'}});
  const run=code=>w.webContents.executeJavaScript(code);
  const reload=async()=>{const done=new Promise(r=>w.webContents.once('did-finish-load',r)); w.reload();await done;await run(`__pc.pause()`);};
  let town=await run(`JSON.stringify(__pc.G)`);
  if (process.argv[3]) {
    const legacy = fs.readFileSync(process.argv[3], 'utf8');
    const parsed = require('../assets/js/simulation').decode(legacy);
    await run(`__pc.lockSave();localStorage.clear();localStorage.setItem('pigcity-v1',${JSON.stringify(legacy)});`);
    await reload();
    const residentIds = () => run(`__pc.G.pigs.map(pig => pig.id)`);
    const originalIds = parsed.pigs.map(pig => pig.id);
    const initialIds = await residentIds();
    assert(originalIds.every(id => initialIds.includes(id)), 'Original residents were lost');
    assert.equal(await run(`__pc.G.buildings.length`),parsed.buildings.length);
    await run(`__pc.save()`);await reload();
    const reloadedIds = await residentIds();
    assert(originalIds.every(id => reloadedIds.includes(id)), 'Original residents were lost on reload');
    console.log('PASS: supplied town export migration and reload ('+parsed.pigs.length+' original residents, '+parsed.buildings.length+' buildings)');
  }
  // Advance the real simulation across two birthdays in a disposable legacy save.
  const legacyParty = JSON.parse(town);
  const [adam, neighbor] = legacyParty.pigs;
  adam.adam = true;
  adam.name = 'Adam';
  for (const pig of legacyParty.pigs) pig.bday = 4;
  adam.bday = 2;
  legacyParty.clock = 239.99;
  legacyParty.lastDay = 1;
  legacyParty.bash = { t: 120, x: 150, y: 150 };
  legacyParty.tcbParty = false;
  legacyParty.party = { ids: [adam.id], t: 30 };
  await run(`__pc.lockSave(); localStorage.clear(); localStorage.setItem('pigcity-v1', ${JSON.stringify(JSON.stringify(legacyParty))});`);
  await reload();
  assert.equal(await run(`Boolean(__pc.G.bash || __pc.G.party || __pc.startBash || document.getElementById('bashBtn'))`), false);
  await run(`__pc.tick(.1)`);
  assert.equal(await run(`__pc.G.party`), null, 'Adam does not start a birthday party');
  await run(`
    __pc.G.clock = 479.99;
    __pc.G.pigs.find(pig => pig.adam).bday = 3;
    __pc.G.pigs.find(pig => pig.id === ${neighbor.id}).bday = 3;
    __pc.tick(.1);
  `);
  assert.deepEqual(await run(`__pc.G.party.ids`), [neighbor.id], 'A neighbor sharing his birthday still celebrates');
  // Seed versions from the actual full game format, retaining routines and identities.
  for (const schema of [1,2,3,4,5,6,7]) {
    await run(`__pc.lockSave();localStorage.clear();var old=JSON.parse(${JSON.stringify(town)});old.schema=${schema};old.clock=123;localStorage.setItem('pigcity-v1',JSON.stringify(old));localStorage.setItem('pigcity-seen','1');`);
    await reload();
    const result=await run(`({schema:__pc.G.schema, clock:__pc.G.clock, backup: (() => { const h = PigSaveHistory.browser(localStorage); return h.read(h.list().find(entry => entry.reason === 'before-migration').id); })(), problem:__pc.saveProblem})`);
    assert.equal(result.schema,SCHEMA); assert(Math.abs(result.clock-123)<1); assert.equal(result.problem,'');
    if(schema<SCHEMA) assert.equal(JSON.parse(result.backup).schema,schema);
    await run(`__pc.save()`); await reload(); assert.equal(await run(`__pc.G.schema`),SCHEMA);
  }
  // Rolling recovery must survive corrupt JSON and valid JSON with an invalid shape.
  for(const broken of ['{','{"pigs":[],"buildings":null}']) {
    await run(`__pc.lockSave();localStorage.clear();localStorage.setItem('pigcity-backup',${JSON.stringify(town)});localStorage.setItem('pigcity-v1',${JSON.stringify(broken)});`);
    await reload();assert.equal(await run(`__pc.G.pigs.length`),JSON.parse(town).pigs.length);
    assert.equal(await run(`JSON.parse(localStorage.getItem('pigcity-backup')).pigs.length`),JSON.parse(town).pigs.length);
    await run(`__pc.save()`);
    assert.equal(await run(`localStorage.getItem('pigcity-damaged-primary-v1')`), broken);
  }
  await run(`__pc.lockSave();localStorage.clear();var f=JSON.parse(${JSON.stringify(town)});f.schema=99;localStorage.setItem('pigcity-v1',JSON.stringify(f));`);
  await reload();await run(`__pc.save()`);assert.equal(await run(`JSON.parse(localStorage.getItem('pigcity-v1')).schema`),99);
  await run(`__pc.lockSave();localStorage.clear();localStorage.setItem('pigcity-v1','{');`);await reload();
  await run(`__pc.save()`);assert.equal(await run(`localStorage.getItem('pigcity-v1')`),'{');
  await run(`__pc.lockSave();localStorage.clear();localStorage.setItem('pigcity-v1',${JSON.stringify(town)});`);await reload();
  const pending=await run(`__pc.simulation.advance(.1,1,false,()=>{});__pc.save();__pc.simulation.tasks.get('production').pending`);
  await reload();assert(Math.abs(await run(`__pc.simulation.tasks.get('production').pending`)-pending)<1e-8);
  await run(`document.getElementById('makeCheckpointBtn').click()`);
  assert.equal(JSON.parse(await run(`(() => { const h = PigSaveHistory.browser(localStorage); return h.read(h.list().find(entry => entry.reason === 'manual').id); })()`)).schema,SCHEMA);
  const manual = `(() => { const h = PigSaveHistory.browser(localStorage); return h.read(h.list().find(entry => entry.reason === 'manual').id); })()`;
  const backup = await run(manual);
  const loaded = new Promise(r=>w.webContents.once('did-finish-load',r));
  await run(`(async () => {
    __pc.G.coins = 123456;
    document.getElementById('localHistoryBtn').click();
    const choices = document.getElementById('checkpointChoice');
    choices.value = [...choices.options].find(option => option.text.includes('Manual backup')).value;
    document.getElementById('checkpointSelect').click();
    for (let i = 0; i < 20 && document.getElementById('askBox').hidden; i++) {
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    if (document.getElementById('askBox').hidden) throw Error('Restore confirmation did not open');
    document.getElementById('askYes').click();
  })()`);
  await loaded;
  assert.equal(await run(`__pc.G.coins`),JSON.parse(backup).coins);
  assert.equal(await run(manual), backup);
  assert.equal(await run(`(() => {
    const history = PigSaveHistory.browser(localStorage);
    const retained = history.list().find(entry => entry.reason === 'before-restore');
    return JSON.parse(history.read(retained.id)).coins;
  })()`),123456);
  const unchanged = await run(`localStorage.getItem('pigcity-v1')`);
  assert.equal(await run(`__pc.useTown(JSON.stringify({ pigs: [], buildings: [], city: {} }))`), false);
  assert.equal(await run(`localStorage.getItem('pigcity-v1')`), unchanged);
  const cancelled = await run(`(async () => {
    const dialog = document.getElementById('checkpointDialog');
    document.getElementById('localHistoryBtn').click();
    for (let i = 0; i < 20 && !dialog.open; i++) await new Promise(resolve => setTimeout(resolve, 10));
    if (!dialog.open) throw Error('Save history dialog did not open for cancellation');
    dialog.querySelector('button[value="cancel"]').click();
    for (let i = 0; i < 20 && dialog.open; i++) await new Promise(resolve => setTimeout(resolve, 10));
    return { open: dialog.open, askOpen: !document.getElementById('askBox').hidden };
  })()`);
  assert.deepEqual(cancelled, { open: false, askOpen: false });
  const markup = '<b id="pigcity-markup-test">Pig</b>';
  const markupResult = await run(`(() => {
    const originalHoods = __pc.G.hoods.home;
    const label = ${JSON.stringify(markup)};
    try {
      __pc.G.hoods.home = [{id:987654, name:label, x:0, y:0, w:2, h:2, zone:'res'}];
      __pc.setView('dash');
      __pc.tick(.01);
      __pc.renderHoods();
      return {
        hoodMarkup: !!document.querySelector('#hoods #pigcity-markup-test'),
        hoodText: document.getElementById('hoods').textContent.includes(label)
      };
    } finally {
      __pc.G.hoods.home = originalHoods;
      __pc.renderHoods();
    }
  })()`);
  assert.deepEqual(markupResult, { hoodMarkup: false, hoodText: true });
  await run(`Storage.prototype.setItem=function(){throw Error('test quota full')};__pc.save()`);
  assert.match(await run(`__pc.saveProblem`),/Save needs attention/);
  await reload(); await run(`__pc.pause();__pc.G.coins=654321`);
  await new Promise(r=>setTimeout(r,5500));
  assert.equal(await run(`JSON.parse(localStorage.getItem('pigcity-v1')).coins`),654321);
  const hostile = `<img id="pigcity-xss" src=x onerror="window.__pigcityXss=1">`;
  assert.deepEqual(await run(`(() => {
    window.__pigcityXss = 0;
    const pig = __pc.G.pigs[0], hood = {id:987654, name:${JSON.stringify(hostile)}, x:0, y:0, w:2, h:2, zone:'res'};
    pig.name = ${JSON.stringify(hostile)};
    __pc.G.hoods.home = [hood];
    __pc.selectPig(pig.id);
    __pc.setView('dash');
    __pc.tick(.01);
    __pc.renderHoods();
    return {executed:window.__pigcityXss, images:document.querySelectorAll('#pigcity-xss').length,
      pigText:document.getElementById('pName').textContent,
      hoodRendered:document.getElementById('hoods').textContent.includes(${JSON.stringify(hostile)})};
  })()`), {executed:0, images:0, pigText:hostile, hoodRendered:true});
  assert.deepEqual(errors,[]);
  console.log('PASS: full-game versions 1–7/reloads, pre-migration backup, malformed-primary recovery, future-version protection, failed-load write lock, scheduler residual reload, manual backup, quota error, hostile save labels, real-time autosave');
  w.destroy();
}catch(e){console.error(e);code=1;}finally{app.exit(code);}});
