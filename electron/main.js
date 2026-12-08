// Pig City for macOS: Electron main process.
// Works the same in the local dev build and the Mac App Store (sandboxed) build:
//  - the game and its assets are bundled inside the app and served from app://pig-city/ (no network)
//  - the town is saved to a JSON file inside the app's own container (Application Support)
//  - exporting / importing a town uses the system save/open panels (user-selected file access)
//  - no auto-updater: the App Store version is updated through the App Store
'use strict';
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, session, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const SavePolicy = require('../assets/js/simulation');
const { desktopHistory } = require('./save-history');
const { makeId } = require('../assets/js/save-history');
const { GameplayDB } = require('./gameplay-db');
const { allowCloudURL } = require('./network-policy');

const SCHEME = 'app';
const HOST = 'pig-city';
const ORIGIN = `${SCHEME}://${HOST}`;
const ROOT = path.join(__dirname, '..'); // inside app.asar when packaged
const MAX_SAVE_BYTES = 50 * 1024 * 1024;
const MAX_IMPORT_BYTES = 20 * 1024 * 1024;
const IS_MAS = !!process.mas;

app.setName('Pig City');

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

// ---------- saves (inside the app container when sandboxed) ----------
const saveDir = () => path.join(app.getPath('userData'), 'Saves');
const savePath = () => path.join(saveDir(), 'town.json');
const backupPath = () => path.join(saveDir(), 'town.backup.json');
const versionedSaves = () => desktopHistory(saveDir());
let nextAutoBackup = 0, damagedPrimary = null;

function readSave() {
  for (const f of [savePath(), backupPath()]) {
    try {
      const txt = fs.readFileSync(f, 'utf8');
      SavePolicy.decode(txt); // reject truncated and structurally invalid towns
      return txt;
    } catch (e) { /* missing or damaged: try the next one */ }
  }
  return null;
}

function writeSave(txt) {
  if (typeof txt !== 'string' || txt.length > MAX_SAVE_BYTES || txt[0] !== '{') return false;
  SavePolicy.decode(txt);
  fs.mkdirSync(saveDir(), { recursive: true });
  if (damagedPrimary !== null) {
    const original = path.join(saveDir(), 'damaged-' + makeId('manual') + '.json');
    fs.writeFileSync(original, damagedPrimary, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    damagedPrimary = null;
  }
  let previous = null;
  const now = Date.now();
  if (now >= nextAutoBackup) {
    nextAutoBackup = now + 60000;
    try { previous = fs.readFileSync(savePath(), 'utf8'); } catch (err) { /* first save */ }
  }
  const tmp = savePath() + '.tmp';
  fs.writeFileSync(tmp, txt, 'utf8');
  fs.renameSync(tmp, savePath()); // a crash never leaves half a primary file
  if (previous && previous !== txt) {
    try { versionedSaves().archive(previous, 'auto'); }
    catch (err) { console.warn('Automatic checkpoint could not be saved:', err.message); }
  }
  return true;
}

// only our own page may talk to the main process
const fromGame = (e) => {
  const url = (e.senderFrame && e.senderFrame.url) || '';
  return url.startsWith(ORIGIN + '/');
};

// Tracking is kept in a separate SQLite file; town saves and their backups are untouched.
let gameplayDB = null;
const trackingDB = () => gameplayDB || (gameplayDB = new GameplayDB(path.join(app.getPath('userData'), 'Gameplay', 'gameplay.sqlite')));
ipcMain.on('tracking:backup-save', (e) => {
  e.returnValue = false; if (!fromGame(e)) return;
  try {
    const original = readSave(), target = path.join(saveDir(), 'town.before-tracking.json');
    if (original && !fs.existsSync(target)) { fs.mkdirSync(saveDir(), {recursive:true}); fs.writeFileSync(target, original, {flag:'wx'}); }
    e.returnValue = true;
  } catch (err) { console.error('Tracking backup failed:', err); }
});
for (const [channel, run] of Object.entries({
  put: events => trackingDB().put(events),
  rows: (town, user, limit) => { if (typeof town!=='string' || (user!=null && typeof user!=='string')) throw Error('Invalid town'); return trackingDB().rows(town,user,Number.isFinite(limit)?Math.max(1,Math.min(1000000000,limit)):1000000000); },
  activityRows: (town, pig) => {
    if (typeof town !== 'string' || typeof pig !== 'string') throw Error('Invalid pig activity request');
    return trackingDB().activityRows(town, pig);
  },
  claim: (town,user) => { if(typeof town!=='string'||typeof user!=='string')throw Error('Invalid owner');return trackingDB().claim(town,user); },
  ack: (ids,user) => { if(!Array.isArray(ids)||ids.length>200||typeof user!=='string')throw Error('Invalid acknowledgment');return trackingDB().ack(ids,user); },
})) ipcMain.handle('tracking:'+channel, (e,...args) => { if(!fromGame(e))throw Error('Only Pig City can access gameplay data');return run(...args); });
ipcMain.handle('tracking:export', async(e,name,text) => {
  if(!fromGame(e)||typeof text!=='string'||text.length>100*1024*1024)return {error:'Invalid gameplay export'};
  const data=JSON.parse(text);if(data.format!=='pigcity-gameplay'||!Array.isArray(data.events))return {error:'Invalid gameplay export'};
  const r=await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender),{title:'Export gameplay data',defaultPath:String(name).replace(/[\\/:*?"<>|]+/g,'').slice(0,100),filters:[{name:'Gameplay data',extensions:['json']}]});
  if(r.canceled||!r.filePath)return {canceled:true};
  fs.writeFileSync(r.filePath,text,'utf8');return {ok:true};
});
app.on('will-quit',()=>{if(gameplayDB)gameplayDB.close();});

ipcMain.on('save:load', e => {
  let text = null;
  if (fromGame(e)) {
    try {
      text = fs.readFileSync(savePath(), 'utf8');
      try { SavePolicy.decode(text); damagedPrimary = null; }
      catch (error) { damagedPrimary = text; }
    } catch (err) { /* try recovery in the game */ }
  }
  e.returnValue = text;
});
ipcMain.on('save:history', e => {
  let entries = [];
  if (fromGame(e)) try { entries = versionedSaves().list(); } catch (err) { console.error(err); }
  e.returnValue = entries;
});
ipcMain.on('save:read-checkpoint', (e, id) => {
  e.returnValue = fromGame(e) ? versionedSaves().read(id) : null;
});
ipcMain.on('save:checkpoint', (e, text, reason) => {
  let id = null;
  if (fromGame(e)) {
    try { id = versionedSaves().archive(text, reason); }
    catch (err) { console.error('Checkpoint failed:', err); }
  }
  e.returnValue = id;
});
ipcMain.on('save:write', (e, txt) => {
  let ok = false;
  if (fromGame(e)) { try { ok = writeSave(txt); } catch (err) { console.error('save failed', err); } }
  e.returnValue = ok;
});

const backupNames = new Set(['pigcity-manual-backup', 'pigcity-before-simulation', 'pigcity-before-economy-beta']);
ipcMain.on('save:backup', (e, key, text) => {
  if (!fromGame(e) || !backupNames.has(key) || typeof text !== 'string' || text.length > MAX_SAVE_BYTES) { e.returnValue = false; return; }
  let ok = false;
  try {
    SavePolicy.decode(text); fs.mkdirSync(saveDir(), {recursive:true});
    const target = path.join(saveDir(), key + '.json');
    if (!fs.existsSync(target)) fs.writeFileSync(target, text, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    ok = true;
  } catch (err) { console.error('backup failed', err); }
  e.returnValue = ok;
});
ipcMain.on('save:recovery', e => {
  if (!fromGame(e)) { e.returnValue = []; return; }
  const texts = [];
  for (const name of ['pigcity-manual-backup.json', 'town.backup.json', 'pigcity-before-simulation.json', 'town.before-tracking.json', 'pigcity-before-economy-beta.json']) {
    try { const text = fs.readFileSync(path.join(saveDir(), name), 'utf8'); SavePolicy.decode(text); texts.push(text); } catch (err) {}
  }
  e.returnValue = texts;
});

ipcMain.handle('town:export', async (e, name, txt) => {
  if (!fromGame(e) || typeof txt !== 'string' || txt.length > MAX_SAVE_BYTES) return { ok: false, error: 'bad data' };
  const win = BrowserWindow.fromWebContents(e.sender);
  const safe = String(name || 'Pig City.pigcity').replace(/[\\/:*?"<>|]+/g, '').slice(0, 80) || 'Pig City.pigcity';
  const r = await dialog.showSaveDialog(win, {
    title: 'Export your town',
    defaultPath: safe.endsWith('.pigcity') ? safe : safe + '.pigcity',
    filters: [{ name: 'Pig City Town', extensions: ['pigcity'] }],
  });
  if (r.canceled || !r.filePath) return { ok: false };
  try { fs.writeFileSync(r.filePath, txt, 'utf8'); return { ok: true, name: path.basename(r.filePath) }; }
  catch (err) { return { ok: false, error: err.message }; }
});

ipcMain.handle('town:import', async (e) => {
  if (!fromGame(e)) return { error: 'not allowed' };
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, {
    title: 'Import a town',
    properties: ['openFile'],
    filters: [{ name: 'Pig City Town', extensions: ['pigcity', 'json'] }],
  });
  if (r.canceled || !r.filePaths.length) return {};
  try {
    const st = fs.statSync(r.filePaths[0]);
    if (st.size > MAX_IMPORT_BYTES) return { error: 'That file is too big to be a Pig City town.' };
    return { text: fs.readFileSync(r.filePaths[0], 'utf8') };
  } catch (err) { return { error: err.message }; }
});

// ---------- serving the bundled game ----------
const ALLOWED = /^(index\.html|assets\/[\w\-./]+)$/;
function serve(req) {
  const u = new URL(req.url);
  if (u.host !== HOST) return new Response('Not found', { status: 404 });
  let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
  rel = path.posix.normalize(rel);
  if (rel.startsWith('..') || !ALLOWED.test(rel)) return new Response('Not found', { status: 404 });
  const file = path.join(ROOT, ...rel.split('/'));
  if (!file.startsWith(ROOT + path.sep)) return new Response('Not found', { status: 404 });
  return net.fetch(pathToFileURL(file).toString());
}

// ---------- window ----------
let win = null;
let flushed = false;

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 960, minHeight: 640,
    title: 'Pig City', backgroundColor: '#f7dfe2', show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
      devTools: !app.isPackaged || process.env.PIGCITY_DEVTOOLS === '1',
    },
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN + '/')) e.preventDefault(); });
  // give the game a moment to save before the window goes away
  win.on('close', (e) => {
    if (flushed) return;
    e.preventDefault(); flushed = true;
    try { win.webContents.send('app:flush'); } catch (err) { /* window already gone */ }
    setTimeout(() => { if (win && !win.isDestroyed()) win.close(); }, 250);
  });
  win.on('closed', () => { win = null; });
  win.loadURL(`${ORIGIN}/index.html`);
}

function menu() {
  const send = (a) => () => { if (win) win.webContents.send('menu', a); };
  const template = [
    {
      label: 'Pig City',
      submenu: [
        { role: 'about' }, { type: 'separator' },
        { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'File',
      submenu: [
        { label: 'Export Town…', accelerator: 'CmdOrCtrl+E', click: send('export') },
        { label: 'Import Town…', accelerator: 'CmdOrCtrl+O', click: send('import') },
        { type: 'separator' },
        { role: 'close' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { label: 'Big Map', accelerator: 'CmdOrCtrl+Shift+M', click: send('bigmap') },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        ...(app.isPackaged ? [] : [{ type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' }]),
      ],
    },
    { role: 'windowMenu' },
    { role: 'help', submenu: [{ label: 'How to Play', click: send('help') }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

  app.whenReady().then(() => {
    // Only the configured Supabase auth and data APIs may leave the app.
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, cb) => cb({ cancel: !allowCloudURL(d.url) }));
    session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(false));
    session.defaultSession.setPermissionCheckHandler(() => false);
    protocol.handle(SCHEME, serve);
    app.setAboutPanelOptions({
      applicationName: 'Pig City',
      applicationVersion: app.getVersion(),
      copyright: '© 2026 Lexi Loughlin',
      credits: 'A cozy guinea pig town builder.\nFonts: Chewy (Apache 2.0), Nunito (SIL OFL 1.1).',
    });
    menu();
    createWindow();
  });

  app.on('web-contents-created', (_e, wc) => {
    wc.on('will-attach-webview', (e) => e.preventDefault());
    wc.setWindowOpenHandler(({ url }) => {
      // there are no outside links in the game today; if one is added, open it in the browser
      if (/^https:\/\//.test(url) && !IS_MAS) shell.openExternal(url);
      return { action: 'deny' };
    });
  });

  // one-window game: closing the window quits, like most Mac games
  app.on('window-all-closed', () => app.quit());
}
