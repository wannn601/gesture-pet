const { app, BrowserWindow, ipcMain, globalShortcut, Menu, shell, session } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const crypto = require('node:crypto')
const { Store } = require('./store.cjs')
const { startApi, applyEvent } = require('./api.cjs')

const isDev = !app.isPackaged
const DEV_URL = 'http://127.0.0.1:5173'

let win = null
let api = null
let store = null
let eventsFile = null
let clickThrough = false

function createWindow() {
  win = new BrowserWindow({
    width: 460,
    height: 700,
    transparent: true,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  win.setAlwaysOnTop(true, 'screen-saver')
  win.setMenuBarVisibility(false)

  win.once('ready-to-show', () => win.show())

  // Devtools link handling: never navigate the pet window itself.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (isDev) {
    win.loadURL(DEV_URL)
  } else {
    // Serve the bundled UI from the local server so camera access has a
    // trustworthy origin (http://127.0.0.1) instead of file://.
    win.loadURL(`http://127.0.0.1:${api.port}/`)
  }

  win.on('closed', () => {
    win = null
  })
}

async function bootstrap() {
  const userData = app.getPath('userData')
  store = new Store(userData)
  eventsFile = path.join(userData, 'events.jsonl')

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
    petsDir: path.join(userData, 'pets'),
    eventsFile,
    webDir: path.join(__dirname, '..', 'dist'),
    token,
    version: app.getVersion(),
  })

  console.log(`[gesture-pet] local api: http://127.0.0.1:${api.port}`)
  console.log(`[gesture-pet] api token: ${tokenFile}`)

  registerIpc()
  createWindow()

  globalShortcut.register('Control+Alt+P', () => toggleClickThrough())
  globalShortcut.register('Control+Alt+Q', () => app.quit())
}

function toggleClickThrough(force) {
  if (!win) return
  clickThrough = typeof force === 'boolean' ? force : !clickThrough
  win.setIgnoreMouseEvents(clickThrough, { forward: true })
  win.webContents.send('window:click-through', clickThrough)
}

function registerIpc() {
  ipcMain.handle('settings:get', () => store.get())
  ipcMain.handle('settings:set', (_event, patch) => store.patch(patch))
  ipcMain.handle('pet:event', (_event, body) => ({ pet: applyEvent({ store, eventsFile, body }) }))
  ipcMain.handle('api:info', () => ({ port: api?.port ?? null, tokenFile: path.join(app.getPath('userData'), 'api-token.txt') }))
  ipcMain.handle('window:quit', () => app.quit())
  ipcMain.handle('window:click-through', (_event, value) => {
    toggleClickThrough(Boolean(value))
    return clickThrough
  })
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (win) {
      win.show()
      win.focus()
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
    app.quit()
  })

  app.on('will-quit', () => {
    globalShortcut.unregisterAll()
    api?.close?.()
  })
}
