const { app, BrowserWindow, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const log = require('electron-log');

/* ------------------------------------------------------------------ */
/* Logging                                                              */
/* ------------------------------------------------------------------ */
autoUpdater.logger = log;
autoUpdater.logger.transports.file.level = 'info';
log.info('App starting, version:', app.getVersion());

/* ------------------------------------------------------------------ */
/* Auto-updater configuration                                           */
/* ------------------------------------------------------------------ */
// New versions are downloaded automatically as soon as they are found.
// Installation happens only from the explicit "Update Now" action, so pending
// user work is never replaced unexpectedly on a normal app quit.
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = false;
autoUpdater.allowDowngrade = false;

// Allows testing the updater with `npm start` + SM_UPDATER_DEV=1.
// In normal use the packaged app reads GitHub Releases from app-update.yml.
if (process.env.SM_UPDATER_DEV === '1') {
  autoUpdater.forceDevUpdateConfig = true;
}
if (process.env.SM_UPDATE_URL) {
  try {
    const feed = new URL(process.env.SM_UPDATE_URL);
    const localHosts = ['localhost', '127.0.0.1', '[::1]'];
    if (feed.protocol === 'https:' || (feed.protocol === 'http:' && localHosts.includes(feed.hostname))) {
      autoUpdater.setFeedURL(process.env.SM_UPDATE_URL);
    } else {
      log.error('SM_UPDATE_URL must be HTTPS (or a local HTTP test server)');
    }
  } catch (error) {
    log.error('Invalid SM_UPDATE_URL:', error);
  }
}

const UPDATE_CHECK_DELAY_MS = 3000;

let mainWindow = null;
let updateState = {
  status: 'idle',
  version: null,
  percent: 0,
  transferred: 0,
  total: 0,
  bytesPerSecond: 0,
  message: null
};

function sendToRenderer(channel, data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data);
  }
}

function publishStatus(status, extra) {
  updateState = Object.assign({
    status: status,
    version: null,
    percent: 0,
    transferred: 0,
    total: 0,
    bytesPerSecond: 0,
    message: null
  }, extra || {});
  sendToRenderer('update-status', updateState);
}

function publishProgress(progress) {
  updateState = Object.assign({}, updateState, {
    status: updateState.status === 'downloaded' ? 'downloaded' : 'downloading',
    percent: Math.round(progress.percent || 0),
    transferred: progress.transferred || 0,
    total: progress.total || 0,
    bytesPerSecond: progress.bytesPerSecond || 0
  });
  sendToRenderer('update-progress', updateState);
}

/* ------------------------------------------------------------------ */
/* Create window                                                        */
/* ------------------------------------------------------------------ */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    autoHideMenuBar: true,
    backgroundColor: '#0d0e13',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      preload: path.join(__dirname, 'preload.cjs')
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
}

/* ------------------------------------------------------------------ */
/* Auto-updater events                                                  */
/* ------------------------------------------------------------------ */
autoUpdater.on('checking-for-update', () => {
  publishStatus('checking', { version: updateState.version });
});

autoUpdater.on('update-available', (info) => {
  publishStatus('available', {
    version: info.version,
    releaseNotes: info.releaseNotes || ''
  });
  log.info('Update available:', info.version);
});

autoUpdater.on('update-not-available', (info) => {
  publishStatus('latest', { version: info.version || app.getVersion() });
});

autoUpdater.on('download-progress', publishProgress);

autoUpdater.on('update-downloaded', (info) => {
  publishStatus('downloaded', { version: info.version });
  log.info('Update downloaded:', info.version);
});

autoUpdater.on('error', (error) => {
  const message = error && error.message ? error.message : String(error);
  publishStatus('error', {
    version: updateState.version,
    message: message
  });
  log.error('Update error:', error);
});

/* ------------------------------------------------------------------ */
/* IPC handlers — called from renderer                                 */
/* ------------------------------------------------------------------ */
ipcMain.handle('app-version', () => app.getVersion());

ipcMain.handle('get-update-state', () => ({
  installedVersion: app.getVersion(),
  state: updateState
}));

async function checkForUpdates() {
  try {
    const result = await autoUpdater.checkForUpdates();
    if (result === null && !app.isPackaged && process.env.SM_UPDATER_DEV !== '1') {
      publishStatus('dev', {
        message: 'Auto-update checks are available in the installed app.'
      });
    }
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    log.error('Check for updates failed:', error);
    publishStatus('error', { version: updateState.version, message });
  }
}

async function downloadUpdate() {
  try {
    await autoUpdater.downloadUpdate();
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    log.error('Download update failed:', error);
    publishStatus('error', { version: updateState.version, message });
  }
}

ipcMain.handle('check-for-updates', checkForUpdates);
ipcMain.handle('download-update', downloadUpdate);

function onWindowAllClosed() {
  if (process.platform !== 'darwin') app.quit();
}

ipcMain.handle('install-update', () => {
  if (updateState.status !== 'downloaded') {
    return false;
  }
  try {
    log.info('Installing update and restarting');
    app.removeListener('window-all-closed', onWindowAllClosed);
    autoUpdater.quitAndInstall(false, true);
    return true;
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    log.error('Install update failed:', error);
    publishStatus('error', { version: updateState.version, message });
    return false;
  }
});

/* ------------------------------------------------------------------ */
/* Boot                                                                 */
/* ------------------------------------------------------------------ */
app.whenReady().then(() => {
  createWindow();

  setTimeout(() => {
    checkForUpdates();
  }, UPDATE_CHECK_DELAY_MS);
});

app.on('window-all-closed', onWindowAllClosed);
