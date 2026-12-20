'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=require('./lib/game-source.cjs').readGameScript();
const read=(start,end)=>{const i=source.indexOf(start),j=source.indexOf(end,i);assert(i>=0&&j>i,start);return source.slice(i,j);};
const catalog=require('../assets/js/catalog-furniture.js');
const room=require('../assets/js/room-use.js');
const win={PigCatalogFurniture:catalog,PigRoomUse:room};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/city-atlas-data.js'),'utf8'),{window:win});
const data=win.PigAtlasData;
const home={type:'hutch',lvl:3,house:{items:[],sel:'Living Room',style:{}}};
const noop=()=>{};
let saved='';
const context={...win,window:win,document:{body:{classList:{contains:()=>false}}},PigFounderHome:require('../assets/js/founder-home.js'),
  G:{coins:10000,pigs:[],stats:{}},insideB:home,view:'inside',allB:()=>[],life:null,
  L:b=>b.lvl,DAY:240,readOnly:false,saveLocked:false,isHome:()=>true,houseResidents:()=>[],tool:null,
  T:1,cat:'floor',scrToIso:(x,y)=>({x,y}),isoToWorld:p=>p,selected:null,paused:false,
  toast:noop,sfx:noop,syncTools:noop,hudRes:noop,lexiFurnitureDelivery:noop,renderCozy:noop,
  drawTools:noop,IP:()=>[0,0],popup:noop,INK:'black',save:()=>{saved=JSON.stringify(home.house);},
  inRoomR:()=>true,furnitureMove:null,hoverTool:null,hover:null,hgCache:null};
const sim=vm.runInNewContext(`
 ${read('  const F = {','  const IN_CATS =')}
 ${read('  const PLANS = {','  function ensureHouse(b)')}
 ${read('  function ensureHouse(b)','  // ---------- furniture art (isometric)')}
 ${read('  const housePigs = new Map();','  function houseResidents(all)')}
 const curRoom=()=>planOf(insideB).rooms[0];
 ${read('  function houseClick(sp)','  function turnPlacing()')}
 const bridge={${read('    atlas() {','    character: mainPigBridge,')}};
 ({F,houseClick,houseFits,roomUseRule,bridge})
`,context);
const legacy=Object.keys(sim.F);
assert(!legacy.some(k=>k.startsWith('atlas_')));
const info=sim.bridge.atlas();
const click=(x,y)=>sim.houseClick({x:x+.2,y:y+.2});
const paint=new Proxy({}, {get:(_,prop)=> (...args)=>{for(const n of args)if(typeof n==='number')assert(Number.isFinite(n),prop)}});
for(const row of data.furniture){
  home.house.items=[];context.G.coins=500;
  const id=row[0],key=catalog.key(id),f=sim.F[key];
  assert.equal(f.name,row[1]);assert.equal(f.cost,Math.ceil(row[13]));
  const entry=info.catalogItem(id);assert.equal(entry.reason,'');entry.choose();
  assert.equal(context.tool,key);assert.equal(context.G.coins,500);
  const y=f.cat==='wall'?0:1;
  click(1,y);
  assert.equal(context.G.coins,500-f.cost);assert.equal(context.tool,null);
  home.house=JSON.parse(saved);
  const piece=home.house.items[0];assert.equal(piece.k,key);
  assert.equal(sim.roomUseRule(piece).action,row[11]);
  catalog.draw(paint,f,piece,{x:0,y:0});catalog.draw(paint,f,{...piece,r:1},{x:0,y:0});
  entry.choose();click(1,y);assert.equal(home.house.items.length,1);assert.equal(context.G.coins,500-f.cost);
  if(piece.wall){
    context.tool=null;context.IP=()=>[32,-20];context.inRoomR=(_,x,y)=>x>=0&&y>=0&&x<6&&y<5;
    let message='';context.toast=t=>{message=t};context.paused=true;click(32,-20);
    assert.equal(message,'Resume time to use furniture.');
    context.paused=false;context.toast=noop;context.tool='remove';click(32,-20);
    context.IP=()=>[0,0];context.inRoomR=()=>true;
  }else{context.tool='remove';click(1,y);}
 assert.equal(home.house.items.length,0);
  assert.equal(context.G.coins,500-f.cost+Math.floor(f.cost/2));
}
const sofa=data.furniture.find(row=>row[1]==='Rose velvet sofa');
const id=sofa[0],k=catalog.key(id);
home.lvl=1;assert(info.catalogItem(id).reason);home.lvl=3;
context.G.coins=0;assert(info.catalogItem(id).reason);
context.G.coins=500;info.catalogItem(id).choose();
context.readOnly=true;click(1,1);assert(!home.house.items.length);context.readOnly=false;
click(5,1);assert(!home.house.items.length);click(1,1);
context.tool='turn';click(1,1);assert.equal(home.house.items[0].r,1);
context.tool='move';click(1,1);click(2,1);
assert.equal(JSON.parse(saved).items[0].k,k);assert.equal(JSON.parse(saved).items[0].x,2);
console.log('PASS',data.furniture.length,'items, placement, collisions, costs, reload, use, removal, refund, level, funds, read-only, turn and move');
