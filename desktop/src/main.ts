import { app, type BrowserWindow, dialog, globalShortcut, Menu, powerMonitor, screen, shell } from 'electron'
import { isIPv4 } from 'node:net'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { DesktopInfo, DesktopSettings, RoomStatus } from '../../src/desktop-contract'
import { usesKeyMonitor } from './accelerators'
import { chromeExtensionUrl } from './chromeExtension'
import { createOverlay } from './overlay'
import { installPermissions } from './permissions'
import { defaults, overlayStyles, readPreferences, savePreferences, validPatch, validStatus } from './settings'
import { createShortcut } from './shortcuts'
import { createKeyMonitor } from './keyMonitor'
import { createTray } from './tray'
import { createUpdates } from './updates'
import { createMainWindow } from './window'

const local = !app.isPackaged && process.argv.includes('--local')
const website = 'https://jamalvoice.mooo.com'
const origin = local ? 'http://localhost:' + Number(process.env.S4F_DEV_PORT || 5173) : website
const disconnected: RoomStatus = { connected: false, state: 'waiting' }
const offlineUrl = pathToFileURL(join(__dirname, '../ui/offline.html')).href
let quitting = false

function openSite(window: BrowserWindow, contents: Electron.WebContents) {
  let timeout: NodeJS.Timeout | undefined
  const finishLoading = () => {
    clearTimeout(timeout)
    timeout = undefined
  }
  const offline = () => {
    finishLoading()
    if (!contents.isDestroyed() && !quitting) void contents.loadURL(offlineUrl).catch(console.warn)
  }
  const load = () => {
    if (timeout) return
    timeout = setTimeout(offline, 20000)
    contents.loadURL(origin + '/').catch(() => { if (timeout) offline() })
  }
  contents.on('did-navigate', (_event, _url, status) => {
    if (status >= 400) offline()
  })
  contents.on('dom-ready', () => {
    if (contents.mainFrame.origin === origin) finishLoading()
  })
  contents.on('destroyed', finishLoading)
  contents.on('page-title-updated', event => event.preventDefault())
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-attach-webview', event => event.preventDefault())
  contents.on('will-redirect', event => {
    if (event.isMainFrame && new URL(event.url).origin !== origin) event.preventDefault()
  })
  contents.on('will-navigate', event => {
    event.preventDefault()
    if (contents.getURL() === offlineUrl && event.url === website + '/') {
      load()
      return
    }
    if (contents.mainFrame.origin !== origin || event.initiator !== contents.mainFrame) return
    if (event.url === origin + '/extension-privacy.html') {
      void shell.openExternal(event.url).catch(console.warn)
      return
    }
    // Chat offers a Steam connect action. Never forward arbitrary protocols or commands.
    const match = /^steam:\/\/connect\/([\d.]+)(?::(\d{1,5}))?$/.exec(event.url)
    if (!match || !isIPv4(match[1]) || (match[2] && (+match[2] < 1 || +match[2] > 65535))) return
    const url = event.url
    void dialog.showMessageBox(window, {
      message: 'Открыть сервер в Steam?', detail: url, buttons: ['Открыть', 'Отмена'], defaultId: 1, cancelId: 1,
    }).then(({ response }) => {
      if (response === 0) return shell.openExternal(url)
    }).catch(console.warn)
  })
  contents.on('render-process-gone', offline)
  load()
}

function start() {
  const file = join(app.getPath('userData'), 'desktop-settings.json')
  const { settings: initial, bounds } = readPreferences(file)
  let settings = initial
  let room = disconnected
  let clientReady = false
  let testingShortcut = false
  // A monitor saved last session may no longer be plugged in.
  const area = (bounds ? screen.getDisplayMatching(bounds) : screen.getPrimaryDisplay()).workArea
  const width = Math.min(bounds?.width ?? 1200, area.width)
  const height = Math.min(bounds?.height ?? 840, area.height)
  const position = bounds && {
    x: Math.max(area.x, Math.min(bounds.x, area.x + area.width - width)),
    y: Math.max(area.y, Math.min(bounds.y, area.y + area.height - height)),
  }
  const { window, contents, setUpdate } = createMainWindow({
    ...position, width, height, minWidth: 460, minHeight: 480,
    title: 'Surf 4 Fun', backgroundColor: '#0a0a0a', show: false,
    icon: join(__dirname, '../assets/icon.png'),
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      additionalArguments: ['--surf-origin=' + origin],
      contextIsolation: true, sandbox: true, nodeIntegration: false,
    },
  }, () => updates.restart())
  const updates = createUpdates(state => setUpdate?.(state, room.connected), () => room.connected)
  const ipc = contents.ipc
  const trusted = (event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) =>
    !contents.isDestroyed() && event.senderFrame === contents.mainFrame && contents.mainFrame.origin === origin
  function send(channel: string, value?: unknown) {
    if (!contents.isDestroyed() && contents.mainFrame.origin === origin) contents.send(channel, value)
  }
  const shortcut = createShortcut(globalShortcut, () => send('desktop:mic', 'shortcut'))
  const keyMonitor = createKeyMonitor(held => send('desktop:shortcut-state', held))
  const overlay = createOverlay(patch => { save(patch) })
  const tray = createTray({
    show,
    toggleMic: () => send('desktop:mic', 'tray'),
    toggleOverlay: () => { save({ overlayEnabled: !settings.overlayEnabled }) },
    settings: () => { show(); send('desktop:settings') },
    updates: () => { void updates.check(true) },
  })

  function monitoredBinding() {
    if (settings.pushToTalk) return settings.talkShortcut
    return usesKeyMonitor(settings.shortcut) ? settings.shortcut : undefined
  }

  function info(error?: string): DesktopInfo {
    const inputAccess = monitoredBinding() ? keyMonitor.access : undefined
    return {
      settings, overlayStyles, defaultShortcut: defaults.shortcut, inputAccess,
      shortcutRegistered: inputAccess ? inputAccess === 'global' : shortcut.registered,
      shortcutPaused: shortcut.paused, version: app.getVersion(), platform: process.platform, error,
      displays: screen.getAllDisplays().map(({ id, label }, i) => ({ id, label: label || 'Монитор ' + (i + 1) })),
    }
  }

  function refresh() {
    if (updates.state?.phase === 'ready') setUpdate?.(updates.state, room.connected)
    tray.update(room, settings.overlayEnabled, settings.pushToTalk)
    overlay.update(settings, room)
  }

  function canTalk(status: RoomStatus) {
    return status.connected && (status.state === 'live' || status.state === 'muted')
  }

  function syncShortcut() {
    if (!clientReady || quitting) return
    const binding = monitoredBinding()
    if (binding) {
      shortcut.release()
      const previous = keyMonitor.access
      // Toggle in the focused window on keydown, without polling or auto-repeat.
      const monitor = canTalk(room) && (settings.pushToTalk || !window.isFocused())
      keyMonitor.sync(binding, testingShortcut || monitor)
      if (previous !== keyMonitor.access) send('desktop:info', info())
      return
    }
    keyMonitor.stop()
    const { registered, paused } = shortcut
    shortcut.sync(settings.shortcut, {
      connected: room.connected, focused: window.isFocused(), testing: testingShortcut,
    })
    if (paused !== shortcut.paused || registered !== shortcut.registered) send('desktop:info', info())
  }

  function save(patch: Partial<DesktopSettings>) {
    if (!validPatch(patch)) return info('Проверьте сочетание клавиш и параметры приложения.')
    const next = { ...settings, ...patch }
    const commit = () => savePreferences(file, { settings: next, bounds: window.getNormalBounds() })
    try {
      if (patch.shortcut !== undefined && !usesKeyMonitor(next.shortcut, next.pushToTalk)) {
        if (!shortcut.change(next.shortcut, commit)) return info('Сочетание занято или недоступно. Выберите другое.')
      } else {
        commit()
      }
    } catch (error) {
      console.warn('Desktop preferences', error)
      return info('Не удалось сохранить настройки.')
    }
    settings = next
    if (patch.shortcut !== undefined || patch.talkShortcut !== undefined || patch.pushToTalk !== undefined) syncShortcut()
    refresh()
    const result = info()
    send('desktop:info', result)
    return result
  }

  // Don't reserve a system shortcut for an offline page or an older web client.
  ipc.handle('desktop:info', event => {
    if (!trusted(event)) return null
    clientReady = true
    syncShortcut()
    return info()
  })
  ipc.handle('desktop:save', (event, patch) => trusted(event) ? save(patch) : null)
  ipc.on('desktop:room', (event, status: unknown) => {
    if (!trusted(event) || !validStatus(status)) return
    const changed = room.connected !== status.connected || (monitoredBinding() && canTalk(room) !== canTalk(status))
    room = status.connected ? { connected: true, state: status.state } : disconnected
    if (changed) syncShortcut()
    refresh()
  })
  ipc.on('desktop:shortcut-test', (event, enabled: unknown) => {
    if (!trusted(event) || typeof enabled !== 'boolean') return
    testingShortcut = enabled
    syncShortcut()
  })
  ipc.handle('desktop:input-access', event => {
    if (!trusted(event)) return null
    const binding = monitoredBinding()
    if (!binding || !window.isFocused()) return info()
    keyMonitor.sync(binding, testingShortcut || (settings.pushToTalk && canTalk(room)), true)
    return info()
  })
  powerMonitor.on('suspend', keyMonitor.stop)
  powerMonitor.on('lock-screen', keyMonitor.stop)
  powerMonitor.on('resume', syncShortcut)
  powerMonitor.on('unlock-screen', syncShortcut)
  window.on('focus', syncShortcut)
  window.on('blur', syncShortcut)
  ipc.on('desktop:preview', event => { if (trusted(event)) overlay.preview() })
  ipc.on('desktop:move', event => { if (trusted(event)) overlay.move() })
  ipc.handle('desktop:open-chrome-extension', event => {
    if (!trusted(event)) throw new Error('Untrusted desktop frame')
    return shell.openExternal(chromeExtensionUrl)
  })
  ipc.on('desktop:updates', event => { if (trusted(event)) void updates.check(true) })

  const resetRoom = () => {
    clientReady = false
    testingShortcut = false
    shortcut.release()
    keyMonitor.stop()
    room = disconnected
    refresh()
  }
  contents.on('did-start-navigation', event => {
    if (event.isMainFrame && !event.isSameDocument) resetRoom()
  })
  contents.on('render-process-gone', resetRoom)

  function show() {
    if (window.isDestroyed()) return
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
    contents.focus()
  }
  window.once('ready-to-show', show)
  app.on('activate', show)
  app.on('second-instance', show)
  const monitorsChanged = () => {
    send('desktop:info', info())
    overlay.update(settings, room)
  }
  screen.on('display-added', monitorsChanged)
  screen.on('display-removed', monitorsChanged)
  screen.on('display-metrics-changed', monitorsChanged)
  window.on('close', event => {
    if (quitting) return
    event.preventDefault()
    if (settings.closeToTray) window.hide()
    else app.quit()
  })
  app.on('before-quit', () => {
    quitting = true
    if (!window.isDestroyed()) {
      try {
        savePreferences(file, { settings, bounds: window.getNormalBounds() })
      } catch (error) {
        console.warn('Saving window position', error)
      }
    }
  })
  app.on('will-quit', () => {
    keyMonitor.stop()
    globalShortcut.unregisterAll()
    overlay.destroy()
    tray.destroy()
  })
  app.on('window-all-closed', () => app.quit())

  // Avoid the default macOS "Minimize" binding overriding a custom Command+M binding.
  Menu.setApplicationMenu(process.platform === 'darwin'
    ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }])
    : null)
  installPermissions(window, contents, origin)
  refresh()
  openSite(window, contents)
  if (app.isPackaged) void updates.check(false)
}

if (local) app.setPath('userData', join(app.getPath('appData'), 'Surf 4 Fun Dev'))
if (app.requestSingleInstanceLock()) {
  void app.whenReady().then(start).catch(error => {
    console.error('Desktop startup failed', error)
    app.quit()
  })
} else {
  app.quit()
}
