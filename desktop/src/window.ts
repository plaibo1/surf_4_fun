import { app, BrowserWindow, nativeTheme, WebContentsView } from 'electron'
import { join } from 'node:path'
import type { UpdateState } from './windowsUpdates'

export function createMainWindow(options: Electron.BrowserWindowConstructorOptions, restart: () => void) {
  if (process.platform === 'darwin') nativeTheme.themeSource = 'dark'
  const preview = !app.isPackaged && process.argv.includes('--local') && process.argv.includes('--preview-windows-frame')
  if (process.platform !== 'win32' && !preview) {
    const window = new BrowserWindow(options)
    return { window, contents: window.webContents }
  }

  // Keep the frame local so the hosted client never owns the window buttons.
  const window = new BrowserWindow({
    ...options, frame: false,
    webPreferences: { preload: join(__dirname, 'frame-preload.js'), sandbox: true, contextIsolation: true },
  })
  const frame = window.webContents
  const site = new WebContentsView({ webPreferences: options.webPreferences })
  const contents = site.webContents
  site.setBackgroundColor('#0a0a0a')
  site.setVisible(false)
  window.contentView.addChildView(site)
  window.once('closed', () => { if (!contents.isDestroyed()) contents.close() })

  let videoFullscreen = false
  function layout() {
    if (window.isDestroyed()) return
    const [width, height] = window.getContentSize()
    const y = videoFullscreen ? 0 : 32
    site.setBounds({ x: 0, y, width, height: Math.max(0, height - y) })
  }
  window.on('resize', layout)
  contents.on('enter-html-full-screen', () => { videoFullscreen = true; layout() })
  contents.on('leave-html-full-screen', () => { videoFullscreen = false; layout() })
  layout()

  // The local frame paints immediately. Never hold the site behind a GitHub request.
  let state: UpdateState = { phase: 'idle' }
  let connected = false
  let siteReady = false
  let introFinished = false
  let revealed = false
  function reveal() {
    if (revealed || !siteReady || !introFinished || window.isDestroyed()) return
    revealed = true
    site.setVisible(true)
    if (window.isFocused()) contents.focus()
    frame.send('frame:started')
  }
  contents.once('dom-ready', () => { siteReady = true; reveal() })
  frame.once('dom-ready', () => {
    setTimeout(() => { introFinished = true; reveal() }, 1350)
  })

  function setUpdate(next: UpdateState, inRoom: boolean) {
    if (frame.isDestroyed()) return
    state = next
    connected = inRoom
    frame.send('frame:update', state, connected)
  }

  function sync() {
    frame.send('frame:maximized', window.isMaximized())
  }
  window.on('maximize', sync)
  window.on('unmaximize', sync)
  frame.on('did-finish-load', () => {
    sync()
    setUpdate(state, connected)
    if (revealed) frame.send('frame:started')
  })
  frame.setWindowOpenHandler(() => ({ action: 'deny' }))
  frame.on('will-navigate', event => event.preventDefault())
  frame.ipc.on('frame:action', (event, action: unknown) => {
    if (event.senderFrame !== frame.mainFrame || window.isDestroyed()) return
    if (action === 'close') window.close()
    if (action === 'restart') restart()
    if (action === 'minimize') window.minimize()
    if (action === 'maximize') {
      if (window.isMaximized()) window.unmaximize()
      else window.maximize()
      contents.focus()
    }
  })
  void window.loadFile(join(__dirname, '../ui/frame.html'))
  return { window, contents, setUpdate }
}
