/* Feature-flagged Excel economy vertical slice. Runtime state stays in the town checkpoint. */
(function(root){
  'use strict';

  const FEATURE_KEY = 'pigcity-excel-economy';
  const VERSION = 1;
  const integer = n => Number.isSafeInteger(n) && n >= 0;
  const enabled = () => {
    try { return root.localStorage?.getItem(FEATURE_KEY) === 'enabled'; }
    catch (_) { return false; }
  };
  const setEnabled = value => {
    try {
      if (value) root.localStorage?.setItem(FEATURE_KEY, 'enabled');
      else root.localStorage?.removeItem(FEATURE_KEY);
      return enabled();
    } catch (_) { return false; }
  };

  const VERTICAL_SLICE = Object.freeze({
    business: Object.freeze({ externalId: 'S002', name: 'Mochi Bakery', vehicle: 'Food cart', tripMinutes: 10 }),
    recipe: Object.freeze({
      externalId: 'R018',
      productExternalId: 'P01511',
      sku: 'strawberry_cupcake',
      name: 'Strawberry cupcake',
      batchSize: 12,
      minutesPerBatch: 35,
      supplier: 'Honeycomb Mill',
      inputs: Object.freeze({ batter: 1, icing: 1, strawberryFilling: 1 }),
      unitCost: 2.325,
      price: 6,
      freightPerUnit: 0.08
    })
  });

  function supports(building) {
    return building?.type === 'mochibakery';
  }

  function state(building, create=false) {
    if (!supports(building)) return null;
    if (building.excelEconomy === undefined && create) {
      building.excelEconomy = {
        version: VERSION,
        nextBatch: 1,
        nextShipment: 1,
        ingredients: { batter: 0, icing: 0, strawberryFilling: 0 },
        stock: 0,
        batch: null,
        shipment: null,
        produced: 0,
        sold: 0,
        revenue: 0,
        expenses: 0
      };
    }
    const s = building.excelEconomy;
    if (!s || s.version !== VERSION || !integer(s.nextBatch) || s.nextBatch < 1 ||
      !integer(s.nextShipment) || s.nextShipment < 1 || !integer(s.stock) ||
      !s.ingredients || !['batter', 'icing', 'strawberryFilling'].every(k => integer(s.ingredients[k])) ||
      !['produced', 'sold', 'revenue', 'expenses'].every(k => integer(s[k])) ||
      s.batch !== null && (!s.batch || s.batch.recipe !== VERTICAL_SLICE.recipe.externalId ||
        !integer(s.batch.quantity) || s.batch.quantity !== VERTICAL_SLICE.recipe.batchSize ||
        !Number.isFinite(s.batch.readyAt) || s.batch.readyAt < 0 ||
        s.batch.id >= s.nextBatch || s.batch.id < 1)) return null;
    if (s.shipment !== null && (!s.shipment || s.shipment.id >= s.nextShipment ||
      s.shipment.id < 1 || !Number.isFinite(s.shipment.readyAt) || s.shipment.readyAt < 0 ||
      !integer(s.shipment.quantity) || s.shipment.quantity < 1 ||
      !['batter', 'icing', 'strawberryFilling'].every(k => integer(s.shipment.ingredients[k])))) return null;
    return s;
  }

  function restock(building, now) {
    if (!enabled()) return null;
    const s = state(building, true);
    if (!s || s.shipment || !Number.isFinite(now) || now < 0) return null;
    const quantity = VERTICAL_SLICE.recipe.batchSize;
    s.shipment = {
      id: s.nextShipment++,
      route: 'S002-FOOD',
      vehicle: VERTICAL_SLICE.business.vehicle,
      supplier: VERTICAL_SLICE.recipe.supplier,
      quantity,
      ingredients: { batter: quantity, icing: quantity, strawberryFilling: quantity },
      startedAt: now,
      readyAt: now + VERTICAL_SLICE.business.tripMinutes
    };
    s.expenses += Math.round(quantity * VERTICAL_SLICE.recipe.unitCost);
    return { ...s.shipment, ingredients: { ...s.shipment.ingredients } };
  }

  function advanceShipment(building, now) {
    if (!enabled()) return null;
    const s = state(building);
    if (!s?.shipment || !Number.isFinite(now) || now < s.shipment.readyAt) return null;
    for (const key of Object.keys(s.shipment.ingredients)) {
      if (!integer(s.ingredients[key] + s.shipment.ingredients[key])) return null;
      s.ingredients[key] += s.shipment.ingredients[key];
    }
    const shipment = s.shipment;
    s.shipment = null;
    return { id: shipment.id, supplier: shipment.supplier, vehicle: shipment.vehicle, quantity: shipment.quantity };
  }

  function canProduce(building) {
    const s = state(building);
    return !!s && !s.batch && s.stock + VERTICAL_SLICE.recipe.batchSize <= 48 &&
      Object.keys(VERTICAL_SLICE.recipe.inputs).every(k =>
        s.ingredients[k] >= VERTICAL_SLICE.recipe.inputs[k] * VERTICAL_SLICE.recipe.batchSize);
  }

  function startProduction(building, now) {
    if (!enabled()) return null;
    const s = state(building);
    if (!s || !Number.isFinite(now) || now < 0 || !canProduce(building)) return null;
    for (const key of Object.keys(VERTICAL_SLICE.recipe.inputs)) {
      s.ingredients[key] -= VERTICAL_SLICE.recipe.inputs[key] * VERTICAL_SLICE.recipe.batchSize;
    }
    s.batch = {
      id: s.nextBatch++,
      recipe: VERTICAL_SLICE.recipe.externalId,
      product: VERTICAL_SLICE.recipe.productExternalId,
      quantity: VERTICAL_SLICE.recipe.batchSize,
      startedAt: now,
      readyAt: now + VERTICAL_SLICE.recipe.minutesPerBatch
    };
    return { ...s.batch };
  }

  function completeProduction(building, now) {
    const s = state(building);
    if (!s?.batch || !Number.isFinite(now) || now < s.batch.readyAt ||
      s.stock + s.batch.quantity > 48) return null;
    const batch = s.batch;
    s.stock += batch.quantity;
    s.produced += batch.quantity;
    s.batch = null;
    return { id: batch.id, productExternalId: batch.product, quantity: batch.quantity };
  }

  function sell(building, citizen) {
    if (!enabled()) return null;
    const s = state(building);
    if (!s || s.stock < 1 || !citizen || !integer(citizen.coins) ||
      citizen.coins < VERTICAL_SLICE.recipe.price) return null;
    citizen.coins -= VERTICAL_SLICE.recipe.price;
    citizen.excelInventory = citizen.excelInventory || {};
    citizen.excelInventory.strawberry_cupcake = integer(citizen.excelInventory.strawberry_cupcake)
      ? citizen.excelInventory.strawberry_cupcake + 1 : 1;
    s.stock--;
    s.sold++;
    s.revenue += VERTICAL_SLICE.recipe.price;
    return {
      operation: 'excel_strawberry_cupcake_purchase',
      productExternalId: VERTICAL_SLICE.recipe.productExternalId,
      sku: VERTICAL_SLICE.recipe.sku,
      quantity: 1,
      amount: VERTICAL_SLICE.recipe.price
    };
  }

  const api = {
    featureKey: FEATURE_KEY,
    enabled,
    setEnabled,
    verticalSlice: VERTICAL_SLICE,
    supports,
    state,
    restock,
    advanceShipment,
    canProduce,
    startProduction,
    completeProduction,
    sell
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.PigExcelEconomy = api;
    const bindSettings = () => {
      const button = document.getElementById('excelEconomyBtn');
      const status = document.getElementById('excelEconomyStatus');
      if (!button || !status) return;
      const update = () => {
        const on = enabled();
        button.textContent = on ? 'Disable Excel economy slice' : 'Enable Excel economy slice';
        status.textContent = on
          ? 'Enabled on this device. Mochi Bakery cupcake shipment and production are feature-flagged.'
          : 'Optional: Mochi Bakery strawberry cupcake shipment, production and purchase.';
      };
      button.addEventListener('click', () => { setEnabled(!enabled()); update(); });
      update();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindSettings);
    else bindSettings();
  }
})(globalThis);
