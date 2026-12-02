/* Real-town profiles: published U.S. Census Bureau figures for real places, and plain rules that turn them into
   starting settings for a Pig City town, so a town's economy can be modeled on a real one.

   This file is data and pure functions only. It does not read or change a town. Nothing loads it yet:
   the economy code decides how and when to use it (see docs/REAL_TOWNS.md).

   Source for every number in PROFILES: U.S. Census Bureau QuickFacts, vintage 2023
   (American Community Survey 2019-2023 5-year estimates in 2023 dollars, Population Estimates July 1 2023,
   2022 Economic Census and Annual Business Survey), read on 2026-12-01. One vintage is used for every place
   so the places can be compared with each other and with the United States row. */
(function (root) {
  'use strict';
  const SOURCE = { name: 'U.S. Census Bureau QuickFacts', vintage: 'V2023 (ACS 2019-2023, 2023 dollars)', retrieved: '2026-12-01' };
  // null = not published for that place. medianHouseholdIncomeTopCoded = the Census reports "$250,000+" and no exact figure.
  const PROFILES = [
    { id: 'us', name: 'United States', kind: 'baseline', note: 'National figures. Every index is measured against this row.',
      url: 'https://census.gov/quickfacts/fact/table/dallascitytexas,US',
      stats: { population: 334914895, under18Pct: 21.7, over65Pct: 17.7, ownerOccupiedPct: 65.0, medianHomeValue: 303400, medianGrossRent: 1348,
        households: 127482865, personsPerHousehold: 2.54, bachelorsPct: 35.0, laborForcePct: 63.0, foodServiceSales1000: 1196315575,
        retailSales1000: 6974691329, retailSalesPerCapita: 20928, commuteMinutes: 26.6, medianHouseholdIncome: 78538, perCapitaIncome: 43289,
        povertyPct: 11.1, employerFirms: 5876787, landSqMi: 3533038.28, densityPerSqMi: 93.8 } },
    { id: 'dallas-tx', name: 'Dallas, Texas', kind: 'big city', note: 'A large, young, mostly renting city with long commutes.',
      url: 'https://census.gov/quickfacts/fact/table/dallascitytexas,US',
      stats: { population: 1302868, under18Pct: 24.2, over65Pct: 11.4, ownerOccupiedPct: 42.4, medianHomeValue: 295300, medianGrossRent: 1403,
        households: 528038, personsPerHousehold: 2.43, bachelorsPct: 37.4, laborForcePct: 68.8, foodServiceSales1000: 6950548,
        retailSales1000: 31866501, retailSalesPerCapita: 24563, commuteMinutes: 26.0, medianHouseholdIncome: 67760, perCapitaIncome: 44138,
        povertyPct: 17.2, employerFirms: 28879, landSqMi: 339.58, densityPerSqMi: 3841.1 } },
    { id: 'highland-park-tx', name: 'Highland Park, Texas', kind: 'wealthy enclave', note: 'A small, very high-income town of homeowners inside Dallas.',
      url: 'https://census.gov/quickfacts/fact/table/highlandparktowntexas,highlandvillagecitytexas/PST045224',
      stats: { population: 8642, under18Pct: 25.8, over65Pct: 20.3, ownerOccupiedPct: 87.6, medianHomeValue: 1887300, medianGrossRent: 2216,
        households: 3249, personsPerHousehold: 2.70, bachelorsPct: 88.3, laborForcePct: 54.9, foodServiceSales1000: 87924,
        retailSales1000: 347863, retailSalesPerCapita: 39970, commuteMinutes: 20.4, medianHouseholdIncome: 250000, medianHouseholdIncomeTopCoded: true,
        perCapitaIncome: 187202, povertyPct: 6.3, employerFirms: 427, landSqMi: 2.24, densityPerSqMi: 3951.9 } },
    { id: 'midland-tx', name: 'Midland, Texas', kind: 'oil boomtown', note: 'A fast-growing oil and gas city with high pay, many workers and many children.',
      url: 'https://census.gov/quickfacts/fact/table/midlandcitytexas/PST045223',
      stats: { population: 138397, under18Pct: 29.3, over65Pct: 10.5, ownerOccupiedPct: 65.1, medianHomeValue: 298600, medianGrossRent: 1407,
        households: 52780, personsPerHousehold: 2.51, bachelorsPct: 33.7, laborForcePct: 69.9, foodServiceSales1000: 786679,
        retailSales1000: 4419587, retailSalesPerCapita: 32870, commuteMinutes: 19.8, medianHouseholdIncome: 91169, perCapitaIncome: 49327,
        povertyPct: 11.7, employerFirms: 4214, landSqMi: 75.45, densityPerSqMi: 1756.4 } },
    { id: 'fredericksburg-tx', name: 'Fredericksburg, Texas', kind: 'tourist and retirement town', note: 'A small Hill Country town with many retirees and heavy visitor spending.',
      url: 'https://census.gov/quickfacts/fact/table/schertzcitytexas,fredericksburgcitytexas,corpuschristicitytexas/POP060210',
      stats: { population: 11542, under18Pct: 15.9, over65Pct: 33.9, ownerOccupiedPct: 59.0, medianHomeValue: 442800, medianGrossRent: 1364,
        households: 5363, personsPerHousehold: 2.03, bachelorsPct: 39.6, laborForcePct: 53.9, foodServiceSales1000: 166036,
        retailSales1000: 566802, retailSalesPerCapita: 49763, commuteMinutes: 16.1, medianHouseholdIncome: 57474, perCapitaIncome: 41130,
        povertyPct: 10.0, employerFirms: 630, landSqMi: 9.19, densityPerSqMi: 1183.0 } }
  ];
  const BASE = PROFILES[0].stats;
  const round = (n, places = 2) => Math.round(n * 10 ** places) / 10 ** places;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const get = id => PROFILES.find(p => p.id === id) || null;

  // Each index compares the place with the United States. 1.00 means the same as the national figure.
  function indices(profile) {
    const s = profile.stats;
    const foodPerCapita = v => v.foodServiceSales1000 * 1000 / v.population;
    return {
      income: round(s.perCapitaIncome / BASE.perCapitaIncome),              // per-person income (never top-coded)
      rent: round(s.medianGrossRent / BASE.medianGrossRent),
      homeValue: round(s.medianHomeValue / BASE.medianHomeValue),
      retailSpending: round(s.retailSalesPerCapita / BASE.retailSalesPerCapita),
      diningAndLodging: round(foodPerCapita(s) / foodPerCapita(BASE)),      // restaurants and hotels per resident: high where visitors spend
      businessDensity: round((s.employerFirms / s.population) / (BASE.employerFirms / BASE.population)),
      commute: round(s.commuteMinutes / BASE.commuteMinutes),
      // Share of a median household's income that a year of median rent would take. For a top-coded income this is an upper bound.
      rentShareOfIncomePct: round(100 * 12 * s.medianGrossRent / s.medianHouseholdIncome, 1),
      rentShareIsUpperBound: !!s.medianHouseholdIncomeTopCoded
    };
  }

  // Translation rules, NOT census facts: how a profile becomes starting settings for a town's economy.
  // Multipliers scale whatever the game's own base wage, rent and price are. They are clamped so no town is unplayable.
  function settings(profile) {
    const s = profile.stats, x = indices(profile);
    return {
      wageMultiplier: clamp(x.income, 0.6, 3),
      rentMultiplier: clamp(x.rent, 0.6, 3),
      homePriceMultiplier: clamp(x.homeValue, 0.6, 6),
      shopDemandMultiplier: clamp(x.retailSpending, 0.6, 3),
      visitorSpendingMultiplier: clamp(x.diningAndLodging, 0.6, 3),
      businessesPer100Residents: round(100 * s.employerFirms / s.population, 1),
      ownerShare: round(s.ownerOccupiedPct / 100),
      householdSize: s.personsPerHousehold,
      commuteMinutes: s.commuteMinutes,
      povertyShare: round(s.povertyPct / 100, 3)
    };
  }

  // A town of `residents` pigs with the same make-up as the real place. Counts are whole pigs and add up to `residents`.
  // Workers use the labor-force share of adults as an approximation: the Census measures it for ages 16 and over, and here it
  // is applied to everyone 18 and over, because QuickFacts has no age-16 count.
  function townMix(profile, residents) {
    const s = profile.stats, n = Math.max(1, Math.round(residents));
    const young = Math.round(n * s.under18Pct / 100), elders = Math.round(n * s.over65Pct / 100), adults = n - young - elders;
    const workers = Math.min(n - young, Math.round((n - young) * s.laborForcePct / 100));
    const households = Math.max(1, Math.round(n / s.personsPerHousehold)), ownerHouseholds = Math.round(households * s.ownerOccupiedPct / 100);
    return { residents: n, young, workingAge: adults, elders, workers, notWorkingAdults: n - young - workers, households, ownerHouseholds,
      renterHouseholds: households - ownerHouseholds, businesses: Math.max(1, Math.round(n * s.employerFirms / s.population)) };
  }

  const api = { SOURCE, PROFILES, get, indices, settings, townMix };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PigRealTowns = api;
})(typeof window !== 'undefined' ? window : globalThis);
