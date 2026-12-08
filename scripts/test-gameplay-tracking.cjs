'use strict';
const assert=require('node:assert/strict');
const {Recorder}=require('../assets/js/gameplay-tracking');

class MemoryStorage{
  constructor(){this.values=new Map();}
  get length(){return this.values.size;}
  key(index){return [...this.values.keys()][index]??null;}
  getItem(key){return this.values.get(key)??null;}
  setItem(key,value){this.values.set(key,String(value));}
  removeItem(key){this.values.delete(key);}
}

function cloudClient(readPage) {
  return {
    from(table) {
      assert.equal(table, 'gameplay_pig_activity');
      const filters = {};
      const order = [];
      return {
        select(columns) { assert.equal(columns, '*'); return this; },
        eq(column, value) { filters[column] = value; return this; },
        order(column, options) { assert.equal(options.ascending, false); order.push(column); return this; },
        range(from, to) {
          assert.deepEqual(order, ['game_time', 'occurred_at', 'event_id']);
          return readPage(from, to, filters);
        },
      };
    },
  };
}

async function pigActivity(tracker, state) {
  const pig = {id: 4};
  const building = {type: 'bakery'};
  const sale = {source: 'personal_wallet', item: 'berry_bun', quantity: 1, amount: 5};
  const bakeryId = tracker.record('economy_sale', pig, sale, building);
  tracker.record('customer_payment', pig, {amount: 5}, building);
  tracker.record('economy_sale', pig, {...sale, source: 'external_guest'}, building);
  tracker.record('economy_sale', pig, {...sale, amount: '5'}, building);
  tracker.record('economy_sale', {id: 9}, sale, building);
  const responseId = crypto.randomUUID();
  const response = {service: 'fire', scenario: 'cat_rescue', outcome: 'resolved', map: 'home', reward_coins: 10};
  tracker.record('emergency_response', pig, response, building, responseId);
  tracker.record('emergency_response', pig, response, building, responseId);
  tracker.record('emergency_response', pig, {...response, scenario: 'carrot_theft'}, building);
  const discretionaryId = tracker.record('resident_purchase', pig, {source: 'discretionary', amount: 3.25});

  tracker.connect(null);
  const local = await tracker.pigActivity(pig.trackingId);
  assert.equal(local.cloudAvailable, false);
  assert.equal(local.localError, null);
  assert.deepEqual(new Set(local.rows.map(row => row.event_id)), new Set([bakeryId, responseId, discretionaryId]));
  const bakery = local.rows.find(row => row.event_id === bakeryId);
  assert.equal(bakery.purchase_source, 'bakery');

  const remote = Array.from({length: 200}, (_, index) => ({...bakery, event_id: crypto.randomUUID(), game_time: index + 1}));
  const pages = [];
  const client = cloudClient(async (from, to, filters) => {
    assert.deepEqual(filters, { player_id: 'owner', town_id: state.tracking.town_id, pig_id: pig.trackingId });
    pages.push([from, to]);
    return {data: from === 0 ? remote : [bakery], error: null};
  });
  tracker.connect(() => ({userId: 'owner', canSync: true, client}));
  const merged = await tracker.pigActivity(pig.trackingId);
  assert.deepEqual(pages, [[0, 199], [200, 399]]);
  assert.equal(merged.rows.length, 203);
  assert.equal(merged.rows[0].game_time, 200);
  assert.equal(merged.cloudError, null);

  const offlineClient = cloudClient(async () => ({data: null, error: new Error('Offline')}));
  tracker.connect(() => ({userId: 'owner', canSync: true, client: offlineClient}));
  const offline = await tracker.pigActivity(pig.trackingId);
  assert.equal(offline.rows.length, 3);
  assert.equal(offline.cloudError.message, 'Offline');

  let owner = 'owner';
  const switchingClient = cloudClient(async () => {
    owner = 'new-owner';
    return {data: [remote[0]], error: null};
  });
  tracker.connect(() => ({userId: owner, canSync: true, client: switchingClient}));
  const switched = await tracker.pigActivity(pig.trackingId);
  assert.equal(switched.cloudAvailable, false);
  assert.equal(switched.rows.length, 3);
}

async function main(){
  const rows=[];
  const store={
    async put(events){for(const event of events)if(!rows.some(row=>row.id===event.id))rows.push({...event,synced_to:null});},
    async rows(town,user){return rows.filter(row=>row.town_id===town&&(!user||row.synced_to!==user));},
    async claim(){return true;},
    async ack(ids,user){for(const row of rows)if(ids.includes(row.id))row.synced_to=user;}
  };
  global.GameplayStore={strip:event=>event};
  const state={clock:0,pigs:[],buildings:[],city:[],park:{rides:[]}};
  const storage=new MemoryStorage();
  const tracker=new Recorder({store,storage,getState:()=>state});
  tracker.ensure(state);
  tracker.connect(()=>({userId:'test-user',canSync:true,client:{async rpc(name,args){assert.equal(name,'ingest_gameplay');return {data:{accepted:args.p_events.map(event=>event.id)},error:null};}}}));

  tracker.record('session_started',null,{platform:'test'});
  let status=await tracker.status();
  assert.equal(status.mode,'cloud');
  assert.equal(status.pending,1);
  assert.equal(status.lastSyncedAt,null);

  await tracker.sync();
  status=await tracker.status();
  assert.equal(status.pending,0);
  assert.ok(status.lastSyncedAt);
  assert.equal(status.error,'');

  const restored=new Recorder({store,storage,getState:()=>state});
  restored.connect(()=>({userId:'test-user',canSync:true}));
  assert.equal((await restored.status()).lastSyncedAt,status.lastSyncedAt);

  const signedIn=new Recorder({store,storage:new MemoryStorage(),getState:()=>state});
  signedIn.connect(()=>({userId:'test-user',canSync:false}));
  assert.equal((await signedIn.status()).mode,'signed-in');

  const offline=new Recorder({store,storage:new MemoryStorage(),getState:()=>state});
  const offlineStatus=await offline.status();
  assert.equal(offlineStatus.mode,'local');
  assert.equal(offlineStatus.pending,1);

  tracker.record('care',null,{action:'pet'});
  tracker.connect(()=>({userId:'test-user',canSync:true,client:{async rpc(){return {data:{accepted:[]},error:null};}}}));
  await tracker.sync();
  status=await tracker.status();
  assert.equal(status.pending,1);
  assert.match(status.error,/did not acknowledge/);
  assert.equal(status.lastSyncedAt,(await restored.status()).lastSyncedAt);

  const corruptStorage=new MemoryStorage();
  corruptStorage.setItem('pigcity-gameplay-event/broken','{');
  const corrupt=new Recorder({store,storage:corruptStorage,getState:()=>state});
  corrupt.connect(()=>({userId:'test-user',canSync:true,client:{async rpc(name,args){return {data:{accepted:args.p_events.map(event=>event.id)},error:null};}}}));
  await corrupt.sync();
  assert.match((await corrupt.status()).error,/journal entry could not be read/);
  await pigActivity(tracker, state);
  console.log('PASS gameplay tracking: acknowledgments, retry safety, sync status, journal errors, and merged resident activity');
}

main().catch(error=>{console.error(error);process.exitCode=1;});
