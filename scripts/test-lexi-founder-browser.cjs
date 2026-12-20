'use strict';
// Real game UI with an isolated Electron profile and a narrow fake account service. Create Lexi offline,
// reload her, explicitly adopt that same resident into an account, and deny a duplicate in the same town.
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const profile = mkdtempSync(path.join(tmpdir(), 'pigcity-lexi-founder-'));
app.setPath('userData', profile);
app.on('quit', () => rmSync(profile, { recursive: true, force: true }));

app.whenReady().then(async () => {
  let win, exitCode = 0;
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1280, height: 900 });
    const wc = win.webContents;
    const run = code => wc.executeJavaScript(code);
    const errors = [];
    wc.on('console-message', event => { if (/Uncaught|init failed|update failed|draw failed/.test(event.message)) errors.push(event.message); });
    const load = () => win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    const open = `document.getElementById('railTabMore').click(); document.getElementById('lexiFounderBtn').click();`;
    const finish = `document.querySelector('#mpSteps button:last-child').click(); document.getElementById('mpNext').onclick()`;
    const identities = `__pc.G.pigs.filter(p=>PigMainPig.isLexi(p)).map(p=>({id:p.id,mainPig:p.mainPig,trackingId:p.trackingId,preset:p.preset_code,name:p.name}))`;
    await load();
    await run("document.getElementById('tutorial').hidden=true; localStorage.setItem('pigcity-seen','1')");
    const oldIds = await run('__pc.G.pigs.map(p=>p.id)');
    await run(open);
    assert.equal(await run("document.getElementById('mainPigDialog').open"), true);
    assert.match(await run("document.getElementById('mpBody').textContent"), /Founder & Mayor of Pig City/);
    await run("document.querySelector('#mpSteps button:last-child').click()");
    const summary = await run("document.getElementById('mpBody').textContent");
    for (const expected of ['Silkie','September 28','Ballet slipper pink','Strawberries','Pink hydrangeas','Home office','Business Genius','wait omg i have another idea']) assert.ok(summary.includes(expected), expected);
    await run("document.getElementById('mpNext').onclick()");
    const placed = await run(identities);
    assert.equal(placed.length, 1);
    assert.equal(placed[0].name, 'Lexi Loughlin');
    assert.equal(placed[0].preset, 'lexi_founder_v1');
    assert.match(placed[0].mainPig, /^local:/);
    assert.ok(placed[0].trackingId, 'the new resident has a durable tracking UUID');
    assert.deepEqual(await run('__pc.G.pigs.filter(p=>!PigMainPig.isLexi(p)).map(p=>p.id)'), oldIds);
    const deviceId = await run("JSON.parse(localStorage.getItem('pigcity-main-pig:device-founder')).localId");
    assert.equal(deviceId, placed[0].mainPig);
    await run(`__pc.selectPig(${placed[0].id})`);
    assert.equal(await run("document.getElementById('lexiProfile').hidden"), false);
    const residentCard = await run("document.getElementById('lexiProfile').textContent");
    for (const expected of ['Founder & Mayor of Pig City','September 28','Ballet slipper pink','Strawberries','Pink hydrangeas','Home office','Business Genius','Build the happiest guinea pig city','wait omg i have another idea']) assert.ok(residentCard.includes(expected), expected);
    assert.equal(await run(`__pc.G.pigs.find(p=>p.id===${placed[0].id}).fav`), 3, 'strawberries are the actual favorite snack');
    assert.equal(await run("document.getElementById('pTraits').textContent.includes('Loves ')"), false, 'the ordinary randomized snack and birthday pills do not duplicate the Lexi profile');
    await run(`__pc.selectPig(${oldIds[0]})`);
    assert.equal(await run("document.getElementById('lexiProfile').hidden"), true, 'other pigs keep their normal profiles');
    await run('__pc.save()'); await load();
    assert.deepEqual(await run(identities), placed, 'the local founder survives reload with the same identity');
    await run(`__pc.selectPig(${placed[0].id})`);
    assert.match(await run("document.getElementById('lexiProfile').textContent"), /September 28/);
    await run(open); await run(finish);
    assert.deepEqual(await run(identities), placed, 'reopening the device editor never makes a second founder');

    // The mock public API persists the account independently of the saved town. Its shape matches the new RPC and tables.
    await run(`void (window.lexiFixture = (() => {
      let signedIn = null;
      const records = {}, calls = [];
      const result = data => ({data,error:null});
      const client = {
        auth: { getSession: async () => result({session:{user:signedIn,access_token:'token-'+signedIn.id}}) },
        from(table) {
          const filters={};
          const read = () => {
            const profile=records[filters.player_id || signedIn?.id];
            if (table==='players') return result({display_name:'Test'});
            if (table==='character_presets') return result({code:'lexi_founder_v1'});
            if (table==='player_characters') return result(profile ? {...profile,id:'character-'+signedIn.id,breed_code:profile.breed,status:'active'} : null);
            if (table==='character_appearance') return result(profile?.appearance || null);
            if (table==='character_interests') return result((profile?.interests || []).map(interest_code=>({interest_code})));
            if (table==='character_equipment') return result(Object.entries(profile?.equipment || {}).map(([slot,item_code])=>({slot,item_code})));
            return result(null);
          };
          return {select(){return this},eq(key,value){filters[key]=value;return this},neq(){return this},maybeSingle:async()=>read(),then(done){return Promise.resolve(read()).then(done)}};
        },
        rpc(name,args) { return { setHeader(key,value) {
          calls.push({name,args,key,value});
          if (name==='save_main_pig') { records[signedIn.id]=args.p; return Promise.resolve(result('character-'+signedIn.id)); }
          return Promise.resolve(result(null));
        } }; }
      };
      async function authenticate(id) {signedIn=id?{id,email:id+'@example.test'}:null;PigAccount.render(signedIn);if(signedIn)await PigAccount.session(signedIn,client)}
      return {authenticate,calls,records};
    })())`);
    await run("lexiFixture.authenticate('owner-a')");
    await run(open);
    assert.ok(await run("!!document.getElementById('mpAdoptDeviceLexi')"), 'explicit device adoption is offered');
    await run("document.getElementById('mpAdoptDeviceLexi').click()");
    await run(finish);
    const linked = await run(identities);
    assert.equal(linked.length, 1);
    assert.equal(linked[0].id, placed[0].id);
    assert.equal(linked[0].trackingId, placed[0].trackingId);
    assert.equal(linked[0].mainPig, 'character-owner-a');
    assert.equal(await run("lexiFixture.records['owner-a'].preset_code"), 'lexi_founder_v1');
    assert.equal(await run("JSON.parse(localStorage.getItem('pigcity-main-pig:device-founder')).adoptedBy"), 'owner-a');
    assert.equal(await run("JSON.parse(localStorage.getItem('pigcity-main-pig:owner-a')).localId"), deviceId);
    assert.equal(await run("lexiFixture.calls.find(c=>c.name==='save_main_pig').value"), 'Bearer token-owner-a');

    await run("lexiFixture.authenticate(null)"); await run(open);
    assert.equal(await run("document.getElementById('mainPigDialog').open"), false, 'signed-out device cannot duplicate an adopted founder');
    await run("lexiFixture.authenticate('owner-b')"); await run(open);
    assert.equal(await run("!!document.getElementById('mpAdoptDeviceLexi')"), false, 'another account cannot adopt the reserved device identity');
    await run(finish);
    assert.deepEqual(await run(identities), linked, 'another account does not replace or duplicate the founder in town');
    await run("lexiFixture.authenticate('owner-a')");
    assert.deepEqual(await run(identities), linked, 'account reload retains the linked resident');
    await run(`PigAccount.menu({signOut(){}}); [...document.querySelectorAll('.mp-menu button')].find(b=>b.textContent.includes('Play as Lexi')).click()`);
    assert.equal(await run('__pc.lifeState().pig'), linked[0].id, 'Lexi is playable in ordinary Pig Life');
    assert.deepEqual(errors, []);
    console.log('PASS Lexi founder browser: preset card, offline save/reload, explicit same-citizen account adoption, owner isolation, playable resident');
  } catch (error) { console.error(error); exitCode = 1; }
  finally { if (win) win.destroy(); app.exit(exitCode); }
});
