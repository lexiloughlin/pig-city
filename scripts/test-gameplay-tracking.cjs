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
  console.log('PASS gameplay tracking: acknowledgments, retry safety, last-sync time, local-only status, and journal errors');
}

main().catch(error=>{console.error(error);process.exitCode=1;});
