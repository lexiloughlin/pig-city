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
  const sqlNote = $('assistantSqlNote');
  let history = [];
  let busy = false;
  let authGeneration = 0;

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
    article.textContent = `${response.title || 'SQL report'} — ${rows.length} row(s) returned.`;

    const queryDetails = document.createElement('details');
    queryDetails.className = 'assistant-sql';
    queryDetails.open = true;
    const querySummary = document.createElement('summary');
    querySummary.textContent = 'Generated SQL (fixed, parameterized template)';
    const query = document.createElement('pre');
    query.textContent = typeof response.sql === 'string' ? response.sql : '';
    queryDetails.append(querySummary, query);
    article.appendChild(queryDetails);

    const columns = Array.isArray(response.columns) ? response.columns.filter(column => typeof column === 'string') : [];
    if (columns.length && rows.length) {
      const wrapper = document.createElement('div');
      wrapper.className = 'assistant-results';
      const table = document.createElement('table');
      const head = document.createElement('thead');
      const headerRow = document.createElement('tr');
      columns.forEach(column => {
        const cell = document.createElement('th');
        cell.scope = 'col';
        cell.textContent = column;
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

    const execution = document.createElement('span');
    execution.className = 'assistant-sources';
    execution.textContent = response.execution || 'Executed as a read-only PostgreSQL report.';
    article.appendChild(execution);
    messages.appendChild(article);
    messages.scrollTop = messages.scrollHeight;
  }

  function refreshAccess() {
    const access = town.assistantAccess ? town.assistantAccess() : {cloudTownLinked: false};
    includeTown.disabled = !access.cloudTownLinked;
    if (!access.cloudTownLinked) {
      includeTown.checked = false;
      townStatus.textContent = 'Sign in and link a cloud town to include town details. Game and database documentation questions work without signing in.';
    } else {
      townStatus.textContent = 'Only a limited summary of your linked cloud town will be sent with questions while this is checked.';
    }
  }

  function refreshMode() {
    const sqlMode = mode.value === 'sql';
    sqlNote.hidden = !sqlMode;
    includeTown.closest('label').hidden = sqlMode;
    townStatus.hidden = sqlMode;
    question.placeholder = sqlMode
      ? 'How many residents do I have?'
      : 'How do I keep my pigs fed?';
    if (sqlMode) {
      status.textContent = town.assistantAccess && town.assistantAccess().cloudTownLinked
        ? 'Ask about your linked cloud town’s overview, residents, needs, or resources.'
        : 'Sign in and link a cloud town to use SQL Chat.';
    } else {
      status.textContent = '';
    }
  }

  function open() {
    refreshAccess();
    if (!dialog.open) dialog.showModal();
    question.focus();
  }

  $('assistantBtn').addEventListener('click', open);
  mode.addEventListener('change', () => {
    if (busy) return;
    history = [];
    includeTown.checked = false;
    messages.replaceChildren();
    refreshAccess();
    refreshMode();
    addMessage('assistant', mode.value === 'sql'
      ? 'Ask a question in plain English about your linked cloud town.'
      : 'Ask about Pig City gameplay or its database tables, migrations, and reports.');
  });
  $('assistantClear').addEventListener('click', () => {
    if (busy) return;
    history = [];
    messages.replaceChildren();
    status.textContent = '';
    addMessage('assistant', mode.value === 'sql'
      ? 'Ask a question in plain English about your linked cloud town.'
      : 'Ask about Pig City gameplay or its database tables, migrations, and reports.');
  });
  dialog.addEventListener('close', refreshAccess);
  includeTown.addEventListener('change', refreshAccess);
  window.addEventListener('pigcity-auth-change', () => {
    authGeneration++;
    history = [];
    includeTown.checked = false;
    status.textContent = '';
    messages.replaceChildren();
    addMessage('assistant', 'Your sign-in changed. Ask me a new question to start a fresh chat.');
    refreshAccess();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const text = question.value.trim();
    if (!text || busy) return;
    busy = true;
    send.disabled = true;
    clear.disabled = true;
    mode.disabled = true;
    status.textContent = 'Thinking…';
    addMessage('user', text);
    question.value = '';
    const requestGeneration = authGeneration;
    try {
      const sqlMode = mode.value === 'sql';
      const requestHistory = history.map(message => ({...message}));
      const response = sqlMode
        ? await town.askSqlAssistant(text)
        : await town.askAssistant(text, includeTown.checked, requestHistory);
      if (requestGeneration !== authGeneration) return;
      if (sqlMode) {
        addSqlResponse(response);
      } else {
        addMessage('assistant', response.answer, Array.isArray(response.sources) ? response.sources : [], response);
        history.push({role: 'user', content: text}, {role: 'assistant', content: response.answer});
        history = history.slice(-8);
      }
      status.textContent = '';
    } catch (error) {
      if (requestGeneration !== authGeneration) return;
      status.textContent = error && error.message ? error.message : 'The assistant request failed.';
      addMessage('assistant', status.textContent);
    } finally {
      busy = false;
      send.disabled = false;
      clear.disabled = false;
      mode.disabled = false;
      question.focus();
    }
  });
  refreshMode();
  addMessage('assistant', 'Ask about Pig City gameplay or its database tables, migrations, and reports.');
})();
