// Tests the real app:// protocol, preload bridge, SQLite file and migration backup.
const {app}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'pigcity-desktop-tracking-'));
app.setPath('userData',profile);
const original=JSON.stringify({schema:4,coins:123,hay:12,water:12,veg:6,time:0,breedT:20,born:0,best:1,prod:{},goalsDone:[],stats:{},buildings:[{type:'hutch',x:1,y:1,t:0}],pigs:[{id:1,name:'Test Pig',skin:{base:'#c98a5a',ear:'#e0a08a'},x:280,y:210,tx:280,ty:210,wait:1,face:1,food:85,water:85,joy:80,health:100,age:999,petCd:0,poopT:6,coinT:3,hop:0}],poops:[]});
fs.mkdirSync(path.join(profile,'Saves'),{recursive:true});fs.writeFileSync(path.join(profile,'Saves/town.json'),original);
const errors=[],timeout=setTimeout(()=>{console.error('Desktop tracking test timed out');app.exit(1)},30000);
const readTracking = `(async () => {
  const tracker = pigTown.tracking;
  if (!tracker) throw Error('No desktop recorder');
  await tracker.flush();
  const data = await tracker.exportData();
  return {
    town: data.town_id,
    pigs: __pc.G.pigs.map(({ id, name, trackingId }) => ({ id, name, trackingId })),
    care: data.events.filter(event => event.kind === 'care')
      .map(({ id, entity_id }) => ({ id, pig: entity_id })),
    snapshots: data.events.filter(event => event.kind === 'pig_snapshot')
      .map(({ id, town_id, entity_id, game_day, data }) => ({
        id, town: town_id, pig: entity_id, day: game_day, name: data.state.name
      })).sort((a, b) => a.id.localeCompare(b.id))
  };
})()`;

app.on('web-contents-created',(_,wc)=>{
 wc.on('console-message',(e,...args)=>{const msg=e.message||args.join(' ');if(/Uncaught|tracking initialization|draw failed/.test(msg))errors.push(msg);});
 wc.once('did-finish-load',async()=>{try{
  await wc.loadURL('app://pig-city/index.html?debug=1&paused=1');

  await wc.executeJavaScript(`__pc.selectPig(1); document.getElementById('petBtn').click(); __pc.save();`);
  const before = await wc.executeJavaScript(readTracking);
  const loaded = new Promise(resolve => wc.once('did-finish-load', resolve));
  wc.reload();
  await loaded;
  const after = await wc.executeJavaScript(readTracking);

  assert.deepEqual(before.pigs.map(({ id, name }) => [id, name]), [[1, 'Test Pig'], [2, 'Emma']]);
  assert.ok(before.pigs.every(pig => pig.trackingId));
  assert.equal(new Set(before.pigs.map(pig => pig.trackingId)).size, 2);
  assert.deepEqual(before.care.map(event => event.pig), [before.pigs[0].trackingId]);
  const expectedSnapshots = before.pigs.map(({ trackingId, name }) => ({
    id: `snapshot/${before.town}/1/pig/${trackingId}`, town: before.town, pig: trackingId, day: 1, name
  })).sort((a, b) => a.id.localeCompare(b.id));
  assert.deepEqual(before.snapshots, expectedSnapshots);
  assert.deepEqual(after, before);
  const pendingWrite = await wc.executeJavaScript(`(() => {
    __pc.lockSave();
    const pending = {...__pc.G, coins:987654};
    localStorage.setItem('pigcity-v1', JSON.stringify(pending));
    localStorage.setItem('pigcity-desktop-save-pending', '1');
    return {marker:localStorage.getItem('pigcity-desktop-save-pending'), browser:JSON.parse(localStorage.getItem('pigcity-v1')).coins};
  })()`);
  assert.deepEqual(pendingWrite,{marker:'1',browser:987654});
  const pendingReload = new Promise(resolve => wc.once('did-finish-load', resolve));
  wc.reload();
  await pendingReload;
  const pendingResult = await wc.executeJavaScript(`({coins:__pc.G.coins, browser:JSON.parse(localStorage.getItem('pigcity-v1')).coins,
    marker:localStorage.getItem('pigcity-desktop-save-pending')})`);
  assert.deepEqual(pendingResult,{coins:987654,browser:987654,marker:null});
  assert.equal(await wc.executeJavaScript(`localStorage.getItem('pigcity-desktop-save-pending')`),null);
  assert.equal(fs.readFileSync(path.join(profile,'Saves/town.before-tracking.json'),'utf8'),original);
  assert.equal(await wc.executeJavaScript(`pigDesktop.readCheckpoint(pigDesktop.saveHistory().find(entry => entry.reason === 'before-migration').id)`), original);
  assert.equal(await wc.executeJavaScript(`pigDesktop.writeSave('{')`),false);
  assert.equal(await wc.executeJavaScript(`pigDesktop.backupSave('../invalid','{}')`),false);
  assert.equal(await wc.executeJavaScript(`pigDesktop.backupSave('pigcity-manual-backup',JSON.stringify(__pc.G))`),true);
  assert.ok((await wc.executeJavaScript(`pigDesktop.recoverySaves()`)).length>=1);
  const saved=JSON.parse(fs.readFileSync(path.join(profile,'Saves/town.json'),'utf8'));
  assert.equal(saved.schema,require('../assets/js/simulation').SCHEMA); assert.ok(saved.coins>=123);assert.equal(saved.pigs[0].id,1);assert.equal(saved.pigs[0].name,'Test Pig');
  const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync(path.join(profile,'Gameplay/gameplay.sqlite'),{readOnly:true});
  const storedCare = db.prepare("SELECT id, entity_id AS pig FROM events WHERE kind='care'").all();
  assert.deepEqual(storedCare.map(row => ({ ...row })), before.care);
  const storedSnapshots = db.prepare(`
    SELECT id, town_id AS town, entity_id AS pig, game_day AS day, json_extract(payload, '$.data.state.name') AS name
    FROM events WHERE kind='pig_snapshot'
  `).all();
  assert.deepEqual(storedSnapshots.map(row => ({ ...row })).sort((a, b) => a.id.localeCompare(b.id)), expectedSnapshots);
  assert.equal(db.prepare('pragma integrity_check').get().integrity_check,'ok');db.close();
  await wc.executeJavaScript(`__pc.lockSave();
    pigDesktop.archiveSave(JSON.stringify({ ...__pc.G, townName: 'Desktop checkpoint' }), 'manual');
    localStorage.setItem('pigcity-v1', JSON.stringify({ ...__pc.G, townName: 'Stale browser mirror' }));
  `);
  const damaged = '{"pigs":[],"buildings":[],"city":{}}';
  fs.writeFileSync(path.join(profile, 'Saves/town.json'), damaged);
  const recovered = new Promise(resolve => wc.once('did-finish-load', resolve));
  wc.reload();
  await recovered;
  assert.equal(await wc.executeJavaScript(`__pc.G.townName`), 'Desktop checkpoint');
  await wc.executeJavaScript(`__pc.save()`);
  const damagedFile = fs.readdirSync(path.join(profile, 'Saves')).find(name => name.startsWith('damaged-'));
  assert.equal(fs.readFileSync(path.join(profile, 'Saves', damagedFile), 'utf8'), damaged);
  const imported = new Promise(r=>wc.once('did-finish-load',r));
  await wc.executeJavaScript(`const recovered=JSON.stringify({...__pc.G,townName:'Quota recovery'});Storage.prototype.setItem=function(){throw Error('simulated quota')};__pc.useTown(recovered)`);
  await imported;
  assert.equal(await wc.executeJavaScript(`__pc.G.townName`),'Quota recovery');
  assert.equal(JSON.parse(fs.readFileSync(path.join(profile,'Saves/town.json'),'utf8')).townName,'Quota recovery');
  assert.deepEqual(errors,[]);clearTimeout(timeout);  console.log('PASS desktop: original save backup, pending browser recovery, unchanged gameplay IDs/resources, stable tracking IDs, actual SQLite persistence, preload access, daily deduplication integrity check; schema migration, acknowledged/rejected writes and durable manual recovery copies');app.exit(0);
 }catch(e){clearTimeout(timeout);console.error(e);app.exit(1);}});
});
require(path.resolve(__dirname,'../electron/main.js'));
