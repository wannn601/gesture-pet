const { app, BrowserWindow, ipcMain, globalShortcut, Menu, shell, session, dialog } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const crypto = require('node:crypto')
const { Store } = require('./store.cjs')
const { startApi, applyEvent, listPets, installPet, removePet } = require('./api.cjs')

const isDev = !app.isPackaged
const DEV_URL = 'http://127.0.0.1:5173'
const REPO_URL = 'https://github.com/wannn601/gesture-pet'

let petWin = null
let mainWin = null
let api = null
let store = null
let eventsFile = null
let petsDir = null
let clickThrough = false

const baseUrl = () => (isDev ? DEV_URL : `http://127.0.0.1:${api.port}`)

const webPreferences = () => ({
  preload: path.join(__dirname, 'preload.cjs'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: false,
})

function hardenWindow(win) {
  win.setMenuBarVisibility(false)
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

function createPetWindow() {
  petWin = new BrowserWindow({
    width: 420,
    height: 580,
    transparent: true,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    show: false,
    skipTaskbar: true,
    webPreferences: webPreferences(),
  })

  petWin.setAlwaysOnTop(true, 'screen-saver')
  hardenWindow(petWin)
  petWin.once('ready-to-show', () => petWin.show())
  petWin.loadURL(`${baseUrl()}/?window=pet`)
  petWin.on('close', () => console.log('[gesture-pet] pet window closing'))
  petWin.on('closed', () => {
    console.log('[gesture-pet] pet window closed')
    petWin = null
  })
}

function createMainWindow() {
  mainWin = new BrowserWindow({
    width: 1080,
    height: 720,
    minWidth: 940,
    minHeight: 620,
    frame: false,
    backgroundColor: '#f7f3ee',
    show: false,
    webPreferences: webPreferences(),
  })

  hardenWindow(mainWin)
  mainWin.once('ready-to-show', () => {
    mainWin.show()
    mainWin.focus()
  })
  mainWin.loadURL(`${baseUrl()}/?window=main`)
  mainWin.on('close', () => console.log('[gesture-pet] main window closing'))
  mainWin.on('closed', () => {
    console.log('[gesture-pet] main window closed')
    mainWin = null
  })
}

function toggleClickThrough(force) {
  if (!petWin) return
  clickThrough = typeof force === 'boolean' ? force : !clickThrough
  petWin.setIgnoreMouseEvents(clickThrough, { forward: true })
  petWin.webContents.send('window:click-through', clickThrough)
}

function petSummaries() {
  return listPets(petsDir)
}

async function bootstrap() {
  const userData = app.getPath('userData')
  store = new Store(userData)
  eventsFile = path.join(userData, 'events.jsonl')
  petsDir = path.join(userData, 'pets')
  fs.mkdirSync(petsDir, { recursive: true })

  const tokenFile = path.join(userData, 'api-token.txt')
  let token = ''
  try {
    token = fs.readFileSync(tokenFile, 'utf8').trim()
  } catch {
    /* first run */
  }
  if (!token) {
    token = crypto.randomBytes(24).toString('hex')
    fs.mkdirSync(userData, { recursive: true })
    fs.writeFileSync(tokenFile, token, 'utf8')
  }

  api = await startApi({
    store,
    petsDir,
    eventsFile,
    webDir: path.join(__dirname, '..', 'dist'),
    token,
    version: app.getVersion(),
  })

  console.log(`[gesture-pet] local api: http://127.0.0.1:${api.port}`)
  console.log(`[gesture-pet] api token: ${tokenFile}`)

  registerIpc()
  createPetWindow()
  createMainWindow()

  globalShortcut.register('Control+Alt+P', () => toggleClickThrough())
  globalShortcut.register('Control+Alt+Q', () => app.quit())
}

function registerIpc() {
  ipcMain.handle('settings:get', () => store.get())
  ipcMain.handle('settings:set', (_event, patch) => store.patch(patch))
  ipcMain.handle('pet:event', (_event, body) => ({ pet: applyEvent({ store, eventsFile, body }) }))

  ipcMain.handle('api:info', () => ({
    port: api?.port ?? null,
    tokenFile: path.join(app.getPath('userData'), 'api-token.txt'),
  }))

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    userData: app.getPath('userData'),
    petsDir,
    port: api?.port ?? null,
    repo: REPO_URL,
    platform: process.platform,
  }))

  ipcMain.handle('window:quit', () => app.quit())
  ipcMain.handle('window:click-through', (_event, value) => {
    toggleClickThrough(Boolean(value))
    return clickThrough
  })

  ipcMain.handle('window:minimize', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize()
  })
  ipcMain.handle('window:toggle-maximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return false
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
    return win.isMaximized()
  })
  ipcMain.handle('window:close', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close()
  })
  ipcMain.handle('window:open-main', () => {
    if (!mainWin) createMainWindow()
    else {
      mainWin.show()
      mainWin.focus()
    }
  })
  ipcMain.handle('window:open-pet', () => {
    if (!petWin) createPetWindow()
    else petWin.show()
    mainWin?.hide()
  })

  ipcMain.handle('pets:list', () => ({ pets: petSummaries() }))

  ipcMain.handle('pets:install', async () => {
    const owner = BrowserWindow.getFocusedWindow() ?? mainWin ?? undefined
    const result = await dialog.showOpenDialog(owner, {
      title: '选择宠物包文件夹（包含 manifest.json）',
      properties: ['openDirectory'],
    })
    if (result.canceled || !result.filePaths[0]) return { canceled: true }
    const installed = installPet(petsDir, result.filePaths[0])
    return { canceled: false, installed, pets: petSummaries() }
  })

  ipcMain.handle('pets:remove', (_event, id) => {
    removePet(petsDir, String(id))
    return { pets: petSummaries() }
  })

  ipcMain.handle('shell:open-path', (_event, target) => {
    if (typeof target !== 'string' || !target) return ''
    return shell.openPath(target)
  })
  ipcMain.handle('shell:open-external', (_event, url) => {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return
    return shell.openExternal(url)
  })
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWin) {
      mainWin.show()
      mainWin.focus()
    } else if (petWin) {
      petWin.show()
      petWin.focus()
    }
  })

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)

    // Electron denies media by default on some platforms; the pet only needs the camera.
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
      callback(permission === 'media')
    })
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'media')

    bootstrap().catch((err) => {
      console.error('[gesture-pet] failed to start:', err)
      app.quit()
    })
  })

  app.on('window-all-closed', () => {
    console.log('[gesture-pet] all windows closed, quitting')
    app.quit()
  })

  app.on('before-quit', () => {
    console.log('[gesture-pet] before-quit')
  })

  app.on('will-quit', () => {
    globalShortcut.unregisterAll()
    api?.close?.()
  })
}
