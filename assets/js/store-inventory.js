/* Sparse, versioned shop/resident inventory and local store transactions. */
(function (root) {
  'use strict';
  const legacy = Object.freeze({
    berry_bun: Object.freeze({ name: 'Berry Bun', ic: '🧁', price: 4, stock: 6, shops: ['mochibakery'], meals: 25, joy: 8 }),
    hay_latte: Object.freeze({ name: 'Hay Latte', ic: '☕', price: 5, stock: 8, shops: ['cafe'], meals: 10, joy: 12 }),
    ramen_bowl: Object.freeze({ name: 'Ramen Bowl', ic: '🍜', price: 7, stock: 5, shops: ['tokiramen'], meals: 35, joy: 10 }),
    veggie_basket: Object.freeze({ name: 'Veggie Basket', ic: '🥕', price: 6, stock: 8, shops: ['misomarket', 'clover-produce-stand'], meals: 20, joy: 6 }),
    flower_bouquet: Object.freeze({ name: 'Flower Bouquet', ic: '💐', price: 8, stock: 5, shops: ['store', 'clover-produce-stand'], meals: 0, joy: 15 }),
  });
  const imported = root.PigGroceryCatalog || (typeof module !== 'undefined' && module.exports ? require('./grocery-catalog.js') : null);
  const groceries = imported?.catalog || {};
  const catalog = Object.freeze({ ...legacy, ...groceries });
  const products = Object.freeze(Object.entries(catalog).map(([sku, product]) => Object.freeze({ sku, ...product })));
  const byShop = new Map();
  for (const product of products) {
    for (const type of product.shops) {
      if (!byShop.has(type)) byShop.set(type, []);
      byShop.get(type).push(product);
    }
  }
  for (const list of byShop.values()) Object.freeze(list);
  const empty = Object.freeze([]);
  const productsForShop = type => byShop.get(type) || empty;
  const isGrocery = sku => Object.hasOwn(groceries, sku);
  const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
  const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const quantity = value => Number.isSafeInteger(value) && value >= 0 && value <= 2147483647;
  const balance = value => Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
  const need = value => Number.isFinite(value) && value >= 0 && value <= 100;
  const shopId = building => uuid(building?.trackingId) ? building.trackingId : null;
  const residentId = pig => uuid(pig?.trackingId) ? pig.trackingId : null;
  function profileFor(town, pig) {
    if (pig?.id === undefined || !root.PigLife?.profile) return pig;
    const data = town.pigLife;
    if (data != null && (!object(data) || (data.residents != null && !object(data.residents) && !Array.isArray(data.residents)))) return null;
    const saved = data?.residents?.[pig.id];
    if (saved != null && !object(saved)) return null;
    return root.PigLife.profile(town, pig.id);
  }
  let fallbackSequence = 0;
  const operation = (town, pig, sku, id) => id || root.crypto?.randomUUID?.() || `${pig?.trackingId || 'town'}-${sku}-${Date.now()}-${++fallbackSequence}`;
  const productFor = sku => Object.hasOwn(catalog, sku) ? catalog[sku] : null;
  const canConsume = sku => {
    const product = productFor(sku);
    return !!product && (isGrocery(sku) ? product.meals + (product.water || 0) + product.joy > 0 : product.meals > 0);
  };
  function state(town, create = true) {
    if (!object(town)) return null;
    if (town.storeV1 == null) {
      if (!create) return null;
      town.storeV1 = { version: 1, shops: {}, pigs: {}, moves: [] };
    }
    const data = town.storeV1;
    if (!object(data) || (data.version !== undefined && data.version !== 1)
        || (data.shops !== undefined && !object(data.shops))
        || (data.pigs !== undefined && !object(data.pigs))
        || (data.moves !== undefined && !Array.isArray(data.moves))) return null;
    if (create) {
      data.version ??= 1;
      data.shops ??= {};
      data.pigs ??= {};
      data.moves ??= [];
    }
    return data;
  }
  function knownShop(town, building) {
    const id = shopId(building);
    if (!id || !object(town)) return false;
    if (town.buildings === undefined && town.city === undefined) return true;
    const sites = [...(Array.isArray(town.buildings) ? town.buildings : []), ...(Array.isArray(town.city) ? town.city : [])];
    return sites.includes(building) && sites.filter(site => shopId(site)?.toLowerCase() === id.toLowerCase()).length === 1;
  }
  function knownPig(town, pig) {
    const id = residentId(pig);
    if (!id || !object(town)) return false;
    if (town.pigs === undefined) return true;
    return Array.isArray(town.pigs) && town.pigs.includes(pig) && Number.isSafeInteger(pig.id) && pig.id >= 0
      && town.pigs.filter(resident => residentId(resident)?.toLowerCase() === id.toLowerCase()).length === 1
      && town.pigs.filter(resident => resident?.id === pig.id).length === 1;
  }
  function shopStock(town, building, create = false) {
    if (!knownShop(town, building)) return null;
    const id = shopId(building), data = state(town, create);
    if (!id || !data || (data.shops?.[id] !== undefined && !object(data.shops[id]))) return null;
    if (!data.shops?.[id] && create) {
      data.shops[id] = {};
      // Keep the five original product defaults. Imported SKUs remain sparse
      // until actually bought or restocked, even in a 1,510-SKU grocery.
      for (const [sku, product] of Object.entries(legacy)) {
        if (product.shops.includes(building.type)) data.shops[id][sku] = product.stock;
      }
    }
    return data.shops?.[id] || null;
  }
  function stockFor(town, building, sku) {
    const product = productFor(sku), id = shopId(building);
    if (!knownShop(town, building) || !product?.shops.includes(building.type)) return null;
    const data = state(town, false);
    if (town.storeV1 != null && !data) return null;
    const record = data?.shops?.[id];
    if (record !== undefined && !object(record)) return null;
    const value = record && Object.hasOwn(record, sku) ? record[sku] : product.stock;
    return quantity(value) && (!isGrocery(sku) || value <= product.stock) ? value : null;
  }
  function pigBag(town, pig, create = false) {
    if (!knownPig(town, pig)) return null;
    const id = residentId(pig), data = state(town, create);
    if (!id || !data || (data.pigs?.[id] !== undefined && !object(data.pigs[id]))) return null;
    if (!data.pigs?.[id] && create) data.pigs[id] = {};
    return data.pigs?.[id] || null;
  }
  const findMove = (town, id) => id && state(town, false)?.moves?.find(move => move?.id === id);
  function remember(town, move) {
    const data = state(town);
    if (!data.moves.some(old => old?.id === move.id)) {
      data.moves.push(move);
      if (data.moves.length > 200) data.moves.splice(0, data.moves.length - 200);
    }
    return { ...move, name: productFor(move.sku)?.name, ic: productFor(move.sku)?.ic };
  }
  function walletReady(town, pig, profile, id, requireMatch = true) {
    if (pig?.id === undefined || !root.PigLife?.wallet) return true;
    const wallets = town.pigLife?.wallets;
    if (wallets != null && !object(wallets)) return false;
    const wallet = wallets?.[residentId(pig)];
    if (wallet === undefined) return true;
    return object(wallet) && balance(wallet.balance) && (!requireMatch || wallet.balance === profile.coins)
      && (wallet.operations === undefined || Array.isArray(wallet.operations))
      && !wallet.operations?.some(move => move?.id === id);
  }
  function mirrorWallet(town, pig, profile, balance, id, amount) {
    const wallet = pig.id !== undefined && root.PigLife?.wallet?.(town, pig);
    profile.coins = balance;
    if (!wallet) return;
    wallet.balance = balance;
    if (!Array.isArray(wallet.operations)) wallet.operations = [];
    if (!wallet.operations.some(move => move?.id === id)) {
      wallet.operations.push({ id, kind: 'purchase', amount: -amount, walletAfter: balance });
      if (wallet.operations.length > 200) wallet.operations.splice(0, wallet.operations.length - 200);
    }
  }
  const needsOf = profile => {
    const values = { meals: profile.meals ?? profile.food ?? 85, joy: profile.joy ?? 85, water: profile.water ?? 85 };
    return Object.values(values).every(need) ? values : null;
  };
  function applyNeeds(profile, product, grocery, using) {
    if (grocery && !using) return;
    const current = needsOf(profile);
    profile.meals = Math.min(100,current.meals+product.meals);
    profile.joy = Math.min(100,current.joy+(!grocery && using ? 3 : product.joy));
    if (using || product.water) profile.water = Math.min(100,current.water+(product.water || 0));
  }
  function buy(town, pig, building, sku, operationId) {
    const product = productFor(sku), id = operation(town, pig, sku, operationId);
    if (!product || !knownShop(town, building) || !knownPig(town, pig) || !product.shops.includes(building.type)) return null;
    const prior = findMove(town, id);
    if (prior) return prior.sku === sku && prior.from === shopId(building) && prior.to === residentId(pig) ? remember(town, prior) : null;
    const profile = profileFor(town, pig), available = stockFor(town, building, sku), bag = pigBag(town, pig);
    const current = bag && Object.hasOwn(bag, sku) ? bag[sku] : 0;
    const savedBag = state(town, false)?.pigs?.[residentId(pig)];
    if (!profile || !balance(profile.coins) || profile.coins < product.price || !needsOf(profile) || !walletReady(town,pig,profile,id)
        || (savedBag !== undefined && !object(savedBag)) || available === null || available < 1
        || !quantity(current) || !quantity(current + 1)) return null;
    const inventory = state(town), stock = shopStock(town, building, true), target = pigBag(town, pig, true);
    if (!inventory || !stock || !target) return null;
    mirrorWallet(town, pig, profile, profile.coins - product.price, id, product.price);
    stock[sku] = available - 1;
    target[sku] = current + 1;
    applyNeeds(profile, product, isGrocery(sku), false);
    return remember(town, { id, sku, quantity: 1, from: shopId(building), to: residentId(pig), amount: product.price });
  }
  function consume(town, pig, sku, operationId) {
    const product = productFor(sku), id = operation(town, pig, sku, operationId);
    if (!product || !canConsume(sku) || !knownPig(town, pig)) return null;
    const prior = findMove(town, id);
    if (prior) return prior.sku === sku && prior.kind === 'consumption' && prior.from === residentId(pig) ? { ...remember(town, prior), meals: product.meals, water: product.water || 0 } : null;
    const profile = profileFor(town, pig), bag = pigBag(town, pig);
    if (!profile || !balance(profile.coins) || !needsOf(profile) || !walletReady(town,pig,profile,id)
        || !bag || !quantity(bag[sku]) || bag[sku] < 1) return null;
    bag[sku]--;
    applyNeeds(profile, product, isGrocery(sku), true);
    return { ...remember(town, { id, kind: 'consumption', sku, quantity: 1, from: residentId(pig), to: 'consumed', amount: 0 }), meals: product.meals, water: product.water || 0 };
  }
  function restock(town, building, sku, operationId) {
    const product = productFor(sku), id = operation(town, null, sku, operationId);
    if (!product || !isGrocery(sku) || !knownShop(town, building) || !product.shops.includes(building.type)) return null;
    const prior = findMove(town, id);
    if (prior) return prior.sku === sku && prior.kind === 'restock' && prior.to === shopId(building) ? remember(town, prior) : null;
    const available = stockFor(town, building, sku);
    if (available === null || available >= product.stock) return null;
    const units = product.stock - available, amount = units * product.unitCost;
    if (!balance(town.coins) || town.coins < amount || !Number.isSafeInteger(amount)) return null;
    const stock = shopStock(town, building, true);
    if (!stock) return null;
    town.coins -= amount;
    stock[sku] = product.stock;
    return remember(town, { id, kind: 'restock', sku, quantity: units, from: 'supplier', to: shopId(building), amount });
  }
  // Apply only an acknowledged operation's exact result, with no second local debit.
  function acceptReceipt(town, name, receipt) {
    const sku = receipt?.sku, product = productFor(sku), id = receipt?.operation_id;
    const purchase = name === 'purchase_town_store_product';
    const consume = name === 'consume_town_store_product';
    const restock = name === 'restock_town_grocery_product';
    if (!product || !uuid(id) || !(purchase || consume || restock) || !object(town)
        || (town.storeV1 != null && !state(town,false))) throw Error('Invalid store receipt');
    const pig = (Array.isArray(town.pigs) ? town.pigs : []).find(p => residentId(p) === receipt.pig_tracking_id);
    const shop = [...(Array.isArray(town.buildings) ? town.buildings : []), ...(Array.isArray(town.city) ? town.city : [])]
      .find(b => shopId(b) === receipt.shop_tracking_id);
    if ((purchase || restock) && (!knownShop(town,shop) || !product.shops.includes(shop.type) || stockFor(town,shop,sku) === null)) throw Error('Shop inventory unavailable');
    if ((purchase || consume) && (!knownPig(town,pig) || !quantity(receipt.bag_quantity_after))) throw Error('Invalid resident inventory receipt');
    if (purchase && (receipt.quantity !== 1 || receipt.amount !== product.price || !quantity(receipt.shop_stock_after)
        || (isGrocery(sku) && receipt.shop_stock_after >= product.stock) || receipt.bag_quantity_after < 1
        || !balance(receipt.profile_coins_after))) throw Error('Invalid purchase receipt');
    if (consume && (receipt.quantity !== 1 || !canConsume(sku) || !balance(receipt.profile_coins_after))) throw Error('Invalid consumption receipt');
    if (restock && (!isGrocery(sku) || !quantity(receipt.quantity) || receipt.quantity < 1 || receipt.quantity > product.stock
        || receipt.shop_stock_after !== product.stock || receipt.amount !== receipt.quantity*product.unitCost
        || (receipt.unit_cost !== undefined && receipt.unit_cost !== product.unitCost) || !balance(receipt.town_coins_after))) throw Error('Invalid replenishment receipt');
    const profileNeeds = {};
    if (purchase || consume) for (const key of ['meals','joy','water']) {
      const value = receipt[`profile_${key}_after`];
      if (value !== undefined && !need(value)) throw Error('Invalid resident needs in store receipt');
      if (value !== undefined) profileNeeds[key] = value;
    }
    const move = purchase ? { id, sku, quantity: 1, from: shopId(shop), to: residentId(pig), amount: product.price }
      : consume ? { id, kind: 'consumption', sku, quantity: 1, from: residentId(pig), to: 'consumed', amount: 0 }
      : { id, kind: 'restock', sku, quantity: receipt.quantity, from: 'supplier', to: shopId(shop), amount: receipt.amount };
    const prior = findMove(town,id);
    if (prior) {
      if (['kind','sku','from','to','quantity','amount'].some(key=>prior[key]!==move[key])) throw Error('Store operation ID conflicts with a previous action');
      return consume ? { ...remember(town,prior), meals: product.meals, water: product.water || 0 } : remember(town,prior);
    }
    if (restock) {
      shopStock(town,shop,true)[sku] = receipt.shop_stock_after;
      town.coins = receipt.town_coins_after;
      return remember(town,move);
    }
    const savedBag = state(town,false)?.pigs?.[residentId(pig)];
    const profile = profileFor(town,pig);
    if ((savedBag !== undefined && !object(savedBag)) || !profile || !walletReady(town,pig,profile,id,!purchase)
        || (consume && profile.coins !== receipt.profile_coins_after)) throw Error('Resident inventory or wallet needs recovery');
    if (purchase) {
      shopStock(town,shop,true)[sku] = receipt.shop_stock_after;
      mirrorWallet(town,pig,profile,receipt.profile_coins_after,id,receipt.amount);
    }
    pigBag(town,pig,true)[sku] = receipt.bag_quantity_after;
    Object.assign(profile,profileNeeds);
    const result = remember(town,move);
    return consume ? { ...result, meals: product.meals, water: product.water || 0 } : result;
  }
  const api = { catalog, productFor, productsForShop, isGrocery, canConsume, state, shopId, shopStock, stockFor, pigBag, buy, consume, restock, acceptReceipt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigStoreInventory = api;
})(globalThis);
