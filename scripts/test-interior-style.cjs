const assert=require('node:assert/strict'),S=require('../assets/js/interior-style.js');
const html=require('./lib/game-source.cjs').readGameScript();
const FounderHome=require('../assets/js/founder-home.js');
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const F=new Function('PigFounderHome',slice('  const F = {','  const FOOD_CAT =')+'\nreturn F')(FounderHome);
const getPlan=new Function('L','PigFounderHome',"const FOOD_CAT=['food','Food'];\n"+slice('  const PLANS = {','  function ensureHouse(b)')+'\nreturn planOf')(b=>b.lvl, FounderHome);
const fitsFor=(pl,items,k,x,y,r)=>{const d=F[k],w=r?(d.d||1):(d.w||1),h=r?(d.w||1):(d.d||1),room=pl.rooms.find(q=>x>=q.x&&y>=q.y&&x<q.x+q.w&&y<q.y+q.h);
 if(!room||x+w>room.x+room.w||y+h>room.y+room.h)return false;
 const inside=(u,v)=>u>=x&&v>=y&&u<x+w&&v<y+h;
 if(!d.under&&[...pl.doors,pl.entry].some(o=>(o.dir==='u'?[[o.s,o.k-1],[o.s,o.k]]:[[o.k-1,o.s],[o.k,o.s]]).some(([u,v])=>inside(u,v))))return false;
 return !items.some(it=>{if(it.wall||!!F[it.k].under!==!!d.under)return false;const f=F[it.k],a=it.r?(f.d||1):(f.w||1),b=it.r?(f.w||1):(f.d||1);return x<it.x+a&&it.x<x+w&&y<it.y+b&&it.y<y+h;});};
for(const [k,art] of Object.entries(S.aliases)){assert.ok(F[k]&&F[art].sprite,k);assert.equal(S.artKey(k,F),art);assert.ok(S.width(k,F)>0&&S.width(k,F)<=F[art].sprite.width);}
assert.equal(S.artKey('canopy',F),null);
let n=0;
for(const lvl of [1,2,3]){
 const pl=getPlan({lvl}),items=[];
 for(const room of pl.rooms){const added=S.furnish(room,items,F,(...a)=>fitsFor(pl,items,...a));assert.ok(added.length>=2,room.name);assert.ok(S.connected(room,items,F));for(const it of added){assert.ok(it.starter);assert.ok(fitsFor(pl,items.filter(q=>q!==it),it.k,it.x,it.y,it.r));}n+=added.length;}
 const before=JSON.stringify(items);for(const room of pl.rooms)S.furnish(room,items,F,(...a)=>fitsFor(pl,items,...a));assert.equal(JSON.stringify(items),before,'no duplicates');
}
const pl=getPlan({lvl:3}),room=pl.rooms.find(x=>x.name==='Bedroom'),custom={k:'bed',x:room.x,y:room.y,r:0,custom:'keep'},items=[custom];const before=JSON.stringify(custom);
S.furnish(room,items,F,(...a)=>fitsFor(pl,items,...a));assert.equal(JSON.stringify(custom),before);assert.equal(items.filter(i=>S.family(i.k)==='gingham-bed').length,1);assert.ok(items[0]===custom);
console.log('PASS coordinated room templates: '+n+' pieces, all levels, preserved custom furniture and clear paths');
