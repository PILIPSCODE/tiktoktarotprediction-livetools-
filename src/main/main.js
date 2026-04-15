const { app, BrowserWindow, ipcMain, dialog, protocol, net, Menu, MenuItem } = require('electron');
const path = require('path');
const url = require('url');
const fs = require('fs');
const { initDatabase, getDb } = require('./database/db.js');
const { registerSettingsHandlers } = require('./ipc/settingsHandlers.js');
const { registerTiktokHandlers } = require('./ipc/tiktokHandlers.js');
const { registerTarotHandlers } = require('./ipc/tarotHandlers.js');
const { registerFileHandlers } = require('./ipc/fileHandlers.js');

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
  app.quit();
}

// Disable background throttling for better performance and to prevent video-only background media from pausing
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-gpu-sandbox');
app.commandLine.appendSwitch('disable-software-rasterizer');

// Register custom protocol for local files
protocol.registerSchemesAsPrivileged([
  { 
    scheme: 'tarot-data', 
    privileges: { 
      secure: true, 
      standard: true, 
      supportFetchAPI: true,
      bypassCSP: true,
      stream: true
    } 
  }
]);

let mainWindow;

// Data directory for user uploads & database
const dataDir = path.join(app.getPath('userData'), 'tarot-data');
const subDirs = ['avatars', 'cards', 'sounds'];

function ensureDataDirs() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  for (const sub of subDirs) {
    const dir = path.join(dataDir, sub);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 360,
    minHeight: 640,
    title: 'Tarot TikTok Live',
    icon: path.join(__dirname, '../../tarotTiktokLive.ico'),
    transparent: true,
    frame: false,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Load the renderer
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    // In production, the file path is relative to the compiled main.js in .vite/build/
    const indexPath = path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`);
    
    console.log('[App] Loading index file:', indexPath);
    
    mainWindow.loadFile(indexPath).catch(err => {
      console.error('[App] Failed to load index file:', err);
    });
  }

  // Open DevTools in development
  if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

app.whenReady().then(async () => {
  try {
    // Remove the default menu bar (File, Edit, View, Window, Help)
    Menu.setApplicationMenu(null);

    console.log('[App] Initializing data directories...');
    ensureDataDirs();
    
    console.log('[App] Initializing database...');
    initDatabase(dataDir);

    // Enable basic right-click context menu for inputs (Copy, Paste, Cut, Select All)
    app.on('web-contents-created', (event, contents) => {
      contents.on('context-menu', (event, params) => {
        const menu = new Menu();
        let hasMenu = false;
        
        if (params.isEditable || params.inputFieldType !== 'none') {
          menu.append(new MenuItem({ role: 'undo', label: 'Undo' }));
          menu.append(new MenuItem({ role: 'redo', label: 'Redo' }));
          menu.append(new MenuItem({ type: 'separator' }));
          menu.append(new MenuItem({ role: 'cut', label: 'Cut' }));
          menu.append(new MenuItem({ role: 'copy', label: 'Copy' }));
          menu.append(new MenuItem({ role: 'paste', label: 'Paste' }));
          menu.append(new MenuItem({ type: 'separator' }));
          menu.append(new MenuItem({ role: 'selectAll', label: 'Select All' }));
          hasMenu = true;
        } else if (params.selectionText) {
          menu.append(new MenuItem({ role: 'copy', label: 'Copy' }));
          hasMenu = true;
        }
        
        if (hasMenu) {
          menu.popup({ window: BrowserWindow.fromWebContents(contents) });
        }
      });
    });

    console.log('[App] Creating main window...');
    createWindow();

    // Register IPC handlers
    registerSettingsHandlers(getDb, dataDir);
    registerTiktokHandlers(mainWindow);
    registerTarotHandlers(getDb);
    registerFileHandlers(dataDir);

    // Window Controls
    ipcMain.on('window:minimize', () => mainWindow?.minimize());
    ipcMain.on('window:maximize', () => {
      if (mainWindow?.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    });
    ipcMain.on('window:close', () => mainWindow?.close());
    ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized());

    protocol.handle('tarot-data', (request) => {
      try {
        const urlPart = request.url.replace(/^tarot-data:\/\/+/, '');
        const decodedPath = decodeURIComponent(urlPart);
        const filePath = path.resolve(dataDir, decodedPath);
        const normalizedDataDir = path.resolve(dataDir);
        
        if (!filePath.startsWith(normalizedDataDir)) {
          return new Response('Forbidden', { status: 403 });
        }

        const fileUrl = url.pathToFileURL(filePath).toString();
        return net.fetch(fileUrl, {
          headers: request.headers,
          bypassCustomProtocolHandlers: true
        });
      } catch (err) {
        console.error('[Protocol] Error:', err);
        return new Response('Error', { status: 500 });
      }
    });

    // Expose dataDir to renderer on request
    ipcMain.handle('get-data-dir', () => dataDir);

    // TTS Proxy handler (Female - default Google Translate voice)
    ipcMain.handle('tts:get-google-audio', async (_e, text) => {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=id&client=gtx`;
      try {
        const response = await net.fetch(url);
        if (!response.ok) throw new Error(`Google TTS status ${response.status}`);
        const buffer = await response.arrayBuffer();
        const base64 = Buffer.from(buffer).toString('base64');
        return `data:audio/mp3;base64,${base64}`;
      } catch (err) {
        console.error('[TTS Proxy] Error:', err);
        throw err;
      }
    });

    // TTS Proxy handler (Male - same source, pitch-shifted on renderer)
    ipcMain.handle('tts:get-google-audio-male', async (_e, text) => {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=id&client=gtx`;
      try {
        const response = await net.fetch(url);
        if (!response.ok) throw new Error(`Google TTS Male status ${response.status}`);
        const buffer = await response.arrayBuffer();
        const base64 = Buffer.from(buffer).toString('base64');
        return `data:audio/mp3;base64,${base64}`;
      } catch (err) {
        console.error('[TTS Proxy Male] Error:', err);
        throw err;
      }
    });
  } catch (err) {
    console.error('[App] CRITICAL STARTUP ERROR:', err);
    // If it's a production build, show user-friendly error dialog
    if (app.isPackaged) {
      dialog.showErrorBox(
        'Startup Error',
        `A fatal error occurred while starting the application:\n\n${err.message}\n\nPlease contact support or check the logs.`
      );
    }
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
