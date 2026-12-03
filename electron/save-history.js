'use strict';
const fs = require('node:fs');
const path = require('node:path');
const SaveHistory = require('../assets/js/save-history');
const MAX_SAVE_BYTES = 50 * 1024 * 1024;
const AUTO_INTERVAL = 10 * 60 * 1000;

function desktopHistory(directory) {
  const dir = path.join(directory, 'History');
  function entries() {
    let names;
    try { names = fs.readdirSync(dir); }
    catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
    return names.flatMap(name => {
      const entry = name.endsWith('.json') && SaveHistory.parseId(name.slice(0, -5));
      return entry ? [entry] : [];
    }).sort((a, b) => b.time - a.time || b.id.localeCompare(a.id));
  }
  const file = id => path.join(dir, id + '.json');
  function read(id) {
    if (!SaveHistory.parseId(id)) return null;
    try {
      if (fs.statSync(file(id)).size > MAX_SAVE_BYTES) return null;
      const text = fs.readFileSync(file(id), 'utf8');
      SaveHistory.describe(text);
      return text;
    } catch (error) { return null; }
  }
  function archive(text, reason, { now = Date.now(), interval = AUTO_INTERVAL } = {}) {
    const all = entries();
    const newest = all.find(entry => entry.reason === reason);
    if (reason === 'auto' && newest && now - newest.time < interval) return null;
    if (typeof text !== 'string' || Buffer.byteLength(text) > MAX_SAVE_BYTES) throw Error('Town backup is too large');
    SaveHistory.describe(text);
    if (newest && read(newest.id) === text) return newest.id;
    const id = SaveHistory.makeId(reason, now);
    fs.mkdirSync(dir, { recursive: true });
    const temporary = file(id) + '.tmp';
    try {
      fs.writeFileSync(temporary, text, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
      fs.renameSync(temporary, file(id));
    } finally {
      if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
    }
    if (read(id) !== text) throw Error('Backup could not be verified');
    if (reason === 'auto') {
      entries().filter(entry => entry.reason === 'auto').slice(SaveHistory.autoLimit)
        .forEach(entry => fs.unlinkSync(file(entry.id)));
    }
    return id;
  }
  function list() {
    return entries().flatMap(entry => {
      const text = read(entry.id);
      return text ? [{ ...entry, ...SaveHistory.describe(text) }] : [];
    });
  }
  return { archive, list, read };
}

module.exports = { desktopHistory };
