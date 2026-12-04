const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const PigCloudAuth = require('../assets/js/cloud-auth');

const source = fs.readFileSync(path.join(__dirname, '../assets/cloud.js'), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));

function harness({ desktop = false } = {}) {
  const elements = {}, prompts = [], notices = [], messages = [], requests = [], verifications = [];
  let authChanged, signOuts = 0, rejectedEmail = false;
  const signedIn = id => authChanged('SIGNED_IN', { user: { id, email: id + '@example.test' } });
  const client = {
    auth: {
      onAuthStateChange(callback) { authChanged = callback; },
      async signInWithOtp(input) {
        requests.push(input);
        if (rejectedEmail) throw Error('Network unavailable');
        return { error: null };
      },
      async verifyOtp(input) {
        verifications.push(input);
        return { error: input.token === '111111' ? { message: 'Incorrect code' } : null };
      },
      async signOut() { signOuts++; return { error: null }; }
    }
  };
  const town = {
    askText: title => new Promise(resolve => prompts.push({ title, resolve })),
    askYes: title => new Promise(resolve => prompts.push({ title, resolve })),
    text: () => '{}',
    toast: value => notices.push(value),
    tellBox: async value => { messages.push(value); }
  };
  for (const id of ['accountBtn', 'cloudBox', 'cloudBtn', 'cloudStatus']) elements[id] = {
    addEventListener(event, callback) { this[event] = callback; }
  };
  vm.runInNewContext(source, {
    PigCloudAuth, URLSearchParams, console,
    window: { pigTown: town, pigDesktop: desktop, supabase: { createClient: () => client } },
    document: {
      getElementById: id => elements[id],
      createElement: () => ({}),
      head: { appendChild: script => script.onload() },
      addEventListener() {}
    },
    localStorage: { getItem: () => null },
    location: { origin: 'https://example.test', pathname: '/city/', search: '' },
    setTimeout() {}, setInterval() {}, addEventListener() {}
  });
  return {
    prompts, notices, messages, requests, verifications, signedIn,
    account: () => elements.accountBtn.click(), cloud: () => elements.cloudBtn.click(),
    signOuts: () => signOuts, failEmail: value => { rejectedEmail = value; }
  };
}

async function main() {
  const browser = harness();
  const webSignIn = browser.account();
  await browser.cloud();
  assert.equal(browser.prompts.length, 1, 'header and cloud controls share one sign-in prompt');
  browser.prompts.shift().resolve('  player@example.test  ');
  await webSignIn;
  assert.equal(browser.requests.length, 1);
  assert.equal(browser.requests[0].email, 'player@example.test');
  assert.equal(browser.requests[0].options.emailRedirectTo, 'https://example.test/city/');
  assert.match(browser.notices[0], /open the Pig City sign-in link/);
  assert.deepEqual(browser.messages, [], 'email notice does not block the town chooser');

  browser.failEmail(true);
  const failed = browser.account();
  browser.prompts.shift().resolve('player@example.test');
  await failed;
  assert.match(browser.messages[0], /Network unavailable/);
  const canceled = browser.account();
  browser.prompts.shift().resolve(null);
  await canceled;
  assert.equal(browser.requests.length, 2, 'cancel does not send an email');

  const desktop = harness({ desktop: true });
  const macSignIn = desktop.account();
  desktop.prompts.shift().resolve('player@example.test');
  await flush();
  assert.match(desktop.prompts[0].title, /copy the Pig City sign-in link/i);
  desktop.prompts.shift().resolve('111111');
  await flush();
  assert.match(desktop.prompts[0].title, /Incorrect code/);
  desktop.prompts.shift().resolve('222222');
  await macSignIn;
  assert.equal(desktop.requests.length, 1, 'incorrect codes can be retried with the same email');
  assert.deepEqual(desktop.verifications.map(x => x.token), ['111111', '222222']);
  assert.match(desktop.notices[0], /Signed in/);

  browser.signedIn('player-a');
  const staleSignOut = browser.cloud();
  await browser.cloud();
  assert.equal(browser.prompts.length, 1, 'sign-out prompts cannot overlap');
  browser.signedIn('player-b');
  browser.prompts.shift().resolve(true);
  await staleSignOut;
  assert.equal(browser.signOuts(), 0, 'confirmation for the previous account cannot sign out the new account');
  const signOut = browser.cloud();
  browser.prompts.shift().resolve(true);
  await signOut;
  assert.equal(browser.signOuts(), 1);
  console.log('PASS sign-in prompt isolation, browser email notices, desktop verification retry, account-safe sign-out');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
