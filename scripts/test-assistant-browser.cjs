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
    const renderer = window.webContents;
    const run = code => renderer.executeJavaScript(code);
    await run(`(() => {
      document.getElementById('tutorial').hidden = true;
      window.composerCalls = [];
      pigTown.askAssistant = async text => {
        window.composerCalls.push(text);
        return {answer: 'Composer reply'};
      };
      document.getElementById('assistantBtn').click();
      const question = document.getElementById('assistantQuestion');
      question.value = 'How do I';
      question.focus();
      question.setSelectionRange(question.value.length, question.value.length);
    })()`);
    renderer.debugger.attach('1.3');
    const enter = async (modifiers = 0) => {
      const key = {key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, modifiers};
      await renderer.debugger.sendCommand('Input.dispatchKeyEvent', {type: 'keyDown', ...key, text: '\r', unmodifiedText: '\r'});
      await renderer.debugger.sendCommand('Input.dispatchKeyEvent', {type: 'keyUp', ...key});
    };
    const shiftModifier = 8;
    await enter(shiftModifier);
    assert.equal(await run("document.getElementById('assistantQuestion').value"), 'How do I\n');
    assert.deepEqual(await run('window.composerCalls'), []);
    await run(`(() => {
      const question = document.getElementById('assistantQuestion');
      question.setRangeText('pause?', question.value.length, question.value.length, 'end');
    })()`);
    await enter();
    assert.deepEqual(await run('window.composerCalls'), ['How do I\npause?']);
    assert.equal(await run("document.getElementById('assistantQuestion').value"), '');
    assert.equal(await run('document.activeElement.id'), 'assistantQuestion');
    renderer.debugger.detach();
    await run(`document.getElementById('assistantClear').click();
      document.getElementById('assistantDialog').close(); delete window.composerCalls;`);

    const result = await run(`(async () => {
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      let windowError = '';
      window.addEventListener('error', event => { windowError = event.message; });
      document.getElementById('tutorial').hidden = true;
      const calls = [];
      const sqlCalls = [];
      const typedAnswer = 'The saved resident <strong>Mochi</strong> has 0 food.';
      const ranking = {report: 'resident_rankings', metric: 'food', direction: 'asc', limit: 3};
      const homeTurn = {turn: 1, plan: {...ranking, map: 'home'}};
      const homeContext = {reports: [homeTurn], signature: 'initial-signature'};
      const overviewContext = {
        reports: [homeTurn, {turn: 2, plan: {report: 'overview', limit: 1, fields: []}}],
        signature: 'overview-signature'
      };
      const cityContext = {
        reports: [...overviewContext.reports, {turn: 3, plan: {...ranking, map: 'city'}}],
        signature: 'earlier-topic-signature'
      };
      const staleContext = {reports: [{turn: 1, plan: {...ranking, map: 'park'}}], signature: 'old-town-signature'};
      const earlierQuestion = 'Back to the hunger list, but in Job City?';
      const sameContext = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected);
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
      pigTown.askSqlAssistant = async (text, report, context) => {
        sqlCalls.push({text, report, context});
        if (text === 'Wait for the report') {
          return new Promise(resolve => { finishPendingReport = resolve; });
        }
        if (text === 'Fail this request') throw new Error('Report unavailable');
        if (text === 'What about the earlier one?') throw new Error('Which earlier report did you mean?');
        if (report === 'resources') return {
          title: 'Resource balances', columns: ['resource'], sql: 'select $1 limit $2;', rows: [], rowLimit: 25
        };
        return {
          title: 'Residents',
          ...(report === 'overview' ? {context: overviewContext} : {}),
          ...(report == null ? {answer: typedAnswer, context: text === earlierQuestion ? cityContext : homeContext} : {}),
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
      const about = document.getElementById('assistantAbout');
      check(!about.open, 'About and consent should start collapsed.');
      about.querySelector('summary').click();
      check(about.open && about.contains(document.getElementById('assistantTown')), 'Guide town consent was not exposed in About.');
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
      const guideMode = document.querySelector('#assistantMode [data-mode="guide"]');
      const sqlMode = document.querySelector('#assistantMode [data-mode="sql"]');
      check(guideMode.getAttribute('aria-pressed') === 'true' && sqlMode.getAttribute('aria-pressed') === 'false', 'Guide should be the initial chat mode.');
      sqlMode.click();
      check(guideMode.getAttribute('aria-pressed') === 'false' && sqlMode.getAttribute('aria-pressed') === 'true', 'Town chat should be active after switching modes.');
      check(!document.getElementById('assistantSqlNote').hidden, 'SQL Chat safety and data-scope explanation was not shown.');
      check(document.getElementById('assistantTown').closest('label').hidden, 'SQL Chat should not use the optional town-summary consent toggle.');
      const reportMenu = document.getElementById('assistantReports');
      check(!reportMenu.hidden && !reportMenu.open, 'Quick reports should start collapsed in town chat.');
      reportMenu.querySelector('summary').click();
      check(reportMenu.open, 'Quick reports could not be expanded.');
      const reports = reportMenu.querySelectorAll('[data-report]');
      check(Array.from(reports, button => button.dataset.report).sort().join(',') === 'overview,resident_needs,residents,resources', 'The available reports were not shown.');
      const reportButton = id => document.querySelector('#assistantReports [data-report="' + id + '"]');
      const chooseReport = id => {
        if (!reportMenu.open) reportMenu.querySelector('summary').click();
        reportButton(id).click();
      };
      const send = document.getElementById('assistantSend');
      const townChanged = () => window.dispatchEvent(new Event('pigcity-assistant-town-change'));
      const transcript = document.getElementById('assistantMessages');
      const lastResponse = () => Array.from(transcript.querySelectorAll('[data-role="assistant"]')).pop();
      const afterResponse = async () => {
        for (let i = 0; i < 30 && send.disabled; i++) await new Promise(resolve => setTimeout(resolve, 10));
      };
      const submitSql = text => {
        question.value = text;
        document.getElementById('assistantForm').requestSubmit();
      };
      const askSql = async text => {
        const before = sqlCalls.length;
        submitSql(text);
        await afterResponse();
        const request = sqlCalls.at(-1);
        check(sqlCalls.length === before + 1 && request.text === text && request.report == null, 'Expected a typed SQL request for ' + text);
        return request.context;
      };

      linked = false;
      townChanged();
      check(send.disabled, 'Unlinked SQL Chat still allows sending a question.');
      check(Array.from(reports).every(button => button.disabled || button.closest('[hidden]')), 'Unlinked SQL Chat still offers a runnable report.');
      check(/sign in and link/i.test(document.getElementById('assistantSqlStatus').textContent), 'Unlinked SQL Chat did not explain how to enable reports.');
      question.value = 'Should not be sent';
      send.click();
      chooseReport('overview');
      check(sqlCalls.length === 0, 'Unlinked SQL Chat attempted a request.');
      linked = true;
      townChanged();
      check(!send.disabled && !reportButton('overview').disabled, 'Linking a town did not reenable SQL Chat.');

      const sqlQuestion = 'Show the three hungriest pigs in Home Town.';
      check(await askSql(sqlQuestion) == null, 'The first typed question sent context.');
      check(transcript.querySelector('article[data-role="user"]')?.textContent === sqlQuestion, 'The typed question did not appear in the chat.');
      const sqlMessage = lastResponse();
      const answer = sqlMessage.querySelector('.assistant-answer');
      const reportDetails = sqlMessage.querySelector('details.assistant-report-details');
      check(answer && answer.textContent === typedAnswer && answer.childElementCount === 0, 'The typed SQL answer was missing or was interpreted as HTML.');
      check(reportDetails && !reportDetails.open && !reportDetails.contains(answer) &&
        (answer.compareDocumentPosition(reportDetails) & Node.DOCUMENT_POSITION_FOLLOWING), 'The visible answer should appear above collapsed report details.');
      reportDetails.querySelector('summary').click();
      check(reportDetails.open, 'Report details did not open.');
      const details = reportDetails.querySelector('details.assistant-sql');
      check(details && !details.open, 'The SQL preview should remain collapsed when opening report details.');
      details.querySelector('summary').click();
      check(details.open && details.querySelector('pre').textContent.includes('select c.name'), 'The SQL preview did not open.');
      check(reportDetails.textContent.includes('owner-scoped PostgreSQL report RPC'), 'Query execution was not demonstrated.');
      const cells = Array.from(reportDetails.querySelectorAll('tbody td'), cell => cell.textContent);
      check(cells.join(',') === '<img src=x>,0,—', 'Report cells did not preserve text, zero and missing values.');
      check(!sqlMessage.querySelector('img'), 'Report rows were interpreted as HTML.');
      check(/requested maximum of 1 row/i.test(reportDetails.textContent), 'The report row limit was not explained within the report details.');

      chooseReport('overview');
      await afterResponse();
      const overviewRequest = sqlCalls.at(-1);
      check(overviewRequest.report === 'overview' && sameContext(overviewRequest.context, homeContext), 'Quick report did not forward the existing signed context.');
      check(sameContext(await askSql(earlierQuestion), overviewContext), 'The follow-up did not send the unmodified history of both earlier topics.');
      check(sameContext(await askSql('What about the earlier one?'), cityContext), 'A successful follow-up did not update the existing history.');
      check(lastResponse().textContent === 'Which earlier report did you mean?', 'The ambiguous follow-up was not shown.');
      check(sameContext(await askSql('Fail this request'), cityContext), 'An unsupported follow-up cleared the earlier reports.');
      check(lastResponse().textContent === 'Report unavailable', 'The request failure was not shown.');

      chooseReport('resources');
      await afterResponse();
      const resourceRequest = sqlCalls.at(-1);
      check(resourceRequest.report === 'resources' && sameContext(resourceRequest.context, cityContext), 'A failed request cleared the existing earlier reports.');
      const emptyReport = lastResponse();
      check(/no (saved |matching )?(rows|results|records)|0 rows/i.test(emptyReport.textContent) && !emptyReport.querySelector('table'), 'An empty report did not explain that it had no results.');

      submitSql('Wait for the report');
      check(typeof finishPendingReport === 'function' && sameContext(sqlCalls.at(-1).context, cityContext), 'A reply without context replaced the existing earlier reports.');
      townChanged();
      check(!transcript.textContent.includes('<img src=x>'), 'A town change left previous town results visible.');
      finishPendingReport({title: 'Previous town report', columns: ['name'], rows: [{name: 'Previous town resident'}], sql: 'select $1;', rowLimit: 1, context: staleContext});
      await new Promise(resolve => setTimeout(resolve, 0));
      await afterResponse();
      check(!transcript.textContent.includes('Previous town'), 'A delayed report appeared after its town changed.');
      check(await askSql('Show residents in this town') == null, 'A town change or stale reply left old context active.');

      guideMode.click();
      sqlMode.click();
      check(await askSql('After switching modes') == null, 'A mode change left old context active.');
      window.dispatchEvent(new Event('pigcity-auth-change'));
      check(await askSql('After signing in again') == null, 'An auth change left old context active.');
      document.getElementById('assistantClear').click();
      check(await askSql('After clearing chat') == null, 'Clearing the conversation left old context active.');

      chooseReport('overview');
      await afterResponse();
      const quickReport = lastResponse();
      const quickDetails = quickReport.querySelector('details.assistant-report-details');
      check(quickDetails && !quickDetails.open && quickDetails.querySelector('table'), 'A fresh quick report did not return rows in collapsed details after a town change.');
      const quickAnswer = quickReport.querySelector('.assistant-answer');
      check(quickAnswer?.textContent && !quickReport.textContent.includes(typedAnswer), 'The quick report was missing its own chat reply.');
      document.getElementById('assistantClear').click();
      check(transcript.querySelectorAll('article').length === 1 && transcript.querySelector('.assistant-welcome'), 'Clear chat did not reset town chat to the welcome message.');
      guideMode.click();
      check(guideMode.getAttribute('aria-pressed') === 'true' && reportMenu.hidden, 'Returning to Guide left town reports visible.');
      check(!document.getElementById('assistantTown').closest('label').hidden, 'Returning to Guide did not restore consent controls.');
      check(transcript.querySelectorAll('article').length === 1 && transcript.querySelector('.assistant-welcome') && !transcript.querySelector('table'), 'Returning to Guide left a town chat reply in the transcript.');
      return 'passed';
    })()`);
    assert.equal(result, 'passed');
    console.log('PASS assistant browser: chat controls, guide consent, safe report details, and scoped multi-turn SQL context');
  } catch (error) {
    console.error(error);
    code = 1;
  } finally {
    if (window) window.destroy();
    app.exit(code);
  }
});
