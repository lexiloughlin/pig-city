/* Shared local product catalog and resident/store inventory. */
(function(root) {
  'use strict';
  const catalog = Object.freeze({
    berry_bun: Object.freeze({ name: 'Berry Bun', ic: '🧁', price: 4, stock: 6, shops: ['mochibakery'], meals: 25, joy: 8 }),
    hay_latte: Object.freeze({ name: 'Hay Latte', ic: '☕', price: 5, stock: 8, shops: ['cafe'], meals: 10, joy: 12 }),
    ramen_bowl: Object.freeze({ name: 'Ramen Bowl', ic: '🍜', price: 7, stock: 5, shops: ['tokiramen'], meals: 35, joy: 10 }),
    veggie_basket: Object.freeze({ name: 'Veggie Basket', ic: '🥕', price: 6, stock: 8, shops: ['misomarket', 'clover-produce-stand'], meals: 20, joy: 6 }),
    flower_bouquet: Object.freeze({ name: 'Flower Bouquet', ic: '💐', price: 8, stock: 5, shops: ['store', 'clover-produce-stand'], meals: 0, joy: 15 }),
  });
  const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  function state(town, create = true) {
    if (!town) return null;
    if (!town.storeV1 && create) town.storeV1 = { version: 1, shops: {}, pigs: {}, moves: [] };
    const s = town.storeV1;
    if (!s || s.version !== 1 || !s.shops || !s.pigs || !Array.isArray(s.moves)) return null;
    return s;
  }
  function shopId(building) {
    return building?.trackingId && uuid(building.trackingId) ? building.trackingId : null;
  }
  function shopStock(town, building, create = false) {
    const s = state(town, create), id = shopId(building);
    if (!s || !id) return null;
    if (!s.shops[id] && create) {
      s.shops[id] = {};
      for (const [sku, product] of Object.entries(catalog)) if (product.shops.includes(building.type)) s.shops[id][sku] = product.stock;
    }
    return s.shops[id] || null;
  }
  function pigBag(town, pig, create = false) {
    const s = state(town, create);
    if (!s || !uuid(pig?.trackingId)) return null;
    if (!s.pigs[pig.trackingId] && create) s.pigs[pig.trackingId] = {};
    return s.pigs[pig.trackingId] || null;
  }
  function buy(town, pig, building, sku, operationId) {
    const product = catalog[sku];
    if (!product || !product.shops.includes(building?.type)) return null;
    if (!Number.isSafeInteger(pig?.coins) || pig.coins < product.price) return null;
    const stock = shopStock(town, building, true);
    const bag = pigBag(town, pig, true);
    if (!stock || !bag || (stock[sku] || 0) < 1 || !Number.isSafeInteger((bag[sku] || 0) + 1)) return null;
    pig.coins -= product.price;
    stock[sku] = (stock[sku] || 0) - 1;
    bag[sku] = (bag[sku] || 0) + 1;
    pig.meals = Math.min(100, (pig.meals ?? pig.food ?? 85) + product.meals);
    pig.joy = Math.min(100, (pig.joy ?? 80) + product.joy);
    const s = state(town);
    const generatedId = globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${pig.trackingId}-${sku}-${Date.now()}`;
    const move = { id: operationId || generatedId, sku, quantity: 1, from: shopId(building), to: pig.trackingId, amount: product.price };
    s.moves.push(move);
    if (s.moves.length > 200) s.moves.shift();
    return { ...move, name: product.name, ic: product.ic };
  }
  function consume(town, pig, sku) {
    const product = catalog[sku];
    const bag = pigBag(town, pig);
    if (!product || !bag || (bag[sku] || 0) < 1 || product.meals < 1) return null;
    bag[sku]--;
    pig.meals = Math.min(100, (pig.meals ?? pig.food ?? 85) + product.meals);
    pig.joy = Math.min(100, (pig.joy ?? 80) + 3);
    return { sku, name: product.name, ic: product.ic, meals: product.meals };
  }
  const api = { catalog, state, shopId, shopStock, pigBag, buy, consume };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigStoreInventory = api;
})(globalThis);
