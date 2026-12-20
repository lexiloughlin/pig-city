(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const dialog = $('pigActivityDialog');
  const title = $('pigActivityTitle');
  const status = $('pigActivityStatus');
  const summary = $('pigActivitySummary');
  const history = $('pigActivityHistory');
  const list = $('pigActivityList');
  const pageLabel = $('pigActivityPage');
  const previous = $('pigActivityPrevious');
  const next = $('pigActivityNext');
  const filters = [...dialog.querySelectorAll('[data-activity]')];
  const pageSize = 10;
  const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
  const scenarioNames = {
    carrot_theft: 'Carrot theft',
    lost_piglet: 'Lost piglet',
    noise_complaint: 'Noise complaint',
    runaway_cart: 'Runaway shopping cart',
    building_fire: 'Building fire',
    kitchen_fire: 'Kitchen fire',
    cat_rescue: 'Cat rescue',
  };
  const maps = { home: 'Home Town', city: 'Job City', park: 'Park' };
  const purchaseVenues = { bakery: 'Bakery', art_gallery: 'Art gallery' };
  let request = 0;
  let records = {};
  let filter = 'all';
  let page = 0;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function stat(value, label) {
    const card = element('div', '', 'kpi');
    card.append(element('div', value, 'kv'), element('div', label, 'kl'));
    return card;
  }

  function coins(amount) {
    return `${number.format(amount)} ${Number(amount) === 1 ? 'coin' : 'coins'}`;
  }

  function count(value, noun) {
    return `${number.format(value)} ${noun}${value === 1 ? '' : 's'}`;
  }

  function renderSummary() {
    const thefts = records.police.filter(row => row.scenario === 'carrot_theft').length;
    const fires = records.fire.filter(row => row.outcome === 'resolved' &&
      (row.scenario === 'building_fire' || row.scenario === 'kitchen_fire')).length;
    const spent = records.purchase.reduce((total, row) => total + Number(row.amount), 0);
    summary.replaceChildren(
      stat(records.police.length, `Police responses · ${count(thefts, 'theft call')}`),
      stat(records.fire.length, `Fire & rescue responses · ${count(fires, 'fire')} put out`),
      stat(coins(spent), `Shopping · ${count(records.purchase.length, 'purchase')}`),
    );
  }

  function renderRow(row) {
    const location = [row.building_name || purchaseVenues[row.purchase_source], maps[row.map]];
    const entry = document.createElement('li');
    if (row.activity === 'purchase') {
      const item = row.purchase_source === 'discretionary' ? 'Discretionary spending'
        : row.item === 'berry_bun' ? 'Berry bun' : row.item || 'Purchase';
      entry.append(element('strong', row.quantity > 1 ? `${number.format(row.quantity)} × ${item}` : item), element('span', coins(row.amount)));
    } else {
      const resolved = row.outcome === 'resolved';
      const outcome = resolved ? 'Resolved' : 'Unresolved';
      const reward = row.reward_coins > 0 ? ` · +${coins(row.reward_coins)} to town` : '';
      const service = row.service === 'fire' ? 'Fire & rescue' : 'Police response';
      entry.append(element('strong', scenarioNames[row.scenario] || service), element('span', outcome + reward));
    }
    entry.append(element('small', [`Day ${number.format(row.game_day)}`, ...location].filter(Boolean).join(' · ')));
    return entry;
  }

  function renderPage() {
    const rows = records[filter];
    const start = page * pageSize;
    const end = Math.min(start + pageSize, rows.length);
    list.replaceChildren(...rows.slice(start, end).map(renderRow));
    pageLabel.textContent = rows.length ? `${start + 1}–${end} of ${number.format(rows.length)}` : 'No activity in this category.';
    previous.disabled = start === 0;
    next.disabled = end === rows.length;
    previous.parentElement.hidden = rows.length <= pageSize;
  }

  function setFilter(value) {
    filter = value;
    page = 0;
    for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.activity === filter));
  }

  function clear() {
    request++;
    records = {};
    summary.replaceChildren();
    list.replaceChildren();
    pageLabel.textContent = '';
    summary.hidden = true;
    history.hidden = true;
  }

  function close() {
    if (dialog.open) dialog.close();
    clear();
  }

  function sourceStatus({ localError, cloudError, cloudAvailable }) {
    if (localError) return cloudAvailable && !cloudError
      ? 'Showing cloud records. Device history couldn’t be loaded.'
      : 'Activity history couldn’t be loaded. Try again in a moment.';
    if (cloudError) return 'Cloud history couldn’t be loaded. Showing records saved on this device.';
    if (cloudAvailable) return 'Showing device and cloud records. Older activity may be missing.';
    return 'Showing records saved on this device. Older activity may be missing.';
  }

  async function open(name, readActivity) {
    if (dialog.open) return;
    clear();
    const currentRequest = request;
    setFilter('all');
    title.textContent = `${name} · Lifetime Activity`;
    status.textContent = 'Loading activity…';
    dialog.showModal();
    dialog.scrollTop = 0;
    try {
      const result = await readActivity();
      if (currentRequest !== request || !dialog.open) return;
      const { rows, localError, cloudError, cloudAvailable } = result;
      status.textContent = sourceStatus(result);
      if (localError && (!cloudAvailable || cloudError) && !rows.length) return;
      records = { all: rows, police: [], fire: [], purchase: [] };
      for (const row of rows) {
        const category = row.activity === 'purchase' ? 'purchase' : row.service;
        records[category].push(row);
      }
      renderSummary();
      summary.hidden = false;
      if (!rows.length) {
        status.textContent += ' No activity has been recorded for this pig yet.';
        return;
      }
      renderPage();
      history.hidden = false;
    } catch {
      if (currentRequest === request && dialog.open) status.textContent = 'Activity history couldn’t be loaded. Try again in a moment.';
    }
  }

  for (const button of filters) button.addEventListener('click', () => {
    setFilter(button.dataset.activity);
    renderPage();
  });
  previous.addEventListener('click', () => { page--; renderPage(); });
  next.addEventListener('click', () => { page++; renderPage(); });
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('close', () => { if (!dialog.open) clear(); });
  window.addEventListener('pigcity-auth-change', close);
  window.addEventListener('pigcity-assistant-town-change', close);

  window.PigActivityUI = { open, close };
})();
