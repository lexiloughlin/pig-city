/* Warehouse stock, keyed by stable building tracking ID; no parallel balance writer. */
(function(root){
 'use strict';
 const keys=['hay','veg','water'],integer=n=>Number.isSafeInteger(n)&&n>=0;
 const id=b=>b?.type==='warehouse'&&typeof b.trackingId==='string'&&b.trackingId.length>0&&b.trackingId.length<=120&&!['__proto__','constructor','prototype'].includes(b.trackingId)?b.trackingId:null;
 const supports=b=>b?.type==='warehouse';
 const capacity=b=>24*Math.max(1,Math.min(3,Number.isInteger(b?.lvl)?b.lvl:1));
 function state(t,create=false){
  if(t.warehouseV1===undefined&&create)t.warehouseV1={version:1,sites:{}};
  const s=t.warehouseV1;
  return s&&s.version===1&&s.sites&&typeof s.sites==='object'&&!Array.isArray(s.sites)?s:null;
 }
 function site(t,b,create=false){
  const key=id(b);if(!key)return null;const s=state(t,create);if(!s)return null;
  if(!Object.hasOwn(s.sites,key)&&create)s.sites[key]={stock:{hay:0,veg:0,water:0},received:0,dispatched:0,returned:0,released:0,active:true};
  if(!Object.hasOwn(s.sites,key))return null;
  const e=s.sites[key];
  return e?.active===true&&e.stock&&keys.every(k=>integer(e.stock[k]))&&['received','dispatched','returned','released'].every(k=>integer(e[k]))?e:null;
 }
 function take(t,b,k,n){const e=site(t,b);if(!e||!keys.includes(k)||!integer(n)||n<1||e.stock[k]<n||!integer(e.dispatched+n))return false;e.stock[k]-=n;e.dispatched+=n;return true;}
 function receive(t,b,k,n){const e=site(t,b,true);if(!e||!keys.includes(k)||!integer(n)||n<1||e.stock[k]+n>capacity(b)||!integer(e.received+n))return false;e.stock[k]+=n;e.received+=n;return true;}
 function restore(t,b,k,n){
  if(!keys.includes(k)||!integer(n)||n<1||!Number.isFinite(t[k])||t[k]<0||!Number.isFinite(t[k]+n))return null;
  const e=site(t,b),q=e&&integer(e.returned+n)?Math.min(n,Math.max(0,capacity(b)-e.stock[k])):0;
  if(q){e.stock[k]+=q;e.returned+=q;}t[k]+=n-q;return {warehouse:q,public:n-q};
 }
 function releaseSite(t,e){
  if(!e?.stock||!keys.every(k=>integer(e.stock[k])&&Number.isFinite(t[k])&&t[k]>=0&&Number.isFinite(t[k]+e.stock[k]))||!integer(e.released+keys.reduce((n,k)=>n+e.stock[k],0)))return null;
  const moved={};for(const k of keys){if(e.stock[k]){moved[k]=e.stock[k];t[k]+=e.stock[k];e.released+=e.stock[k];e.stock[k]=0;}}return moved;
 }
 function release(t,b){const e=site(t,b);return e?releaseSite(t,e):null;}
 function reconcile(t,buildings){const s=state(t);if(!s)return [];const present=new Set(buildings.map(id).filter(Boolean)),out=[];
  for(const [key,e] of Object.entries(s.sites)){if(present.has(key)||e?.active!==true)continue;const moved=releaseSite(t,e);if(!moved)continue;e.active=false;out.push({source_id:key,quantities:moved});}return out;}
 const api={supports,capacity,state,site,take,receive,restore,release,reconcile};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PigWarehouse=api;
})(globalThis);
