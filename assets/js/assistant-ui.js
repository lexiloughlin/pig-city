(() => {
  'use strict';
  const town = window.pigTown;
  if (!town) return;

  const $ = id => document.getElementById(id);
  const dialog = $('assistantDialog');
  const messages = $('assistantMessages');
  const form = $('assistantForm');
  const question = $('assistantQuestion');
  const send = $('assistantSend');
  const clear = $('assistantClear');
  const includeTown = $('assistantTown');
  const townStatus = $('assistantTownStatus');
  const status = $('assistantStatus');
  const mode = $('assistantMode');
  const guideNote = $('assistantGuideNote');
  const sqlNote = $('assistantSqlNote');
  const reports = $('assistantReports');
  const reportButtons = reports.querySelectorAll('[data-report]');
  const sqlStatus = $('assistantSqlStatus');
  let history = [];
  let activeRequest = null;

  function addMessage(role, text, sources = [], process = null) {
    const article = document.createElement('article');
    article.dataset.role = role;
    article.textContent = text;
    if (sources.length) {
      const sourceList = document.createElement('span');
      sourceList.className = 'assistant-sources';
      sourceList.textContent = 'Sources: ' + sources.map(source => `${source.path} — ${source.heading}`).join('; ');
      article.appendChild(sourceList);
    }
    if (role === 'assistant' && process) {
      const details = document.createElement('details');
      details.className = 'assistant-process';
      const summary = document.createElement('summary');
      summary.textContent = 'How this answer was made';
      details.appendChild(summary);

      const retrieval = process.retrieval || {};
      const passages = Array.isArray(retrieval.passages) ? retrieval.passages : [];
      const retrievalStep = document.createElement('p');
      retrievalStep.textContent = passages.length
        ? `1. Retrieved ${passages.length} passage(s) using PostgreSQL full-text search (keyword matching, not vector similarity).`
        : '1. PostgreSQL full-text search found no matching documentation passages.';
      details.appendChild(retrievalStep);

      if (passages.length) {
        const evidence = document.createElement('ul');
        passages.forEach(source => {
          const item = document.createElement('li');
          item.textContent = `${source.path} — ${source.heading}${source.excerpt ? `: ${source.excerpt}` : ''}`;
          evidence.appendChild(item);
        });
        details.appendChild(evidence);
      }

      const generationStep = document.createElement('p');
      const generation = process.generation || {};
      if (generation.generated === false) {
        generationStep.textContent = '2. No model response was generated because no documentation passages or opted-in town details were available.';
      } else {
        const provider = generation.provider || 'The answer model';
        const evidence = [];
        if (passages.length) evidence.push('the retrieved passages');
        if (process.townContextUsed) evidence.push('your opted-in cloud-town summary');
        generationStep.textContent = `2. ${provider} generated the response${evidence.length ? ` using ${evidence.join(' and ')}` : ''}.`;
      }
      details.appendChild(generationStep);
      article.appendChild(details);
    }
    messages.appendChild(article);
    messages.scrollTop = messages.scrollHeight;
  }

  function addSqlResponse(response) {
    const article = document.createElement('article');
    article.dataset.role = 'assistant';
    const rows = Array.isArray(response.rows) ? response.rows : [];
    const title = document.createElement('h3');
    title.className = 'assistant-report-title';
    title.textContent = response.title || 'SQL report';
    article.appendChild(title);

    if (typeof response.answer === 'string' && response.answer.trim()) {
      const answer = document.createElement('p');
      answer.textContent = response.answer;
      article.appendChild(answer);
    }

    const resultSummary = document.createElement('p');
    resultSummary.className = 'small';
    resultSummary.textContent = rows.length
      ? `${rows.length} ${rows.length === 1 ? 'row' : 'rows'} returned.`
      : 'No rows were returned for this report.';
    if (Number.isInteger(response.rowLimit) && response.rowLimit > 0) {
      const limit = response.rowLimit;
      const unit = limit === 1 ? 'row' : 'rows';
      resultSummary.textContent += rows.length === limit
        ? ` Showing the requested maximum of ${limit} ${unit}.`
        : ` Requested maximum: ${limit} ${unit}.`;
    }
    article.appendChild(resultSummary);

    const columns = Array.isArray(response.columns) ? response.columns.filter(column => typeof column === 'string') : [];
    if (columns.length && rows.length) {
      const wrapper = document.createElement('div');
      wrapper.className = 'assistant-results';
      wrapper.tabIndex = 0;
      wrapper.setAttribute('role', 'region');
      wrapper.setAttribute('aria-label', `${title.textContent} results`);
      const table = document.createElement('table');
      const head = document.createElement('thead');
      const headerRow = document.createElement('tr');
      columns.forEach(column => {
        const cell = document.createElement('th');
        cell.scope = 'col';
        const label = column.replace(/_/g, ' ').replace(/\bid\b/g, 'ID');
        cell.textContent = label.charAt(0).toUpperCase() + label.slice(1);
        headerRow.appendChild(cell);
      });
      head.appendChild(headerRow);
      table.appendChild(head);
      const body = document.createElement('tbody');
      rows.forEach(row => {
        const rowElement = document.createElement('tr');
        columns.forEach(column => {
          const cell = document.createElement('td');
          const value = row && Object.prototype.hasOwnProperty.call(row, column) ? row[column] : null;
          cell.textContent = value === null || value === undefined
            ? '—'
            : typeof value === 'object' ? JSON.stringify(value) : String(value);
          rowElement.appendChild(cell);
        });
        body.appendChild(rowElement);
      });
      table.appendChild(body);
      wrapper.appendChild(table);
      article.appendChild(wrapper);
    }

    const queryDetails = document.createElement('details');
    queryDetails.className = 'assistant-sql';
    const querySummary = document.createElement('summary');
    querySummary.textContent = 'Generated SQL (fixed, parameterized template)';
    const query = document.createElement('pre');
    query.textContent = typeof response.sql === 'string' ? response.sql : '';
    queryDetails.append(querySummary, query);
    article.appendChild(queryDetails);

    const execution = document.createElement('span');
    execution.className = 'assistant-sources';
    execution.textContent = response.execution || 'Executed as a read-only PostgreSQL report.';
    article.appendChild(execution);
    messages.appendChild(article);
    messages.scrollTop = messages.scrollHeight;
  }

  function refreshAccess() {
    const available = town.assistantAccess?.()?.cloudTownLinked === true;
    const busy = activeRequest !== null;
    includeTown.disabled = !available || busy;
    if (!available) {
      includeTown.checked = false;
      townStatus.textContent = 'Sign in and link a cloud town to include town details. Game and database documentation questions work without signing in.';
    } else {
      townStatus.textContent = 'Only a limited summary of your linked cloud town will be sent with questions while this is checked.';
    }
    sqlStatus.hidden = available;
    sqlStatus.textContent = available ? '' : 'Sign in and link a cloud town to use SQL Chat.';
    send.disabled = busy || (mode.value === 'sql' && !available);
    clear.disabled = busy;
    mode.disabled = busy;
    reportButtons.forEach(button => { button.disabled = busy || !available || mode.value !== 'sql'; });
  }

  function refreshMode() {
    const sqlMode = mode.value === 'sql';
    guideNote.hidden = sqlMode;
    sqlNote.hidden = !sqlMode;
    reports.hidden = !sqlMode;
    includeTown.closest('label').hidden = sqlMode;
    townStatus.hidden = sqlMode;
    question.placeholder = sqlMode
      ? 'How many residents do I have?'
      : 'How do I keep my pigs fed?';
    refreshAccess();
  }

  function open() {
    refreshMode();
    if (!dialog.open) dialog.showModal();
    question.focus();
  }

  function resetConversation() {
    history = [];
    messages.replaceChildren();
    status.textContent = '';
    refreshMode();
    if (mode.value !== 'sql') addMessage('assistant', 'Ask about Pig City gameplay or its database tables, migrations, and reports.');
  }

  async function ask(text, reportButton) {
    if (!text || send.disabled) return;
    const request = {};
    const sqlMode = mode.value === 'sql';
    activeRequest = request;
    refreshAccess();
    status.textContent = sqlMode ? 'Loading report…' : 'Thinking…';
    addMessage('user', reportButton ? reportButton.textContent : text);
    if (!reportButton) question.value = '';
    try {
      const response = sqlMode
        ? await (reportButton ? town.askSqlAssistant(text, reportButton.dataset.report) : town.askSqlAssistant(text))
        : await town.askAssistant(text, includeTown.checked, history.map(message => ({...message})));
      if (activeRequest !== request) return;
      if (sqlMode) {
        addSqlResponse(response);
      } else {
        addMessage('assistant', response.answer, Array.isArray(response.sources) ? response.sources : [], response);
        history.push({role: 'user', content: text}, {role: 'assistant', content: response.answer});
        history = history.slice(-8);
      }
      status.textContent = '';
    } catch (error) {
      if (activeRequest !== request) return;
      status.textContent = error && error.message ? error.message : 'The assistant request failed.';
      addMessage('assistant', status.textContent);
    } finally {
      if (activeRequest === request) {
        activeRequest = null;
        refreshAccess();
        if (dialog.open) (reportButton || question).focus();
      }
    }
  }

  $('assistantBtn').addEventListener('click', open);
  mode.addEventListener('change', () => {
    if (activeRequest) return;
    includeTown.checked = false;
    resetConversation();
  });
  clear.addEventListener('click', () => {
    if (!activeRequest) resetConversation();
  });
  dialog.addEventListener('keydown', event => event.stopPropagation());
  includeTown.addEventListener('change', refreshAccess);
  function changeTown() {
    activeRequest = null;
    includeTown.checked = false;
    question.value = '';
    resetConversation();
  }
  window.addEventListener('pigcity-auth-change', changeTown);
  window.addEventListener('pigcity-assistant-town-change', changeTown);
  reportButtons.forEach(button => {
    button.addEventListener('click', () => {
      refreshAccess();
      if (!button.disabled) ask(button.dataset.question, button);
    });
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    refreshAccess();
    ask(question.value.trim());
  });
  resetConversation();
})();
