// Keshin2D flutuante: janela transparente, sem borda e sempre no topo.
// Sobe o tools/serve.py sozinho e encerra junto com a janela.
const { app, BrowserWindow, Menu, globalShortcut, ipcMain, session } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { startCursorTracker } = require('./cursor-tracker');

const ROOT = path.resolve(__dirname, '..');
const STATE_FILE = path.join(app.getPath('userData'), 'state.json');
const MODES = { demo: 'Sozinho (おまかせ)', mouse: 'Seguir mouse', camera: 'Webcam' };
const SIZES = { P: [260, 560], M: [360, 780], G: [460, 1000] };

// Wayland nativo: transparência funciona, mas o GNOME ignora "sempre no topo" e a posição
// inicial. Atalho global só via portal do desktop (GlobalShortcutsPortal).
app.commandLine.appendSwitch('enable-features', 'GlobalShortcutsPortal');

const loadState = () => {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; }
};
const FRAMINGS = { full: 'Corpo inteiro', face: 'Rosto (padrão do modelo)' };
const state = { model: 'usagi', mode: 'mouse', size: 'M', onTop: true, framing: 'full', ...loadState() };
const saveState = () => {
  try { fs.writeFileSync(STATE_FILE, JSON.stringify(state)); } catch { /* sem persistência, segue */ }
};

let server = null;
let baseUrl = null;
let win = null;
let clickThrough = false;
let shortcutOk = false;

function startServer() {
  return new Promise((resolve, reject) => {
    const py = process.platform === 'win32' ? 'python' : 'python3';
    server = spawn(py, ['-u', 'tools/serve.py', '--no-browser', '--port', '8790'], { cwd: ROOT });
    const timer = setTimeout(() => reject(new Error('serve.py não respondeu em 10s')), 10000);
    server.stdout.on('data', (buf) => {
      const m = String(buf).match(/http:\/\/127\.0\.0\.1:\d+\//);
      if (m && !baseUrl) { clearTimeout(timer); baseUrl = m[0]; resolve(); }
    });
    server.stderr.on('data', (buf) => process.stderr.write(buf));
    server.on('exit', (code) => { if (!baseUrl) reject(new Error('serve.py saiu com código ' + code)); });
  });
}

// Enquadramento de corpo inteiro a partir do model.json: o eixo y é o pixel do modelo
// (pés em yMax). O topo vem do enquadramento padrão do modelo (view), que já inclui
// orelhas/chapéu acima de y=0. A página usa half = 1060 / zoom como meia-altura visível.
function fullBodyView(modelName) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'models', modelName, 'model.json'), 'utf8'));
    const feet = m.yMax || (m.size && m.size[1]);
    if (!feet) return null;
    const v = m.view || {};
    const top = Math.min(0, (v.cy ?? 1010) - 1060 / (v.zoom || 1));
    const bottom = feet + feet * 0.02;
    const half = (bottom - top) / 2;
    return { cx: Math.round((m.size ? m.size[0] : 3000) / 2), cy: Math.round((top + bottom) / 2), zoom: (1060 / half).toFixed(3) };
  } catch { return null; }
}

const avatarUrl = () => {
  const p = new URLSearchParams({ model: state.model, ui: '0', bg: 'transparent', hair: '1', mode: state.mode });
  const view = state.framing === 'full' ? fullBodyView(state.model) : null;
  if (view) for (const [k, v] of Object.entries(view)) p.set(k, String(v));
  return baseUrl + 'index.html?' + p.toString();
};

async function listModels() {
  try {
    const res = await fetch(baseUrl + 'models/index.json');
    return (await res.json()).models;
  } catch { return [{ name: state.model }]; }
}

function setClickThrough(on) {
  clickThrough = on;
  win.setIgnoreMouseEvents(on, { forward: true });
}

async function showMenu() {
  const models = await listModels();
  const reload = () => { saveState(); win.loadURL(avatarUrl()); };
  Menu.buildFromTemplate([
    { label: 'Modelo', submenu: models.map((m) => ({
      label: m.label ? `${m.label} (${m.name})` : m.name, type: 'radio', checked: m.name === state.model,
      click: () => { state.model = m.name; reload(); },
    })) },
    { label: 'Movimento', submenu: Object.entries(MODES).map(([k, label]) => ({
      label, type: 'radio', checked: k === state.mode,
      click: () => { state.mode = k; reload(); },
    })) },
    { label: 'Enquadramento', submenu: Object.entries(FRAMINGS).map(([k, label]) => ({
      label, type: 'radio', checked: k === state.framing,
      click: () => { state.framing = k; reload(); },
    })) },
    { label: 'Tamanho', submenu: Object.entries(SIZES).map(([k, [w, h]]) => ({
      label: `${k} (${w}x${h})`, type: 'radio', checked: k === state.size,
      click: () => { state.size = k; win.setSize(w, h); saveState(); },
    })) },
    { type: 'separator' },
    { label: 'Sempre no topo', type: 'checkbox', checked: state.onTop,
      click: (i) => { state.onTop = i.checked; win.setAlwaysOnTop(i.checked, 'screen-saver'); saveState(); } },
    // Sem o atalho não há como desligar depois (o clique direito também atravessa).
    { label: 'Atravessar cliques (Ctrl+Alt+K desfaz)', type: 'checkbox', checked: clickThrough, enabled: shortcutOk,
      click: (i) => setClickThrough(i.checked) },
    { label: 'Recarregar', click: () => win.reload() },
    { type: 'separator' },
    { label: 'Sair', click: () => app.quit() },
  ]).popup({ window: win });
}

function createWindow() {
  const [w, h] = SIZES[state.size] || SIZES.M;
  win = new BrowserWindow({
    width: w, height: h,
    transparent: true, frame: false, hasShadow: false, resizable: true,
    alwaysOnTop: state.onTop, skipTaskbar: true,
    backgroundColor: '#00000000',
    title: 'Keshin2D Float', // a extensão GNOME acha a janela por este título
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false },
  });
  if (state.onTop) win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true);
  win.on('page-title-updated', (e) => e.preventDefault());
  win.loadURL(avatarUrl());
}

// Câmera e microfone só para o próprio servidor local.
function allowLocalMedia() {
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => {
    const local = (details.requestingUrl || '').startsWith(baseUrl);
    cb(local && (permission === 'media' || permission === 'clipboard-sanitized-write'));
  });
}

ipcMain.on('menu', () => showMenu());

app.whenReady().then(async () => {
  try {
    await startServer();
  } catch (err) {
    console.error(err.message);
    app.exit(1);
    return;
  }
  allowLocalMedia();
  createWindow();
  const stopTracker = await startCursorTracker((pos) => {
    if (state.mode === 'mouse' && win && !win.isDestroyed()) win.webContents.send('cursor', pos);
  });
  if (!stopTracker) console.error('Extensão keshin2d-helper@local ausente: seguir mouse só em cima da janela.');
  shortcutOk = globalShortcut.register('Control+Alt+K', () => setClickThrough(!clickThrough));
  if (!shortcutOk) console.error('Atalho Ctrl+Alt+K indisponível (portal do desktop recusou).');
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (server) server.kill();
});
app.on('window-all-closed', () => app.quit());
