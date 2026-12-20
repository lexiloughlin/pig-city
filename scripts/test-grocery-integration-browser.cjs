'use strict';
// Exercise the actual town, stock manager, Pig Life shop and bag in a disposable browser save.
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const profilePath = fs.mkdtempSync(path.join(os.tmpdir(), 'pigcity-grocery-integration-'));
app.setPath('userData', profilePath);
app.on('quit', () => fs.rmSync(profilePath, { recursive: true, force: true }));

app.whenReady().then(async () => {
  let win, code = 0;
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { backgroundThrottling: false } });
    const wc = win.webContents, errors = [];
    wc.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed|ReferenceError|TypeError/.test(event.message)) errors.push(event.message);
    });
    const run = async expression => {
      const result = await wc.executeJavaScript(`(async()=>{try { return {ok:true,value:await (${expression})}; } catch(e) {return {ok:false,error:e.stack||String(e)};} })()`);
      if (!result.ok) throw Error(result.error);
      return result.value;
    };
    const load = () => win.loadFile(path.join(__dirname,'../index.html'), { query: { debug:'1', paused:'1' } });
    await load();
    const fixture = await run(`(() => {
      const pc=__pc, G=pc.G;
      pc.pause(); PigOpening.stop(); document.getElementById('tutorial').hidden=true;
      const pig=G.pigs[0]; pig.trackingId ||= crypto.randomUUID();
      const x=Array.from({length:36},(_,i)=>i+2).find(x=>!pc.at('home',x,11)&&!G.roads.home.includes(x+',11')&&!G.paths.home.includes(x+',11'));
      if(x==null) throw Error('No available fixture plot beside the Home Town road.');
      const shop={type:'store',x,y:11,t:0,trackingId:crypto.randomUUID()};
      G.buildings.push(shop); pc.markGround();
      const resident=PigLife.profile(G,pig.id);
      Object.assign(resident,{coins:50,meals:40,water:45,joy:50,energy:85,tutorial:'done',inside:'home:store:'+x+':11'});
      const wallet=PigLife.wallet(G,pig);
      Object.assign(wallet,{balance:50,openingBalance:50,operations:[]});
      G.coins=200; pc.save();
      const [apple]=Object.entries(PigGroceryCatalog.catalog).find(([,p])=>p.name==='Gala apples'&&p.department==='Produce');
      const [water]=Object.entries(PigGroceryCatalog.catalog).find(([,p])=>p.name==='Spring water'&&p.department==='Beverages');
      return {shopId:shop.trackingId,pigId:pig.id,pigTrackingId:pig.trackingId,apple,water,
        products:PigStoreInventory.productsForShop('store').length};
    })()`);
    const {shopId,pigId,pigTrackingId,apple,water,products} = fixture;
    assert.equal(products,1511,'the General Store offers every imported SKU and its legacy bouquet');
    const state = () => run(`(() => {
      const G=__pc.G, pig=G.pigs.find(p=>p.id===${pigId}), shop=G.buildings.find(b=>b.trackingId===${JSON.stringify(shopId)}), p=PigLife.profile(G,pig.id);
      const keys=G.storeV1?.shops?.[shop.trackingId]||{};
      return {coins:G.coins,wallet:PigLife.wallet(G,pig),profile:{coins:p.coins,meals:p.meals,water:p.water,joy:p.joy,inside:p.inside},
        stock:{apple:PigStoreInventory.stockFor(G,shop,${JSON.stringify(apple)}),water:PigStoreInventory.stockFor(G,shop,${JSON.stringify(water)})},
        shelfKeys:Object.keys(keys).sort(),bag:PigStoreInventory.pigBag(G,pig)||{},moves:G.storeV1?.moves||[],
        shopTrackingId:shop.trackingId,pigTrackingId:pig.trackingId,
        buildings:[...G.buildings,...G.city].filter(b=>b!==shop).map(b=>({type:b.type,x:b.x,y:b.y,id:b.trackingId,house:b.house,room:b.room})),
        saved:G.storeV1||null,problem:__pc.saveProblem};
    })()`);
    const snapshot = async () => run(`(() => ({open:document.getElementById('groceryShopDialog').open,status:document.getElementById('groceryShopStatus').textContent,
      count:document.getElementById('groceryShopCount').textContent,wallet:document.getElementById('groceryShopWallet').textContent,
      walletLabel:document.getElementById('groceryShopWalletLabel').textContent,mode:document.getElementById('groceryShopMode').textContent}))()`);
    const openManager = () => run(`(() => {const pc=__pc,b=pc.G.buildings.find(b=>b.trackingId===${JSON.stringify(shopId)});
      pc.setView('home');pc.select(b);const button=document.getElementById('bGrocery');if(button.hidden)throw Error('Building stock manager button unavailable');button.click();})()`);
    const findSku = sku => run(`(() => {const input=document.getElementById('groceryShopSearch');input.value=${JSON.stringify(sku)};input.dispatchEvent(new Event('input',{bubbles:true}));
      const cards=[...document.querySelectorAll('#groceryShopProducts .grocery-product')];if(cards.length!==1||cards[0].dataset.sku!==${JSON.stringify(sku)})throw Error('Expected one exact product card: '+cards.length);
      return cards[0].textContent;})()`);
    const act = async (sku, action) => run(`(async()=>{const selector='#groceryShopProducts button[data-action="${action}"][data-sku="${sku}"]';
      const button=document.querySelector(selector);if(!button||button.disabled)throw Error('Unavailable action: '+selector);
      button.click();const status=document.getElementById('groceryShopStatus');
      for(let i=0;i<100;i++){await new Promise(r=>setTimeout(r,15));if(!document.getElementById('groceryShopClose').disabled&&status.textContent!=='Updating groceries…')break;}
      if(status.classList.contains('is-error')||document.getElementById('groceryShopClose').disabled)throw Error('Grocery action failed: '+status.textContent);
      return status.textContent;})()`);
    const closeDialog = () => run(`(async()=>{document.getElementById('groceryShopClose').click();for(let i=0;i<30&&document.getElementById('groceryShopDialog').open;i++)await new Promise(r=>setTimeout(r,10));await new Promise(r=>setTimeout(r,25));})()`);

    const initial = await state();
    await openManager();
    const manager = await snapshot();
    assert.equal(manager.open,true); assert.equal(manager.walletLabel,'Town treasury'); assert.match(manager.mode,/stock manager/i);
    assert.match(manager.count,/1,511 items/);
    assert.match(await findSku(apple),/Gala apples.*Produce.*Apples.*lb.*12 in stock.*Reorder at 4/s);
    assert.equal(await run("document.querySelector('#groceryShopProducts [data-action=restock]').disabled"),true);
    const browsed = await state();
    assert.deepEqual(browsed.shelfKeys,initial.shelfKeys,'browsing does not allocate hundreds of inventory rows');
    await closeDialog();

    const entered = await run(`(async()=>{const $=id=>document.getElementById(id), pc=__pc;
      $('pigLifeToggle').click();$('pigLifeResident').value=${pigId};$('pigLifeChooser').querySelector('[value=play]').click();
      for(let i=0;i<60&&!pc.lifeState();i++)await new Promise(r=>setTimeout(r,10));pc.pause();
      const p=PigLife.profile(pc.G,${pigId});Object.assign(p,{meals:40,water:45,joy:50});pc.stepLife(0);
      const action=[...$('lifeActions').children].find(button=>button.textContent.includes('Browse shop'));if(!action)throw Error('Missing Browse shop action: '+$('lifeActions').textContent);
      action.click();return {inside:pc.lifeState()?.inside,pig:pc.lifeState()?.pig};})()`);
    assert.deepEqual(entered,{inside:'store',pig:pigId});
    const residentShop = await snapshot();
    assert.equal(residentShop.open,true);assert.equal(residentShop.walletLabel,'Resident wallet');assert.match(residentShop.wallet,/50/);
    const before = await state();
    await findSku(apple);
    assert.match(await act(apple,'buy'),/Bought Gala apples.*kept in your bag/);
    assert.match(await act(apple,'buy'),/Bought Gala apples/);
    await findSku(water);
    assert.match(await act(water,'buy'),/Bought Spring water/);
    const purchased = await state();
    assert.equal(purchased.coins,before.coins,'resident purchases leave the town treasury unchanged');
    assert.equal(purchased.profile.coins,41); assert.equal(purchased.wallet.balance,41);
    assert.equal(purchased.wallet.operations.length,3);
    assert.ok(purchased.wallet.operations.every(move=>move.kind==='purchase'&&move.amount===-3));
    assert.deepEqual(purchased.stock,{apple:10,water:11});
    assert.deepEqual(purchased.bag,{[apple]:2,[water]:1});
    assert.deepEqual(purchased.shelfKeys,[apple,water,'flower_bouquet'].sort(),'only changed imported stock and the legacy default are saved');
    assert.deepEqual({meals:purchased.profile.meals,water:purchased.profile.water,joy:purchased.profile.joy}, {meals:40,water:45,joy:50},'purchasing groceries keeps them in the bag until used');
    assert.deepEqual(purchased.buildings,before.buildings);

    await run("document.getElementById('groceryShopBagTab').click()");
    assert.match(await findSku(water),/Spring water.*1 in bag.*Water \+16/s);
    assert.match(await act(water,'consume'),/Enjoyed Spring water/);
    await findSku(apple);
    assert.match(await act(apple,'consume'),/Enjoyed Gala apples/);
    const consumed=await state();
    assert.equal(consumed.profile.meals,48);assert.equal(consumed.profile.water,61);assert.equal(consumed.profile.joy,57);
    assert.deepEqual(consumed.bag,{[apple]:1,[water]:0});
    assert.equal(consumed.profile.coins,41);assert.equal(consumed.coins,before.coins);
    assert.equal(consumed.moves.length,5);
    await closeDialog();
    await run(`(() => {const action=[...document.getElementById('lifeActions').children].find(button=>button.textContent.includes('My grocery bag'));if(!action)throw Error('Missing Pig Life bag action');action.click();})()`);
    assert.match(await snapshot().then(s=>s.mode),/groceries/);
    assert.match(await findSku(apple),/Gala apples.*1 in bag/s);
    await closeDialog();
    await run(`(() => {document.getElementById('pigLifeToggle').click();__pc.pause();})()`);

    await openManager();
    assert.match(await findSku(apple),/10 in stock/);
    assert.match(await act(apple,'restock'),/Restocked 2 × Gala apples for 4 coins/);
    assert.equal(await run("document.querySelector('#groceryShopProducts [data-action=restock]').disabled"),true);
    const restoredStock=await state();
    assert.equal(restoredStock.coins,before.coins-4,'supplier cost is paid once from town coins');
    assert.equal(restoredStock.wallet.balance,41);assert.equal(restoredStock.profile.coins,41);
    assert.deepEqual(restoredStock.stock,{apple:12,water:11});
    assert.equal(restoredStock.moves.length,6);
    assert.deepEqual(restoredStock.buildings,before.buildings);
    await closeDialog();
    await run('__pc.save()');
    const saved=await state();
    const observed=await run(`(async()=>{const data=await pigTown.tracking.exportData();return data.events.filter(e=>['resident_purchase','resident_purchase_consumed','grocery_restocked'].includes(e.kind));})()`);
    assert.equal(observed.filter(e=>e.kind==='resident_purchase').length,3);
    assert.equal(observed.filter(e=>e.kind==='resident_purchase_consumed').length,2);
    assert.equal(observed.filter(e=>e.kind==='grocery_restocked').length,1);
    assert.equal(new Set(observed.map(e=>e.event_id||e.id)).size,6);
    assert.ok(observed.filter(e=>e.kind!=='grocery_restocked').every(e=>e.entity_id===pigTrackingId));
    assert.ok(observed.filter(e=>e.kind!=='resident_purchase_consumed').every(e=>e.data.shop_tracking_id===shopId));

    await load();
    await run('__pc.pause()');
    const reopened=await state();
    assert.equal(reopened.shopTrackingId,shopId);assert.equal(reopened.pigTrackingId,pigTrackingId);
    assert.deepEqual(reopened.saved,saved.saved);assert.deepEqual(reopened.wallet,saved.wallet);
    assert.deepEqual(reopened.profile,saved.profile);assert.equal(reopened.coins,saved.coins);
    assert.deepEqual(reopened.buildings,saved.buildings);assert.equal(reopened.problem,'');
    await openManager();assert.match(await findSku(apple),/12 in stock/);await closeDialog();
    assert.deepEqual(errors,[]);
    console.log('PASS grocery browser integration: actual stock manager and Pig Life shop, sparse shelves, independent wallets, food and drink use, paid restock, history and exact reload');
  } catch(error) { console.error(error); code=1; }
  finally { if(win)win.destroy();app.exit(code); }
});
