// ═══════════════════════════════════════════════════════════
//  AATROX — Main Process
//  Windows tray + global hotkey + IPC bridge
// ═══════════════════════════════════════════════════════════
const {
  app, BrowserWindow, ipcMain, globalShortcut,
  Tray, Menu, screen, nativeImage, shell, dialog
} = require('electron');
const path  = require('path');
const fs    = require('fs');
const { execFile, exec, spawn } = require('child_process');

// ── Load config ──────────────────────────────────────────
const CFG_PATH = path.join(__dirname, 'config.json');
let cfg = JSON.parse(fs.readFileSync(CFG_PATH, 'utf8'));

// ── Action log ───────────────────────────────────────────
const LOG_PATH = path.join(__dirname, 'aatrox_actions.log');
function logAction(entry) {
  if (!cfg.log_actions) return;
  const line = `[${new Date().toISOString()}] ${entry}\n`;
  fs.appendFileSync(LOG_PATH, line);
}

// ── Windows ───────────────────────────────────────────────
let mainWin = null;
let tray    = null;
let isVisible = false;

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  mainWin = new BrowserWindow({
    width:  cfg.window.width,
    height: cfg.window.height,
    x: Math.floor((width  - cfg.window.width)  / 2),
    y: Math.floor((height - cfg.window.height) / 2),
    frame:       false,
    transparent: true,
    resizable:   false,
    hasShadow:   false,
    skipTaskbar: true,
    alwaysOnTop: false,
    show:        false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload:          path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration:  false,
    },
  });

  mainWin.loadFile(path.join(__dirname, 'src', 'index.html'));

  mainWin.on('close', e => {
    if (cfg.window.tray_on_close) {
      e.preventDefault();
      hide();
    }
  });
}

function show() {
  if (!mainWin) return;
  mainWin.show();
  mainWin.focus();
  isVisible = true;
  mainWin.webContents.send('window-show');
}

function hide() {
  if (!mainWin) return;
  mainWin.hide();
  isVisible = false;
  mainWin.webContents.send('window-hide');
}

function toggle() {
  isVisible ? hide() : show();
}

// ── Tray ──────────────────────────────────────────────────
function createTray() {
  // 16x16 teal diamond icon (base64 PNG)
  const iconB64 = 'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAABHNCSVQICAgIfAhkiAAAAAlwSFlzAAAAdgAAAHYBTnsmCAAAABl0RVh0U29mdHdhcmUAd3d3Lmlua3NjYXBlLm9yZ5vuPBoAAAFPSURBVDiNpZMxS8NAGIbft0mTFDpIoYNDhw4dOjgUCoVCoVAoFAqFQqFQKBQKhUKhUFDo4CAIgoggCIIgCIIgCIIgCH9gL8nl0ktyu7kQSJqkiVJ8h3vv4b7n3u87joiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiA==';
  const icon = nativeImage.createFromDataURL('data:image/png;base64,' + iconB64);

  tray = new Tray(icon);
  tray.setToolTip('AATROX Assistant');

  const menu = Menu.buildFromTemplate([
    { label: 'Mostrar / Ocultar',  click: toggle },
    { label: 'Abrir log de ações', click: () => shell.openPath(LOG_PATH) },
    { type:  'separator' },
    { label: 'Sair',               click: () => { cfg.window.tray_on_close=false; app.quit(); } },
  ]);

  tray.setContextMenu(menu);
  tray.on('double-click', toggle);
}

// ── Global hotkey ─────────────────────────────────────────
function registerHotkey() {
  const ok = globalShortcut.register(cfg.hotkey, toggle);
  if (!ok) console.warn('[AATROX] Hotkey falhou:', cfg.hotkey);
}

// ═══════════════════════════════════════════════════════════
//  IPC — Tool execution (called by renderer via preload)
// ═══════════════════════════════════════════════════════════

// ── shell ─────────────────────────────────────────────────
ipcMain.handle('tool:shell', async (_, { cmd, cwd }) => {
  return new Promise((res, rej) => {
    exec(cmd, { cwd: cwd || process.env.USERPROFILE, shell: 'powershell.exe', timeout: 30000 },
      (err, stdout, stderr) => {
        logAction(`SHELL: ${cmd}`);
        if (err && !stdout) rej({ error: err.message, stderr });
        else res({ stdout: stdout.trim(), stderr: stderr.trim() });
      });
  });
});

// ── readFile ──────────────────────────────────────────────
ipcMain.handle('tool:readFile', async (_, { path: p }) => {
  logAction(`READ: ${p}`);
  const content = fs.readFileSync(p, 'utf8');
  return { content };
});

// ── writeFile ─────────────────────────────────────────────
ipcMain.handle('tool:writeFile', async (_, { path: p, content }) => {
  logAction(`WRITE: ${p}`);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf8');
  return { ok: true };
});

// ── appendFile ────────────────────────────────────────────
ipcMain.handle('tool:appendFile', async (_, { path: p, content }) => {
  logAction(`APPEND: ${p}`);
  fs.appendFileSync(p, content, 'utf8');
  return { ok: true };
});

// ── deleteFile ────────────────────────────────────────────
ipcMain.handle('tool:deleteFile', async (_, { path: p }) => {
  if (cfg.confirm_destructive) {
    const choice = dialog.showMessageBoxSync(mainWin, {
      type:    'warning',
      title:   'AATROX — Confirmar',
      message: `Deletar este arquivo?\n\n${p}`,
      buttons: ['Cancelar', 'Deletar'],
      defaultId: 0, cancelId: 0,
    });
    if (choice === 0) return { cancelled: true };
  }
  logAction(`DELETE: ${p}`);
  fs.rmSync(p, { recursive: true, force: true });
  return { ok: true };
});

// ── listDir ───────────────────────────────────────────────
ipcMain.handle('tool:listDir', async (_, { path: p }) => {
  logAction(`LIST: ${p}`);
  const entries = fs.readdirSync(p, { withFileTypes: true });
  return {
    entries: entries.map(e => ({
      name: e.name, isDir: e.isDirectory(),
      path: path.join(p, e.name),
    }))
  };
});

// ── moveFile ──────────────────────────────────────────────
ipcMain.handle('tool:moveFile', async (_, { src, dst }) => {
  logAction(`MOVE: ${src} → ${dst}`);
  fs.renameSync(src, dst);
  return { ok: true };
});

// ── openApp ───────────────────────────────────────────────
ipcMain.handle('tool:openApp', async (_, { name, args }) => {
  logAction(`OPEN APP: ${name}`);
  return new Promise(res => {
    exec(`start "" "${name}" ${(args||[]).join(' ')}`,
      { shell: 'cmd.exe' },
      err => res(err ? { error: err.message } : { ok: true })
    );
  });
});

// ── openUrl ───────────────────────────────────────────────
ipcMain.handle('tool:openUrl', async (_, { url }) => {
  logAction(`OPEN URL: ${url}`);
  await shell.openExternal(url);
  return { ok: true };
});

// ── openFile (with default app) ───────────────────────────
ipcMain.handle('tool:openFileDefault', async (_, { path: p }) => {
  logAction(`OPEN FILE: ${p}`);
  await shell.openPath(p);
  return { ok: true };
});

// ── clipboard ─────────────────────────────────────────────
const { clipboard } = require('electron');
ipcMain.handle('tool:getClipboard', async () => ({ text: clipboard.readText() }));
ipcMain.handle('tool:setClipboard', async (_, { text }) => { clipboard.writeText(text); return { ok: true }; });

// ── screenshot ────────────────────────────────────────────
ipcMain.handle('tool:screenshot', async () => {
  return new Promise(res => {
    const outPath = path.join(require('os').tmpdir(), `aatrox_sc_${Date.now()}.png`);
    exec(`powershell -command "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Screen]::PrimaryScreen | ForEach-Object { $bmp = New-Object System.Drawing.Bitmap($_.Bounds.Width, $_.Bounds.Height); $g = [System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($_.Bounds.Location, [System.Drawing.Point]::Empty, $_.Bounds.Size); $bmp.Save('${outPath}') }"`,
      err => res(err ? { error: err.message } : { path: outPath })
    );
  });
});

// ── getEnvInfo ────────────────────────────────────────────
ipcMain.handle('tool:getEnvInfo', async () => ({
  username:    process.env.USERNAME,
  home:        process.env.USERPROFILE,
  desktop:     path.join(process.env.USERPROFILE, 'Desktop'),
  documents:   path.join(process.env.USERPROFILE, 'Documents'),
  downloads:   path.join(process.env.USERPROFILE, 'Downloads'),
  appdata:     process.env.APPDATA,
  computername:process.env.COMPUTERNAME,
  os:          process.platform,
  cwd:         process.cwd(),
}));

// ── fetchWeb ──────────────────────────────────────────────
ipcMain.handle('tool:fetchWeb', async (_, { url }) => {
  logAction(`FETCH: ${url}`);
  const res  = await import('node-fetch').then(m => m.default(url, { timeout: 15000 })).catch(e => ({ error: e.message }));
  if (res.error) return res;
  const html = await res.text();
  // Strip tags, keep readable text
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 6000);
  return { text };
});

// ── searchWeb (DuckDuckGo instant answer) ─────────────────
ipcMain.handle('tool:searchWeb', async (_, { query }) => {
  logAction(`SEARCH: ${query}`);
  try {
    const enc = encodeURIComponent(query);
    const fetch = (await import('node-fetch')).default;
    const res   = await fetch(`https://api.duckduckgo.com/?q=${enc}&format=json&no_html=1&skip_disambig=1`, { timeout: 10000 });
    const data  = await res.json();
    const results = [
      data.AbstractText && { title: data.Heading, snippet: data.AbstractText, url: data.AbstractURL },
      ...(data.RelatedTopics || []).slice(0,5).map(r => r.Text ? { title: r.Text.split(' - ')[0], snippet: r.Text, url: r.FirstURL } : null),
    ].filter(Boolean);
    return { results, query };
  } catch(e) {
    return { error: e.message, results: [] };
  }
});

// ── confirm (for risky operations) ────────────────────────
ipcMain.handle('tool:confirm', async (_, { message }) => {
  const choice = dialog.showMessageBoxSync(mainWin, {
    type: 'question', title: 'AATROX — Confirmar',
    message, buttons: ['Cancelar', 'Confirmar'],
    defaultId: 0, cancelId: 0,
  });
  return { confirmed: choice === 1 };
});

// ── window controls ────────────────────────────────────────
ipcMain.on('window:close',    () => hide());
ipcMain.on('window:minimize', () => mainWin.minimize());
ipcMain.on('window:quit',     () => { cfg.window.tray_on_close=false; app.quit(); });

// ── save config ───────────────────────────────────────────
ipcMain.handle('config:save', async (_, newCfg) => {
  cfg = { ...cfg, ...newCfg };
  fs.writeFileSync(CFG_PATH, JSON.stringify(cfg, null, 2));
  return { ok: true };
});

ipcMain.handle('config:get', async () => cfg);

// ═══════════════════════════════════════════════════════════
//  App lifecycle
// ═══════════════════════════════════════════════════════════
app.whenReady().then(() => {
  createWindow();
  createTray();
  registerHotkey();

  // Show on first launch
  setTimeout(show, 500);

  app.on('activate', show);
});

app.on('window-all-closed', () => { /* keep alive in tray */ });

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});
