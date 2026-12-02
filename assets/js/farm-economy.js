/* Individual farm reserves. No retroactive allocation of legacy public stock. */
(function(root){
 'use strict';
 const products={hay:'hay',garden:'veg',water:'water'};
 const integer=n=>Number.isSafeInteger(n)&&n>=0;
 const identity=b=>typeof b?.trackingId==='string'&&b.trackingId.length>0&&b.trackingId.length<=120&&!['__proto__','constructor','prototype'].includes(b.trackingId)?b.trackingId:null;
 const product=b=>Object.hasOwn(products,b?.type)?products[b.type]:null;
 const capacity=b=>12*Math.max(1,Math.min(3,Number.isInteger(b?.lvl)?b.lvl:1));
 function state(t,create=false){
  if(t.farmV1===undefined&&create)t.farmV1={version:1,sites:{}};
  const s=t.farmV1;
  if(!s||s.version!==1||!s.sites||typeof s.sites!=='object'||Array.isArray(s.sites))return null;
  return s;
 }
 function site(t,b,create=false){
  const key=identity(b),p=product(b);if(!key||!p)return null;
  const s=state(t,create);if(!s)return null;
  if(!Object.hasOwn(s.sites,key)&&create)s.sites[key]={product:p,stock:0,harvested:0,reserved:0,shipped:0,returned:0,released:0,active:true};
  if(!Object.hasOwn(s.sites,key))return null;
  const e=s.sites[key];
  if(!e||e.product!==p||e.active!==true||!['stock','harvested','reserved','shipped','returned','released'].every(k=>integer(e[k])))return null;
  return e;
 }
 function harvest(t,b){
  const k=product(b);if(!k||!Number.isFinite(t[k])||t[k]<0)return null;
  const e=site(t,b,true);
  if(!e||!integer(e.harvested+1)){t[k]++;return {product:k,quantity:1,reserved:0,public:1,tracked:false};}
  e.harvested++;
  const reserve=e.harvested%4===0&&e.stock<capacity(b)&&integer(e.reserved+1);
  if(reserve){e.stock++;e.reserved++;}else t[k]++;
  return {product:k,quantity:1,reserved:reserve?1:0,public:reserve?0:1,tracked:true};
 }
 function take(t,b,k,qty){
  const e=site(t,b);if(!e||e.product!==k||!integer(qty)||qty<1||e.stock<qty||!integer(e.shipped+qty))return false;
  e.stock-=qty;e.shipped+=qty;return true;
 }
 function release(t,b){
  const e=site(t,b);if(!e||!e.stock||!Number.isFinite(t[e.product])||t[e.product]<0||!integer(e.released+e.stock))return null;
  const n=e.stock;t[e.product]+=n;e.stock=0;e.released+=n;return {product:e.product,quantity:n};
 }
 function restore(t,b,k,qty){
  if(!['hay','veg','water'].includes(k)||!integer(qty)||qty<1||!Number.isFinite(t[k])||t[k]<0)return null;
  const e=site(t,b),n=e&&e.product===k&&integer(e.returned+qty)?Math.min(qty,Math.max(0,capacity(b)-e.stock)):0;
  if(n){e.stock+=n;e.returned+=n;}t[k]+=qty-n;
  return {farm:n,public:qty-n};
 }
 function reconcile(t,buildings){
  const s=state(t);if(!s)return [];
  const present=new Set(buildings.map(identity).filter(Boolean)),out=[];
  for(const [key,e] of Object.entries(s.sites)){
   if(present.has(key)||!e||e.active!==true||!['hay','veg','water'].includes(e.product)||!integer(e.stock)||!integer(e.released)||!integer(e.released+e.stock)||!Number.isFinite(t[e.product])||t[e.product]<0)continue;
   const n=e.stock;t[e.product]+=n;e.stock=0;e.released+=n;e.active=false;
   out.push({source_id:key,product:e.product,quantity:n});
  }
  return out;
 }
 const api={product,capacity,state,site,harvest,take,release,restore,reconcile};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PigFarms=api;
})(globalThis);
