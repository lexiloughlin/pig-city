'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {app, BrowserWindow, session} = require('electron');

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  let code = 0;
  let window;
  try {
    session.defaultSession.webRequest.onBeforeRequest({urls: ['https://*/*', 'http://*/*']}, (_, callback) => callback({cancel: true}));
    window = new BrowserWindow({show: false, width: 1100, height: 800, webPreferences: {backgroundThrottling: false}});
    await window.loadFile(path.join(__dirname, '..', 'index.html'));
    const result = await window.webContents.executeJavaScript(`(async () => {
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      let windowError = '';
      window.addEventListener('error', event => { windowError = event.message; });
      document.getElementById('tutorial').hidden = true;
      const calls = [];
      const sqlCalls = [];
      pigTown.assistantAccess = () => ({signedIn: true, cloudTownLinked: true});
      pigTown.askAssistant = async (text, includeTown, history) => {
        calls.push({text, includeTown, history});
        if (text === 'No matching documentation') {
          return {
            answer: 'No indexed passages matched.',
            sources: [],
            retrieval: {method: 'postgresql_full_text', passages: []},
            generation: {provider: null, generated: false},
            townContextUsed: false
          };
        }
        return {
          answer: 'Safe text <img src=x>',
          sources: [{path: 'docs/PLAYER_GUIDE.md', heading: 'Controls'}],
          retrieval: {method: 'postgresql_full_text', passages: [{path: 'docs/PLAYER_GUIDE.md', heading: 'Controls', excerpt: 'Pause with Space.'}]},
          generation: {provider: 'Anthropic', generated: true},
          townContextUsed: false
        };
      };
      pigTown.askSqlAssistant = async text => {
        sqlCalls.push(text);
        return {
          title: 'Residents',
          columns: ['name', 'food'],
          sql: 'select c.name, c.food from public.town_citizens c where c.town_id = $1 limit $2;',
          rows: [{name: '<img src=x>', food: 0}],
          execution: 'Executed by the authenticated, owner-scoped PostgreSQL report RPC.'
        };
      };
      document.getElementById('assistantBtn').click();
      check(document.getElementById('assistantDialog').open,
        'Ask button did not open the assistant. ' + JSON.stringify({windowError, intro: document.getElementById('assistantMessages').textContent, hasTown: !!window.pigTown}));
      const question = document.getElementById('assistantQuestion');
      question.value = 'How do I pause?';
      document.getElementById('assistantForm').dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
      for (let i = 0; i < 30 && calls.length < 1; i++) await new Promise(resolve => setTimeout(resolve, 10));
      for (let i = 0; i < 30 && document.querySelectorAll('#assistantMessages [data-role="assistant"]').length < 2; i++) await new Promise(resolve => setTimeout(resolve, 10));
      check(calls.length === 1 && calls[0].includeTown === false, 'Guide question unexpectedly included town data.');
      check(!document.querySelector('#assistantMessages img'), 'Assistant output was interpreted as HTML.');
      check(document.getElementById('assistantMessages').textContent.includes('<img src=x>'), 'Assistant output was not rendered as plain text.');
      const process = document.querySelector('#assistantMessages .assistant-process');
      check(!!process, 'The answer did not show its retrieval and generation steps.');
      check(process.textContent.includes('PostgreSQL full-text search'), 'The retrieval method was not shown.');
      check(process.textContent.includes('Anthropic generated the response'), 'The answer generation step was not shown.');
      check(process.textContent.includes('Pause with Space.'), 'The retrieved passage excerpt was not shown.');
      document.getElementById('assistantTown').checked = true;
      question.value = 'How is my town?';
      document.getElementById('assistantForm').dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
      for (let i = 0; i < 30 && calls.length < 2; i++) await new Promise(resolve => setTimeout(resolve, 10));
      for (let i = 0; i < 30 && document.querySelectorAll('#assistantMessages [data-role="assistant"]').length < 3; i++) await new Promise(resolve => setTimeout(resolve, 10));
      check(calls.length === 2 && calls[1].includeTown === true, 'Explicit town consent was not sent.');
      check(calls[1].history.length === 2, 'Recent chat was not kept in session memory: ' + JSON.stringify(calls));
      question.value = 'No matching documentation';
      document.getElementById('assistantForm').dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
      for (let i = 0; i < 30 && calls.length < 3; i++) await new Promise(resolve => setTimeout(resolve, 10));
      for (let i = 0; i < 30 && document.querySelectorAll('#assistantMessages [data-role="assistant"]').length < 4; i++) await new Promise(resolve => setTimeout(resolve, 10));
      const fallbackProcess = document.querySelectorAll('#assistantMessages .assistant-process')[2];
      check(fallbackProcess.textContent.includes('No model response was generated'), 'The no-match fallback incorrectly implied a model call.');
      const mode = document.getElementById('assistantMode');
      mode.value = 'sql';
      mode.dispatchEvent(new Event('change'));
      check(!document.getElementById('assistantSqlNote').hidden, 'SQL Chat safety and data-scope explanation was not shown.');
      check(document.getElementById('assistantTown').closest('label').hidden, 'SQL Chat should not use the optional town-summary consent toggle.');
      const sqlQuestion = 'Show me residents with their food.';
      question.value = sqlQuestion;
      document.getElementById('assistantForm').dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
      for (let i = 0; i < 30 && sqlCalls.length < 1; i++) await new Promise(resolve => setTimeout(resolve, 10));
      for (let i = 0; i < 30 && document.querySelectorAll('#assistantMessages [data-role="assistant"]').length < 2; i++) await new Promise(resolve => setTimeout(resolve, 10));
      check(sqlCalls.length === 1 && sqlCalls[0] === sqlQuestion, 'SQL Chat did not send the plain-English question.');
      const sqlMessage = Array.from(document.querySelectorAll('#assistantMessages [data-role="assistant"]')).pop();
      check(sqlMessage.textContent.includes('Generated SQL (fixed, parameterized template)'), 'Generated SQL preview was not shown.');
      check(sqlMessage.textContent.includes('owner-scoped PostgreSQL report RPC'), 'Query execution was not demonstrated.');
      check(sqlMessage.textContent.includes('<img src=x>'), 'SQL results were not displayed as text.');
      check(!sqlMessage.querySelector('img'), 'SQL results were interpreted as HTML.');
      document.getElementById('assistantClear').click();
      check(document.querySelectorAll('#assistantMessages article').length === 1, 'Clear chat did not remove the in-memory conversation.');
      return 'passed';
    })()`);
    assert.equal(result, 'passed');
    console.log('PASS assistant browser: consent toggle, session-only chat, and safe text rendering');
  } catch (error) {
    console.error(error);
    code = 1;
  } finally {
    if (window) window.destroy();
    app.exit(code);
  }
});
