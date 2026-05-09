const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// Fallback when chrome-sandbox isn't setuid (e.g. running unpacked, or postinst skipped)
app.commandLine.appendSwitch('no-sandbox');

let mainWindow = null;
let pendingFile = null;

function getFileFromArgv(argv) {
  // argv: [exe, app-path-or-flag, ...rest]  OR packaged: [exe, ...rest]
  for (const a of argv.slice(1)) {
    if (a.startsWith('--')) continue;
    if (a === '.' || a === path.resolve(__dirname)) continue;
    if (/\.(md|markdown|txt)$/i.test(a) && fs.existsSync(a)) {
      return path.resolve(a);
    }
  }
  return null;
}

function readMarkdown(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return { ok: true, path: filePath, name: path.basename(filePath), content };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function createWindow(filePath) {
  mainWindow = new BrowserWindow({
    width: 980,
    height: 1100,
    backgroundColor: '#525659',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.loadFile('renderer.html');

  mainWindow.webContents.on('did-finish-load', () => {
    const f = filePath || pendingFile;
    if (f) {
      const data = readMarkdown(f);
      mainWindow.webContents.send('open-file', data);
      pendingFile = null;
    }
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

function openFileInWindow(filePath) {
  if (!filePath) return;
  if (!mainWindow) {
    createWindow(filePath);
  } else {
    const data = readMarkdown(filePath);
    mainWindow.webContents.send('open-file', data);
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    const f = getFileFromArgv(argv);
    if (f) openFileInWindow(f);
    else if (mainWindow) { mainWindow.show(); mainWindow.focus(); }
  });

  // macOS file association event (kept for completeness)
  app.on('open-file', (e, filePath) => {
    e.preventDefault();
    if (app.isReady()) openFileInWindow(filePath);
    else pendingFile = filePath;
  });

  app.whenReady().then(() => {
    pendingFile = pendingFile || getFileFromArgv(process.argv);
    buildMenu();
    createWindow(pendingFile);
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}

ipcMain.handle('pick-file', async () => {
  const r = await dialog.showOpenDialog(mainWindow, {
    title: '选择 Markdown 文件',
    properties: ['openFile'],
    filters: [{ name: 'Markdown', extensions: ['md', 'markdown', 'txt'] }],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  return readMarkdown(r.filePaths[0]);
});

ipcMain.handle('open-external', (_e, url) => shell.openExternal(url));

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '打开...',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const r = await dialog.showOpenDialog(mainWindow, {
              properties: ['openFile'],
              filters: [{ name: 'Markdown', extensions: ['md', 'markdown', 'txt'] }],
            });
            if (!r.canceled && r.filePaths[0]) openFileInWindow(r.filePaths[0]);
          },
        },
        { type: 'separator' },
        { role: isMac ? 'close' : 'quit', label: '退出' },
      ],
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload', label: '重新加载' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { role: 'resetZoom', label: '实际大小' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '全屏' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
