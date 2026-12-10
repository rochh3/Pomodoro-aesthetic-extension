const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  load: () => ipcRenderer.invoke('data:load'),
  save: (data) => ipcRenderer.send('data:save', data),
  minimize: () => ipcRenderer.send('win:minimize'),
  close: () => ipcRenderer.send('win:close'),
  setPin: (v) => ipcRenderer.invoke('win:pin', v),
  getPrefs: () => ipcRenderer.invoke('prefs:get'),
  setAutostart: (v) => ipcRenderer.invoke('autostart:set', v),
});
