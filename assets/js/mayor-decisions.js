/* Mayor decisions are saved alongside the balances and buildings they affect. */
(function (root) {
  'use strict';

  const rates = Object.freeze([0, 5, 10, 15, 20]);
  const historyLimit = 30;
  const empty = () => ({
    version: 3, rate: 0, day: 0, taxCents: 0, previousTaxCents: 0,
    sales: 0, declined: 0, decisions: [],
    housingApprovals: 0, supplyOrders: 0, housingCoins: 0, supplyCoins: 0,
    emergencyFunding: 0, businessIncentives: 0, healthcareInitiatives: 0,
    cityEventsCoins: 0, infrastructureCoins: 0, totalMayorCoins: 0
  });
  const counters = ['day', 'taxCents', 'previousTaxCents', 'sales', 'declined', 'housingApprovals', 'supplyOrders', 'housingCoins', 'supplyCoins',
    'emergencyFunding', 'businessIncentives', 'healthcareInitiatives', 'cityEventsCoins', 'infrastructureCoins', 'totalMayorCoins'];
  const positiveInt = n => Number.isSafeInteger(n) && n > 0;

  function read(town) {
    const s = town.mayorV1;
    if (s === undefined) return empty();
    // Support v1, v2, and v3 schemas
    if (!s || !([1, 2, 3].includes(s.version)) || !rates.includes(s.rate)
      || !counters.every(key => Number.isSafeInteger(s[key]) && s[key] >= 0)
      || !Array.isArray(s.decisions) || s.decisions.length > historyLimit) return null;
    // Migrate v1 to v2
    if (s.version === 1) {
      return { ...s, version: 2, housingApprovals: 0, supplyOrders: 0, housingCoins: 0, supplyCoins: 0 };
    }
    // Migrate v2 to v3
    if (s.version === 2) {
      return { ...s, version: 3, emergencyFunding: 0, businessIncentives: 0, healthcareInitiatives: 0,
        cityEventsCoins: 0, infrastructureCoins: 0, totalMayorCoins: 0 };
    }
    return s;
  }

  function forDay(s, day) {
    if (s.day === day) return s;
    return { ...s, day, taxCents: 0, sales: 0, declined: 0,
      previousTaxCents: s.day === day - 1 ? s.taxCents : 0 };
  }

  function summary(town, day) {
    const s = read(town);
    return s && forDay(s, day);
  }

  function record(town, day, details) {
    const s = summary(town, day);
    if (!s || !positiveInt(day)) return false;
    town.mayorV1 = { ...s, decisions: [...s.decisions.slice(1 - historyLimit), { ...details, day }] };
    return true;
  }

  function setTax(town, day, rate) {
    const s = read(town);
    if (!s || !rates.includes(rate) || s.rate === rate) return false;
    if (!record(town, day, { kind: 'tax', previous: s.rate, rate })) return false;
    town.mayorV1.rate = rate;
    return true;
  }

  function approveHousingUpgrade(town, day, buildingId, buildingName, cost) {
    const s = summary(town, day);
    if (!s || !positiveInt(day) || typeof buildingId !== 'string' || !positiveInt(cost)) return false;
    if (town.coins < cost) return false;
    
    if (!record(town, day, { 
      kind: 'housing', 
      buildingId, 
      buildingName: String(buildingName || 'Home'),
      cost 
    })) return false;
    
    town.coins -= cost;
    town.mayorV1.housingApprovals += 1;
    town.mayorV1.housingCoins += cost;
    return true;
  }

  function orderSupplies(town, day, product, quantity, cost) {
    const s = summary(town, day);
    if (!s || !positiveInt(day) || !['hay', 'water', 'garden'].includes(product) || !positiveInt(quantity) || !positiveInt(cost)) return false;
    if (town.coins < cost) return false;
    
    if (!record(town, day, { 
      kind: 'supply', 
      product, 
      quantity, 
      cost 
    })) return false;
    
    town.coins -= cost;
    // Map product to town resource
    const resourceKey = product === 'garden' ? 'vegetables' : product;
    if (typeof town[resourceKey] === 'number') {
      town[resourceKey] += quantity;
    }
    town.mayorV1.supplyOrders += 1;
    town.mayorV1.supplyCoins += cost;
    return true;
  }

  function getHousingStats(town, day) {
    const s = summary(town, day);
    return s ? { approvals: s.housingApprovals, totalSpent: s.housingCoins } : null;
  }

  function getSupplyStats(town, day) {
    const s = summary(town, day);
    return s ? { orders: s.supplyOrders, totalSpent: s.supplyCoins } : null;
  }

  function getDailyRevenue(town, day) {
    const s = summary(town, day);
    if (!s) return 0;
    return Math.floor(s.taxCents / 100);
  }

  function fundEmergencyServices(town, day, program, cost) {
    const s = summary(town, day);
    if (!s || !positiveInt(day) || typeof program !== 'string' || !positiveInt(cost)) return false;
    if (town.coins < cost) return false;
    
    if (!record(town, day, { 
      kind: 'emergency', 
      program,
      cost 
    })) return false;
    
    town.coins -= cost;
    town.mayorV1.emergencyFunding += 1;
    town.mayorV1.totalMayorCoins += cost;
    return true;
  }

  function incentivizeBusiness(town, day, businessType, cost) {
    const s = summary(town, day);
    if (!s || !positiveInt(day) || typeof businessType !== 'string' || !positiveInt(cost)) return false;
    if (town.coins < cost) return false;
    
    if (!record(town, day, { 
      kind: 'business_incentive', 
      businessType, 
      cost 
    })) return false;
    
    town.coins -= cost;
    town.mayorV1.businessIncentives += 1;
    town.mayorV1.totalMayorCoins += cost;
    return true;
  }

  function improveHealthcare(town, day, initiativeType, cost) {
    const s = summary(town, day);
    if (!s || !positiveInt(day) || typeof initiativeType !== 'string' || !positiveInt(cost)) return false;
    if (town.coins < cost) return false;
    
    if (!record(town, day, { 
      kind: 'healthcare', 
      initiativeType, 
      cost 
    })) return false;
    
    town.coins -= cost;
    town.mayorV1.healthcareInitiatives += 1;
    town.mayorV1.totalMayorCoins += cost;
    return true;
  }

  function hostCityEvent(town, day, eventType, cost) {
    const s = summary(town, day);
    if (!s || !positiveInt(day) || typeof eventType !== 'string' || !positiveInt(cost)) return false;
    if (town.coins < cost) return false;
    
    if (!record(town, day, { 
      kind: 'city_event', 
      eventType, 
      cost 
    })) return false;
    
    town.coins -= cost;
    town.mayorV1.cityEventsCoins += cost;
    town.mayorV1.totalMayorCoins += cost;
    return true;
  }

  function investInInfrastructure(town, day, projectType, cost) {
    const s = summary(town, day);
    if (!s || !positiveInt(day) || typeof projectType !== 'string' || !positiveInt(cost)) return false;
    if (town.coins < cost) return false;
    
    if (!record(town, day, { 
      kind: 'infrastructure', 
      projectType, 
      cost 
    })) return false;
    
    town.coins -= cost;
    town.mayorV1.infrastructureCoins += cost;
    town.mayorV1.totalMayorCoins += cost;
    return true;
  }

  function getMayorSpending(town, day) {
    const s = summary(town, day);
    if (!s) return null;
    return {
      housing: s.housingCoins,
      supplies: s.supplyCoins,
      emergencies: s.emergencyFunding * 25,
      business: s.businessIncentives * 20,
      healthcare: s.healthcareInitiatives * 30,
      events: s.cityEventsCoins,
      infrastructure: s.infrastructureCoins,
      total: s.totalMayorCoins
    };
  }

  function getMayorStats(town, day) {
    const s = summary(town, day);
    if (!s) return null;
    return {
      housingApprovals: s.housingApprovals,
      supplyOrders: s.supplyOrders,
      emergencyFundingInitiatives: s.emergencyFunding,
      businessIncentivesGiven: s.businessIncentives,
      healthcareInitiatives: s.healthcareInitiatives,
      citEventHosted: Math.floor(s.cityEventsCoins / 50),
      infrastructureProjects: Math.floor(s.infrastructureCoins / 100),
      totalInvestment: s.totalMayorCoins,
      taxRate: s.rate,
      taxRevenue: Math.floor(s.taxCents / 100),
      visitorSales: s.sales,
      visitorsDeclined: s.declined
    };
  }

  function visitorTax(town, price, random = Math.random) {
    const rate = town.mayorV1 === undefined ? 0 : read(town)?.rate || 0;
    if (rate && random() < rate / 100) return null;
    return Math.round(price * rate / 100);
  }

  function recordVisit(town, day, cents) {
    if (town.mayorV1 === undefined || !positiveInt(day)) return;
    const s = summary(town, day);
    if (!s) return;
    if (cents === null) {
      if (Number.isSafeInteger(s.declined + 1)) town.mayorV1 = { ...s, declined: s.declined + 1 };
    } else if (Number.isSafeInteger(cents) && cents >= 0 && Number.isSafeInteger(s.taxCents + cents)
      && Number.isSafeInteger(s.sales + 1)) {
      town.mayorV1 = { ...s, sales: s.sales + 1, taxCents: s.taxCents + cents };
      town.coins += Math.floor(cents / 100);
    }
  }

  const api = { 
    rates, summary, record, setTax, visitorTax, recordVisit,
    approveHousingUpgrade, orderSupplies, getHousingStats, getSupplyStats, getDailyRevenue,
    fundEmergencyServices, incentivizeBusiness, improveHealthcare, hostCityEvent, investInInfrastructure,
    getMayorSpending, getMayorStats
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigMayorDecisions = api;
})(globalThis);
