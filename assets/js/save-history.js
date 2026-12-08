/* Local checkpoint metadata and restore validation shared by the game and desktop. */
(function (root) {
  'use strict';
  const simulation = typeof module !== 'undefined' && module.exports ? require('./simulation') : root.PigSimulation;
  const prefix = 'pigcity-history-v1:';
  const idPattern = /^(\d{13})-([a-f0-9]{16})-(auto|manual|before-[a-z-]+)$/;
  const reasons = new Set(['auto', 'manual', 'before-import', 'before-restore', 'before-cloud',
    'before-reset', 'before-migration', 'before-construction', 'before-economy', 'before-grid']);
  const autoLimit = 4;
  const maxBrowserAutoChars = 500000;

  function parseId(id) {
    const match = typeof id === 'string' && idPattern.exec(id);
    return match && reasons.has(match[3]) ? { id, time: Number(match[1]), reason: match[3] } : null;
  }

  function makeId(reason, time = Date.now()) {
    if (!reasons.has(reason)) throw Error('Unknown backup reason');
    const bytes = new Uint8Array(8);
    if (root.crypto) root.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    const suffix = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return String(time).padStart(13, '0') + '-' + suffix + '-' + reason;
  }

  function describe(text) {
    const state = simulation.decode(text);
    return {
      name: typeof state.townName === 'string' && state.townName.trim() ? state.townName : 'Pig City',
      pigs: state.pigs.length,
      buildings: state.buildings.length + (Array.isArray(state.city) ? state.city.length : 0),
      schema: state.schema || 1,
    };
  }

  function prepareRestore(text) {
    const state = simulation.decode(text);
    if ((state.schema || 1) > simulation.SCHEMA) throw Error('Update Pig City before opening this town');
    return JSON.stringify(simulation.migrate(state));
  }

  function browser(storage) {
    function keys() {
      const entries = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && key.startsWith(prefix)) {
          const entry = parseId(key.slice(prefix.length));
          if (entry) entries.push(entry);
        }
      }
      return entries.sort((a, b) => b.time - a.time || b.id.localeCompare(a.id));
    }
    function read(id) {
      return parseId(id) ? storage.getItem(prefix + id) : null;
    }
    function archive(text, reason, { now = Date.now(), interval = 60000 } = {}) {
      const all = keys();
      if (reason === 'auto') {
        const latest = all.find(entry => entry.reason === 'auto');
        if (text.length > maxBrowserAutoChars || (latest && now - latest.time < interval)) return null;
      }
      describe(text);
      for (const entry of all) if (entry.reason === reason && read(entry.id) === text) return entry.id;
      const id = makeId(reason, now);
      storage.setItem(prefix + id, text);
      if (read(id) !== text) throw Error('Backup could not be verified');
      if (reason === 'auto') {
        let chars = 0;
        keys().filter(entry => entry.reason === 'auto').forEach((entry, index) => {
          chars += (read(entry.id) || '').length;
          if (index >= autoLimit || chars > maxBrowserAutoChars) storage.removeItem(prefix + entry.id);
        });
      }
      return id;
    }
    function list() {
      return keys().flatMap(entry => {
        try {
          const text = read(entry.id);
          return text ? [{ ...entry, ...describe(text) }] : [];
        } catch (e) { return []; }
      });
    }
    return { archive, list, read };
  }

  const api = { autoLimit, parseId, makeId, describe, prepareRestore, browser };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigSaveHistory = api;
})(globalThis);
