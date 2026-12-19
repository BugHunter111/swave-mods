const { app, BrowserWindow, ipcMain, net } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const log = require('electron-log');

/* ------------------------------------------------------------------ */
/* Hot-update: descarca fisierele JS/CSS de pe server la fiecare start */
/* ------------------------------------------------------------------ */
const HOT_UPDATE_URL = 'https://bughunter111.github.io/swave-mods';
const HOT_FILES = ['app.js', 'data.js', 'styles.css', 'catalog_ng.js', 'i18n.js', 'mods.js'];
const appDir = path.dirname(app.getPath ? __dirname : __dirname);

function downloadFile(url, dest) {
  return new Promise(function(resolve, reject) {
    const request = net.request(url);
    const chunks = [];
    request.on('response', function(response) {
      if (response.statusCode !== 200) { reject(new Error('HTTP ' + response.statusCode)); return; }
      response.on('data', function(chunk) { chunks.push(chunk); });
      response.on('end', function() {
        try {
          fs.writeFileSync(dest, Buffer.concat(chunks));
          resolve();
        } catch(e) { reject(e); }
      });
      response.on('error', reject);
    });
    request.on('error', reject);
    request.end();
  });
}

async function runHotUpdate() {
  log.info('Hot-update: checking', HOT_UPDATE_URL);
  for (const file of HOT_FILES) {
    try {
      const url = HOT_UPDATE_URL + '/' + file;
      const dest = path.join(__dirname, file);
      await downloadFile(url, dest);
      log.info('Hot-update: updated', file);
    } catch(e) {
      log.warn('Hot-update: skipped', file, e.message);
    }
  }
  log.info('Hot-update: done');
}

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
    frame: false,
    titleBarStyle: 'hidden',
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

ipcMain.handle('win-minimize', () => { if (mainWindow) mainWindow.minimize(); });
ipcMain.handle('win-close', () => { if (mainWindow) mainWindow.close(); });

/* ------------------------------------------------------------------ */
/* Apply optimizations to GTA V settings.xml                          */
/* ------------------------------------------------------------------ */
ipcMain.handle('apply-optimizations', async (_event, payload) => {
  const { optApplied, gtaDir } = payload;
  const os = require('os');
  const settingsPath = require('path').join(os.homedir(), 'Documents', 'Rockstar Games', 'GTA V', 'settings.xml');

  try {
    if (!require('fs').existsSync(settingsPath)) {
      return { ok: false, error: 'settings.xml not found at ' + settingsPath };
    }

    let xml = require('fs').readFileSync(settingsPath, 'utf8');

    // Backup
    require('fs').writeFileSync(settingsPath + '.swave-backup', xml, 'utf8');

    function setVal(tag, value) {
      const re = new RegExp('(<' + tag + '\\s+value=")[^"]*(")', 'i');
      if (re.test(xml)) {
        xml = xml.replace(re, '$1' + value + '$2');
      }
    }

    // preset - Graphics settings
    const preset = optApplied.preset || 0;
    if (preset === 1) { // Low
      setVal('TextureQuality', '0'); setVal('ShaderQuality', '0');
      setVal('ShadowQuality', '0'); setVal('ReflectionQuality', '0');
      setVal('GrassQuality', '0'); setVal('ParticleQuality', '0');
      setVal('PostFX', '0'); setVal('MSAA', '0'); setVal('SSAO', '0');
    } else if (preset === 2) { // Medium
      setVal('TextureQuality', '1'); setVal('ShaderQuality', '1');
      setVal('ShadowQuality', '1'); setVal('ReflectionQuality', '1');
      setVal('GrassQuality', '1'); setVal('ParticleQuality', '1');
      setVal('PostFX', '1'); setVal('MSAA', '0'); setVal('SSAO', '1');
    } else if (preset === 3) { // High
      setVal('TextureQuality', '2'); setVal('ShaderQuality', '2');
      setVal('ShadowQuality', '2'); setVal('ReflectionQuality', '2');
      setVal('GrassQuality', '2'); setVal('ParticleQuality', '2');
      setVal('PostFX', '2'); setVal('MSAA', '4'); setVal('SSAO', '2');
    }

    // distance - Render distance (LodScale)
    const distOpts = { 0: 0.3, 1: 0.5, 2: 0.7, 3: 1.0, 4: 1.1, 5: 1.2, 6: 1.3 };
    const distVal = distOpts[optApplied.distance || 3] || 1.0;
    setVal('LodScale', distVal.toFixed(6));
    setVal('MaxLodScale', (distVal * 0.3).toFixed(6));

    // shadows - Shadows On/Off
    const shadows = optApplied.shadows || 0;
    if (shadows === 1) { // Off
      setVal('ShadowQuality', '0');
      setVal('Shadow_SoftShadows', '0');
      setVal('UltraShadows_Enabled', 'false');
    }

    // particles - Particles On/Off
    const particles = optApplied.particles || 0;
    if (particles === 1) { // Off
      setVal('ParticleQuality', '0');
      setVal('Shadow_ParticleShadows', 'false');
    }

    // grass - Grass On/Off
    const grass = optApplied.grass || 0;
    if (grass === 1) { // Off
      setVal('GrassQuality', '0');
    }

    // fog - Fog On/Off
    const fog = optApplied.fog || 0;
    if (fog === 1) { // Off
      setVal('Lighting_FogVolumes', 'false');
    } else {
      setVal('Lighting_FogVolumes', 'true');
    }

    // ao - Ambient Occlusion
    const ao = optApplied.aoShadows || 0;
    if (ao === 0) { setVal('SSAO', '0'); }
    else if (ao === 1) { setVal('SSAO', '1'); }
    else if (ao === 2) { setVal('SSAO', '2'); }
    else if (ao === 3) { setVal('SSAO', '3'); }
    else if (ao === 4) { setVal('SSAO', '4'); }

    // lights - Street lights brightness (PostFX)
    const lights = optApplied.lights || 0;
    if (lights === 3) { // Off
      setVal('PostFX', '0');
    }

    require('fs').writeFileSync(settingsPath, xml, 'utf8');
    log.info('Optimizations applied to', settingsPath);
    return { ok: true };
  } catch (e) {
    log.error('apply-optimizations error:', e.message);
    return { ok: false, error: e.message };
  }
});

ipcMain.handle('hot-reload', async () => {
  log.info('Hot-reload triggered by user');
  await runHotUpdate().catch(e => log.warn('Hot-reload failed:', e.message));
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.reloadIgnoringCache();
  }
});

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
app.whenReady().then(async () => {
  /* Descarca fisierele noi de pe server, apoi deschide fereastra */
  await runHotUpdate().catch(function(e) { log.warn('Hot-update failed:', e.message); });

  createWindow();

  setTimeout(() => {
    checkForUpdates();
  }, UPDATE_CHECK_DELAY_MS);
});

app.on('window-all-closed', onWindowAllClosed);
