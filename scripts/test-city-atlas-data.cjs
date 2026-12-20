// Exercise browser modules in isolation with a throwaway town and no browser storage.
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'),path=require('node:path');
const code=n=>fs.readFileSync(path.join(__dirname,'../assets/js',n+'.js'),'utf8');
class Node {
  constructor(tag){this.tag=tag;this.dataset={};this.children=[];this.value='';this.validity={valid:true};}
  setAttribute(k,v){this[k]=v}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  click(){this.onclick()}
  addEventListener(){}
  showModal(){this.open=true}
  close(){this.open=false}
  get valueAsNumber(){return +this.value}
  all(){return [this,...this.children.flatMap(x=>x.all())]}
  text(){return this.all().map(x=>x.textContent).join(' ')}
}
const button=new Node('button'),body=new Node('body');
const ctx=vm.createContext({console,document:{createElement:t=>new Node(t),body,getElementById:()=>button}});
ctx.window=ctx;
for(const n of ['grocery-catalog','store-inventory','city-atlas-data','city-atlas'])vm.runInContext(code(n),ctx);
const store={type:'store',x:12,y:11,trackingId:'00000000-0000-4000-8000-000000000123'};
const town={buildings:[store],pigs:[],coins:100};
let opened;
Object.assign(ctx,{G:town,allB:()=>town.buildings,B:{store:{}},DECOR:{},lvName:()=>'General Store',
  L:()=>1,workersAt:()=>[],openGroceryShop:(...args)=>opened=args,isHouse:()=>false});
const core=code('game-core');
vm.runInContext('window.pigTown={'+core.slice(core.indexOf('    atlas() {'),core.indexOf('    character: mainPigBridge,'))+'}',ctx);
const before=JSON.stringify(town);
button.click();
const [dlg]=body.children,[top,nav,search,info,split]=dlg.children,[list,detail]=split.children;
assert.ok(dlg.open);
const data=ctx.PigAtlasData;
for(const [sku,id] of data.groceries){
  assert.equal(ctx.PigAtlas.grocery(sku).id,id);
  assert(ctx.PigStoreInventory.productFor(sku));
}
function find(i,q){
 nav.children[i].click();search.value=q;search.oninput();
 assert.ok(detail.text().includes(q),q);
}
for(const [i,id,expected] of [[0,'S002','Mochi Bakery'],[1,'P01511','Strawberry filling'],[2,'C0004','Miso'],[3,'F00001','Oak dining table'],[4,'J0001','Grocer'],[1,'P00001','Gala apples']]){
 find(i,id);assert.ok(detail.text().includes(expected),detail.text());
}
assert.equal(JSON.stringify(town),before);
detail.all().find(x=>x.tag==='button' && x.textContent.includes('12, 11')).click();
assert.equal(opened[0],store);assert.equal(opened[3],true);assert.equal(opened[4],data.groceries.find(x=>x[1]==='P00001')[0]);
console.log('PASS: SKU parity, city projections, supply inputs, resident, furniture, career and grocery links, no changes to test town');
