'use strict';
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pigcity-grocery-ui-'));
app.setPath('userData', profile);
app.on('window-all-closed', () => {});
app.on('quit', () => fs.rmSync(profile, { recursive: true, force: true }));

app.whenReady().then(async () => {
  let win, exitCode = 0;
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1440, height: 900, webPreferences: { backgroundThrottling: false } });
    const wc = win.webContents;
    wc.on('console-message', event => { if (/Uncaught|init failed|draw failed|update failed/.test(event.message)) errors.push(event.message); });
    const run = code => wc.executeJavaScript(code);
    await win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    await run(`__pc.pause(); PigOpening.run = () => false; PigOpening.stop(); document.getElementById('tutorial').hidden = true;`);
    const result = await run(`(async () => {
      const $ = id => document.getElementById(id), verify = (ok, message) => { if (!ok) throw Error(message); };
      const products = Object.entries(PigGroceryCatalog.catalog).map(([sku, product]) => ({...product, sku}));
      const [apple, soldOut] = products;
      const water = products.find(p => p.department === 'Beverages' && p.water > 0);
      const bySku = new Map(products.map(p => [p.sku, p]));
      bySku.set('flower_bouquet', {sku: 'flower_bouquet', name: 'Flower Bouquet', category: 'Flowers', unit: 'bunch', ic: '💐'});
      const stocks = Object.fromEntries(products.map(p => [p.sku, p.stock]));
      stocks[apple.sku] = apple.reorderAt; stocks[soldOut.sku] = 0;
      let wallet = 100, treasury = 1000, purchaseCount = 0, consumeCount = 0, restockCount = 0, closed = 0;
      const bag = {flower_bouquet: 1};
      const wait = () => new Promise(resolve => setTimeout(resolve, 30));
      const common = { shopName: 'Test Miso Market', cityName: 'Job City', getProducts: () => products, getStock: sku => stocks[sku], onClose: () => closed++ };
      const resident = {...common, residentName:'Poppy', getWallet: () => wallet, getBag: () => bag, getProduct: sku => bySku.get(sku), canBuy: true, canUse: sku => sku !== 'flower_bouquet',
        async buy(sku) { await wait(); const p = bySku.get(sku); if (wallet < p.price || stocks[sku] < 1) return {ok:false,message:'Purchase rejected'}; wallet -= p.price; stocks[sku]--; bag[sku] = (bag[sku] || 0) + 1; purchaseCount++; return {ok:true,message:'Purchased '+p.name}; },
        async consume(sku) { await wait(); if (!bag[sku]) return {ok:false,message:'Bag is empty'}; bag[sku]--; consumeCount++; return {ok:true,message:'Used '+bySku.get(sku).name}; }
      };
      const controls = { search(value) { $('groceryShopSearch').value=value; $('groceryShopSearch').dispatchEvent(new Event('input',{bubbles:true})); }, choose(id,value) { $(id).value=value; $(id).dispatchEvent(new Event('change',{bubbles:true})); }, card(sku) { return [...$('groceryShopProducts').children].find(c=>c.dataset.sku===sku); }, action(sku) { return this.card(sku)?.querySelector('button'); } };
      verify(products.length===1510,'Workbook catalog size changed');
      verify(PigGroceryShop.open(resident), 'Shop could not open');
      verify($('groceryShopDialog').open && document.activeElement===$('groceryShopSearch'), 'Dialog or initial keyboard focus missing');
      verify($('groceryShopTitle').textContent==='Test Miso Market' && $('groceryShopLocation').textContent.includes('Job City'), 'Shop identity missing');
      verify($('groceryShopProducts').children.length===24 && $('groceryShopCount').textContent.includes('1,510'), 'Catalog pagination or count incorrect');
      verify($('groceryShopDepartments').children.length===18, 'All 17 departments expected');
      verify(controls.card(apple.sku).textContent.includes(apple.unit) && controls.card(apple.sku).textContent.includes('Low stock') && controls.card(apple.sku).textContent.includes('Reorder at '+apple.reorderAt), 'Product details missing');
      verify(controls.action(soldOut.sku).disabled, 'Sold-out shelf allows purchase');
      $('groceryShopNext').click(); verify($('groceryShopPage').textContent.startsWith('2 /') && !controls.card(apple.sku), 'Next did not change page');
      $('groceryShopPrev').click(); verify(controls.card(apple.sku), 'Previous did not restore first page');
      document.querySelector('[data-department="Beverages"]').click();
      verify($('groceryShopDepartment').value==='Beverages' && [...$('groceryShopCategory').options].some(o=>o.value==='Water'), 'Department/category filters not linked');
      controls.choose('groceryShopCategory','Water');
      controls.search(water.sku); verify(controls.card(water.sku) && $('groceryShopProducts').children.length===1, 'Search did not find exact filtered SKU');
      controls.search('nonexistent product 0000'); verify(!$('groceryShopEmpty').hidden && !$('groceryShopProducts').children.length, 'Empty search state missing');
      controls.search(''); controls.choose('groceryShopDepartment',''); controls.choose('groceryShopAvailability','out_of_stock');
      verify($('groceryShopProducts').children.length===1 && controls.card(soldOut.sku), 'Sold-out filter is incorrect');
      controls.choose('groceryShopAvailability','low_stock'); verify(controls.card(apple.sku) && controls.card(soldOut.sku), 'Reorder filter is incorrect');
      controls.choose('groceryShopAvailability','all'); controls.search(apple.sku);
      const stockBefore = stocks[apple.sku], buy = controls.action(apple.sku);
      verify(controls.card(apple.sku).querySelector('.grocery-product-price').textContent===apple.price+' 🪙', 'Exact retail price missing');
      buy.click(); buy.click(); verify(!PigGroceryShop.close() && $('groceryShopDialog').open, 'Closing during a pending purchase unpaused the modal'); await wait(); await wait();
      verify(purchaseCount===1 && wallet===100-apple.price && stocks[apple.sku]===stockBefore-1 && bag[apple.sku]===1, 'Double action or purchase state incorrect');
      verify($('groceryShopWallet').textContent===wallet+' 🪙' && $('groceryShopStatus').textContent.includes('Purchased'), 'Wallet or purchase feedback stale');
      $('groceryShopBagTab').click();
      verify($('groceryShopBagTab').getAttribute('aria-pressed')==='true' && controls.action('flower_bouquet').disabled, 'Bag or canUse callback missing');
      verify(controls.card(apple.sku).textContent.includes('1 in bag'), 'Purchased item not in bag');
      controls.action(apple.sku).click(); await wait(); await wait();
      verify(consumeCount===1 && !controls.card(apple.sku) && bag[apple.sku]===0 && wallet===100-apple.price, 'Consume did not refresh bag correctly');
      $('groceryShopBrowseTab').click(); controls.search(apple.sku); wallet = 0; PigGroceryShop.refresh();
      verify(controls.action(apple.sku).disabled, 'Unaffordable product allows buy');
      $('groceryShopClose').click(); verify(closed===1 && !$('groceryShopDialog').open, 'Close callback incorrect');
      verify(PigGroceryShop.open({...common, canBuy:false}), 'Builder preview could not open');
      await wait(); verify($('groceryShopDialog').open, 'Queued close event closed new dialog');
      verify($('groceryShopBagTab').hidden && controls.action(apple.sku).disabled, 'Builder preview allows shopping');
      PigGroceryShop.close();
      verify(PigGroceryShop.open({...resident, shopName:'Personal Bag', getProducts:()=>[], initialTab:'bag'}), 'Personal bag without a shop could not open');
      verify($('groceryShopBrowseTab').hidden && $('groceryShopBagTab').getAttribute('aria-pressed')==='true' && controls.card('flower_bouquet'), 'Standalone bag is missing saved items');
      PigGroceryShop.close();
      const manager = {...common, getTownCoins: () => treasury, canRestock: true, async restock(sku) { await wait(); const p = bySku.get(sku); const cost=(p.stock-stocks[sku])*p.unitCost; if(cost<=0 || treasury<cost)return {ok:false,message:'Restock rejected'}; treasury-=cost; stocks[sku]=p.stock; restockCount++; return {ok:true,message:'Shelf restocked'}; }};
      verify(PigGroceryShop.open(manager),'Manager could not open');
      const restoreCost = (apple.stock-stocks[apple.sku])*apple.unitCost;
      verify(controls.action(apple.sku).dataset.action==='restock' && controls.action(apple.sku).textContent.includes(String(restoreCost)), 'Restock cost incorrect');
      controls.action(apple.sku).click(); await wait(); await wait();
      verify(treasury===1000-restoreCost && stocks[apple.sku]===apple.stock && restockCount===1 && controls.action(apple.sku).disabled, 'Restock or capacity state incorrect');
      return { products:products.length, purchaseCount, consumeCount, restockCount, closed };
    })()`);
    assert.deepEqual(result, { products:1510, purchaseCount:1, consumeCount:1, restockCount:1, closed:3 });
    if (process.argv[3]) {
      await new Promise(resolve => setTimeout(resolve, 150));
      fs.writeFileSync(process.argv[3], (await wc.capturePage()).toPNG());
    }
    // Native keyboard cancel exercises the modal without invoking game hotkeys.
    wc.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' }); wc.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    await new Promise(resolve => setTimeout(resolve, 50));
    assert.equal(await run('PigGroceryShop.isOpen()'), false, 'Escape did not close the modal');
    await run(`PigGroceryShop.open({shopName:'Mobile shelves',cityName:'Home Town',getProducts:()=>Object.entries(PigGroceryCatalog.catalog).map(([sku,p])=>({...p,sku})),getStock:sku=>PigGroceryCatalog.catalog[sku].stock,canBuy:false})`);
    win.setContentSize(390, 844);
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(await run(`(()=>{const d=document.getElementById('groceryShopDialog'), r=d.getBoundingClientRect(), scroll=document.getElementById('groceryShopScroll');return r.width<=innerWidth && r.height<=innerHeight && scroll.clientHeight>100 && scroll.scrollWidth<=scroll.clientWidth+1 && getComputedStyle(document.getElementById('groceryShopDepartmentField')).display!=='none';})()`), true, 'Mobile dialog or filters overflowed');
    if (process.argv[2]) fs.writeFileSync(process.argv[2], (await wc.capturePage()).toPNG());
    assert.deepEqual(errors, []);
    console.log('PASS grocery shop browser: catalog, filters, 24-item pagination, stock and price, async purchase, bag, authorization display, restock, native Escape, mobile viewport');
  } catch (error) {
    console.error(error, errors); exitCode = 1;
  } finally {
    win?.destroy(); app.exit(exitCode);
  }
});
