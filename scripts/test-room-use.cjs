const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const api=require('../assets/js/room-use.js');
const {readGameScript}=require('./lib/game-source.cjs'),src=readGameScript();
const window={};vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/city-atlas-data.js'),'utf8'),{window});
const data=window.PigAtlasData;
const defs=new Function('PigFounderHome',src.slice(src.indexOf('  const F = {'),src.indexOf('  const FOOD_CAT ='))+'\nreturn F')(require('../assets/js/founder-home.js'));
const catalog=api.catalog(data,defs);
assert.equal(catalog.get('couch').action,'Rest');
assert.equal(catalog.get('stove').action,'Cook');
assert.equal(catalog.get('desk').minutes,18);
assert.equal(catalog.get('piano').action,'Play music');
assert.equal(catalog.get('bed').action,'Sleep');
assert(!catalog.has('remove'));
const plan={rooms:[{x:0,y:0,w:3,h:4},{x:3,y:0,w:4,h:4}],doors:[{dir:'v',s:1,k:3}]};
const item={k:'desk',x:5,y:2},items=[item],dims=q=>({w:q.k==='desk'?2:1,d:1});
const pair=id=>({pig:{id},state:{u:.5,v:.5,path:[]}});
const a=pair(1),b=pair(2),candidates=[a,b],rule=catalog.get('desk');
const run=(r=rule)=>api.assign(r,plan,items,item,dims,candidates,240);
const pristine=JSON.stringify(items);
a.skip=true;b.state.sleep=true;assert(run().error);b.state.sleep=false;
assert.equal(run().pig.id,2);a.skip=false;
assert(b.state.path.some(([x,y])=>x===3.5&&y===1.5));
assert.equal(run().error,'Already in use.');
assert(run({...rule,capacity:2}).pig);
assert.notEqual(a.state.activity.spot,b.state.activity.spot);
assert.equal(api.step(a.state,items,1,false),false);
a.state.path=[];
assert(api.step(a.state,items,1,false));assert.equal(a.state.activity.remaining,2);
api.step(a.state,items,2,false);assert(!a.state.activity);
api.step(b.state,items,0,true);assert(!b.state.activity&&!b.state.path.length);
assert.equal(JSON.stringify(items),pristine);
items.push({k:'block',x:3,y:1});assert(run().error);items.pop();
for(const change of [()=>item.x++,()=>item.r=1,()=>items.pop()]){
 item.x=5;item.r=0;assert(run().pig);change();api.step(a.state,items,0,false);assert(!a.state.activity&&!a.state.path.length);
}
console.log('PASS',catalog.size,'native furniture definitions. Doorways, occupancy, sleep, interruption and timing verified.');

// Run the actual game loop with all three cottage plans and the native starter sets.
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
for(const lvl of [1,2,3]){
  const home={type:'hutch',lvl,house:{items:[],style:{},sel:'Living Room'}},pig={name:'Poki',id:1};
  const context={window:{PigRoomUse:api,PigAtlasData:data},PigAtlasData:data,PigRoomUse:api,
    PigFounderHome:require('../assets/js/founder-home.js'),F:defs,insideB:home,
    L:b=>b.lvl,DAY:240,readOnly:false,saveLocked:false,isHome:()=>true,view:'inside',
    pick:a=>a[0],darkness:()=>0,lifeControls:()=>false,houseResidents:()=>[pig]};
  const game=vm.runInNewContext(`
    const FOOD_CAT=['food','Food'];
    ${cut('  const PLANS = {','  function ensureHouse(b)')}
    ${cut('  function ensureHouse(b)','  // wall decor hangs')}
    ${cut('  const housePigs = new Map();','  function houseResidents(all)')}
    ${cut('  function roomPath(pl,','  // ---------- drawing the house')}
    ({houseTick,housePigs,startRoomUse,planOf,furnishStarterRooms})
  `,context);
  game.furnishStarterRooms(home,game.planOf(home).rooms);
  const before=JSON.stringify(home);
  game.houseTick(.01);
  const state=game.housePigs.get(1);
  const stove=home.house.items.find(i=>i.k==='stove');
  assert.equal(game.startRoomUse(stove,[pig],1,false).pig,pig);
  for(let i=0;state.path.length&&i<900;i++)game.houseTick(.05);
  assert(!state.path.length);assert.equal(state.activity.rule.action,'Cook');
  for(let i=0;state.activity&&i<300;i++)game.houseTick(.05);
  assert(!state.activity);assert.equal(JSON.stringify(home),before);
}
console.log('PASS native houseTick, starter kitchens on levels 1–3, no saved home mutation.');
