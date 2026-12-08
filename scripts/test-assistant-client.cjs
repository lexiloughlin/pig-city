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
const calls = [];
const client = {
  auth: {onAuthStateChange(callback) { authCallback = callback; }},
  functions: {async invoke(name, options) {
    calls.push({name, body: options.body});
    return {
      data: options.body.mode === 'sql'
        ? {report: 'overview', title: 'Town overview', sql: 'select $1', columns: [], rows: []}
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
  window: {pigTown: town, supabase: {createClient: () => client}},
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
  console.log('PASS assistant client: guide consent and authenticated SQL Chat town scope');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
