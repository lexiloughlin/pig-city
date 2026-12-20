/* Read-only blueprint picker. The caller owns site selection, pricing, save and construction. */
(function (root) {
  'use strict';

  const palette = Object.freeze({
    residential: { fill: '#e9a1b6', edge: '#b96d88', detail: '#fbe2e8' },
    civic: { fill: '#91bbdf', edge: '#527e9c', detail: '#e9f4fd' },
    commercial: { fill: '#edb77e', edge: '#b77d45', detail: '#fff0d9' },
    agriculture: { fill: '#dec86b', edge: '#a18c48', detail: '#fff0b0' },
    decor: { fill: '#87ba79', edge: '#538653', detail: '#d8edbc' }
  });
  const residences = new Set(['hutch', 'pigmansion', 'apartment', 'apartments', 'beachhome', 'lexi-cottage', 'highrise', 'cottage', 'home']);
  const civic = new Set(['townhall', 'school', 'hospital', 'clinic', 'vet', 'police', 'fire', 'post', 'sitter', 'library', 'church', 'roomba']);
  const farms = new Set(['hay', 'water', 'garden', 'haymill', 'farm', 'orchard', 'warehouse']);
  const scenery = new Set(['tree', 'citytree', 'palm', 'flowers', 'bench', 'lantern', 'streetlamp', 'pond', 'park', 'fountain', 'blossom', 'planter', 'hedge', 'table', 'mailbox', 'busstop', 'bikerack', 'sign', 'statue', 'flag', 'sandpit', 'picnic', 'parkedcar', 'trash', 'hydrant']);
  const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 10 });
  const money = amount => Number.isFinite(amount) && amount >= 0 ? `${number.format(amount)} 🪙` : 'Unavailable';
  const cleanName = (value, max = 22) => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

  function categoryOf(type, classify) {
    const defined = typeof classify === 'function' ? classify(type) : null;
    if (Object.hasOwn(palette, defined)) return defined;
    if (residences.has(type)) return 'residential';
    if (civic.has(type)) return 'civic';
    if (farms.has(type)) return 'agriculture';
    if (scenery.has(type)) return 'decor';
    return 'commercial';
  }

  function summarize(layout, classify) {
    const categories = { residential: 0, civic: 0, commercial: 0, agriculture: 0, decor: 0 };
    for (const item of layout?.items || []) categories[categoryOf(item.type, classify)]++;
    const decor = categories.decor;
    return {
      buildings: Object.values(categories).reduce((sum, n) => sum + n, 0) - decor,
      decor, roads: layout?.roads?.length || 0, paths: layout?.paths?.length || 0,
      categories
    };
  }
  const validLayout = layout => layout && Number.isSafeInteger(layout.w) && Number.isSafeInteger(layout.h) &&
    layout.w > 0 && layout.h > 0 && Array.isArray(layout.items) && Array.isArray(layout.roads) && Array.isArray(layout.paths);

  function drawPreview(canvas, layout, sizeOf, classify) {
    const c = canvas.getContext('2d');
    if (!c) return;
    const { width, height } = canvas;
    c.clearRect(0, 0, width, height);
    c.fillStyle = '#cee7e9'; c.fillRect(0, 0, width, height);
    if (!validLayout(layout)) return;

    const { w, h } = layout, margin = 17;
    const tile = Math.min((width - margin * 2) / w, (height - margin * 2) / h);
    const landW = w * tile, landH = h * tile, left = (width - landW) / 2, top = (height - landH) / 2;
    const X = x => left + x * tile, Y = y => top + y * tile;
    const inBounds = (x, y) => Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < w && y < h;
    const key = (x, y) => `${x},${y}`;

    // A water surround and shoreline show the actual island boundary. All roads and lots below
    // are the supplied footprint in tile coordinates, independent of the decorative shoreline.
    c.lineWidth = 1.2; c.strokeStyle = '#e8f4f4';
    for (let y = 14; y < height; y += 32) for (let x = 15 + (y % 3) * 8; x < width; x += 36) {
      if (x + 13 > left - 10 && x - 6 < left + landW + 10 && y + 4 > top - 10 && y - 4 < top + landH + 10) continue;
      c.beginPath(); c.moveTo(x - 5, y); c.quadraticCurveTo(x, y - 3, x + 5, y); c.quadraticCurveTo(x + 10, y + 3, x + 15, y); c.stroke();
    }
    c.beginPath(); c.roundRect(left - 7, top - 6, landW + 14, landH + 15, 9);
    c.fillStyle = '#87c5ca'; c.fill();
    c.beginPath(); c.roundRect(left - 4, top - 4, landW + 8, landH + 8, 7);
    c.fillStyle = '#e4d09b'; c.fill(); c.strokeStyle = '#aabd98'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#dcebc7'; c.fillRect(left, top, landW, landH);
    c.strokeStyle = 'rgba(112, 139, 88, .17)'; c.lineWidth = .65; c.beginPath();
    for (let x = 1; x < w; x++) { c.moveTo(X(x), top); c.lineTo(X(x), top + landH); }
    for (let y = 1; y < h; y++) { c.moveTo(left, Y(y)); c.lineTo(left + landW, Y(y)); }
    c.stroke();

    const roads = new Set(layout.roads.map(([x, y]) => key(x, y)));
    const covered = layout.covered && typeof layout.covered.has === 'function' ? layout.covered : null;
    c.fillStyle = '#f3d8a5';
    for (const [x, y] of layout.paths) if (inBounds(x, y) && !roads.has(key(x, y)) && !covered?.has(key(x, y))) {
      c.fillRect(X(x), Y(y), tile + .2, tile + .2);
      c.strokeStyle = '#dbc18e'; c.lineWidth = .55; c.strokeRect(X(x) + .6, Y(y) + .6, Math.max(0, tile - 1.2), Math.max(0, tile - 1.2));
    }
    c.fillStyle = '#84939d';
    for (const [x, y] of layout.roads) if (inBounds(x, y)) c.fillRect(X(x), Y(y), tile + .2, tile + .2);
    c.strokeStyle = '#cbd5d7'; c.lineWidth = Math.max(.9, tile * .075); c.lineCap = 'round';
    for (const [x, y] of layout.roads) {
      if (!inBounds(x, y)) continue;
      const horizontal = roads.has(key(x - 1, y)) || roads.has(key(x + 1, y));
      const vertical = roads.has(key(x, y - 1)) || roads.has(key(x, y + 1));
      if (horizontal === vertical) continue;
      c.beginPath();
      if (horizontal) { c.moveTo(X(x + .27), Y(y + .5)); c.lineTo(X(x + .73), Y(y + .5)); }
      else { c.moveTo(X(x + .5), Y(y + .27)); c.lineTo(X(x + .5), Y(y + .73)); }
      c.stroke();
    }
    c.strokeStyle = '#e6ece9'; c.lineWidth = Math.max(.7, tile * .075);
    for (const [x, y] of layout.xw || []) if (inBounds(x, y) && roads.has(key(x, y))) {
      for (let i = 1; i <= 4; i++) {
        const xx = X(x + i / 5); c.beginPath(); c.moveTo(xx, Y(y + .24)); c.lineTo(xx, Y(y + .76)); c.stroke();
      }
    }

    for (const item of layout.items) {
      if (!inBounds(item.x, item.y)) continue;
      const n = typeof sizeOf === 'function' ? sizeOf(item.type) : (item.size || 1);
      if (!Number.isFinite(n) || n <= 0 || item.x + n > w || item.y + n > h) continue;
      const zone = categoryOf(item.type, classify), style = palette[zone];
      const padding = Math.min(1.35, tile * .095), x = X(item.x) + padding, y = Y(item.y) + padding;
      const span = n * tile - padding * 2, side = Math.max(1, span);
      c.fillStyle = '#6e845840'; c.beginPath(); c.roundRect(x + .7, y + 1.4, side, side, Math.min(3, side * .18)); c.fill();
      c.beginPath(); c.roundRect(x, y, side, side, Math.min(2.8, side * .18));
      c.fillStyle = style.fill; c.fill(); c.strokeStyle = style.edge; c.lineWidth = Math.max(.65, tile * .075); c.stroke();
      if (side < 5) continue;
      c.strokeStyle = style.detail; c.fillStyle = style.detail; c.lineWidth = Math.max(.7, tile * .07); c.lineCap = 'round';
      if (zone === 'residential') {
        // A roof ridge and small front porch distinguish residential lots at thumbnail size.
        c.beginPath(); c.moveTo(x + side * .2, y + side * .51); c.lineTo(x + side * .5, y + side * .23); c.lineTo(x + side * .8, y + side * .51); c.stroke();
        c.beginPath(); c.moveTo(x + side * .5, y + side * .23); c.lineTo(x + side * .5, y + side * .74); c.stroke();
        c.fillRect(x + side * .39, y + side * .8, side * .22, side * .1);
      } else if (zone === 'agriculture') {
        for (let i = 1; i <= 3; i++) { c.beginPath(); c.moveTo(x + side * .17, y + side * i / 4); c.lineTo(x + side * .83, y + side * i / 4); c.stroke(); }
      } else if (zone === 'civic') {
        c.beginPath(); c.roundRect(x + side * .3, y + side * .22, side * .4, side * .55, side * .08); c.stroke();
        c.beginPath(); c.moveTo(x + side * .16, y + side * .77); c.lineTo(x + side * .84, y + side * .77); c.stroke();
      } else if (zone === 'commercial') {
        c.beginPath(); c.moveTo(x + side * .18, y + side * .62); c.lineTo(x + side * .82, y + side * .62); c.stroke();
        for (let i = 1; i <= 3; i++) c.fillRect(x + side * (i * .19 + .025), y + side * .30, side * .12, side * .18);
      } else {
        c.beginPath(); c.arc(x + side * .47, y + side * .43, side * .25, 0, Math.PI * 2); c.fill();
      }
    }
    c.lineCap = 'butt';
  }

  let current = null;
  let initialized = false;
  const $ = id => document.getElementById(id);
  const el = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const available = design => validLayout(design.layout) && design.affordable !== false && Number.isFinite(design.price) && design.price >= 0;
  const reason = design => design.unavailableReason || (Number.isFinite(design.price) ? 'More coins are needed.' : 'No clear island site is available.');

  function updateSelection(changeName = false) {
    if (!current) return;
    const design = current.selected, name = $('cityLayoutName');
    if (changeName && !current.nameEdited) name.value = cleanName(design.suggestedName || current.suggestedName, current.nameMax);
    $('cityLayoutSelected').textContent = design.name;
    $('cityLayoutPrice').textContent = money(design.price);
    const status = $('cityLayoutStatus');
    status.textContent = !available(design) ? reason(design) : !cleanName(name.value, current.nameMax) ? 'Enter a name for your town.' : '';
    $('cityLayoutBuild').disabled = !available(design) || !cleanName(name.value, current.nameMax);
  }

  function finish(value) {
    if (!current) return;
    const pending = current;
    current = null;
    if ($('cityLayoutDialog').open) $('cityLayoutDialog').close();
    pending.resolve(value);
  }

  function initialize() {
    if (initialized || typeof document === 'undefined') return;
    const dialog = $('cityLayoutDialog');
    if (!dialog) return;
    initialized = true;
    $('cityLayoutCancel').addEventListener('click', () => finish(null));
    $('cityLayoutClose').addEventListener('click', () => finish(null));
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(null); });
    dialog.addEventListener('close', () => { if (!dialog.open) finish(null); });
    dialog.addEventListener('keydown', event => event.stopPropagation());
    $('cityLayoutName').addEventListener('input', () => { if (current) { current.nameEdited = true; updateSelection(); } });
    $('cityLayoutForm').addEventListener('submit', event => {
      event.preventDefault();
      if (!current || !available(current.selected)) return;
      const name = cleanName($('cityLayoutName').value, current.nameMax);
      if (!name) { updateSelection(); return; }
      finish({ code: current.selected.code, name });
    });
  }

  function makeCard(design, options, selected) {
    const card = el('label', 'city-layout-card'); card.dataset.code = design.code;
    const radio = el('input', 'city-layout-radio'); radio.type = 'radio'; radio.name = 'cityLayoutDesign'; radio.value = design.code; radio.checked = selected;
    const preview = el('canvas', 'city-layout-preview'); preview.width = 480; preview.height = 224; preview.setAttribute('aria-hidden', 'true');
    const check = el('span', 'city-layout-check'); check.setAttribute('aria-hidden', 'true');
    const copy = el('span', 'city-layout-card-copy');
    const title = el('strong', 'city-layout-card-name', design.name);
    const summary = el('span', 'city-layout-card-summary', design.summary || '');
    const counts = summarize(design.layout, options.category);
    const countLine = el('span', 'city-layout-card-counts');
    countLine.append(el('span', '', `${counts.buildings} buildings`), el('span', '', `${counts.decor} decor`), el('span', '', `${counts.roads} road tiles`), el('span', '', `${counts.paths} path tiles`));
    const meta = el('span', 'city-layout-card-meta');
    const footprint = validLayout(design.layout) ? `${design.layout.w}×${design.layout.h} tiles` : 'No blueprint';
    meta.append(el('span', 'small', footprint), el('strong', 'city-layout-card-price' + (available(design) ? '' : ' unavailable'), money(design.price)));
    copy.append(title, summary, countLine, meta);
    if (!available(design)) copy.append(el('span', 'city-layout-card-reason', reason(design)));
    card.append(radio, preview, check, copy);
    drawPreview(preview, design.layout, options.size, options.category);
    radio.addEventListener('change', () => {
      if (!current || !radio.checked) return;
      current.selected = design;
      updateSelection(true);
    });
    return card;
  }

  function choose(options = {}) {
    initialize();
    if (!initialized || current || $('cityLayoutDialog').open) return Promise.resolve(null);
    const designs = Array.isArray(options.designs) ? options.designs.filter(d => d && typeof d.code === 'string' && d.code && typeof d.name === 'string') : [];
    if (!designs.length) return Promise.resolve(null);
    const nameMax = Number.isSafeInteger(options.nameMax) ? Math.max(1, Math.min(80, options.nameMax)) : 22;
    return new Promise(resolve => {
      current = { selected: designs[0], resolve, nameEdited: false, suggestedName: options.suggestedName || 'New Town', nameMax };
      $('cityLayoutName').maxLength = nameMax;
      const list = $('cityLayoutOptions'); list.replaceChildren(...designs.map((design, i) => makeCard(design, options, i === 0)));
      updateSelection(true);
      $('cityLayoutDialog').showModal();
      list.querySelector('input:checked')?.focus({ preventScroll: true });
    });
  }

  const api = { choose, drawPreview, summarize, categoryOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigCityLayoutPicker = api;
})(typeof window !== 'undefined' ? window : globalThis);
