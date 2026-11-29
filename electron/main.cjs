const { app, BrowserWindow, ipcMain, globalShortcut, Menu, shell, session, dialog, Tray, nativeImage, screen } = require('electron')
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
let voiceDir = null
let clickThrough = false
let tray = null
let isQuitting = false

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

const PET_BASE_WIDTH = 420
const PET_BASE_HEIGHT = 580
const clampSize = (value) => Math.min(1.4, Math.max(0.7, Number(value) || 1))

function createPetWindow() {
  const scale = clampSize(store?.get()?.desktop?.size ?? 1)
  const width = Math.round(PET_BASE_WIDTH * scale)
  const height = Math.round(PET_BASE_HEIGHT * scale)
  const area = screen.getPrimaryDisplay().workArea
  petWin = new BrowserWindow({
    x: area.x + area.width - width - 28,
    y: area.y + area.height - height - 28,
    width,
    height,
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
  petTopmost(!(mainWin && !mainWin.isDestroyed() && mainWin.isVisible()))

  petWin.on('close', (event) => {
    if (isQuitting) return
    event.preventDefault()
    petWin.hide()
    console.log('[gesture-pet] pet window hidden (close to tray)')
  })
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
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: webPreferences(),
  })

  hardenWindow(mainWin)
  mainWin.once('ready-to-show', () => {
    mainWin.show()
    mainWin.focus()
  })
  // The pet floats above everything; while the manager is in front, put the
  // pet behind it so it cannot swallow clicks on the settings.
  mainWin.on('show', () => petTopmost(false))
  mainWin.on('focus', () => petTopmost(false))
  mainWin.on('hide', () => petTopmost(true))
  mainWin.loadURL(`${baseUrl()}/?window=main`)
  mainWin.on('close', (event) => {
    if (isQuitting) return
    event.preventDefault()
    mainWin.hide()
    console.log('[gesture-pet] main window hidden (close to tray)')
  })
  mainWin.on('closed', () => {
    console.log('[gesture-pet] main window closed')
    mainWin = null
  })
}

function petTopmost(on) {
  if (!petWin || petWin.isDestroyed()) return
  petWin.setAlwaysOnTop(on, 'screen-saver')
}

function broadcastSettings(settings) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('settings:changed', settings)
  }
}

function toggleClickThrough(force) {
  if (!petWin) return
  clickThrough = typeof force === 'boolean' ? force : !clickThrough
  petWin.setIgnoreMouseEvents(clickThrough, { forward: true })
  petWin.webContents.send('window:click-through', clickThrough)
  updateTrayMenu()
}

function showPetWindow() {
  if (!petWin) {
    createPetWindow()
    return
  }
  petWin.show()
  petWin.focus()
}

function showMainWindow() {
  if (!mainWin) {
    createMainWindow()
    return
  }
  mainWin.show()
  mainWin.focus()
}

function setAutoLaunch(enabled) {
  const options = { openAtLogin: enabled }
  if (!app.isPackaged) {
    // In dev, register electron.exe plus the app directory instead of the exe alone.
    options.path = process.execPath
    options.args = [app.getAppPath()]
  }
  app.setLoginItemSettings(options)
}

function updateTrayMenu() {
  if (!tray) return
  const autoLaunch = app.getLoginItemSettings().openAtLogin
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: '显示桌宠', click: () => showPetWindow() },
      { label: '管理界面', click: () => showMainWindow() },
      { type: 'separator' },
      {
        label: '点击穿透',
        type: 'checkbox',
        checked: clickThrough,
        click: () => toggleClickThrough(),
      },
      {
        label: '开机自启',
        type: 'checkbox',
        checked: autoLaunch,
        click: (item) => {
          setAutoLaunch(item.checked)
          updateTrayMenu()
        },
      },
      { type: 'separator' },
      {
        label: '退出',
        click: () => {
          isQuitting = true
          app.quit()
        },
      },
    ]),
  )
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, '..', 'build', 'tray.png'))
  tray = new Tray(icon)
  tray.setToolTip(`Gesture Pet ${app.getVersion()}`)
  tray.on('click', () => showPetWindow())
  updateTrayMenu()
}

function petSummaries() {
  return listPets(petsDir)
}

function voicePacks() {
  if (!voiceDir || !fs.existsSync(voiceDir)) return []
  return fs
    .readdirSync(voiceDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      try {
        const manifest = JSON.parse(fs.readFileSync(path.join(voiceDir, entry.name, 'manifest.json'), 'utf8'))
        const sounds = {}
        for (const [key, file] of Object.entries(manifest.sounds ?? {})) {
          if (typeof file === 'string') {
            sounds[key] = `http://127.0.0.1:${api.port}/voicepacks/${entry.name}/${encodeURIComponent(file)}`
          }
        }
        return [{ id: manifest.id ?? entry.name, name: manifest.name ?? entry.name, builtin: false, sounds }]
      } catch {
        return []
      }
    })
}

async function bootstrap() {
  const userData = app.getPath('userData')
  store = new Store(userData)
  eventsFile = path.join(userData, 'events.jsonl')
  petsDir = path.join(userData, 'pets')
  voiceDir = path.join(userData, 'voicepacks')
  fs.mkdirSync(petsDir, { recursive: true })
  fs.mkdirSync(voiceDir, { recursive: true })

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
    voiceDir,
    token,
    version: app.getVersion(),
  })

  console.log(`[gesture-pet] local api: http://127.0.0.1:${api.port}`)
  console.log(`[gesture-pet] api token: ${tokenFile}`)

  registerIpc()
  createPetWindow()
  createMainWindow()
  createTray()

  globalShortcut.register('Control+Alt+P', () => toggleClickThrough())
  globalShortcut.register('Control+Alt+Q', () => {
    isQuitting = true
    app.quit()
  })
}

function registerIpc() {
  ipcMain.handle('settings:get', () => store.get())
  ipcMain.handle('settings:set', (_event, patch) => {
    const next = store.patch(patch)
    broadcastSettings(next)
    return next
  })
  ipcMain.handle('pets:activate', (_event, id) => {
    const next = store.patch({ activePet: String(id) })
    broadcastSettings(next)
    return next
  })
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

  ipcMain.handle('window:quit', () => {
    isQuitting = true
    app.quit()
  })

  ipcMain.handle('window:set-pet-size', (_event, value) => {
    const scale = clampSize(value)
    if (petWin && !petWin.isDestroyed()) {
      const bounds = petWin.getBounds()
      const width = Math.round(PET_BASE_WIDTH * scale)
      const height = Math.round(PET_BASE_HEIGHT * scale)
      const right = bounds.x + bounds.width
      const bottom = bounds.y + bounds.height
      petWin.setBounds({ x: Math.round(right - width), y: Math.round(bottom - height), width, height })
    }
    const next = store.patch({ desktop: { size: scale } })
    broadcastSettings(next)
    return next
  })

  ipcMain.handle('dialog:read-images', async (_event, count) => {
    const owner = BrowserWindow.getFocusedWindow() ?? mainWin ?? undefined
    const result = await dialog.showOpenDialog(owner, {
      title: `选择 ${Number(count) || 1} 张图片`,
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
    })
    if (result.canceled) return { canceled: true }
    const images = result.filePaths.slice(0, Number(count) || 1).map((file) => {
      const ext = path.extname(file).toLowerCase()
      const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg'
      return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`
    })
    return { canceled: false, images }
  })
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
    else {
      petWin.show()
      petWin.focus()
    }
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

  ipcMain.handle('voice:list', () => ({ packs: voicePacks() }))

  ipcMain.handle('calibration:start', () => {
    if (!petWin) createPetWindow()
    if (petWin) {
      petWin.show()
      petWin.focus()
      petWin.webContents.send('calibration:start')
    }
  })
  ipcMain.handle('voice:import', async () => {
    const owner = BrowserWindow.getFocusedWindow() ?? mainWin ?? undefined
    const result = await dialog.showOpenDialog(owner, {
      title: '选择语音包文件夹（包含 manifest.json）',
      properties: ['openDirectory'],
    })
    if (result.canceled || !result.filePaths[0]) return { canceled: true }
    const source = result.filePaths[0]
    try {
      const manifest = JSON.parse(fs.readFileSync(path.join(source, 'manifest.json'), 'utf8'))
      if (manifest.spec !== 'voicepack/1') {
        return { canceled: false, error: 'manifest.spec 必须是 voicepack/1' }
      }
      if (!manifest.sounds || typeof manifest.sounds !== 'object') {
        return { canceled: false, error: 'manifest 缺少 sounds' }
      }
      const id = String(manifest.id ?? path.basename(source)).replace(/[^a-zA-Z0-9._-]/g, '-')
      const target = path.join(voiceDir, id)
      fs.rmSync(target, { recursive: true, force: true })
      fs.cpSync(source, target, { recursive: true })
      return { canceled: false, packs: voicePacks() }
    } catch (err) {
      return { canceled: false, error: err.message }
    }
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
    if (!isQuitting) return
    console.log('[gesture-pet] all windows closed while quitting')
    app.quit()
  })

  app.on('before-quit', () => {
    isQuitting = true
    console.log('[gesture-pet] before-quit')
  })

  app.on('will-quit', () => {
    globalShortcut.unregisterAll()
    api?.close?.()
  })
}
