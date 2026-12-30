import { app, BrowserWindow, nativeTheme, WebContentsView } from 'electron'
import { join } from 'node:path'

export function createMainWindow(options: Electron.BrowserWindowConstructorOptions) {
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

  function sync() {
    frame.send('frame:maximized', window.isMaximized())
  }
  window.on('maximize', sync)
  window.on('unmaximize', sync)
  frame.on('did-finish-load', sync)
  frame.setWindowOpenHandler(() => ({ action: 'deny' }))
  frame.on('will-navigate', event => event.preventDefault())
  frame.ipc.on('frame:action', (event, action: unknown) => {
    if (event.senderFrame !== frame.mainFrame || window.isDestroyed()) return
    if (action === 'close') window.close()
    if (action === 'minimize') window.minimize()
    if (action === 'maximize') {
      if (window.isMaximized()) window.unmaximize()
      else window.maximize()
      contents.focus()
    }
  })
  void window.loadFile(join(__dirname, '../ui/frame.html'))
  return { window, contents }
}
