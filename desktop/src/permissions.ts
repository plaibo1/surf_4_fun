import { BrowserWindow, desktopCapturer, dialog, systemPreferences } from 'electron'
import { join } from 'node:path'

async function chooseSource(parent: BrowserWindow, main: Electron.WebContents) {
  const sources = await desktopCapturer.getSources({
    types: ['screen', 'window'], thumbnailSize: { width: 360, height: 202 },
  })
  if (parent.isDestroyed() || !parent.isVisible()) return
  if (!sources.length) {
    await dialog.showMessageBox(parent, {
      message: 'Не удалось получить список окон',
      detail: 'Проверьте разрешение на запись экрана в системных настройках.',
    })
    return
  }

  const picker = new BrowserWindow({
    parent, modal: true, show: false, width: 700, height: 520, minWidth: 450, minHeight: 320,
    autoHideMenuBar: true, backgroundColor: '#101010',
    webPreferences: { preload: join(__dirname, 'picker-preload.js'), sandbox: true },
  })
  const contents = picker.webContents
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', event => event.preventDefault())

  return new Promise<Electron.DesktopCapturerSource | undefined>(resolve => {
    const cancel = () => {
      if (!picker.isDestroyed()) picker.destroy()
    }
    parent.once('hide', cancel)
    main.once('did-navigate', cancel)
    picker.once('closed', () => {
      parent.off('hide', cancel)
      if (!main.isDestroyed()) main.off('did-navigate', cancel)
      resolve(undefined)
    })
    contents.once('render-process-gone', cancel)
    contents.ipc.once('picker:choose', (event, id) => {
      if (event.senderFrame === contents.mainFrame) resolve(sources.find(source => source.id === id))
      cancel()
    })
    picker.loadFile(join(__dirname, '../ui/picker.html')).then(() => {
      if (picker.isDestroyed()) return
      contents.send('picker:sources', sources.map(source => ({
        id: source.id, name: source.name, preview: source.thumbnail.toDataURL(),
      })))
      picker.show()
    }).catch(cancel)
  })
}

export function installPermissions(window: BrowserWindow, main: Electron.WebContents, origin: string) {
  const { session } = main
  const allowedDevices = new Set<string>()
  const trusted = (url: string) => !main.isDestroyed() && main.mainFrame.origin === origin &&
    URL.canParse(url) && new URL(url).origin === origin
  const basic = (permission: string) => permission === 'fullscreen' || permission === 'clipboard-sanitized-write'

  async function allowDevice(type: 'audio' | 'video') {
    if (allowedDevices.has(type)) return true
    if (!window.isVisible()) return false
    const granted = process.platform === 'darwin'
      ? await systemPreferences.askForMediaAccess(type === 'audio' ? 'microphone' : 'camera')
      : (await dialog.showMessageBox(window, {
        message: type === 'audio' ? 'Разрешить доступ к микрофону?' : 'Разрешить доступ к камере?',
        detail: origin + ' сможет использовать устройство до выхода из приложения.',
        buttons: ['Разрешить', 'Отмена'], defaultId: 1, cancelId: 1,
      })).response === 0
    if (granted) allowedDevices.add(type)
    return granted
  }

  session.setPermissionCheckHandler((contents, permission, url, details) =>
    contents === main && details.isMainFrame && trusted(url) &&
    (basic(permission) || (permission === 'media' && allowedDevices.has(details.mediaType ?? ''))))

  session.setPermissionRequestHandler((contents, permission, respond, details) => {
    if (contents !== main || !details.isMainFrame || !trusted(details.requestingUrl)) return respond(false)
    if (basic(permission)) return respond(true)
    if (!('mediaTypes' in details) || !details.mediaTypes?.length ||
        (details.securityOrigin && !trusted(details.securityOrigin))) return respond(false)

    if (permission === 'display-capture') {
      // This permission also covers legacy capture requests that skip the source picker.
      if (!window.isFocused() || details.mediaTypes.includes('audio')) return respond(false)
      dialog.showMessageBox(window, {
        message: 'Разрешить демонстрацию экрана?',
        detail: origin, buttons: ['Разрешить', 'Отмена'], defaultId: 1, cancelId: 1,
      }).then(({ response }) => respond(response === 0 && trusted(details.requestingUrl)), () => respond(false))
      return
    }
    if (permission !== 'media') return respond(false)
    Promise.all(details.mediaTypes.map(allowDevice))
      .then(grants => respond(grants.every(Boolean) && trusted(details.requestingUrl)), () => respond(false))
  })

  let selecting = false
  session.setDisplayMediaRequestHandler((request, respond) => {
    const valid = () => trusted(request.securityOrigin) && request.frame === main.mainFrame
    if (selecting || !valid() || !request.userGesture || !request.videoRequested || request.audioRequested) {
      return respond(null)
    }
    selecting = true
    chooseSource(window, main).then(source => {
      selecting = false
      if (!main.isDestroyed()) respond(source && valid() ? { video: source } : null)
    }, () => {
      selecting = false
      if (!main.isDestroyed()) respond(null)
    })
  })
}
