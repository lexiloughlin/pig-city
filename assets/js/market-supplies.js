/* Shared local supply-purchase rules for player and autonomous shop orders. */
(function(root) {
  'use strict';
  const products = Object.freeze({
    hay_bundle: Object.freeze({ resource: 'hay', quantity: 5, price: 10 }),
    water_bundle: Object.freeze({ resource: 'water', quantity: 5, price: 6 }),
    veg_bundle: Object.freeze({ resource: 'veg', quantity: 3, price: 12 }),
  });

  function quote(town, productCode) {
    if (!town || !Object.hasOwn(products, productCode)) return null;
    const product = products[productCode];
    if (productCode !== 'hay_bundle' || town.hayMarket === undefined) return product;
    const mill = typeof module !== 'undefined' && module.exports ? require('./hay-mill') : root.PigHayMill;
    const price = Math.max(1, Math.round(product.quantity * mill.price(town)));
    return { ...product, price };
  }

  function purchase(town, productCode) {
    const product = quote(town, productCode);
    if (!product) return null;
    const balanceAfter = town.coins - product.price;
    const stockAfter = town[product.resource] + product.quantity;
    if (!Number.isFinite(town.coins) || town.coins < product.price
      || !Number.isFinite(town[product.resource]) || town[product.resource] < 0
      || !Number.isFinite(balanceAfter) || !Number.isFinite(stockAfter)) return null;

    town.coins = balanceAfter;
    town[product.resource] = stockAfter;
    return {
      productCode,
      resource: product.resource,
      quantity: product.quantity,
      amount: product.price,
    };
  }

  const api = { products, quote, purchase };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigMarketSupplies = api;
})(globalThis);
