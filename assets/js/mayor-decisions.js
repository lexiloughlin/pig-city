/* Mayor decisions are saved alongside the balances and buildings they affect. */
(function (root) {
  'use strict';

  const rates = Object.freeze([0, 5, 10, 15, 20]);
  const historyLimit = 30;
  const empty = () => ({
    version: 1, rate: 0, day: 0, taxCents: 0, previousTaxCents: 0,
    sales: 0, declined: 0, decisions: []
  });
  const counters = ['day', 'taxCents', 'previousTaxCents', 'sales', 'declined'];
  const positiveInt = n => Number.isSafeInteger(n) && n > 0;

  function read(town) {
    const s = town.mayorV1;
    if (s === undefined) return empty();
    if (!s || s.version !== 1 || !rates.includes(s.rate)
      || !counters.every(key => Number.isSafeInteger(s[key]) && s[key] >= 0)
      || !Array.isArray(s.decisions) || s.decisions.length > historyLimit) return null;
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

  function visitorTax(town, price, random = Math.random) {
    const rate = town.mayorV1 === undefined ? 0 : read(town)?.rate || 0;
    if (rate && random() < rate / 100) return null;
    return Math.round(price * rate);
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
    }
  }

  const api = { rates, summary, record, setTax, visitorTax, recordVisit };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigMayorDecisions = api;
})(globalThis);
