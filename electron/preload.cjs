const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('petApi', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  getApiInfo: () => ipcRenderer.invoke('api:info'),
  sendEvent: (event) => ipcRenderer.invoke('pet:event', event),
  quit: () => ipcRenderer.invoke('window:quit'),
  setClickThrough: (value) => ipcRenderer.invoke('window:click-through', value),
  onClickThroughChange: (listener) => {
    const handler = (_event, value) => listener(value)
    ipcRenderer.on('window:click-through', handler)
    return () => ipcRenderer.removeListener('window:click-through', handler)
  },
})
