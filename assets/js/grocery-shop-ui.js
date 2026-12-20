/* Grocery shelves, filtering and the personal bag. Gameplay and persistence belong to the caller. */
(function (root) {
  'use strict';

  const PAGE_SIZE = 24;
  const departments = Object.freeze({
    'Produce': ['🥕', '#e4edca'], 'Meat & poultry': ['🍗', '#f6dfd5'], 'Seafood': ['🐟', '#dcecf1'],
    'Dairy & eggs': ['🥚', '#f5ebce'], 'Plant-based foods': ['🌱', '#dcebd4'], 'Bakery': ['🥐', '#f5e2c8'],
    'Deli & meals': ['🥪', '#f4e4d4'], 'Frozen foods': ['❄️', '#dfeaf5'], 'Grains & pasta': ['🍝', '#f4e7c2'],
    'Canned & jarred': ['🥫', '#f4ddd9'], 'Sauces & oils': ['🫒', '#e7ebd0'], 'Baking & spices': ['🧂', '#f4e7d5'],
    'Breakfast & spreads': ['🍯', '#f6e7bf'], 'Snacks': ['🥨', '#f5e1ca'], 'Cookies & candy': ['🍪', '#f4dce7'],
    'Beverages': ['🧃', '#dcebe8'], 'Baby & toddler': ['🍼', '#e8dff2']
  });
  const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 10 });
  const $ = id => document.getElementById(id);
  const isAmount = n => Number.isFinite(n) && n >= 0;
  const format = n => isAmount(n) ? number.format(n) : '—';
  const money = n => isAmount(n) ? `${format(n)} 🪙` : '—';
  const searchable = value => String(value ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const iconFor = name => departments[name]?.[0] || '🛍️';
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const permission = (option, fallback, sku) => typeof option === 'function' ? !!option(sku) : (option == null ? fallback : !!option);
  let current = null;
  let initialized = false;

  function productRecord(product, sku = product?.sku) {
    if (!product || typeof sku !== 'string' || !sku || typeof product.name !== 'string') return null;
    const name = product.name, department = product.department || 'Other groceries';
    const category = product.category || department, unit = product.unit || 'each';
    const source = root.PigAtlas?.grocery(sku);
    return { ...product, source, sku, name, department, category, unit, search: searchable(`${name} ${department} ${category} ${unit} ${sku} ${source?.id || ""} ${source?.supplier || ""}`) };
  }

  function setChoices(control, choices, allText, selected) {
    const options = [new Option(allText, ''), ...choices.map(choice => new Option(choice, choice))];
    control.replaceChildren(...options);
    control.value = choices.includes(selected) ? selected : '';
  }

  function loadCatalog(state) {
    const rows = state.options.getProducts();
    const products = new Map();
    for (const row of Array.isArray(rows) ? rows : []) {
      const p = productRecord(row);
      if (p && !products.has(p.sku)) products.set(p.sku, p);
    }
    state.products = [...products.values()];
    state.bySku = products;
    state.departmentCounts = new Map();
    for (const p of state.products) state.departmentCounts.set(p.department, (state.departmentCounts.get(p.department) || 0) + 1);
    const names = [...state.departmentCounts.keys()];
    if (!names.includes(state.department)) state.department = '';
    setChoices($('groceryShopDepartment'), names, 'All departments', state.department);
    updateCategories(state);
    renderDepartments(state);
  }

  function updateCategories(state) {
    const categories = [...new Set(state.products.filter(p => !state.department || p.department === state.department).map(p => p.category))];
    if (!categories.includes(state.category)) state.category = '';
    setChoices($('groceryShopCategory'), categories, 'All categories', state.category);
  }

  function renderDepartments(state) {
    const list = $('groceryShopDepartments');
    const rows = [['', state.products.length], ...state.departmentCounts];
    list.replaceChildren(...rows.map(([name, count]) => {
      const button = element('button', 'grocery-department');
      button.type = 'button'; button.dataset.department = name;
      button.setAttribute('aria-pressed', String(name === state.department));
      const icon = element('span', 'grocery-department-icon', name ? iconFor(name) : '🛒'); icon.setAttribute('aria-hidden', 'true');
      button.append(icon, element('span', '', name || 'All departments'), element('span', 'grocery-department-count', format(count)));
      return button;
    }));
  }

  function stockOf(state, product) {
    const value = typeof state.options.getStock === 'function' ? state.options.getStock(product.sku) : product.stock;
    return isAmount(value) ? value : null;
  }

  function isLow(product, stock) {
    return stock !== null && isAmount(product.reorderAt) && stock <= product.reorderAt;
  }

  function bagOf(state) {
    const bag = state.options.getBag?.();
    return Object.entries(bag && typeof bag === 'object' ? bag : {}).filter(([, qty]) => isAmount(qty) && qty > 0);
  }

  const residentWallet = state => !!state.options.residentName || (typeof state.options.getWallet === 'function' && typeof state.options.getTownCoins !== 'function');
  const walletOf = state => residentWallet(state) ? state.options.getWallet?.() : state.options.getTownCoins?.();

  function visibleRows(state, bag) {
    const query = searchable($('groceryShopSearch').value).trim().split(/\s+/).filter(Boolean);
    const matchesSearch = p => query.every(term => p.search.includes(term));
    if (state.mode === 'bag') {
      return bag.map(([sku, qty]) => ({ product: productRecord(state.options.getProduct?.(sku), sku) || state.bySku.get(sku) || productRecord({ name: sku, category: 'Saved item' }, sku), qty })).filter(row => matchesSearch(row.product));
    }
    return state.products.filter(p => {
      if ((state.department && p.department !== state.department) || (state.category && p.category !== state.category) || !matchesSearch(p)) return false;
      if (state.availability === 'all') return true;
      const stock = stockOf(state, p);
      if (state.availability === 'in_stock') return stock !== null && stock > 0;
      if (state.availability === 'out_of_stock') return stock === 0;
      return isLow(p, stock);
    }).map(product => ({ product }));
  }

  function actionButton(product, action, label, disabled, title) {
    const button = element('button', 'btn', label);
    button.type = 'button'; button.dataset.action = action; button.dataset.sku = product.sku; button.disabled = disabled;
    button.setAttribute('aria-label', `${label} ${product.name}`);
    if (title) button.title = title;
    return button;
  }

  function shopCard(state, row, wallet) {
    const p = row.product, card = element('li', 'grocery-product'); card.dataset.sku = p.sku;
    const top = element('div', 'grocery-product-top');
    const icon = element('span', 'grocery-product-icon', p.ic || iconFor(p.department));
    icon.style.backgroundColor = departments[p.department]?.[1] || '#e9edd9'; icon.setAttribute('aria-hidden', 'true');
    const copy = element('div', 'grocery-product-copy');
    copy.append(element('h4', 'grocery-product-name', p.name), element('p', 'grocery-product-category', `${p.department} · ${p.category}`), element('span', 'grocery-product-unit', p.unit));
    if (p.source) copy.append(element('p','grocery-product-category',p.source.id+' · '+p.source.supplier));
    top.append(icon, copy);
    const middle = element('div', 'grocery-product-stock');
    const bottom = element('div', 'grocery-product-bottom');
    if (state.mode === 'bag') {
      middle.append(element('strong', '', `${format(row.qty)} in bag`));
      const effects = [[p.meals, 'Meal'], [p.water, 'Water'], [p.joy, 'Joy']].filter(([value]) => value > 0).map(([value, name]) => `${name} +${format(value)}`);
      if (effects.length) middle.append(element('span', '', effects.join(' · ')));
      const canUse = permission(state.options.canUse, typeof state.options.consume === 'function', p.sku);
      const canConsume = !state.pending && canUse && typeof state.options.consume === 'function';
      bottom.append(element('strong', 'grocery-product-price', `${format(row.qty)} ×`), actionButton(p, 'consume', 'Use', !canConsume, canConsume ? '' : 'This item cannot be used here.'));
    } else {
      const stock = stockOf(state, p), low = isLow(p, stock);
      if (stock === 0) middle.classList.add('is-out'); else if (low) middle.classList.add('is-low');
      middle.append(element('strong', '', stock === null ? 'Stock unavailable' : stock === 0 ? 'Sold out · 0 in stock' : `${format(stock)} in stock${low ? ' · Low stock' : ''}`));
      if (isAmount(p.reorderAt)) middle.append(element('span', '', `Reorder at ${format(p.reorderAt)}`));
      const canBuy = permission(state.options.canBuy, typeof state.options.buy === 'function', p.sku) && typeof state.options.buy === 'function';
      bottom.append(element('strong', 'grocery-product-price', money(p.price)));
      if (typeof state.options.restock === 'function' && !state.hasBag) {
        const capacity = p.capacity ?? p.stock;
        const cost = isAmount(capacity) && stock !== null && isAmount(p.unitCost) ? Math.max(0, capacity - stock) * p.unitCost : null;
        const canRestock = permission(state.options.canRestock, true, p.sku) && !state.pending && cost !== null && cost > 0 && (!isAmount(wallet) || wallet >= cost);
        const label = cost > 0 ? `Restock ${money(cost)}` : 'Restock';
        const why = cost === 0 ? 'Stock is at capacity.' : isAmount(wallet) && wallet < cost ? 'Not enough town coins.' : '';
        bottom.append(actionButton(p, 'restock', label, !canRestock, why));
        if (isAmount(capacity)) middle.append(element('span', '', `Capacity ${format(capacity)}`));
      } else {
        const canAfford = isAmount(p.price) && isAmount(wallet) && wallet >= p.price;
        const disabled = state.pending || !canBuy || !(stock > 0) || !canAfford;
        const label = !canBuy ? 'Browse only' : stock === 0 ? 'Sold out' : 'Buy';
        const why = !canBuy ? 'Enter Pig Life as a resident to shop.' : stock === 0 ? 'This shelf is empty.' : !canAfford ? 'Not enough resident coins.' : '';
        bottom.append(actionButton(p, 'buy', label, disabled, why));
      }
    }
    card.append(top, middle, bottom);
    return card;
  }

  function setStatus(message = '', error = false) {
    const status = $('groceryShopStatus');
    status.textContent = message; status.classList.toggle('is-error', error);
  }

  function render(state, resetScroll = false) {
    const bag = bagOf(state), wallet = walletOf(state), browse = state.mode === 'browse';
    const bagCount = bag.reduce((sum, [, qty]) => sum + qty, 0);
    $('groceryShopBagCount').textContent = format(bagCount);
    $('groceryShopWalletBox').hidden = !isAmount(wallet);
    $('groceryShopWalletLabel').textContent = residentWallet(state) ? 'Resident wallet' : 'Town treasury';
    $('groceryShopWallet').textContent = money(wallet);
    $('groceryShopClose').disabled = state.pending;
    $('groceryShopBrowseTab').setAttribute('aria-pressed', String(browse));
    $('groceryShopBagTab').setAttribute('aria-pressed', String(!browse));
    $('groceryShopBagTab').hidden = !state.hasBag;
    $('groceryShopBrowseTab').hidden = state.hasBag && !state.products.length && !browse;
    for (const id of ['groceryShopSidebar', 'groceryShopDepartmentField', 'groceryShopCategoryField', 'groceryShopAvailabilityField']) $(id).hidden = !browse;
    $('groceryShopMode').textContent = state.options.residentName ? (browse ? `Shopping as ${state.options.residentName}` : `${state.options.residentName}'s groceries`) : typeof state.options.restock === 'function' ? 'Town stock manager' : 'Inventory preview';
    $('groceryShopSection').textContent = browse ? (state.category || state.department || 'All groceries') : 'My grocery bag';
    $('groceryShopSearch').placeholder = browse ? 'Search by item, category or unit' : 'Search your bag';
    const rows = visibleRows(state, bag), pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    state.page = Math.min(state.page, pageCount - 1);
    const start = state.page * PAGE_SIZE, page = rows.slice(start, start + PAGE_SIZE);
    $('groceryShopCount').textContent = rows.length ? `Showing ${format(start + 1)}–${format(start + page.length)} of ${format(rows.length)} items` : '0 items';
    $('groceryShopPage').textContent = `${format(state.page + 1)} / ${format(pageCount)}`;
    $('groceryShopPrev').disabled = state.page <= 0; $('groceryShopNext').disabled = state.page >= pageCount - 1;
    $('groceryShopProducts').replaceChildren(...page.map(row => shopCard(state, row, wallet)));
    const empty = $('groceryShopEmpty'); empty.hidden = rows.length > 0;
    empty.textContent = !browse && !bag.length ? 'Your bag is empty. Visit the shop shelves to buy groceries.' : 'No matching groceries. Try another department, category or search.';
    if (resetScroll) $('groceryShopScroll').scrollTop = 0;
  }

  function switchView(mode) {
    if (!current || current.mode === mode || (mode === 'bag' && !current.hasBag)) return;
    current.mode = mode; current.page = 0; $('groceryShopSearch').value = '';
    setStatus(); render(current, true);
  }

  function chooseDepartment(department) {
    if (!current || (department && !current.departmentCounts.has(department))) return;
    current.department = department; current.category = ''; current.page = 0;
    $('groceryShopDepartment').value = department;
    updateCategories(current);
    for (const button of $('groceryShopDepartments').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.department === department));
    render(current, true);
  }

  function refresh() {
    if (!current) return false;
    try { loadCatalog(current); render(current); return true; }
    catch (error) { setStatus(error?.message || 'The groceries could not be refreshed.', true); return false; }
  }

  async function transact(button) {
    const state = current;
    if (!state || state.pending || button.disabled) return;
    const { action, sku } = button.dataset, operation = state.options[action];
    if (!['buy', 'consume', 'restock'].includes(action) || typeof operation !== 'function') return;
    const hadFocus = document.activeElement === button;
    state.pending = true;
    $('groceryShopClose').disabled = true;
    for (const control of $('groceryShopProducts').querySelectorAll('button')) control.disabled = true;
    setStatus('Updating groceries…');
    let result;
    try { result = await operation(sku); }
    catch (error) { result = { ok: false, message: error?.message || 'The grocery action could not be completed.' }; }
    state.pending = false;
    if (current !== state) return;
    $('groceryShopClose').disabled = false;
    const feedback = result?.message || (result?.ok ? 'Groceries updated.' : 'The grocery action could not be completed.');
    if (!refresh()) return;
    setStatus(feedback, !result?.ok);
    if (hadFocus) {
      const next = [...$('groceryShopProducts').querySelectorAll('button')].find(control => control.dataset.sku === sku && control.dataset.action === action && !control.disabled);
      (next || $('groceryShopSearch')).focus({ preventScroll: true });
    }
  }

  function close() {
    if (!current) return false;
    if (current.pending) {
      setStatus('Finishing your grocery action…');
      if (!$('groceryShopDialog').open) $('groceryShopDialog').showModal();
      return false;
    }
    const state = current; current = null;
    if ($('groceryShopDialog').open) $('groceryShopDialog').close();
    state.options.onClose?.();
    return true;
  }

  function init() {
    if (initialized || typeof document === 'undefined') return;
    const dialog = $('groceryShopDialog'); if (!dialog) return;
    initialized = true;
    $('groceryShopClose').addEventListener('click', close);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('close', () => { if (!dialog.open) close(); });
    dialog.addEventListener('keydown', event => event.stopPropagation());
    $('groceryShopBrowseTab').addEventListener('click', () => switchView('browse'));
    $('groceryShopBagTab').addEventListener('click', () => switchView('bag'));
    $('groceryShopDepartments').addEventListener('click', event => { const button = event.target.closest('[data-department]'); if (button) chooseDepartment(button.dataset.department); });
    $('groceryShopDepartment').addEventListener('change', event => chooseDepartment(event.target.value));
    $('groceryShopCategory').addEventListener('change', event => { if (current) { current.category = event.target.value; current.page = 0; render(current, true); } });
    $('groceryShopAvailability').addEventListener('change', event => { if (current) { current.availability = event.target.value; current.page = 0; render(current, true); } });
    $('groceryShopSearch').addEventListener('input', () => { if (current) { current.page = 0; render(current, true); } });
    $('groceryShopPrev').addEventListener('click', () => { if (current && current.page > 0) { current.page--; render(current, true); } });
    $('groceryShopNext').addEventListener('click', () => { if (current) { current.page++; render(current, true); } });
    $('groceryShopProducts').addEventListener('click', event => { const button = event.target.closest('button[data-action]'); if (button) void transact(button); });
  }

  function open(options = {}) {
    init();
    if (!initialized || current || $('groceryShopDialog').open || typeof options.getProducts !== 'function') return false;
    const state = current = { options, hasBag: typeof options.getBag === 'function' && !!options.residentName,
      department: '', category: '', availability: 'all', mode: 'browse', page: 0, pending: false };
    if (state.hasBag && options.initialTab === 'bag') state.mode = 'bag';
    try {
      $('groceryShopTitle').textContent = options.shopName || 'Grocery shop';
      $('groceryShopLocation').textContent = [options.cityName, options.residentName].filter(Boolean).join(' · ') || 'Shop inventory';
      $('groceryShopSearch').value = options.initialSku || ''; $('groceryShopAvailability').value = 'all'; setStatus();
      loadCatalog(state); render(state, true);
      $('groceryShopDialog').showModal();
      $('groceryShopSearch').focus({ preventScroll: true });
      return true;
    } catch (error) {
      close(); return false;
    }
  }

  root.PigGroceryShop = { open, close, refresh, isOpen: () => !!current };
})(typeof window !== 'undefined' ? window : globalThis);
