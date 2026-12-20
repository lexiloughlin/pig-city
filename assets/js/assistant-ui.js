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
  const modeButtons = $('assistantMode').querySelectorAll('[data-mode]');
  const guideNote = $('assistantGuideNote');
  const sqlNote = $('assistantSqlNote');
  const reports = $('assistantReports');
  const reportButtons = reports.querySelectorAll('[data-report]');
  const sqlStatus = $('assistantSqlStatus');
  const about = $('assistantAbout');
  const number = new Intl.NumberFormat(undefined, {maximumFractionDigits: 2});
  let mode = 'guide';
  let history = [];
  let sqlContext = null;
  let activeRequest = null;

  function appendMessage(article) {
    article.setAttribute('aria-label', article.dataset.role === 'user' ? 'You' : 'Pig City');
    messages.insertBefore(article, status);
    messages.scrollTop = messages.scrollHeight;
  }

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
    appendMessage(article);
    return article;
  }

  function replyPreview(response, rows) {
    const provided = typeof response.answer === 'string' ? response.answer.trim() : '';
    if (!rows.length) return {text: provided || 'I couldn’t find any results in your last cloud save.'};

    if (!provided && Number.isFinite(rows[0]?.resident_count)) {
      const count = rows[0].resident_count;
      return {text: `Your last cloud save has ${number.format(count)} ${count === 1 ? 'resident' : 'residents'}.`};
    }
    if (!provided && response.report === 'resources') {
      const labels = {coins: 'Coins', hay: 'Hay', water: 'Water', veg: 'Vegetables'};
      const lines = rows.filter(row => Object.hasOwn(labels, row?.resource) && Number.isFinite(row.quantity))
        .map(row => `${labels[row.resource]}: ${number.format(row.quantity)}`);
      if (lines.length) return {text: 'Here’s what you have in your last cloud save.', lines};
    }
    if (!provided || response.report === 'resident_rankings' || response.report === 'resident_search') {
      const residents = rows.filter(row => typeof row?.name === 'string' && row.name.trim());
      if (residents.length) {
        const stats = {health: 'Health', happiness: 'Happiness', food: 'Food', water: 'Water'};
        const lines = residents.slice(0, 5).map(row => {
          const scores = Object.entries(stats).filter(([key]) => Number.isFinite(row[key]))
            .map(([key, label]) => `${label} ${number.format(row[key])}/100`);
          return scores.length ? `${row.name} — ${scores.join(', ')}` : row.name;
        });
        return {text: provided || 'Here’s what I found in your last cloud save.', lines, more: rows.length - lines.length};
      }
    }
    return {text: provided || 'I found results in your last cloud save. Open the report to see them.'};
  }

  function addSqlResponse(response) {
    const article = document.createElement('article');
    article.dataset.role = 'assistant';
    const rows = Array.isArray(response.rows) ? response.rows : [];
    const preview = replyPreview(response, rows);
    const answer = document.createElement('p');
    answer.className = 'assistant-answer';
    answer.textContent = preview.text;
    article.appendChild(answer);
    if (preview.lines?.length) {
      const list = document.createElement('ul');
      list.className = 'assistant-preview';
      for (const line of preview.lines) {
        const item = document.createElement('li');
        item.textContent = line;
        list.appendChild(item);
      }
      article.appendChild(list);
    }

    const report = document.createElement('details');
    report.className = 'assistant-report-details';
    const reportSummary = document.createElement('summary');
    reportSummary.textContent = preview.more > 0 ? `View report (${preview.more} more)` : 'View report';
    report.appendChild(reportSummary);
    const title = document.createElement('p');
    title.className = 'assistant-report-title';
    title.textContent = response.title || 'SQL report';
    report.appendChild(title);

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
    report.appendChild(resultSummary);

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
      report.appendChild(wrapper);
    }

    const queryDetails = document.createElement('details');
    queryDetails.className = 'assistant-sql';
    const querySummary = document.createElement('summary');
    querySummary.textContent = 'View SQL';
    const query = document.createElement('pre');
    query.textContent = typeof response.sql === 'string' ? response.sql : '';
    queryDetails.append(querySummary, query);
    report.appendChild(queryDetails);

    const execution = document.createElement('span');
    execution.className = 'assistant-sources';
    execution.textContent = response.execution || 'Executed as a read-only PostgreSQL report.';
    report.appendChild(execution);
    article.appendChild(report);
    appendMessage(article);
  }

  function refreshAccess() {
    const available = town.assistantAccess?.()?.cloudTownLinked === true;
    const busy = activeRequest !== null;
    const sqlMode = mode === 'sql';
    includeTown.disabled = !available || busy;
    if (!available) {
      includeTown.checked = false;
      townStatus.textContent = 'Sign in and link a cloud town to share a town summary.';
    } else {
      townStatus.textContent = '';
    }
    sqlStatus.hidden = !sqlMode || available;
    sqlStatus.textContent = sqlStatus.hidden ? '' : 'Sign in and link a cloud town to chat about your town.';
    question.disabled = sqlMode && !available;
    send.disabled = busy || question.disabled;
    clear.disabled = busy;
    modeButtons.forEach(button => { button.disabled = busy; });
    reportButtons.forEach(button => { button.disabled = busy || !available || !sqlMode; });
  }

  function refreshMode() {
    const sqlMode = mode === 'sql';
    modeButtons.forEach(button => { button.setAttribute('aria-pressed', String(button.dataset.mode === mode)); });
    guideNote.hidden = sqlMode;
    sqlNote.hidden = !sqlMode;
    reports.hidden = !sqlMode;
    includeTown.closest('label').hidden = sqlMode;
    townStatus.hidden = sqlMode;
    question.placeholder = sqlMode ? 'Ask about your town…' : 'Ask about Pig City…';
    refreshAccess();
  }

  function open() {
    refreshMode();
    if (!dialog.open) dialog.showModal();
    if (!question.disabled) question.focus();
  }

  function resetConversation() {
    history = [];
    sqlContext = null;
    status.textContent = '';
    messages.replaceChildren(status);
    question.value = '';
    reports.open = false;
    about.open = false;
    refreshMode();
    const greeting = mode === 'sql'
      ? 'Ask me about your saved town. Try “Who are the three hungriest pigs in Home Town?”'
      : 'Hi! Ask me how to build, explore, or take care of your pigs.';
    addMessage('assistant', greeting).classList.add('assistant-welcome');
  }

  async function ask(text, reportButton) {
    if (!text || send.disabled) return;
    const request = {};
    const sqlMode = mode === 'sql';
    activeRequest = request;
    refreshAccess();
    status.textContent = 'Thinking…';
    addMessage('user', reportButton ? reportButton.textContent : text);
    if (!reportButton) question.value = '';
    else reports.open = false;
    try {
      const sqlArgs = [text];
      if (reportButton) sqlArgs.push(reportButton.dataset.report);
      else if (sqlContext) sqlArgs.push(undefined, sqlContext);
      const response = sqlMode
        ? await town.askSqlAssistant(...sqlArgs)
        : await town.askAssistant(text, includeTown.checked, history.map(message => ({...message})));
      if (activeRequest !== request) return;
      status.textContent = '';
      if (sqlMode) {
        addSqlResponse(response);
        const context = response.context;
        sqlContext = context && typeof context === 'object' && !Array.isArray(context) ? context : null;
      } else {
        addMessage('assistant', response.answer, Array.isArray(response.sources) ? response.sources : [], response);
        history.push({role: 'user', content: text}, {role: 'assistant', content: response.answer});
        history = history.slice(-8);
      }
    } catch (error) {
      if (activeRequest !== request) return;
      if (sqlMode) sqlContext = null;
      status.textContent = '';
      addMessage('assistant', error && error.message ? error.message : 'The chat couldn’t load a reply. Try again.');
    } finally {
      if (activeRequest === request) {
        activeRequest = null;
        refreshAccess();
        const focused = document.activeElement;
        if (dialog.open && (focused === question || focused === send || focused === reportButton || focused === document.body)) {
          question.focus({preventScroll: true});
        }
      }
    }
  }

  $('assistantBtn').addEventListener('click', open);
  modeButtons.forEach(button => {
    button.addEventListener('click', () => {
      if (activeRequest || mode === button.dataset.mode) return;
      mode = button.dataset.mode;
      includeTown.checked = false;
      resetConversation();
      if (!question.disabled) question.focus();
    });
  });
  clear.addEventListener('click', () => {
    if (!activeRequest) {
      resetConversation();
      if (!question.disabled) question.focus();
    }
  });
  dialog.addEventListener('keydown', event => event.stopPropagation());
  includeTown.addEventListener('change', refreshAccess);
  function changeTown() {
    activeRequest = null;
    includeTown.checked = false;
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
  question.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (!event.repeat && !send.disabled) form.requestSubmit();
  });
  resetConversation();
})();
