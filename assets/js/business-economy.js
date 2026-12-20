/* Local-first economy pilot: state lives in the existing town checkpoint. */
(function(root){
  'use strict';
  const recipe=Object.freeze({id:'berry_bun',inputs:Object.freeze({hay:2,veg:1,water:1}),output:'berry_bun',quantity:3,duration:8});
  const ingredients=Object.keys(recipe.inputs), keys=[...ingredients,recipe.output];
  const supports=b=>b?.type==='mochibakery';
  const integer=n=>Number.isSafeInteger(n)&&n>=0;
  const capacity=b=>12*Math.max(1,Math.min(3,Number.isInteger(b.lvl)?b.lvl:1));
  const open=hour=>Number.isFinite(hour)&&hour>=7&&hour<18;
  function state(b,create=false){
    if(!supports(b))return null;
    if(b.economy===undefined&&create)b.economy={version:1,stock:Object.fromEntries(keys.map(k=>[k,0])),batch:null,price:4,nextBatch:1,produced:0,sold:0,revenue:0};
    const e=b.economy;
    // Do not silently overwrite unknown/newer or damaged saved state.
    if(!e||e.version!==1||!e.stock||!keys.every(k=>integer(e.stock[k]))||!integer(e.nextBatch)||e.nextBatch<1||!integer(e.price)||e.price<1||e.price>99||![e.produced,e.sold,e.revenue].every(integer))return null;
    if(e.batch!==null&&(!e.batch||!integer(e.batch.id)||e.batch.id<1||e.batch.id>=e.nextBatch||e.batch.recipe!==recipe.id||e.batch.quantity!==recipe.quantity||!Number.isFinite(e.batch.readyAt)||e.batch.readyAt<0))return null;
    return e;
  }
  function restock(town,b,targets=null){
    const e=state(b,true);if(!e)return null;
    const moved={};for(const k of ingredients){
      const available=Number.isFinite(town[k])?Math.max(0,Math.floor(town[k])):0;
      const target=targets ? Math.min(capacity(b),Math.max(0,Math.floor(targets[k]||0))) : capacity(b);
      const qty=Math.min(available,Math.max(0,target-e.stock[k]));
      if(qty){town[k]-=qty;e.stock[k]+=qty;moved[k]=qty;}
    }
    return Object.keys(moved).length?moved:null;
  }
  function canStart(b){
    const e=state(b);return !!e&&!e.batch&&e.nextBatch<Number.MAX_SAFE_INTEGER&&e.stock[recipe.output]+recipe.quantity<=capacity(b)&&ingredients.every(k=>e.stock[k]>=recipe.inputs[k]);
  }
  function start(b,now,productivityRate=1){
    const e=state(b);if(!e||!Number.isFinite(now)||now<0||!canStart(b))return null;
    for(const k of ingredients)e.stock[k]-=recipe.inputs[k];
    const speed=productivityRate===1.1?productivityRate:1;
    e.batch={id:e.nextBatch++,recipe:recipe.id,readyAt:now+recipe.duration/speed,quantity:recipe.quantity};
    return {...e.batch,inputs:{...recipe.inputs}};
  }
  function complete(b,now){
    const e=state(b);if(!e?.batch||!Number.isFinite(now)||now<e.batch.readyAt||e.stock[recipe.output]+e.batch.quantity>capacity(b)||!integer(e.produced+e.batch.quantity))return null;
    const batch=e.batch;e.stock[recipe.output]+=batch.quantity;e.produced+=batch.quantity;e.batch=null;
    return {id:batch.id,recipe:batch.recipe,output:recipe.output,quantity:batch.quantity,...(batch.founderProductivity?{founderProductivity:batch.founderProductivity}:{})};
  }
  function inventory(profile,create=false){
    if(!profile)return null;
    if(profile.economyInventory===undefined&&create)profile.economyInventory={berry_bun:0};
    const i=profile.economyInventory;return i&&integer(i.berry_bun)?i:null;
  }
  function sell(town,b,profile=null,visitorTaxCents=0){
    const e=state(b);
    if(!e||e.stock.berry_bun<1||!Number.isFinite(town.coins)||town.coins<0||!Number.isSafeInteger(e.sold+1)||!Number.isSafeInteger(e.revenue+e.price))return null;
    if(!integer(visitorTaxCents)||(profile&&visitorTaxCents!==0))return null;
    const balance=town.coins+e.price+visitorTaxCents/100;
    if(!Number.isFinite(balance))return null;
    let bag=null;if(profile){
      if(!integer(profile.coins)||profile.coins<e.price)return null;
      bag=inventory(profile,true);if(!bag||!integer(bag.berry_bun+1))return null;
    }
    const amount=e.price;
    if(profile){profile.coins-=amount;bag.berry_bun++;}
    town.coins=balance;e.stock.berry_bun--;e.sold++;e.revenue+=amount;
    return {item:'berry_bun',quantity:1,amount,source:profile?'personal_wallet':'external_guest'};
  }
  function consume(profile){
    const bag=inventory(profile);if(!bag||bag.berry_bun<1||!Number.isFinite(profile.meals)||profile.meals>=100)return null;
    bag.berry_bun--;profile.meals=Math.min(100,profile.meals+25);
    return {item:'berry_bun',quantity:1};
  }
  function price(b,value){
    const e=state(b);if(!e||!integer(value)||value<1||value>99||e.price===value)return null;
    const old=e.price;e.price=value;return {old,new:value};
  }
  const api={recipe,supports,capacity,open,state,restock,canStart,start,complete,inventory,sell,consume,price};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PigEconomy=api;
})(globalThis);
