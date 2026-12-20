const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../assets/Home-for-the-Harvest.html'),'utf8');
const script=html.split('<script>')[1].split('</script>')[0];
const route=[["patch",1],["home",0],["invite"],["forage"],["forage"],["mill",6],["flower",5],["home",11],["invite"],["patch",3],["forage"],["shop",4],["bake"],["home",10],["invite"],["home",15],["flower",16],["invite"],["arch",8],["bake"],["bake"],["bake"],["bake"],["party"]];
const db=new Map();
const localStorage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
function open(){
 const nodes={};
 function element(){return {children:[],setAttribute(){},scrollIntoView(){},replaceChildren(){this.children=[]},append(b){this.children.push(b)},click(){this.onclick()},showModal(){this.open=true},close(){this.open=false}}}
 const document={getElementById(id){return nodes[id]??=element()},createElement:element};
 new Function('localStorage','document',script)(localStorage,document);
 return nodes;
}
let ui=open();
ui.choices.children[0].click();
const names={invite:'Invite',forage:'Forage',home:'Cottage',mill:'Sawmill',patch:'Berry patch',flower:'Flowers',shop:'Bakery',bake:'Bake a pie',arch:'Flower arch',party:'Host festival'};
const click=k=>ui.tools.children.find(b=>b.innerHTML.includes('<span>'+names[k])).click();
click('forage');ui.undo.click();
for(const [n,[k,i]] of route.entries()){
 if(n===10)ui=open();
 click(k);
 if(i!==undefined)ui.land.children[i].click();
 if(k==='invite')ui.choices.children[0].click();
}
assert.match(ui.message.innerHTML,/Gold festival · Day 24/);
assert.equal(ui.level.textContent,'COMPLETE');
assert.equal(db.size,1);
ui=open();
assert.match(ui.message.innerHTML,/Best finish • Day 24/);
ui.choices.children[1].click();
assert.equal(ui.level.textContent,'LEVEL 1 / 10');
assert.match(ui.save.textContent,/Best day 24/);
console.log('PASS 10 levels, undo, resume, all four arrivals, gold, restart, saved best');
