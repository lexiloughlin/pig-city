/* Persisted internal supply shipments. Existing town checkpoint is the only writer. */
(function(root){
 'use strict';
 const products={hay:'hay',veg:'garden',water:'water'};
 const integer=n=>Number.isSafeInteger(n)&&n>=0;
 const id=b=>typeof b?.trackingId==='string'&&b.trackingId.length>0?b.trackingId:null;
 const map=b=>b.map||'home';
 const anchor=b=>[map(b),b.x,b.y].join(':');
 const validPoint=p=>Array.isArray(p)&&p.length===3&&['home','city'].includes(p[0])&&Number.isSafeInteger(p[1])&&Number.isSafeInteger(p[2]);
 function state(t,create=false){
  if(t.supplyV1===undefined&&create)t.supplyV1={version:1,nextId:1,active:[]};
  const s=t.supplyV1;
  if(!s||s.version!==1||!integer(s.nextId)||s.nextId<1||!Array.isArray(s.active))return null;
  const seen=new Set();
  for(const o of s.active){
   if(!o||!integer(o.id)||o.id<1||o.id>=s.nextId||seen.has(o.id)||!(o.sourceKind===undefined||o.sourceKind==='pool'||o.sourceKind==='farm'||o.sourceKind==='warehouse')||!(o.destinationKind===undefined||o.destinationKind==='bakery'||o.destinationKind==='warehouse')||!Object.hasOwn(products,o.product)||!integer(o.quantity)||o.quantity<1||typeof o.source!=='string'||typeof o.destination!=='string'||typeof o.sourceAnchor!=='string'||typeof o.destinationAnchor!=='string'||!Number.isFinite(o.startedAt)||!Number.isFinite(o.readyAt)||o.startedAt<0||o.readyAt<=o.startedAt||!Array.isArray(o.route)||o.route.length<1||o.route.length>10000||!o.route.every(validPoint))return null;
   seen.add(o.id);
  }
  return s;
 }
 function pending(t,b,k){return state(t)?.active.find(o=>o.destination===id(b)&&o.product===k)||null;}
 function dispatch(t,source,b,k,qty,route,now,stock,capacity,farms=null,warehouses=null,productivityRate=1){
  if(!Object.hasOwn(products,k)||!(source?.type===products[k]||(warehouses&&source?.type==='warehouse'))||!(b?.type==='mochibakery'||(warehouses&&b?.type==='warehouse'&&source?.type!== 'warehouse'))||!id(source)||!id(b)||id(source)===id(b)||!integer(qty)||qty<1||!integer(stock)||!integer(capacity)||!Number.isFinite(now)||now<0||!Array.isArray(route)||!route.length||route.length>10000||!route.every(validPoint) )return null;
  const warehouseSource=source.type==='warehouse',warehouseDestination=b.type==='warehouse';
  const available=warehouseSource?warehouses.site(t,source)?.stock[k]:farms?farms.site(t,source)?.stock:t[k];if(!Number.isFinite(available)||available<1)return null;
  const s=state(t,true);if(!s||s.nextId>=Number.MAX_SAFE_INTEGER||pending(t,b,k)||s.active.length>=1000)return null;
  const n=Math.min(qty,Math.floor(available),capacity-stock);if(n<1)return null;
  const duration=Math.max(4,route.length*.65)/(productivityRate===1.1?productivityRate:1);
  const o={id:s.nextId,sourceKind:warehouseSource?'warehouse':farms?'farm':'pool',destinationKind:warehouseDestination?'warehouse':'bakery',source:id(source),destination:id(b),sourceAnchor:anchor(source),destinationAnchor:anchor(b),product:k,quantity:n,startedAt:now,readyAt:now+duration,route:route.map(p=>p.slice())};
  if(warehouseSource){if(!warehouses.take(t,source,k,n))return null;}else if(farms){if(!farms.take(t,source,k,n))return null;}else t[k]-=n;s.nextId++;s.active.push(o);return o;
 }
 function advance(t,buildings,now,roadOK,economy,farms=null,warehouses=null,routeValid=null){
  const s=state(t);if(!s||!Number.isFinite(now))return [];
  const byId=new Map(buildings.filter(b=>id(b)).map(b=>[id(b),b])),out=[];
  for(let i=s.active.length-1;i>=0;i--){
   const o=s.active[i],src=byId.get(o.source),dst=byId.get(o.destination),wh=o.destinationKind==='warehouse',e=dst&&(wh?warehouses?.site(t,dst,true):economy.state(dst));
   const valid=src&&dst&&anchor(src)===o.sourceAnchor&&anchor(dst)===o.destinationAnchor&&(o.sourceKind==='warehouse'?src.type==='warehouse':src.type===products[o.product])&&dst.type===(wh?'warehouse':'mochibakery')&&e&&o.route.every(roadOK)&&(!routeValid||routeValid(o.route,src,dst));
   if(!valid||(now>=o.readyAt&&e.stock[o.product]+o.quantity>(wh?warehouses.capacity(dst):economy.capacity(dst)))){
    if(!Number.isFinite(t[o.product])||t[o.product]<0||!Number.isFinite(t[o.product]+o.quantity))continue;
    if(o.sourceKind==='warehouse'){if(!warehouses||!warehouses.restore(t,src,o.product,o.quantity))continue;}else if(o.sourceKind==='farm'){if(!farms||!farms.restore(t,src,o.product,o.quantity))continue;}else t[o.product]+=o.quantity;s.active.splice(i,1);out.push({kind:'supply_returned',shipment:o,building:dst||null});continue;
   }
   if(now<o.readyAt)continue;
   if(wh){if(!warehouses.receive(t,dst,o.product,o.quantity))continue;}else e.stock[o.product]+=o.quantity;s.active.splice(i,1);out.push({kind:'supply_delivered',shipment:o,building:dst});
  }
  return out;
 }
 function position(o,now){
  const f=Math.max(0,Math.min(1,(now-o.startedAt)/(o.readyAt-o.startedAt))),step=f*Math.max(0,o.route.length-1),i=Math.floor(step),a=o.route[i],b=o.route[Math.min(i+1,o.route.length-1)],v=step-i;
  if(a[0]!==b[0])return v<.5?a:b;
  return [a[0],a[1]+(b[1]-a[1])*v,a[2]+(b[2]-a[2])*v];
 }
 // Find the shortest road route from any supplier frontage to any destination frontage.
 function routeBetween(starts, goals, neighbors, limit = 16000) {
  const key = point => point.join(':');
  const targets = new Set(goals.filter(validPoint).map(key));
  const points = new Map(starts.filter(validPoint).map(point => [key(point), point]));
  if (!targets.size || !points.size) return null;
  const queue = [...points.keys()];
  const previous = new Map(queue.map(code => [code, null]));
  for (let i = 0; i < queue.length && i < limit; i++) {
   const code = queue[i];
   if (targets.has(code)) {
    const result = [];
    for (let at = code; at !== null; at = previous.get(at)) result.push(points.get(at));
    return result.reverse();
   }
   for (const next of neighbors(points.get(code))) {
    if (!validPoint(next)) continue;
    const nextCode = key(next);
    if (previous.has(nextCode)) continue;
    previous.set(nextCode, code);
    points.set(nextCode, next);
    queue.push(nextCode);
   }
  }
  return null;
 }
 const route = (start, goal, neighbors, limit) => routeBetween([start], [goal], neighbors, limit);
 const api={products,state,pending,dispatch,advance,position,route,routeBetween};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PigSupply=api;
})(globalThis);
