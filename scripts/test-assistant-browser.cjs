'use strict';

const assert = require('node:assert/strict');
const {mkdtempSync, rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const path = require('node:path');
const {app, BrowserWindow, session} = require('electron');

const profile = mkdtempSync(path.join(tmpdir(), 'pigcity-assistant-test-'));
app.setPath('userData', profile);
app.on('quit', () => rmSync(profile, {recursive: true, force: true}));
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
      const typedAnswer = 'The saved resident <strong>Mochi</strong> has 0 food.';
      let linked = true;
      let finishPendingReport;
      pigTown.assistantAccess = () => ({signedIn: true, cloudTownLinked: linked});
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
      pigTown.askSqlAssistant = async (text, report) => {
        sqlCalls.push({text, report});
        if (report === 'resources') return {
          title: 'Resource balances', columns: ['resource'], sql: 'select $1 limit $2;', rows: [], rowLimit: 25
        };
        if (report === 'resident_needs') {
          return new Promise(resolve => { finishPendingReport = resolve; });
        }
        return {
          title: 'Residents',
          ...(report == null ? {answer: typedAnswer} : {}),
          columns: ['name', 'food', 'water'],
          sql: 'select c.name, c.food from public.town_citizens c where c.town_id = $1 limit $2;',
          rows: [{name: '<img src=x>', food: 0, water: null}],
          rowLimit: 1,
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
      const reports = document.querySelectorAll('#assistantReports [data-report]');
      check(Array.from(reports, button => button.dataset.report).sort().join(',') === 'overview,resident_needs,residents,resources', 'The available reports were not shown.');
      const reportButton = id => document.querySelector('#assistantReports [data-report="' + id + '"]');
      const send = document.getElementById('assistantSend');
      const townChanged = () => window.dispatchEvent(new Event('pigcity-assistant-town-change'));
      const transcript = document.getElementById('assistantMessages');
      const lastResponse = () => Array.from(transcript.querySelectorAll('[data-role="assistant"]')).pop();
      const afterResponse = async () => {
        for (let i = 0; i < 30 && send.disabled; i++) await new Promise(resolve => setTimeout(resolve, 10));
      };

      linked = false;
      townChanged();
      check(send.disabled, 'Unlinked SQL Chat still allows sending a question.');
      check(Array.from(reports).every(button => button.disabled || button.closest('[hidden]')), 'Unlinked SQL Chat still offers a runnable report.');
      check(/sign in and link/i.test(document.getElementById('assistantSqlStatus').textContent), 'Unlinked SQL Chat did not explain how to enable reports.');
      question.value = 'Should not be sent';
      send.click();
      reportButton('overview').click();
      check(sqlCalls.length === 0, 'Unlinked SQL Chat attempted a request.');
      linked = true;
      townChanged();
      check(!send.disabled && !reportButton('overview').disabled, 'Linking a town did not reenable SQL Chat.');

      const sqlQuestion = 'Show me residents with their food.';
      question.value = sqlQuestion;
      document.getElementById('assistantForm').dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
      await afterResponse();
      check(sqlCalls.length === 1 && sqlCalls[0].text === sqlQuestion && sqlCalls[0].report == null, 'SQL Chat did not send the plain-English question without a report override.');
      const sqlMessage = lastResponse();
      const answer = sqlMessage.querySelector('h3 + p');
      const table = sqlMessage.querySelector('table');
      check(answer && answer.textContent === typedAnswer && answer.childElementCount === 0, 'The typed SQL answer was missing or was interpreted as HTML.');
      check(table && (answer.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING), 'The typed SQL answer should appear above the rows.');
      const details = sqlMessage.querySelector('details.assistant-sql');
      check(details && !details.open && details.textContent.includes('select c.name'), 'The SQL preview should be available in collapsed details.');
      check(sqlMessage.textContent.includes('owner-scoped PostgreSQL report RPC'), 'Query execution was not demonstrated.');
      const cells = Array.from(sqlMessage.querySelectorAll('tbody td'), cell => cell.textContent);
      check(cells.join(',') === '<img src=x>,0,—', 'Report cells did not preserve text, zero and missing values.');
      check(!sqlMessage.querySelector('img'), 'Report rows were interpreted as HTML.');
      check(/requested maximum of 1 row/i.test(sqlMessage.textContent), 'The report row limit was not explained.');

      reportButton('resources').click();
      await afterResponse();
      check(sqlCalls.length === 2 && sqlCalls[1].report === 'resources', 'The quick action did not send its fixed report ID.');
      const emptyReport = lastResponse();
      check(/no (saved |matching )?(rows|results|records)|0 rows/i.test(emptyReport.textContent) && !emptyReport.querySelector('table'), 'An empty report did not explain that it had no results.');

      reportButton('resident_needs').click();
      check(sqlCalls.length === 3 && typeof finishPendingReport === 'function', 'The report was not requested.');
      townChanged();
      check(!transcript.textContent.includes('<img src=x>'), 'A town change left previous town results visible.');
      finishPendingReport({title: 'Previous town report', columns: ['name'], rows: [{name: 'Previous town resident'}], sql: 'select $1;', rowLimit: 1});
      await new Promise(resolve => setTimeout(resolve, 0));
      await afterResponse();
      check(!transcript.textContent.includes('Previous town'), 'A delayed report appeared after its town changed.');

      reportButton('overview').click();
      await afterResponse();
      const quickReport = lastResponse();
      check(quickReport.querySelector('table'), 'A fresh report did not run after a town change.');
      check(quickReport.querySelector('h3 + p.small') && !quickReport.textContent.includes(typedAnswer), 'The quick report displayed a separate answer.');
      document.getElementById('assistantClear').click();
      check(!transcript.querySelector('article'), 'Clear chat did not remove the in-memory SQL conversation.');
      return 'passed';
    })()`);
    assert.equal(result, 'passed');
    console.log('PASS assistant browser: guide consent, session-only chat, typed SQL, quick reports, town changes, and safe results');
  } catch (error) {
    console.error(error);
    code = 1;
  } finally {
    if (window) window.destroy();
    app.exit(code);
  }
});
