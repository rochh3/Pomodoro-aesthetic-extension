const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const fs = require('fs');

const W = 390, H = 690;
let win;

const file = (n) => path.join(app.getPath('userData'), n);
const readJSON = (n) => { try { return JSON.parse(fs.readFileSync(file(n), 'utf8')); } catch { return null; } };
const writeJSON = (n, d) => {
  const tmp = file(n) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(d, null, 2));
  fs.renameSync(tmp, file(n));
};

function initialBounds() {
  const saved = readJSON('window.json');
  const wa = screen.getPrimaryDisplay().workArea;
  const height = Math.min(H, wa.height - 40);
  if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
    const onScreen = screen.getAllDisplays().some(({ workArea: a }) =>
      saved.x >= a.x - 50 && saved.y >= a.y - 20 && saved.x + 80 <= a.x + a.width && saved.y + 40 <= a.y + a.height);
    if (onScreen) return { x: saved.x, y: saved.y, width: W, height, pin: !!saved.pin };
  }
  return { x: wa.x + wa.width - W - 24, y: wa.y + 24, width: W, height, pin: false };
}

function createWindow() {
  const b = initialBounds();
  win = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height,
    frame: false, transparent: true, resizable: false, maximizable: false,
    alwaysOnTop: b.pin, show: false, backgroundColor: '#00000000',
    title: 'Rincón de estudio', icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  });
  win.loadFile('index.html');
  win.once('ready-to-show', () => win.show());

  let t;
  win.on('moved', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const [x, y] = win.getPosition();
      writeJSON('window.json', { x, y, pin: win.isAlwaysOnTop() });
    }, 300);
  });
  // No abrir ventanas ni navegar fuera de la app
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

const loginOpts = () => ({ path: process.execPath, args: [app.getAppPath()] });

ipcMain.handle('data:load', () => readJSON('data.json'));
ipcMain.on('data:save', (_e, d) => { try { writeJSON('data.json', d); } catch (err) { console.error(err); } });
ipcMain.on('win:minimize', () => win.minimize());
ipcMain.on('win:close', () => win.close());
ipcMain.handle('win:pin', (_e, v) => {
  win.setAlwaysOnTop(!!v, 'floating');
  const [x, y] = win.getPosition();
  writeJSON('window.json', { x, y, pin: !!v });
  return win.isAlwaysOnTop();
});
ipcMain.handle('prefs:get', () => ({
  pin: win.isAlwaysOnTop(),
  autostart: app.getLoginItemSettings(loginOpts()).openAtLogin,
}));
ipcMain.handle('autostart:set', (_e, v) => {
  app.setLoginItemSettings({ openAtLogin: !!v, ...loginOpts() });
  return app.getLoginItemSettings(loginOpts()).openAtLogin;
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
  app.setAppUserModelId('rochh.rincon-estudio');
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
}
