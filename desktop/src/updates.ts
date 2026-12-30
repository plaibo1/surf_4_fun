import { app, dialog, shell } from 'electron'
import { installerUrl, latestDesktopVersion, stableVersion, type DownloadTarget } from './releases'
import { createWindowsUpdates, type UpdateState } from './windowsUpdates'

const title = 'Обновление Surf 4 Fun'

export function createUpdates(notify: (state: UpdateState) => void, inRoom: () => boolean) {
  if (!app.isPackaged || process.platform !== 'win32' || process.arch !== 'x64') {
    return { check: checkUpdates, restart: () => {}, state: undefined }
  }
  const { autoUpdater }: typeof import('electron-updater') = require('electron-updater')
  const windows = createWindowsUpdates(autoUpdater, app.getVersion(), notify, inRoom)
  async function check(manual: boolean) {
    const previous = windows.state
    if (previous.phase === 'ready') {
      if (!manual) return
      const connected = inRoom()
      const { response } = await dialog.showMessageBox({
        title, message: `Версия ${previous.version} готова к установке`,
        detail: connected ? 'Выйдите из комнаты для перезапуска. Обновление также установится при выходе из приложения.'
          : 'Обновление установится при полном выходе из приложения. Можно перезапустить его сейчас.',
        buttons: connected ? ['ОК'] : ['Перезапустить и обновить', 'Позже'],
        defaultId: connected ? 0 : 1, cancelId: connected ? 0 : 1,
      })
      if (!connected && response === 0) windows.restart()
      return
    }
    if (manual && (previous.phase === 'checking' || previous.phase === 'downloading')) {
      await dialog.showMessageBox({ title, message: previous.phase !== 'downloading'
        ? 'Идёт проверка обновлений.' : `Обновление загружается в фоне · ${previous.percent}%` })
      return
    }
    await windows.check()
    if (!manual) return
    if (windows.state.phase === 'current') {
      await dialog.showMessageBox({ title, message: `Установлена актуальная версия ${app.getVersion()}.` })
    } else if (windows.state.phase === 'failed') {
      await dialog.showMessageBox({ title, type: 'warning',
        message: 'Не удалось получить обновление. Попробуйте позже.' })
    }
  }
  return { check, restart: windows.restart, get state() { return windows.state } }
}

function installerTarget(): DownloadTarget {
  if (process.platform === 'win32' && process.arch === 'x64') return 'win-x64'
  if (process.platform === 'darwin' && (process.arch === 'arm64' || process.arch === 'x64')) {
    return `mac-${process.arch}`
  }
  throw new Error('Unsupported desktop platform')
}

let checking = false
let showResult = false

async function checkUpdates(manual: boolean): Promise<void> {
  // A click during the startup request should still report "up to date" or an error.
  showResult ||= manual
  if (checking) return
  checking = true
  try {
    const target = installerTarget()
    const current = app.getVersion()
    if (!stableVersion.test(current)) throw new Error('Invalid local version')
    const latest = await latestDesktopVersion(AbortSignal.timeout(8000))
    if (latest === null) {
      if (showResult) await dialog.showMessageBox({ title, message: 'На GitHub пока нет опубликованных версий.' })
      return
    }
    if (latest.localeCompare(current, 'en', { numeric: true }) <= 0) {
      if (showResult) await dialog.showMessageBox({ title, message: `Установлена актуальная версия ${current}.` })
      return
    }

    const { response } = await dialog.showMessageBox({
      title,
      message: `Доступна версия ${latest}`,
      detail: `Сейчас установлена версия ${current}. Скачайте и запустите установщик, когда закончите разговор.`,
      buttons: ['Скачать', 'Позже'],
      defaultId: 1,
      cancelId: 1,
    })
    if (response === 0) {
      showResult = true
      await shell.openExternal(installerUrl(target, latest))
    }
  } catch (error) {
    console.warn('Desktop update failed', error)
    if (showResult) {
      await dialog.showMessageBox({
        title,
        type: 'warning',
        message: 'Не удалось получить обновление. Попробуйте позже.',
      })
    }
  } finally {
    checking = false
    showResult = false
  }
}
