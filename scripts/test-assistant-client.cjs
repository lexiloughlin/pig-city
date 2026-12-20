'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'assets', 'cloud.js'), 'utf8');
const storedLink = {user: 'player-a', town: 'town-a', version: 3};
const values = new Map([['pigcity-cloud', JSON.stringify(storedLink)]]);
const elements = Object.fromEntries(['cloudBtn', 'cloudStatus', 'cloudBox'].map(id => [id, {
  textContent: '', hidden: true, addEventListener() {}
}]));
let authCallback;
let pendingReply;
const calls = [];
const events = [];
let returnedReport = 'overview';
const client = {
  auth: {onAuthStateChange(callback) { authCallback = callback; }},
  functions: {async invoke(name, options) {
    calls.push({name, body: options.body});
    if (pendingReply) await pendingReply;
    return {
      data: options.body.mode === 'sql'
        ? {report: returnedReport, title: 'Town overview', sql: 'select $1', columns: [], rows: []}
        : {answer: 'Grounded answer', sources: []},
      error: null
    };
  }},
  from() {
    return {select() { return {async order() { return {data: [], error: null}; }}; }};
  }
};
const town = {text: () => '{}', summary: () => ({name: 'Town', pigs: 0, buildings: 0, coins: 0})};
const context = {
  window: {pigTown: town, supabase: {createClient: () => client}, dispatchEvent(event) { events.push(event.type); }},
  document: {
    getElementById: id => elements[id],
    createElement: () => ({}),
    head: {appendChild(script) { script.onload(); }},
    addEventListener() {}
  },
  localStorage: {
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  },
  navigator: {onLine: true},
  Event,
  URLSearchParams,
  location: {origin: 'https://example.test', pathname: '/', search: ''},
  console: {warn() {}, error() {}},
  setTimeout() { return 1; },
  clearTimeout() {},
  setInterval() {},
  addEventListener() {}
};

async function main() {
  vm.runInNewContext(source, context);
  assert.deepEqual(JSON.parse(JSON.stringify(town.assistantAccess())), {signedIn: false, cloudTownLinked: false});
  await town.askAssistant('How do I build a hay field?');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, 'pig-city-assistant');
  assert.equal(calls[0].body.includeTown, false);
  assert.equal(Object.hasOwn(calls[0].body, 'townId'), false);

  await assert.rejects(town.askAssistant('How is my town?', true), /Sign in and link a cloud town/);
  await assert.rejects(town.askSqlAssistant('How many residents?'), /Sign in and link a cloud town/);
  await assert.rejects(town.askSqlAssistant('Show resident needs', 'resident_needs'), /Sign in and link a cloud town/);
  assert.equal(calls.length, 1, 'Town context must not be sent before sign-in.');

  authCallback('SIGNED_IN', {user: {id: 'player-a', email: 'player@example.test'}});
  assert.deepEqual(JSON.parse(JSON.stringify(town.assistantAccess())), {signedIn: true, cloudTownLinked: true});
  await town.askAssistant('How is my town?', true, [{role: 'user', content: 'Follow-up'}]);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].body.includeTown, true);
  assert.equal(calls[1].body.townId, 'town-a');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1].body.history)), [{role: 'user', content: 'Follow-up'}]);
  await town.askSqlAssistant('How many residents do I have?');
  assert.equal(calls[2].name, 'pig-city-assistant');
  assert.equal(calls[2].body.mode, 'sql');
  assert.equal(calls[2].body.townId, 'town-a');
  assert.equal(calls[2].body.includeTown, undefined);
  assert.equal(Object.hasOwn(calls[2].body, 'report'), false);
  assert.equal(Object.hasOwn(calls[2].body, 'context'), false);

  const lastContext = {
    reports: [
      {turn: 1, plan: {report: 'resident_rankings', metric: 'food', direction: 'asc', limit: 3, map: 'home'}},
      {turn: 2, plan: {report: 'overview', limit: 1, fields: []}}
    ],
    signature: 'test-signature'
  };
  const followUp = 'Back to the hunger list, but in Job City?';
  await town.askSqlAssistant(followUp, undefined, lastContext);
  assert.deepEqual(JSON.parse(JSON.stringify(calls.at(-1).body)), {
    question: followUp, mode: 'sql', townId: 'town-a', context: lastContext
  });

  await assert.rejects(town.askSqlAssistant('Show resident needs', 'resident_needs'), /requested report was unavailable/);
  returnedReport = 'resident_needs';
  assert.equal((await town.askSqlAssistant('Show resident needs', 'resident_needs', lastContext)).report, 'resident_needs');
  assert.deepEqual(JSON.parse(JSON.stringify(calls.at(-1).body)), {
    question: 'Show resident needs', mode: 'sql', townId: 'town-a', report: 'resident_needs', context: lastContext
  });

  let resolveReport;
  pendingReply = new Promise(resolve => { resolveReport = resolve; });
  const report = town.askSqlAssistant('Show resident needs', 'resident_needs');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(JSON.parse(JSON.stringify(calls.at(-1).body)), {
    question: 'Show resident needs', mode: 'sql', townId: 'town-a', report: 'resident_needs'
  });
  assert.deepEqual(events, ['pigcity-auth-change']);
  context.window.pigCloud.detach();
  assert.deepEqual(events, ['pigcity-auth-change', 'pigcity-assistant-town-change']);
  resolveReport();
  await assert.rejects(report, /cloud town changed/);
  await assert.rejects(town.askSqlAssistant('Show resident needs', 'resident_needs'), /Sign in and link a cloud town/);
  assert.equal(calls.length, 7);
  console.log('PASS assistant client: guide consent, opaque context for typed and quick reports, and authenticated town scope');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
