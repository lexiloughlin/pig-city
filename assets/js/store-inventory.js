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
  const shopId = building => uuid(building?.trackingId) ? building.trackingId : null;
  const residentId = pig => uuid(pig?.trackingId) ? pig.trackingId : null;
  const profileFor = (town, pig) => pig?.id !== undefined && root.PigLife?.profile ? root.PigLife.profile(town, pig.id) : pig;
  let fallbackSequence = 0;
  const operation = (town, pig, sku, id) => id || root.crypto?.randomUUID?.() || `${pig?.trackingId || 'town'}-${sku}-${Date.now()}-${++fallbackSequence}`;
  const productFor = sku => Object.hasOwn(catalog, sku) ? catalog[sku] : null;
  const canConsume = sku => {
    const product = productFor(sku);
    return !!product && (isGrocery(sku) ? product.meals + (product.water || 0) + product.joy > 0 : product.meals > 0);
  };
  function state(town, create = true) {
    if (!object(town)) return null;
    if (town.storeV1 === undefined) {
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
    return !!shopId(building) && (!Array.isArray(town.buildings) || town.buildings.includes(building) || (town.city || []).includes(building));
  }
  function knownPig(town, pig) {
    return !!residentId(pig) && (!Array.isArray(town.pigs) || town.pigs.includes(pig));
  }
  function shopStock(town, building, create = false) {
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
    if (!id || !product?.shops.includes(building.type)) return null;
    const data = state(town, false);
    if (town.storeV1 !== undefined && !data) return null;
    const record = data?.shops?.[id];
    if (record !== undefined && !object(record)) return null;
    const value = record && Object.hasOwn(record, sku) ? record[sku] : product.stock;
    return quantity(value) ? value : null;
  }
  function pigBag(town, pig, create = false) {
    const id = residentId(pig), data = state(town, create);
    if (!id || !data || (data.pigs?.[id] !== undefined && !object(data.pigs[id]))) return null;
    if (!data.pigs?.[id] && create) data.pigs[id] = {};
    return data.pigs?.[id] || null;
  }
  const findMove = (town, id) => id && state(town, false)?.moves?.find(move => move.id === id);
  function remember(town, move) {
    const data = state(town);
    if (!data.moves.some(old => old.id === move.id)) {
      data.moves.push(move);
      if (data.moves.length > 200) data.moves.splice(0, data.moves.length - 200);
    }
    return { ...move, name: productFor(move.sku)?.name, ic: productFor(move.sku)?.ic };
  }
  function mirrorWallet(town, pig, profile, balance, id, amount) {
    const wallet = pig.id !== undefined && root.PigLife?.wallet?.(town, pig);
    profile.coins = balance;
    if (!wallet) return;
    wallet.balance = balance;
    if (!Array.isArray(wallet.operations)) wallet.operations = [];
    if (!wallet.operations.some(move => move.id === id)) {
      wallet.operations.push({ id, kind: 'purchase', amount: -amount, walletAfter: balance });
      if (wallet.operations.length > 200) wallet.operations.splice(0, wallet.operations.length - 200);
    }
  }
  const clamp = n => Math.max(0, Math.min(100, n));
  function applyNeeds(profile, product, grocery, using) {
    if (grocery && !using) return;
    if (!grocery && using) {
      profile.meals = clamp((profile.meals ?? profile.food ?? 85) + product.meals);
      profile.joy = clamp((profile.joy ?? 80) + 3);
      return;
    }
    profile.meals = clamp((profile.meals ?? profile.food ?? 85) + product.meals);
    profile.joy = clamp((profile.joy ?? 80) + product.joy);
    if (product.water) profile.water = clamp((profile.water ?? 85) + product.water);
  }
  function buy(town, pig, building, sku, operationId) {
    const product = productFor(sku), id = operation(town, pig, sku, operationId);
    if (!product || !knownShop(town, building) || !knownPig(town, pig) || !product.shops.includes(building.type)) return null;
    const prior = findMove(town, id);
    if (prior) return prior.sku === sku && prior.from === shopId(building) && prior.to === residentId(pig) ? remember(town, prior) : null;
    const profile = profileFor(town, pig), available = stockFor(town, building, sku), bag = pigBag(town, pig);
    const current = bag && Object.hasOwn(bag, sku) ? bag[sku] : 0;
    if (!Number.isSafeInteger(profile?.coins) || profile.coins < product.price || available === null || available < 1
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
    if (!profile || !bag || !quantity(bag[sku]) || bag[sku] < 1) return null;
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
    if (!Number.isFinite(town.coins) || town.coins < amount || !Number.isSafeInteger(amount)) return null;
    const stock = shopStock(town, building, true);
    if (!stock) return null;
    town.coins -= amount;
    stock[sku] = product.stock;
    return remember(town, { id, kind: 'restock', sku, quantity: units, from: 'supplier', to: shopId(building), amount });
  }
  // Apply only an acknowledged operation's exact result, with no second local debit.
  function acceptReceipt(town, name, receipt) {
    const sku = receipt?.sku, product = productFor(sku), id = receipt?.operation_id;
    if (!product || !uuid(id)) throw Error('Invalid store receipt');
    const prior = findMove(town, id);
    if (prior) return remember(town, prior);
    const pig = (town.pigs || []).find(p => residentId(p) === receipt.pig_tracking_id);
    const shop = [...(town.buildings || []), ...(town.city || [])].find(b => shopId(b) === receipt.shop_tracking_id);
    if (name === 'restock_town_grocery_product') {
      if (!shop || !quantity(receipt.shop_stock_after) || !quantity(receipt.quantity) || receipt.quantity < 1
          || !Number.isFinite(receipt.town_coins_after) || receipt.town_coins_after < 0 || !Number.isFinite(receipt.amount)) throw Error('Invalid replenishment receipt');
      const stock = shopStock(town, shop, true);
      if (!stock) throw Error('Could not apply replenishment stock');
      stock[sku] = receipt.shop_stock_after;
      town.coins = receipt.town_coins_after;
      return remember(town, { id, kind: 'restock', sku, quantity: receipt.quantity, from: 'supplier', to: shopId(shop), amount: receipt.amount });
    }
    if (!pig || !quantity(receipt.bag_quantity_after)) throw Error('Invalid resident inventory receipt');
    const profile = profileFor(town, pig);
    if (!profile) throw Error('Resident profile unavailable');
    const bag = pigBag(town, pig, true);
    if (!bag) throw Error('Resident inventory unavailable');
    if (name === 'purchase_town_store_product') {
      if (!shop || !quantity(receipt.shop_stock_after) || !Number.isSafeInteger(receipt.profile_coins_after) || receipt.profile_coins_after < 0
          || !Number.isSafeInteger(receipt.amount) || receipt.amount < 1) throw Error('Invalid purchase receipt');
      const stock = shopStock(town, shop, true);
      if (!stock) throw Error('Shop inventory unavailable');
      stock[sku] = receipt.shop_stock_after;
      bag[sku] = receipt.bag_quantity_after;
      mirrorWallet(town, pig, profile, receipt.profile_coins_after, id, receipt.amount);
      for (const key of ['meals', 'joy', 'water']) {
        const value = receipt[`profile_${key}_after`];
        if (Number.isFinite(value)) profile[key] = clamp(value);
      }
      return remember(town, { id, sku, quantity: 1, from: shopId(shop), to: residentId(pig), amount: receipt.amount });
    }
    if (name !== 'consume_town_store_product') throw Error('Unknown store operation');
    bag[sku] = receipt.bag_quantity_after;
    for (const key of ['meals', 'joy', 'water']) {
      const value = receipt[`profile_${key}_after`];
      if (Number.isFinite(value)) profile[key] = clamp(value);
    }
    return { ...remember(town, { id, kind: 'consumption', sku, quantity: 1, from: residentId(pig), to: 'consumed', amount: 0 }), meals: product.meals, water: product.water || 0 };
  }
  const api = { catalog, productFor, productsForShop, isGrocery, canConsume, state, shopId, shopStock, stockFor, pigBag, buy, consume, restock, acceptReceipt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigStoreInventory = api;
})(globalThis);
