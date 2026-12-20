const assert=require('node:assert/strict'), S=require('../assets/js/supply-logistics.js'), E=require('../assets/js/business-economy.js');
const src={type:'hay',trackingId:'farm',x:0,y:1,map:'home'}, b={type:'mochibakery',trackingId:'bakery',x:2,y:1,map:'home',lvl:1};
let t={hay:12.5,veg:2,water:2}; E.state(b,true);
const route=S.route(['home',0,0],['home',2,0],([m,x,y])=>[[m,x-1,y],[m,x+1,y]].filter(p=>p[1]>=0&&p[1]<=2));
assert.deepEqual(route,[['home',0,0],['home',1,0],['home',2,0]]);
assert.equal(S.route(['home',0,0],['city',2,0],()=>[]),null);
const o=S.dispatch(t,src,b,'hay',4,route,0,0,12);assert.ok(o);assert.equal(t.hay,8.5);assert.equal(b.economy.stock.hay,0);
assert.equal(S.dispatch(t,src,b,'hay',4,route,1,0,12),null);
assert.equal(S.advance(t,[src,b],3,()=>true,E).length,0);
t=JSON.parse(JSON.stringify(t));assert.equal(S.position(t.supplyV1.active[0],2)[1],1);
assert.equal(S.advance(t,[src,b],4,()=>true,E)[0].kind,'supply_delivered');
assert.equal(b.economy.stock.hay,4);assert.equal(S.advance(t,[src,b],5,()=>true,E).length,0);
assert.ok(S.dispatch(t,src,b,'hay',2,route,5,4,12));assert.equal(t.hay,6.5);
assert.equal(S.advance(t,[src,b],6,()=>false,E)[0].kind,'supply_returned');assert.equal(t.hay,8.5);
assert.equal(S.advance(t,[src,b],7,()=>false,E).length,0);
assert.ok(S.dispatch(t,src,b,'hay',2,route,7,4,12));assert.equal(S.advance(t,[src],8,()=>true,E)[0].kind,'supply_returned');assert.equal(t.hay,8.5);
assert.ok(S.dispatch(t,src,b,'hay',1,route,8,4,12));b.x=3;assert.equal(S.advance(t,[src,b],9,()=>true,E)[0].kind,'supply_returned');assert.equal(t.hay,8.5);
assert.equal(S.state({supplyV1:{version:2}},true),null);
// An old or corrupted checkpoint may contain road tiles that are not contiguous.
b.x=2;
assert.ok(S.dispatch(t,src,b,'hay',2,[route[0],route[2]],10,4,12));
const adjacent=points=>points.every((p,i)=>i===0||p[0]===points[i-1][0]&&Math.abs(p[1]-points[i-1][1])+Math.abs(p[2]-points[i-1][2])===1);
assert.equal(S.advance(t,[src,b],14,()=>true,E,null,null,adjacent)[0].kind,'supply_returned');
assert.equal(t.hay,8.5);assert.equal(b.economy.stock.hay,4);

console.log('Supply logistics checks passed');