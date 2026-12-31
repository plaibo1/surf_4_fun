import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopAPI, DesktopInfo } from '../../src/desktop-contract'

// Only named operations cross the sandbox. Never pass an Electron event to the page.
function subscribe<T>(channel: string, callback: (value: T) => void) {
  const listener = (_event: Electron.IpcRendererEvent, value: T) => callback(value)
  ipcRenderer.on(channel, listener)
  return () => { ipcRenderer.off(channel, listener) }
}

const origin = process.argv.find(arg => arg.startsWith('--surf-origin='))?.slice('--surf-origin='.length)
if (process.isMainFrame && location.origin === origin) {
  const desktop: DesktopAPI = {
    getInfo: () => ipcRenderer.invoke('desktop:info'),
    saveSettings: patch => ipcRenderer.invoke('desktop:save', patch),
    reportRoom: status => ipcRenderer.send('desktop:room', status),
    setShortcutTest: enabled => ipcRenderer.send('desktop:shortcut-test', enabled),
    onShortcutState: callback => subscribe('desktop:shortcut-state', callback),
    requestInputAccess: () => ipcRenderer.invoke('desktop:input-access'),
    onMicShortcut: callback => subscribe('desktop:mic', callback),
    onInfo: callback => subscribe<DesktopInfo>('desktop:info', callback),
    onOpenSettings: callback => subscribe('desktop:settings', callback),
    previewOverlay: () => ipcRenderer.send('desktop:preview'),
    moveOverlay: () => ipcRenderer.send('desktop:move'),
    openChromeExtension: () => ipcRenderer.invoke('desktop:open-chrome-extension'),
    checkUpdates: () => ipcRenderer.send('desktop:updates'),
  }
  contextBridge.exposeInMainWorld('surfDesktop', desktop)
}
