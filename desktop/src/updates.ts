import { app, dialog, shell } from 'electron'
import { installerUrl, latestDesktopVersion, stableVersion, type DownloadTarget } from './releases'

function installerTarget(): DownloadTarget {
  if (process.platform === 'win32' && process.arch === 'x64') return 'win-x64'
  if (process.platform === 'darwin' && (process.arch === 'arm64' || process.arch === 'x64')) {
    return `mac-${process.arch}`
  }
  throw new Error('Unsupported desktop platform')
}

let checking = false
let showResult = false

export async function checkUpdates(manual: boolean): Promise<void> {
  // A click during the startup request should still report "up to date" or an error.
  showResult ||= manual
  if (checking) return
  checking = true
  const title = 'Обновление Surf 4 Fun'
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
