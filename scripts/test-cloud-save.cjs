'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'assets', 'cloud.js'), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));

function harness({link = null, towns = [], rpc, pull, use = () => true, history, archive = () => {}, prepareRestore = () => {}, publishShare = () => {}, applyStoreReceipt = () => ({}), askYes = async () => true, getSession, storeItem = () => {}, removeItem = () => {}, createTown = () => ({id:'new-town',version:1}), interrupted = false}) {
  const values = new Map(link ? [['pigcity-cloud', JSON.stringify(link)]] : []);
  if (interrupted) values.set('pigcity-cloud-loading','1');
  const timers = new Map(), intervals = [], handlers = {}, elements = {};
  let nextTimer = 0, auth, authUser = null, state = {pigs:[],buildings:[]};
  for (const id of ['cloudBtn', 'cloudStatus', 'cloudBox', 'cloudHistoryBtn']) {
    elements[id] = { textContent: '', hidden: true, addEventListener(name, listener) { this[name] = listener; } };
  }
  const client = {
    auth: {onAuthStateChange(callback){auth = callback;}, getSession: () => getSession ? getSession(authUser) : Promise.resolve({ data: { session: authUser && { access_token: 'test-token', user: authUser } } })},
    from(table){
      if (table === 'city_shares') return { insert(row) { publishShare(row); return { select: () => ({ single: async () => ({data: {id: 'share-id'}, error: null}) }) }; } };
      if (table === 'town_versions') return { select(columns) {
        if (columns === 'state') return { eq: () => ({ eq: () => ({ single: async () => ({ data: { state: history.state } }) }) }) };
        return { eq: () => ({ order: () => ({ limit: async () => ({ data: history.versions }) }) }) };
      } };
      return {insert(row){return { select: () => ({ single: async () => ({ data: createTown(row) }) }) };}, select(){return {
        async order(){return {data:towns, error:null};},
        eq(_field,id){return {single:pull || (async () => ({data:towns.find(t=>t.id===id),error:null}))};}
      };}};
    },
    rpc
  };
  const town = {
    text:()=>JSON.stringify(state),
    summary:()=>({name:'Test',pigs:0,buildings:0,coins:0}),
    askYes, valid:()=>true, use, toast(){},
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
      setItem:(key,value)=>{storeItem(key,value);values.set(key,value);},
      removeItem:key=>{removeItem(key);values.delete(key);},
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
    townCommand: (name, args) => context.window.pigCloud.townCommand(name,args),
    pendingCommand: () => context.window.pigCloud.pendingCommand(),
    hasPendingCommand: () => context.window.pigCloud.hasPendingCommand(),
    rpc: (name,args) => context.window.pigCloud.rpc(name,args),
    acceptRPCResult: receipt => context.window.pigCloud.acceptRPCResult(receipt),
    detach: () => context.window.pigCloud.detach(),
    publish: () => context.window.pigCityShare.publish(),
    setState(value){state=value;},
    signIn(id='user-a'){authUser={id,email:'test@example.test'};auth('SIGNED_IN',{user:authUser});},
    signOut(){authUser=null;auth('SIGNED_OUT',null);},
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
  await settle();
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
    pull: async () => {callsInOrder.push('fetch_accepted');return {data:{state:{...history.state,pigLife:{residents:{1:{coins:23}}}},version:4}};},
    use(text, options) {
      callsInOrder.push('use');
      assert.equal(JSON.parse(text).townName, 'Checkpoint');
      assert.equal(JSON.parse(text).pigLife.residents[1].coins,23,'Load the actual accepted checkpoint after authoritative projection reconciliation');
      assert.equal(options.alreadyArchived, true);
      assert.equal(options.preserveCloud, true);
      return true;
    },
  };
  const restore = harness(restoreConfig);
  restore.signIn(); restore.runTimer(); await settle();
  assert.equal(restore.elements.cloudHistoryBtn.hidden, false);
  await restore.elements.cloudHistoryBtn.click();
  assert.deepEqual(callsInOrder, ['archive', 'restore_town', 'fetch_accepted', 'use']);
  assert.equal(JSON.parse(restore.values.get('pigcity-cloud')).version, 4);

  let loadedNewerRestore=false;
  const newerRestore=harness({...restoreConfig,pull:async()=>({data:{state:{pigs:[],buildings:[],townName:'Newer authoritative state'},version:5}}),
    use(text){loadedNewerRestore=JSON.parse(text).townName==='Newer authoritative state';return true;}});
  newerRestore.signIn();newerRestore.runTimer();await settle();await newerRestore.elements.cloudHistoryBtn.click();
  assert.equal(loadedNewerRestore,true);assert.equal(JSON.parse(newerRestore.values.get('pigcity-cloud')).version,5);
  let loadedStaleRestore=false;
  const staleRestore=harness({...restoreConfig,pull:async()=>({data:{state:history.state,version:3}}),use(){loadedStaleRestore=true;return true;}});
  staleRestore.signIn();staleRestore.runTimer();await settle();await staleRestore.elements.cloudHistoryBtn.click();
  assert.equal(loadedStaleRestore,false);assert.match(staleRestore.handlers.message,/restored in the cloud/);
  assert.equal(JSON.parse(staleRestore.values.get('pigcity-cloud')).version,3);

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
  assert.deepEqual(callsInOrder, ['archive', 'restore_town', 'fetch_accepted']);
  assert.match(remoteRestored.handlers.message, /restored in the cloud/);
  assert.deepEqual(JSON.parse(remoteRestored.values.get('pigcity-cloud')), linkedTown);
  await remoteRestored.intervals[0](); await settle();
  assert.deepEqual(callsInOrder, ['archive', 'restore_town', 'fetch_accepted']);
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
    pigLife: { residents: { 1: { coins: 5, xp: 10 } }, wallets: { privatePig: { balance: 5, operations: [{id:'private-operation'}] } } },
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
    pigLife: { residents: { 1: { coins: 5, xp: 10 } } },
  }, 'the only payload publicly shared excludes postal content, routes and private accounts');
  assert.equal(privateTown.postV1.items[0].text, 'PRIVATE DELIVERY');
  assert.equal(privateTown.pigs[0].mailRun.ids[0], 7);
  assert.equal(privateTown.buildings[0].post.cash, 23);
  assert.equal(privateTown.storeV1.pigs.privatePig.berry_bun, 1);
  assert.equal(privateTown.pigLife.wallets.privatePig.operations[0].id, 'private-operation');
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

  // Wallet and household commands use the same journal, including the exact request that was first sent.
  const pendingKey = 'pigcity-store-operation:user-a:town-a';
  const walletArgs = {p_operation_id:operationId,p_pig_tracking_id:'pig-a',p_amount_coins:12,p_kind:'wage',p_simulation_time:123};
  let walletAttempts=0, walletReceiptArgs;
  const wallet = harness({link:{...linkedTown,version:1},towns:[town],
    rpc:async (name,args)=>{
      if(name==='save_town')return {data:2};
      assert.equal(name,'grant_town_resident_wallet');
      assert.equal(args.p_operation_id,operationId);
      assert.equal(args.p_expected_version,2);
      if(++walletAttempts===1)return {error:{code:'08006',message:'Connection lost'}};
      return {data:{town_id:'town-a',operation_id:operationId,result_version:3,replayed:true,balance_after:12}};
    },
    applyStoreReceipt(name,receipt,args){assert.equal(name,'grant_town_resident_wallet');walletReceiptArgs={...args};return {amount:receipt.balance_after};}
  });
  wallet.signIn();wallet.runTimer();await settle();
  await assert.rejects(wallet.townCommand('grant_town_resident_wallet',walletArgs),error=>error.code==='08006');
  assert.equal(wallet.hasPendingCommand(),true);
  assert.equal(wallet.pendingCommand().args.p_simulation_time,123);
  const walletResult=await wallet.townCommand('grant_town_resident_wallet',{...walletArgs,p_operation_id:'87654321-1234-4234-8234-123456789abc'});
  assert.equal(walletResult.recovered,true,'A different wallet operation is not acknowledged by recovering the previous one');
  assert.equal(walletReceiptArgs.p_simulation_time,123);
  assert.equal(walletReceiptArgs.p_amount_coins,12);
  assert.equal(walletResult.result.amount,12);
  assert.equal(wallet.hasPendingCommand(),false);

  let householdApplications=0;
  const household=harness({link:{...linkedTown,version:1},towns:[town],
    rpc:async (name,args)=>name==='save_town'?{data:2}:{data:{town_id:'town-a',operation_id:args.p_operation_id,result_version:2,replayed:true}},
    applyStoreReceipt(name){assert.equal(name,'complete_town_household_chore');householdApplications++;return {};}
  });
  household.signIn();household.runTimer();await settle();
  await household.townCommand('complete_town_household_chore',{p_operation_id:operationId,p_chore_id:'chore-a'});
  assert.equal(householdApplications,1);
  assert.equal(JSON.parse(household.values.get('pigcity-cloud')).version,2,'A verified already-completed chore may have the same version');
  assert.equal(household.hasPendingCommand(),false);

  let assignmentApplied=0;
  const assignment=harness({link:{...linkedTown,version:1},towns:[town],
    rpc:async (name,args)=>name==='save_town'?{data:2}:{data:{town_id:'town-a',operation_id:args.p_operation_id,result_version:3,pig_tracking_id:args.p_pig_tracking_id,property_tracking_id:args.p_property_tracking_id,role:args.p_role}},
    applyStoreReceipt(name,receipt,args){assert.equal(name,'assign_town_household');assert.equal(receipt.property_tracking_id,args.p_property_tracking_id);assignmentApplied++;return {};}
  });
  assignment.setState({pigs:[{id:1,trackingId:'pig-a',homeId:'home-old'}],buildings:[{trackingId:'home-new',type:'hutch'}],households:{assignments:[{pigTrackingId:'pig-a',propertyTrackingId:'home-old'}]}});
  assignment.signIn();assignment.runTimer();await settle();
  await assignment.townCommand('assign_town_household',{p_operation_id:operationId,p_pig_tracking_id:'pig-a',p_property_tracking_id:'home-new',p_role:'resident'});
  assert.equal(assignmentApplied,1);assert.equal(JSON.parse(assignment.values.get('pigcity-cloud')).version,3);assert.equal(assignment.hasPendingCommand(),false);

  // Receipt replay after a later cloud save must recover the latest checkpoint without reapplying stale balances.
  let staleApplied=0, loadedLatest;
  const latestState={pigs:[],buildings:[],coins:91,townName:'Latest cloud town'};
  const stale=harness({link:{...linkedTown,version:2},towns:[{...town,version:4,state:latestState}],
    rpc:async()=>({data:{town_id:'town-a',operation_id:operationId,result_version:3,replayed:true}}),
    applyStoreReceipt(){staleApplied++;throw Error('Stale receipt should never apply');},
    use(text,options){loadedLatest=JSON.parse(text);assert.equal(options.reason,'before-cloud');assert.equal(options.preserveCloud,true);return true;}
  });
  stale.values.set(pendingKey,JSON.stringify({name:'purchase_town_store_product',args:{...purchaseArgs,p_town_id:'town-a',p_expected_version:2}}));
  stale.signIn();stale.runTimer();await settle();
  assert.equal(staleApplied,0);
  assert.deepEqual(loadedLatest,latestState);
  assert.equal(JSON.parse(stale.values.get('pigcity-cloud')).version,4);
  assert.equal(stale.hasPendingCommand(),false);

  // Absolute balances must also never erase independent local changes while the remote version is unchanged.
  let finishRestock, archivedDivergence=0, appliedDivergence=0, loadedDivergence;
  const acceptedRestock={pigs:[],buildings:[],coins:88};
  const divergence=harness({link:{...linkedTown,version:1},towns:[{...town,version:1}],
    pull:async()=>({data:{state:acceptedRestock,version:3}}),
    rpc:async (name,args)=>name==='save_town'?{data:2}:new Promise(resolve=>{finishRestock=resolve;}),
    archive(){archivedDivergence++;},applyStoreReceipt(){appliedDivergence++;return {};},
    use(text,options){assert.equal(options.alreadyArchived,true);loadedDivergence=JSON.parse(text);return true;}
  });
  divergence.setState({pigs:[],buildings:[],coins:100});divergence.signIn();divergence.runTimer();await settle();
  const replenishing=divergence.townCommand('restock_town_grocery_product',{p_operation_id:operationId,p_shop_tracking_id:'store-a',p_sku:'grocery_test'});await settle();
  divergence.setState({pigs:[],buildings:[],coins:117});
  finishRestock({data:{town_id:'town-a',operation_id:operationId,result_version:3}});
  const divergentReceipt=await replenishing;
  assert.equal(divergentReceipt.recovered,true);assert.equal(appliedDivergence,0);assert.equal(archivedDivergence,1);
  assert.deepEqual(loadedDivergence,acceptedRestock);assert.equal(divergence.hasPendingCommand(),false);

  let archivedFailedReplay=0, unsafeReplayLoads=0;
  const failedReplay=harness({link:{...linkedTown,version:2},towns:[{...town,version:4,state:latestState}],
    rpc:async()=>({data:{town_id:'town-a',operation_id:operationId,result_version:3,replayed:true}}),
    archive(){archivedFailedReplay++;},storeItem(key,value){if(key==='pigcity-cloud'&&JSON.parse(value).version===4)throw Error('Storage full');},
    use(){unsafeReplayLoads++;return true;}
  });
  failedReplay.values.set(pendingKey,JSON.stringify({name:'purchase_town_store_product',args:{...purchaseArgs,p_town_id:'town-a',p_expected_version:2}}));
  failedReplay.signIn();failedReplay.runTimer();await settle();
  assert.equal(archivedFailedReplay,1);assert.equal(unsafeReplayLoads,0);assert.equal(failedReplay.hasPendingCommand(),true);
  assert.equal(JSON.parse(failedReplay.values.get('pigcity-cloud')).version,2);

  // A failed durable link update must keep the exact operation recoverable, even after local apply.
  let failLinkWrite=true, receiptApplications=0, versionsSent=[];
  const writeFailure=harness({link:{...linkedTown,version:1},towns:[{...town,state:latestState}],
    storeItem(key,value){if(key==='pigcity-cloud'&&JSON.parse(value).version===3&&failLinkWrite)throw Error('Storage full');},
    rpc:async (name,args)=>{if(name==='save_town')return {data:2};versionsSent.push(args.p_expected_version);return {data:{town_id:'town-a',operation_id:operationId,result_version:3,replayed:versionsSent.length>1}};},
    applyStoreReceipt(){receiptApplications++;return {};}
  });
  writeFailure.signIn();writeFailure.runTimer();await settle();
  await assert.rejects(writeFailure.storeCommand('purchase_town_store_product',purchaseArgs),/link could not be stored/);
  assert.equal(writeFailure.hasPendingCommand(),true);
  assert.equal(JSON.parse(writeFailure.values.get('pigcity-cloud')).version,2);
  failLinkWrite=false;
  await writeFailure.storeCommand('purchase_town_store_product',purchaseArgs);
  assert.deepEqual(versionsSent,[2,2]);assert.equal(receiptApplications,2,'Local apply must be idempotent on retry');
  assert.equal(writeFailure.hasPendingCommand(),false);

  let sentWithoutJournal=0;
  const noJournal=harness({link:{...linkedTown,version:1},towns:[town],
    storeItem(key){if(key===pendingKey)throw Error('Storage full');},
    rpc:async name=>{if(name==='save_town')return {data:2};sentWithoutJournal++;return {data:{}};}
  });
  noJournal.signIn();noJournal.runTimer();await settle();
  await assert.rejects(noJournal.townCommand('purchase_town_store_product',purchaseArgs),/Storage full/);
  assert.equal(sentWithoutJournal,0,'Never send a command whose original request could not be persisted');

  // A raw RPC is scoped to the active link. It cannot race an autosave or accept a forged/later-mutated receipt.
  let finishCommand, rawCalls=0, savesAfterCommand=0;
  const raw=harness({link:{...linkedTown,version:1},towns:[town],rpc:(name,args)=>{
    if(name==='save_town'){savesAfterCommand++;assert.equal(args.p_expected_version,2);return Promise.resolve({data:3});}
    rawCalls++;return new Promise(resolve=>{finishCommand=resolve;});
  }});
  raw.signIn();raw.runTimer();await settle();
  const rawArgs={...walletArgs,p_town_id:'town-a',p_expected_version:1};
  const ongoing=raw.rpc('grant_town_resident_wallet',rawArgs);await settle();
  raw.intervals[0]();await settle();assert.equal(savesAfterCommand,0);
  await assert.rejects(raw.rpc('grant_town_resident_wallet',rawArgs),/in progress/);
  finishCommand({data:{town_id:'town-a',operation_id:operationId,result_version:2}});
  const receipt=await ongoing;
  assert.equal(raw.acceptRPCResult({...receipt}),false);
  receipt.result_version=999;assert.equal(raw.acceptRPCResult(receipt),false);
  receipt.result_version=2;assert.equal(raw.acceptRPCResult(receipt),true);
  assert.equal(raw.acceptRPCResult(receipt),false);
  raw.intervals[0]();await settle();assert.equal(savesAfterCommand,1);assert.equal(rawCalls,1);
  assert.equal(JSON.parse(raw.values.get('pigcity-cloud')).version,3);

  let finishSession, escapedCalls=0;
  const accountRace=harness({link:{...linkedTown,version:1},towns:[town],getSession:()=>new Promise(resolve=>{finishSession=resolve;}),rpc:async()=>{escapedCalls++;return {data:{}};}});
  accountRace.signIn();accountRace.runTimer();await settle();
  const scoped=accountRace.rpc('grant_town_resident_wallet',rawArgs);await settle();
  accountRace.signOut();accountRace.signIn();
  finishSession({data:{session:{access_token:'new-token',user:{id:'user-a'}}}});
  await assert.rejects(scoped,/active town changed/);
  assert.equal(escapedCalls,0,'A previous authentication scope cannot submit its request using a new session');

  let finishOldReceipt, wrongAccountApplies=0;
  const receiptRace=harness({link:{...linkedTown,version:1},towns:[town],
    rpc:async name=>name==='save_town'?{data:2}:new Promise(resolve=>{finishOldReceipt=resolve;}),
    applyStoreReceipt(){wrongAccountApplies++;return {};}
  });
  receiptRace.signIn();receiptRace.runTimer();await settle();
  const oldAction=receiptRace.storeCommand('purchase_town_store_product',purchaseArgs);await settle();
  receiptRace.signIn('user-b');finishOldReceipt({data:{town_id:'town-a',operation_id:operationId,result_version:3}});
  await assert.rejects(oldAction,/active town changed/);
  assert.equal(wrongAccountApplies,0);assert.equal(receiptRace.values.has(pendingKey),true);
  assert.equal(receiptRace.pendingCommand(),null,'A different account cannot access the prior owner pending command through the coordinator');

  // A prior account's local town is never published or copied to another account without its own confirmation.
  let confirmShare, switchedPublishes=0;
  const shareRace=harness({link:linkedTown,towns:[{...town,version:3}],askYes:()=>new Promise(resolve=>{confirmShare=resolve;}),publishShare(){switchedPublishes++;}});
  shareRace.signIn();shareRace.setState(privateTown);const publishing=shareRace.publish();
  shareRace.signIn('user-b');confirmShare(true);await publishing;
  assert.equal(switchedPublishes,0);
  let crossAccountCopies=0, copyPrompts=0;
  const crossAccount=harness({link:linkedTown,towns:[],askYes:async()=>{copyPrompts++;return false;},createTown(){crossAccountCopies++;return {id:'new-town',version:1};}});
  crossAccount.signIn('user-b');crossAccount.runTimer();await settle();
  assert.equal(copyPrompts,1);assert.equal(crossAccountCopies,0);assert.deepEqual(JSON.parse(crossAccount.values.get('pigcity-cloud')),linkedTown);

  let unsafeLoads=0;
  const failedLink=harness({link:oldLink,towns:[town],pull:async()=>({data:{state:{},version:1}}),storeItem(key){if(key==='pigcity-cloud')throw Error('Storage full');},use(){unsafeLoads++;return true;}});
  failedLink.signIn();failedLink.runTimer();await settle();
  assert.equal(unsafeLoads,0,'Never write a replacement checkpoint when the new link could not be persisted');
  assert.deepEqual(JSON.parse(failedLink.values.get('pigcity-cloud')),oldLink);

  let interruptedSaves=0, interruptedPrompt, interruptedLoaded;
  const interrupted=harness({link:{...linkedTown,version:4},towns:[{...town,version:4,state:latestState}],interrupted:true,
    askYes:()=>new Promise(resolve=>{interruptedPrompt=resolve;}),rpc:async()=>{interruptedSaves++;return {data:5};},
    use(text){interruptedLoaded=JSON.parse(text);return true;}
  });
  interrupted.signIn();interrupted.runTimer();await settle();interrupted.intervals[0]();await settle();
  assert.equal(interruptedSaves,0,'An interrupted cloud load must block stale local checkpoints from autosaving');
  interruptedPrompt(true);await settle();assert.deepEqual(interruptedLoaded,latestState);
  assert.equal(interrupted.values.has('pigcity-cloud-loading'),false);

  let rollbackWrites=0;
  const brokenRollback=harness({link:oldLink,towns:[town],pull:async()=>({data:{state:{pigs:[],buildings:[]},version:1}}),use:()=>false,
    storeItem(key){if(key==='pigcity-cloud'&&++rollbackWrites>1)throw Error('Storage full');}
  });
  brokenRollback.signIn();brokenRollback.runTimer();await settle();
  assert.equal(brokenRollback.values.has('pigcity-cloud-loading'),true,'A failed link rollback must remain marked for explicit recovery on reload');
  console.log('PASS cloud saves: retry, restore, wallet and household replay, stale receipt recovery, scoped RPC and account changes, durable links, and private public-share redaction');
}

main().catch(error=>{console.error(error);process.exitCode=1;});
