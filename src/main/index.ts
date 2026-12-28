import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  type OpenDialogOptions,
  ipcMain,
  net,
  protocol,
  screen,
  shell
} from 'electron'
import { autoUpdater } from 'electron-updater'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { basename, extname, join, resolve, sep } from 'path'
import { pathToFileURL } from 'url'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

type SizePreset = 'small' | 'medium' | 'large'

type UpdateStatus =
  | { status: 'checking' }
  | { status: 'available'; version: string }
  | { status: 'up-to-date' }
  | { status: 'downloading'; percent: number }
  | { status: 'ready'; version: string }
  | { status: 'error'; message: string }
  | { status: 'dev-mode' }

interface BootSettings {
  opacity: number
  width: number
  height: number
  updateMirrorUrl: string
}

const MIN_WIDTH = 420
const MIN_HEIGHT = 280

const WINDOW_SIZES: Record<SizePreset, { width: number; height: number }> = {
  small: { width: 520, height: 360 },
  medium: { width: 950, height: 620 },
  large: { width: 1380, height: 860 }
}

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp'])

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'tactical-map',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
])

let mainWindow: BrowserWindow | null = null
let isInteractive = true
let focusRestore: ReturnType<typeof setTimeout> | null = null
let lastUpdateStatus: UpdateStatus | null = null

function clampOpacity(value: unknown): number {
  const numeric = typeof value === 'number' ? value : Number.NaN
  if (!Number.isFinite(numeric)) return 0.85
  return Math.min(1, Math.max(0.25, numeric))
}

function isSizePreset(value: unknown): value is SizePreset {
  return value === 'small' || value === 'medium' || value === 'large'
}

function profilesPath(): string {
  return join(app.getPath('userData'), 'profiles.json')
}

function mapsDir(): string {
  return join(app.getPath('userData'), 'maps')
}

function readBootSettings(): BootSettings {
  const defaults: BootSettings = {
    opacity: 0.85,
    width: WINDOW_SIZES.medium.width,
    height: WINDOW_SIZES.medium.height,
    updateMirrorUrl: ''
  }
  try {
    const file = profilesPath()
    if (!existsSync(file)) return defaults
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf-8'))
    if (typeof parsed !== 'object' || parsed === null) return defaults
    const record = parsed as Record<string, unknown>
    const presetSize = isSizePreset(record.sizePreset)
      ? WINDOW_SIZES[record.sizePreset]
      : WINDOW_SIZES.medium
    return {
      opacity: clampOpacity(record.opacity),
      width: positiveNumber(record.windowWidth, presetSize.width),
      height: positiveNumber(record.windowHeight, presetSize.height),
      updateMirrorUrl: typeof record.updateMirrorUrl === 'string' ? record.updateMirrorUrl : ''
    }
  } catch {
    return defaults
  }
}

function positiveNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback
}

function bundledMapsDir(): string {
  const candidates = app.isPackaged
    ? [join(process.resourcesPath, 'maps')]
    : [join(app.getAppPath(), 'maps'), join(process.cwd(), 'maps')]
  return candidates.find((dir) => existsSync(dir)) ?? candidates[0]
}

function resolveInside(root: string, name: string): string | null {
  const base = resolve(root)
  const full = resolve(base, name)
  if (!full.startsWith(base + sep)) return null
  if (!existsSync(full)) return null
  return full
}

function resolveMapFile(requestUrl: string): string | null {
  let url: URL
  try {
    url = new URL(requestUrl)
  } catch {
    return null
  }
  const name = basename(decodeURIComponent(url.pathname))
  if (!name || name === '.' || name === '..') return null
  const root = url.hostname === 'bundled' ? bundledMapsDir() : mapsDir()
  return resolveInside(root, name)
}

function clampWindowSize(width: number, height: number): { width: number; height: number } {
  const win = mainWindow
  let maxW = 3840
  let maxH = 2160
  if (win && !win.isDestroyed()) {
    const area = screen.getDisplayMatching(win.getBounds()).workAreaSize
    maxW = area.width
    maxH = area.height
  }
  return {
    width: Math.round(Math.min(maxW, Math.max(MIN_WIDTH, width))),
    height: Math.round(Math.min(maxH, Math.max(MIN_HEIGHT, height)))
  }
}

function applyContentSize(width: number, height: number): { width: number; height: number } {
  const size = clampWindowSize(width, height)
  const win = mainWindow
  if (!win || win.isDestroyed()) return size
  win.setResizable(true)
  win.setContentSize(size.width, size.height)
  return size
}

function emitUpdate(payload: UpdateStatus): void {
  lastUpdateStatus = payload
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('update-status', payload)
  }
}

function configureFeed(mirrorUrl?: string): void {
  const url = mirrorUrl?.trim() ?? ''
  if (url.length > 0) {
    autoUpdater.setFeedURL({ provider: 'generic', url })
    return
  }
  // Drop a previous generic mirror so the packaged GitHub feed is used again.
  ;(autoUpdater as unknown as { clientPromise: Promise<unknown> | null }).clientPromise = null
}

function hideOverlay(win: BrowserWindow): void {
  if (focusRestore) {
    clearTimeout(focusRestore)
    focusRestore = null
  }
  if (process.platform === 'win32') {
    // Drop foreground back to the game, then restore focusability while hidden.
    win.setFocusable(false)
    win.blur()
    win.hide()
    focusRestore = setTimeout(() => {
      focusRestore = null
      if (!win.isDestroyed() && !win.isVisible()) win.setFocusable(true)
    }, 120)
    return
  }
  win.hide()
}

function showOverlay(win: BrowserWindow): void {
  if (focusRestore) {
    clearTimeout(focusRestore)
    focusRestore = null
  }
  win.setFocusable(true)
  win.setAlwaysOnTop(true, 'screen-saver')
  win.show()
  if (isInteractive) {
    win.setIgnoreMouseEvents(false)
    win.focus()
    return
  }
  win.setIgnoreMouseEvents(true, { forward: true })
  win.blur()
}

function setInteractiveMode(interactive: boolean): void {
  isInteractive = interactive
  const win = mainWindow
  if (!win || win.isDestroyed()) return
  if (interactive) {
    win.setIgnoreMouseEvents(false)
    if (win.isVisible()) win.focus()
  } else if (win.isVisible()) {
    win.setIgnoreMouseEvents(true, { forward: true })
  }
  win.webContents.send('interactive-mode-changed', interactive)
}

function registerUpdater(): void {
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => {
    emitUpdate({ status: 'checking' })
  })
  autoUpdater.on('update-available', (info) => {
    emitUpdate({ status: 'available', version: info.version })
  })
  autoUpdater.on('update-not-available', () => {
    emitUpdate({ status: 'up-to-date' })
  })
  autoUpdater.on('download-progress', (progress) => {
    emitUpdate({ status: 'downloading', percent: Math.round(progress.percent) })
  })
  autoUpdater.on('update-downloaded', (info) => {
    emitUpdate({ status: 'ready', version: info.version })
  })
  autoUpdater.on('error', (err) => {
    emitUpdate({ status: 'error', message: err.message })
  })
}

function registerIpc(): void {
  ipcMain.handle('set-window-size', (_event, preset: unknown) => {
    if (!isSizePreset(preset)) return null
    const size = WINDOW_SIZES[preset]
    return applyContentSize(size.width, size.height)
  })

  ipcMain.handle('resize-window', (_event, width: unknown, height: unknown) => {
    if (typeof width !== 'number' || typeof height !== 'number') return null
    return applyContentSize(width, height)
  })

  ipcMain.handle('set-opacity', (_event, value: unknown) => {
    const win = mainWindow
    if (!win || win.isDestroyed()) return
    win.setOpacity(clampOpacity(value))
  })

  ipcMain.handle('load-data', () => {
    try {
      const file = profilesPath()
      if (!existsSync(file)) return null
      return readFileSync(file, 'utf-8')
    } catch (error) {
      console.error('Failed to load profiles', error)
      return null
    }
  })

  ipcMain.handle('save-data', (_event, jsonString: unknown) => {
    if (typeof jsonString !== 'string') return
    writeFileSync(profilesPath(), jsonString, 'utf-8')
  })

  ipcMain.handle('import-map-image', async () => {
    const win = mainWindow
    const options: OpenDialogOptions = {
      title: 'Import map image',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
    }
    const result =
      win && !win.isDestroyed()
        ? await dialog.showOpenDialog(win, options)
        : await dialog.showOpenDialog(options)
    if (result.canceled || !result.filePaths[0]) return null
    const source = result.filePaths[0]
    const ext = extname(source).toLowerCase()
    if (!IMAGE_EXTENSIONS.has(ext)) return null
    const storedName = `${crypto.randomUUID()}${ext === '.jpeg' ? '.jpg' : ext}`
    const directory = mapsDir()
    mkdirSync(directory, { recursive: true })
    copyFileSync(source, join(directory, storedName))
    return {
      url: `tactical-map://map/${encodeURIComponent(storedName)}`,
      fileName: basename(source)
    }
  })

  ipcMain.handle('get-app-version', () => app.getVersion())

  ipcMain.handle('check-for-updates', async (_event, mirrorUrl?: unknown) => {
    const mirror = typeof mirrorUrl === 'string' ? mirrorUrl : undefined
    configureFeed(mirror)
    if (!app.isPackaged) {
      emitUpdate({ status: 'dev-mode' })
      return
    }
    try {
      await autoUpdater.checkForUpdates()
    } catch {
      // The error event already forwards a status payload.
    }
  })

  ipcMain.handle('install-update', () => {
    autoUpdater.quitAndInstall(false, true)
  })

  ipcMain.handle('quit-app', () => {
    app.quit()
  })

  ipcMain.handle('hide-window', () => {
    if (mainWindow && !mainWindow.isDestroyed()) hideOverlay(mainWindow)
  })

  ipcMain.handle('set-interactive-mode', (_event, interactive: unknown) => {
    if (typeof interactive !== 'boolean') return
    setInteractiveMode(interactive)
  })

  ipcMain.handle('set-ignore-mouse-events', (_event, ignore: unknown, forward?: unknown) => {
    const win = mainWindow
    if (!win || win.isDestroyed() || typeof ignore !== 'boolean') return
    // The pill may only punch a hole while click-through mode is already on.
    if (isInteractive) {
      win.setIgnoreMouseEvents(false)
      return
    }
    if (ignore) {
      win.setIgnoreMouseEvents(true, { forward: forward !== false })
      return
    }
    win.setIgnoreMouseEvents(false)
  })
}

function registerShortcuts(): void {
  const hideRegistered = globalShortcut.register('F8', () => {
    const win = mainWindow
    if (!win || win.isDestroyed()) return
    if (win.isVisible()) hideOverlay(win)
    else showOverlay(win)
  })
  const modeRegistered = globalShortcut.register('F9', () => {
    setInteractiveMode(!isInteractive)
  })
  if (!hideRegistered || !modeRegistered) {
    console.error('MapZ shortcut registration failed', { hideRegistered, modeRegistered })
  }
}

function createWindow(): void {
  const boot = readBootSettings()
  const win = new BrowserWindow({
    width: boot.width,
    height: boot.height,
    show: false,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    hasShadow: false,
    thickFrame: false,
    backgroundColor: '#00000000',
    autoHideMenuBar: true,
    title: 'MapZ',
    useContentSize: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow = win
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setOpacity(boot.opacity)
  win.center()

  win.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  win.webContents.on('did-finish-load', () => {
    if (lastUpdateStatus) win.webContents.send('update-status', lastUpdateStatus)
    win.webContents.send('interactive-mode-changed', isInteractive)
  })

  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  win.once('ready-to-show', () => {
    showOverlay(win)
  })
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.primalnomad.mapz')

  protocol.handle('tactical-map', (request) => {
    const filePath = resolveMapFile(request.url)
    if (!filePath) return new Response('Not found', { status: 404 })
    return net.fetch(pathToFileURL(filePath).href)
  })

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerUpdater()
  registerIpc()
  createWindow()
  registerShortcuts()

  if (app.isPackaged) {
    const boot = readBootSettings()
    configureFeed(boot.updateMirrorUrl)
    autoUpdater.checkForUpdatesAndNotify().catch(() => {
      // Surfaced through the updater error event.
    })
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})
