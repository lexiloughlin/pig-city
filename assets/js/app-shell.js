// App shell: the layout chrome around the game (side-panel tabs, the Games menu, the collapsible
// build menu). It only shows, hides and arranges existing elements. It never reads or changes game
// state, so nothing here is saved with a town.
//
// Persistence decision (database-first policy): which side tab is open and whether the build menu is
// collapsed are per-device display preferences, kept in localStorage under 'pigcity-shell'. They are
// deliberately runtime/device-only and are not part of a town save, a checkpoint or the cloud schema.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const KEY = 'pigcity-shell';
  const RAILS = ['pig', 'goals', 'town', 'more'];
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { prefs = {}; }
  const remember = change => { Object.assign(prefs, change); try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} };

  // The map canvas measures itself on window resize, so tell it as soon as the shell changes its box.
  // Synchronous on purpose: a click handled right after a layout change must see the new size.
  const refit = () => window.dispatchEvent(new Event('resize'));

  // ---------- side panel tabs ----------
  const side = $('side'), tabs = side ? [...side.querySelectorAll('.railtab')] : [];
  function showRail(name, { save = true, focus = false } = {}) {
    if (!side || !RAILS.includes(name)) return;
    for (const tab of tabs) {
      const on = tab.dataset.rail === name;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      if (on && focus) tab.focus();
    }
    let changed = false;
    for (const pane of side.querySelectorAll('.railpane')) {
      const on = pane.dataset.railPane === name;
      if (on !== pane.classList.contains('on')) changed = true;
      pane.classList.toggle('on', on);
    }
    if (changed) side.scrollTop = 0; // a new tab starts at its top; re-showing the current one keeps its place
    if (save) remember({ rail: name });
  }
  if (side && tabs.length) {
    side.classList.add('rail-ready'); // without this class every pane stays visible (no-script fallback)
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => showRail(tab.dataset.rail));
      tab.addEventListener('keydown', e => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        showRail(tabs[(i + step + tabs.length) % tabs.length].dataset.rail, { focus: true });
      });
    });
    showRail(RAILS.includes(prefs.rail) ? prefs.rail : 'pig', { save: false });
    // Picking a pig or opening the theme park brings the matching panel forward.
    const follow = (id, rail) => {
      const el = $(id); if (!el) return;
      new MutationObserver(() => { if (!el.hidden) showRail(rail, { save: false }); }).observe(el, { attributes: true, attributeFilter: ['hidden'] });
    };
    follow('pigInfo', 'pig'); follow('parkPanel', 'town');
  }
  // Brings the side tab that holds an element forward (the guided tour uses this before pointing at it).
  function reveal(target) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    const pane = el && el.closest('.railpane');
    if (pane) showRail(pane.dataset.railPane, { save: false });
    return !!pane;
  }

  // ---------- Games menu ----------
  const menuBtn = $('gamesMenuBtn'), menuList = $('gamesMenuList');
  function setMenu(open) {
    if (!menuBtn || !menuList) return;
    menuList.hidden = !open;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (menuBtn && menuList) {
    menuBtn.addEventListener('click', e => { e.stopPropagation(); setMenu(menuList.hidden); if (!menuList.hidden) menuList.querySelector('button').focus(); });
    menuList.addEventListener('click', () => setMenu(false));
    document.addEventListener('click', e => { if (!menuList.hidden && !e.target.closest('#gamesMenu')) setMenu(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menuList.hidden) { setMenu(false); menuBtn.focus(); } });
  }

  // ---------- build menu: collapse to give the map the whole column ----------
  const dock = $('buildPanel'), dockToggle = $('dockToggle');
  function setDock(open, save = true) {
    if (!dock || !dockToggle) return;
    dock.classList.toggle('collapsed', !open);
    dockToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    dockToggle.textContent = open ? '▾' : '▴';
    const label = open ? 'Hide the build menu' : 'Show the build menu';
    dockToggle.title = label; dockToggle.setAttribute('aria-label', label);
    if (save) remember({ dock: open ? 'open' : 'closed' });
    refit();
  }
  if (dock && dockToggle) {
    dockToggle.addEventListener('click', () => setDock(dock.classList.contains('collapsed')));
    // Choosing a category always opens the menu, so a collapsed menu never hides what was just asked for.
    $('tabs').addEventListener('click', e => { if (e.target.closest('.tab') && dock.classList.contains('collapsed')) setDock(true); });
    setDock(prefs.dock !== 'closed', false);
  }

  // ---------- places row: one line that scrolls sideways ----------
  const places = $('viewtabs');
  if (places) {
    // a mouse wheel scrolls the row sideways, and the selected place is always brought into view
    places.addEventListener('wheel', e => {
      if (places.scrollWidth <= places.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      places.scrollLeft += e.deltaY; e.preventDefault();
    }, { passive: false });
    const showSelected = () => {
      const on = places.querySelector('.vtab[aria-selected="true"]:not([hidden])');
      if (!on) return;
      const tab = on.getBoundingClientRect(), row = places.getBoundingClientRect();
      if (tab.left < row.left) places.scrollLeft -= row.left - tab.left + 8;
      else if (tab.right > row.right) places.scrollLeft += tab.right - row.right + 8;
    };
    new MutationObserver(showSelected).observe(places, { attributes: true, attributeFilter: ['aria-selected', 'hidden'], subtree: true, childList: true, characterData: true });
  }

  const stage = $('stage');
  if (stage && window.ResizeObserver) new ResizeObserver(refit).observe(stage);

  window.PigShell = { showRail, reveal, setDock, setMenu };
})();
