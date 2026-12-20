'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'assets', 'cloud.js'), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));

function harness({link = null, towns = [], rpc, pull, use = () => true, history, archive = () => {}, prepareRestore = () => {}, publishShare = () => {}, applyStoreReceipt = () => ({})}) {
  const values = new Map(link ? [['pigcity-cloud', JSON.stringify(link)]] : []);
  const timers = new Map(), intervals = [], handlers = {}, elements = {};
  let nextTimer = 0, auth, state = {pigs:[],buildings:[]};
  for (const id of ['cloudBtn', 'cloudStatus', 'cloudBox', 'cloudHistoryBtn']) {
    elements[id] = { textContent: '', hidden: true, addEventListener(name, listener) { this[name] = listener; } };
  }
  const client = {
    auth: {onAuthStateChange(callback){auth = callback;}, getSession: async () => ({ data: { session: { access_token: "test-token", user: { id: "user-a" } } } })},
    from(table){
      if (table === 'city_shares') return { insert(row) { publishShare(row); return { select: () => ({ single: async () => ({data: {id: 'share-id'}, error: null}) }) }; } };
      if (table === 'town_versions') return { select(columns) {
        if (columns === 'state') return { eq: () => ({ eq: () => ({ single: async () => ({ data: { state: history.state } }) }) }) };
        return { eq: () => ({ order: () => ({ limit: async () => ({ data: history.versions }) }) }) };
      } };
      return {select(){return {
        async order(){return {data:towns, error:null};},
        eq(){return {single:pull};}
      };}};
    },
    rpc
  };
  const town = {
    text:()=>JSON.stringify(state),
    summary:()=>({name:'Test',pigs:0,buildings:0,coins:0}),
    askYes:async()=>true, valid:()=>true, use, toast(){},
    tellBox(message) { handlers.message = message; },
    chooseCheckpoint: async (title, entries) => entries[0],
    prepareRestore, archive, applyStoreReceipt,
    describe: () => ({ name: 'Checkpoint', pigs: 0, buildings: 0 }),

  };
  const context = {
    window:{pigTown:town,supabase:{createClient:()=>client}},
    document:{
      getElementById:id=>elements[id],
      createElement:()=>({}),
      head:{appendChild:script=>script.onload()},
      addEventListener:(name,fn)=>{handlers[name]=fn;}
    },
    localStorage:{
      getItem:key=>values.get(key) || null,
      setItem:(key,value)=>values.set(key,value),
      removeItem:key=>values.delete(key),
    },
    navigator:{onLine:true,clipboard:{writeText:async()=>{}}}, location:{origin:'https://example.test',pathname:'/',search:''}, URLSearchParams,
    console:{warn(){}},
    setTimeout:fn=>{const id=++nextTimer;timers.set(id,fn);return id;},
    clearTimeout:id=>timers.delete(id),
    setInterval:fn=>intervals.push(fn),
    addEventListener:(name,fn)=>{handlers[name]=fn;},
  };
  vm.runInNewContext(source,context);
  return {
    elements, values, timers, intervals, handlers,
    storeCommand: (name, args) => context.window.pigCloud.storeCommand(name,args),
    detach: () => context.window.pigCloud.detach(),
    publish: () => context.window.pigCityShare.publish(),
    setState(value){state=value;},
    signIn(){auth('SIGNED_IN',{user:{id:'user-a',email:'test@example.test'}});},
    runTimer(){const [id,fn] = timers.entries().next().value;timers.delete(id);fn();}
  };
}

async function main() {
  const town = {id:'town-a',version:1,updated_at:new Date().toISOString(),pig_count:0,building_count:0};
  let calls = 0;
  const h = harness({
    link:{user:'user-a',town:'town-a',version:1},towns:[town],
    rpc:async()=>++calls===1?{error:{message:'server unavailable'}}:{data:2,error:null}
  });
  h.signIn();h.runTimer();await settle();
  h.intervals[0]();await settle();
  assert.match(h.elements.cloudStatus.textContent,/server unavailable/);
  assert.equal(h.timers.size,1);
  h.runTimer();await settle();
  assert.equal(calls,2);
  assert.equal(JSON.parse(h.values.get('pigcity-cloud')).version,2);
  assert.match(h.elements.cloudStatus.textContent,/Saved to the cloud/);

  let finishSave;
  const pending=harness({
    link:{user:'user-a',town:'town-a',version:1},towns:[town],
    rpc:()=>new Promise(resolve=>{finishSave=resolve;})
  });
  pending.signIn();pending.runTimer();await settle();
  pending.intervals[0]();
  pending.setState({pigs:[],buildings:[],coins:10});
  finishSave({data:2,error:null});await settle();
  assert.match(pending.elements.cloudStatus.textContent,/Changes waiting to save/);

  const oldLink={user:'other-user',town:'old-town',version:3};
  const failedPull=harness({link:oldLink,towns:[town],pull:async()=>({data:{state:{},version:1},error:null}),use:()=>false});
  failedPull.signIn();failedPull.runTimer();await settle();
  assert.deepEqual(JSON.parse(failedPull.values.get('pigcity-cloud')),oldLink);
  assert.match(failedPull.elements.cloudStatus.textContent,/could not be saved on this device/);
  const history = {
    state: { pigs: [], buildings: [], townName: 'Checkpoint' },
    versions: [3, 2].map(version => ({ version, saved_at: new Date().toISOString(), reason: 'autosave' })),
  };
  const callsInOrder = [];
  const linkedTown = { user: 'user-a', town: 'town-a', version: 3 };
  const restoreConfig = {
    link: linkedTown, towns: [{ ...town, version: 3 }], history,
    archive() { callsInOrder.push('archive'); },
    rpc: async (name, payload) => {
      callsInOrder.push(name);
      assert.equal(payload.p_town_id, 'town-a');
      assert.equal(payload.p_version, 2);
      assert.equal(payload.p_expected_version, 3);
      return { data: 4 };
    },
    use(text, options) {
      callsInOrder.push('use');
      assert.equal(JSON.parse(text).townName, 'Checkpoint');
      assert.equal(options.alreadyArchived, true);
      assert.equal(options.preserveCloud, true);
      return true;
    },
  };
  const restore = harness(restoreConfig);
  restore.signIn(); restore.runTimer(); await settle();
  assert.equal(restore.elements.cloudHistoryBtn.hidden, false);
  await restore.elements.cloudHistoryBtn.click();
  assert.deepEqual(callsInOrder, ['archive', 'restore_town', 'use']);
  assert.equal(JSON.parse(restore.values.get('pigcity-cloud')).version, 4);

  callsInOrder.length = 0;
  const noStorage = harness({ ...restoreConfig, archive() { throw Error('Storage full'); } });
  noStorage.signIn(); noStorage.runTimer(); await settle();
  await noStorage.elements.cloudHistoryBtn.click();
  assert.deepEqual(callsInOrder, []);
  assert.match(noStorage.handlers.message, /Storage full/);
  assert.deepEqual(JSON.parse(noStorage.values.get('pigcity-cloud')), linkedTown);

  const remoteRestored = harness({ ...restoreConfig, use: () => false });
  remoteRestored.signIn(); remoteRestored.runTimer(); await settle();
  await remoteRestored.elements.cloudHistoryBtn.click();
  assert.deepEqual(callsInOrder, ['archive', 'restore_town']);
  assert.match(remoteRestored.handlers.message, /restored in the cloud/);
  assert.deepEqual(JSON.parse(remoteRestored.values.get('pigcity-cloud')), linkedTown);
  await remoteRestored.intervals[0](); await settle();
  assert.deepEqual(callsInOrder, ['archive', 'restore_town']);
  callsInOrder.length = 0;

  const newerVersion = harness({ ...restoreConfig, prepareRestore() { throw Error('Update Pig City'); } });
  newerVersion.signIn(); newerVersion.runTimer(); await settle();
  await newerVersion.elements.cloudHistoryBtn.click();
  assert.deepEqual(callsInOrder, []);
  assert.match(newerVersion.handlers.message, /Update Pig City/);
  newerVersion.detach();
  newerVersion.intervals[0](); await settle();
  assert.equal(newerVersion.values.has('pigcity-cloud'), false);
  assert.deepEqual(callsInOrder, []);
  const privateTown = {
    pigs: [{ id: 1, name: 'Mochi', mailRun: { office: 'post-1', ids: [7], i: 0 } }],
    buildings: [{ type: 'post', post: { cash: 23 } }, { type: 'haymill', mill: { cash: 40 } }],
    city: [{ type: 'post', post: { accepted: 4 } }],
    park: { rides: [{ type: 'post', post: { delivered: 1 } }] },
    postV1: { items: [{ text: 'PRIVATE DELIVERY', from: { name: 'Sender' }, to: { name: 'Recipient' } }] },
    storeV1: { version: 1, shops: { privateShop: { berry_bun: 3 } }, pigs: { privatePig: { berry_bun: 1 } }, moves: [] },
    tracking: { town_id: 'tracking-town' },
  };
  let published;
  const sharing = harness({ link: linkedTown, towns: [{ ...town, version: 3 }], publishShare(row) { published = JSON.parse(JSON.stringify(row)); } });
  sharing.setState(privateTown);
  sharing.signIn();
  await sharing.publish();
  assert.equal(published.owner_id, 'user-a');
  assert.deepEqual(published.state, {
    pigs: [{ id: 1, name: 'Mochi' }], buildings: [{ type: 'post' }, { type: 'haymill', mill: { cash: 40 } }],
    city: [{ type: 'post' }], park: { rides: [{ type: 'post' }] },
  }, 'the only payload publicly shared excludes postal content, routes and private accounts');
  assert.equal(privateTown.postV1.items[0].text, 'PRIVATE DELIVERY');
  assert.equal(privateTown.pigs[0].mailRun.ids[0], 7);
  assert.equal(privateTown.buildings[0].post.cash, 23);
  assert.equal(privateTown.storeV1.pigs.privatePig.berry_bun, 1);
  // A request whose response is lost after commit must replay the same operation
  // and expected version, without posting a later autosave or a second debit.
  let storeAttempts = 0, applications = 0, storeSaves = 0, requestBefore;
  const operationId = '12345678-1234-4234-8234-123456789abc';
  const groceries = harness({
    link: {user:'user-a',town:'town-a',version:1}, towns:[town],
    applyStoreReceipt(name, receipt) { applications++; assert.equal(name,'purchase_town_store_product'); assert.equal(receipt.operation_id,operationId); return { id: operationId }; },
    rpc: async (name, payload) => {
      if (name === 'save_town') {storeSaves++; return {data:2,error:null};}
      assert.equal(name,'purchase_town_store_product');
      if (++storeAttempts === 1) { requestBefore = {...payload}; return { error:{message:'Network response lost'} }; }
      assert.deepEqual({...payload},requestBefore);
      return {data:{town_id:'town-a',operation_id:operationId,result_version:3,replayed:true},error:null};
    }
  });
  groceries.signIn();groceries.runTimer();await settle();
  const purchaseArgs={p_operation_id:operationId,p_pig_tracking_id:'pig-a',p_shop_tracking_id:'store-a',p_sku:'grocery_test',p_simulation_time:0};
  await assert.rejects(groceries.storeCommand('purchase_town_store_product',purchaseArgs), error => error.message === 'Network response lost');
  assert.equal(applications,0);
  assert.equal(storeSaves,1);
  const persisted=JSON.parse(groceries.values.get('pigcity-store-operation:user-a:town-a'));
  assert.equal(persisted.args.p_expected_version,2);
  const acknowledged=await groceries.storeCommand('purchase_town_store_product',{...purchaseArgs,p_operation_id:'87654321-1234-4234-8234-123456789abc'});
  assert.equal(acknowledged.receipt.replayed,true);
  assert.equal(acknowledged.result.id,operationId);
  assert.equal(storeAttempts,2);
  assert.equal(applications,1);
  assert.equal(storeSaves,1);
  assert.equal(groceries.values.has('pigcity-store-operation:user-a:town-a'),false);
  assert.equal(JSON.parse(groceries.values.get('pigcity-cloud')).version,3);
  console.log('PASS cloud saves: failed save retry, pending changes, and failed cloud restore preserves link, validated cloud restore, quota and future checkpoints, local detach, private mailbox omitted from share');
}

main().catch(error=>{console.error(error);process.exitCode=1;});
