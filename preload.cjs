const { contextBridge, ipcRenderer } = require('electron');

/*
 * Listeners are wrapped so the renderer can unsubscribe when the Settings
 * view is re-rendered. This avoids leaking callbacks and touching detached
 * DOM nodes when the language changes or the user navigates away.
 */
function subscribe(channel, callback) {
  if (typeof callback !== 'function') return function () {};
  const wrapped = (_event, data) => {
    try {
      callback(data);
    } catch (error) {
      console.error('Updater listener failed:', error);
    }
  };
  ipcRenderer.on(channel, wrapped);
  return function () {
    ipcRenderer.removeListener(channel, wrapped);
  };
}

contextBridge.exposeInMainWorld('updater', {
  getVersion: () => ipcRenderer.invoke('app-version'),
  getState: () => ipcRenderer.invoke('get-update-state'),
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  downloadUpdate: () => ipcRenderer.invoke('download-update'),
  installUpdate: () => ipcRenderer.invoke('install-update'),
  onStatus: (cb) => subscribe('update-status', cb),
  onProgress: (cb) => subscribe('update-progress', cb)
});

contextBridge.exposeInMainWorld('hotReload', () => ipcRenderer.invoke('hot-reload'));

contextBridge.exposeInMainWorld('windowControls', {
  minimize: () => ipcRenderer.invoke('win-minimize'),
  close: () => ipcRenderer.invoke('win-close')
});

contextBridge.exposeInMainWorld('swaveOpt', {
  apply: (payload) => ipcRenderer.invoke('apply-optimizations', payload)
});
