// Exercise the real profile and town UI with an isolated browser and a fake account service.
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

app.setPath('userData', mkdtempSync(path.join(tmpdir(), 'pigcity-profile-')));
app.whenReady().then(async () => {
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    const win = new BrowserWindow({ show: false, width: 1280, height: 900 });
    win.webContents.on('console-message', event => {
      if (event.level === 'error') console.error(event.sourceId, event.lineNumber, event.message);
    });
    const run = code => win.webContents.executeJavaScript(code);
    await win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    await run(`void (window.fixture = (() => {
      const A = { id: 'alice', email: 'alice@example.test' }, B = { id: 'bea', email: 'bea@example.test' };
      const players = { alice: 'Alice Example', bea: 'Bea Example' };
      const profile = PigMainPig.normalize({ name: 'Poppy', breed: 'texel', equipment: { head: 'bow' } });
      const old = { ...__pc.G.pigs[0], id: 955, name: profile.name, skin: PigMainPig.toSkin(profile), mainPig: 'local' };
      __pc.G.pigs.push(old);
      localStorage.setItem('pigcity-main-pig:alice', JSON.stringify({ config: profile, status: 'active' }));
      let signedIn, slowRead, slowWrite, finishRead, finishWrite;
      const calls = [];
      const result = data => ({ data, error: null });
      const rows = {
        players: f => result({ display_name: players[f.id] }),
        player_characters: f => f.player_id === A.id
          ? result({ ...profile, id: 'character-a', breed_code: profile.breed, status: 'active' }) : result(null),
        character_appearance: () => result(profile.appearance),
        character_interests: () => result([]),
        character_equipment: () => result([{ slot: 'head', item_code: 'bow' }])
      };
      const client = {
        auth: { getSession: async () => result({ session: { user: signedIn, access_token: 'token-' + signedIn.id } }) },
        from(table) {
          const filters = {};
          const read = () => table === 'player_characters' && filters.player_id === A.id && slowRead
            ? new Promise(resolve => { finishRead = () => { slowRead = false; resolve(rows[table](filters)); }; })
            : Promise.resolve(rows[table](filters));
          return {
            select() { return this; }, eq(key, value) { filters[key] = value; return this; },
            neq() { return this; }, maybeSingle: read, then(done) { return read().then(done); }
          };
        },
        rpc(name, payload) {
          return { setHeader(key, value) {
            calls.push({ name, payload, key, value });
            if (name === 'link_main_pig_to_town') return Promise.resolve(result(null));
            if (slowWrite) return new Promise(resolve => { finishWrite = () => { slowWrite = false; resolve(result('character-b')); }; });
            return Promise.resolve(result('character-b'));
          } };
        }
      };
      const authenticate = next => { signedIn = next; PigAccount.render(next); return PigAccount.session(next, client); };
      const userMenu = label => {
        PigAccount.menu({ signOut() { authenticate(null); } });
        const button = [...document.querySelectorAll('.mp-menu button')].find(b => b.textContent.startsWith(label));
        if (!button) throw Error('Missing profile action: ' + label);
        button.click();
      };
      const writeName = name => {
        const input = document.querySelector('#mpBody input[placeholder="What is your pig called?"]');
        input.value = name;
        input.dispatchEvent(new Event('input'));
        document.querySelector('#mpSteps button:last-child').click();
        return document.querySelector('#mpNext').onclick();
      };
      const pigs = () => __pc.G.pigs.filter(p => p.mainPig).map(p => ({id:p.id, name:p.name, character:p.mainPig}));
      const saved = id => JSON.parse(localStorage.getItem('pigcity-main-pig:' + id));
      const tick = () => new Promise(resolve => setTimeout(resolve, 0));
      document.querySelector('#tutorial').hidden = true;
      return { A, B, calls, authenticate, userMenu, writeName, pigs, saved, tick,
        waitRead() { slowRead = true; return authenticate(A); },
        waitWrite() { slowWrite = true; return writeName('Clover'); },
        releaseRead() { finishRead(); }, releaseWrite() { finishWrite(); }
      };
    })())`);
    await run(`void (fixture.oldSession = fixture.waitRead())`);
    await run(`fixture.authenticate(fixture.B)`);
    await run(`fixture.releaseRead(); fixture.oldSession`);
    assert.match(await run("document.querySelector('#accountBtn').textContent"), /Hi, Bea!/);
    assert.deepEqual(await run('fixture.pigs()'), [{ id: 955, name: 'Poppy', character: 'local' }]);
    assert.equal(await run("document.querySelector('#mainPigDialog')?.open || false"), false, 'profile waits for the player to open it');

    await run(`fixture.userMenu('🐹 Create'); void (fixture.oldWrite = fixture.waitWrite()); fixture.tick()`);
    assert.deepEqual((await run('fixture.calls'))[0].value, 'Bearer token-bea');
    await run(`fixture.authenticate(fixture.A)`);
    assert.equal(await run("document.querySelector('#mainPigDialog').open"), false);
    await run(`fixture.releaseWrite(); fixture.oldWrite`);
    assert.match(await run("document.querySelector('#accountBtn').textContent"), /Hi, Alice!/);
    assert.equal(await run("fixture.saved('bea').dirty"), true, 'late confirmation leaves other account cache alone');
    assert.deepEqual(await run('fixture.pigs()'), [{ id: 955, name: 'Poppy', character: 'character-a' }]);

    await run(`fixture.authenticate(fixture.B)`);
    await run(`fixture.userMenu('🏡 Move')`);
    const pigs = await run('fixture.pigs()');
    assert.deepEqual(pigs[0], { id: 955, name: 'Poppy', character: 'character-a' });
    assert.equal(pigs[1].character, 'character-b');
    assert.equal(pigs[1].name, 'Clover');
    await run(`fixture.userMenu('📍 Find')`);
    assert.equal(await run('__pc.selectedPig'), pigs[1].id);
    assert.equal((await run('fixture.calls')).filter(call => call.name === 'link_main_pig_to_town').length, 0);
    await run(`(async () => {
      await PigAccount.townSaved('alice', 'town-1', __pc.G);
      await PigAccount.townSaved('bea', 'town-1', { pigs: [__pc.G.pigs.find(p => p.id === 955)] });
      await PigAccount.townSaved('bea', 'town-1', __pc.G);
      await PigAccount.townSaved('bea', 'town-1', __pc.G);
    })()`);
    assert.deepEqual((await run('fixture.calls')).filter(call => call.name === 'link_main_pig_to_town'), [
      { name:'link_main_pig_to_town', payload:{ p_town:'town-1', p_citizen:pigs[1].id }, key:'Authorization', value:'Bearer token-bea' }
    ]);
    await run(`fixture.userMenu('🎮 Play')`);
    assert.equal(await run('__pc.lifeState()?.pig'), pigs[1].id);
    await run('fixture.authenticate(null)');
    assert.match(await run("document.querySelector('#accountBtn').textContent"), /Sign in/);
    assert.deepEqual(await run('fixture.pigs()'), pigs);
    await run('__pc.save()');
    const loaded = new Promise(resolve => win.webContents.once('did-finish-load', resolve));
    win.reload();
    await loaded;
    const recovered = await run('__pc.G.pigs.filter(p => p.mainPig).map(p => ({ id:p.id, name:p.name, character:p.mainPig }))');
    assert.deepEqual(recovered, pigs);
    console.log('PASS Main Pig browser profile: late account reads and writes, legacy adoption, separate citizens, locating, Pig Life, cloud membership, sign-out and reload');
    app.exit(0);
  } catch (error) {
    console.error(error);
    app.exit(1);
  }
});
