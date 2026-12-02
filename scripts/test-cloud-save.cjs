'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'assets', 'cloud.js'), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));

function harness({link = null, towns = [], rpc, pull, use = () => true}) {
  const values = new Map(link ? [['pigcity-cloud', JSON.stringify(link)]] : []);
  const timers = new Map(), intervals = [], handlers = {}, elements = {};
  let nextTimer = 0, auth, state = {pigs:[],buildings:[]};
  for (const id of ['cloudBtn', 'cloudStatus', 'cloudBox']) elements[id] = {textContent:'', hidden:true, addEventListener(){}};
  const client = {
    auth: {onAuthStateChange(callback){auth = callback;}},
    from(){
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
    askYes:async()=>true, valid:()=>true, use, toast(){}, tellBox(){},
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
    navigator:{onLine:true}, location:{origin:'https://example.test',pathname:'/',search:''}, URLSearchParams,
    console:{warn(){}},
    setTimeout:fn=>{const id=++nextTimer;timers.set(id,fn);return id;},
    clearTimeout:id=>timers.delete(id),
    setInterval:fn=>intervals.push(fn),
    addEventListener:(name,fn)=>{handlers[name]=fn;},
  };
  vm.runInNewContext(source,context);
  return {
    elements, values, timers, intervals,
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
  console.log('PASS cloud saves: failed save retry, pending changes, and failed cloud restore preserves link');
}

main().catch(error=>{console.error(error);process.exitCode=1;});
