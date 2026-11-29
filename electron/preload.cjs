const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('petApi', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  getApiInfo: () => ipcRenderer.invoke('api:info'),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  quit: () => ipcRenderer.invoke('window:quit'),
  setClickThrough: (value) => ipcRenderer.invoke('window:click-through', value),
  onClickThroughChange: (listener) => {
    const handler = (_event, value) => listener(value)
    ipcRenderer.on('window:click-through', handler)
    return () => ipcRenderer.removeListener('window:click-through', handler)
  },
  sendEvent: (event) => ipcRenderer.invoke('pet:event', event),

  listPets: () => ipcRenderer.invoke('pets:list'),
  installPet: () => ipcRenderer.invoke('pets:install'),
  removePet: (id) => ipcRenderer.invoke('pets:remove', id),
  activatePet: (id) => ipcRenderer.invoke('pets:activate', id),
  onSettingsChange: (listener) => {
    const handler = (_event, settings) => listener(settings)
    ipcRenderer.on('settings:changed', handler)
    return () => ipcRenderer.removeListener('settings:changed', handler)
  },

  minimize: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
  close: () => ipcRenderer.invoke('window:close'),
  openMain: () => ipcRenderer.invoke('window:open-main'),
  openPet: () => ipcRenderer.invoke('window:open-pet'),

  openPath: (target) => ipcRenderer.invoke('shell:open-path', target),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),

  setPetSize: (scale) => ipcRenderer.invoke('window:set-pet-size', scale),
  pickImages: (count) => ipcRenderer.invoke('dialog:read-images', count),
  listVoicePacks: () => ipcRenderer.invoke('voice:list'),
  importVoicePack: () => ipcRenderer.invoke('voice:import'),
  startCalibration: () => ipcRenderer.invoke('calibration:start'),
  onCalibrationStart: (listener) => {
    const handler = () => listener()
    ipcRenderer.on('calibration:start', handler)
    return () => ipcRenderer.removeListener('calibration:start', handler)
  },
})
