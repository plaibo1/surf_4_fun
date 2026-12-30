import type { AppUpdater, UpdateInfo } from 'electron-updater'
import { installerNames, latestDesktopVersion, releaseDownloadUrl, stableVersion } from './releases'

export type UpdateState =
  | { phase: 'idle' | 'checking' | 'current' | 'failed' }
  | { phase: 'downloading', percent: number }
  | { phase: 'ready', version: string }

export function validateWindowsUpdate(info: UpdateInfo, version: string) {
  const file = info.files?.[0]
  if (info.version !== version || !Array.isArray(info.files) || info.files.length !== 1 ||
      file?.url !== installerNames['win-x64'] || !Number.isSafeInteger(file.size) || (file.size ?? 0) <= 0 ||
      typeof file.sha512 !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(file.sha512) ||
      file.isAdminRightsRequired || 'packages' in info) {
    throw new Error('Invalid Windows update metadata')
  }
}

export function createWindowsUpdates(updater: AppUpdater, current: string,
  notify: (state: UpdateState) => void, inRoom: () => boolean) {
  let state: UpdateState = { phase: 'idle' }
  let restarting = false
  function set(next: UpdateState) {
    state = next
    notify(next)
  }

  // Check the release and the exact asset before letting NSIS fetch anything.
  updater.autoDownload = false
  updater.disableWebInstaller = true
  updater.autoInstallOnAppQuit = true
  updater.on('download-progress', ({ percent }) => {
    if (state.phase !== 'downloading' || !Number.isFinite(percent)) return
    const next = Math.min(100, Math.max(0, Math.floor(percent)))
    if (state.percent !== next) set({ phase: 'downloading', percent: next })
  })

  async function check() {
    if (state.phase === 'checking' || state.phase === 'downloading' || state.phase === 'ready') return
    set({ phase: 'checking' })
    try {
      if (!stableVersion.test(current)) throw new Error('Invalid local version')
      const latest = await latestDesktopVersion(AbortSignal.timeout(8000))
      if (!latest || latest.localeCompare(current, 'en', { numeric: true }) <= 0) {
        set({ phase: 'current' })
        return
      }
      // Pin the manifest, installer and blockmap to the same desktop-vX.Y.Z tag.
      updater.setFeedURL({ provider: 'generic', url: releaseDownloadUrl(latest), useMultipleRangeRequest: false })
      const result = await updater.checkForUpdates()
      if (!result?.isUpdateAvailable) throw new Error('Update unavailable')
      validateWindowsUpdate(result.updateInfo, latest)
      set({ phase: 'downloading', percent: 0 })
      await updater.downloadUpdate()
      set({ phase: 'ready', version: latest })
    } catch (error) {
      console.warn('Windows update failed', error)
      set({ phase: 'failed' })
    }
  }

  function restart() {
    if (state.phase !== 'ready' || inRoom() || restarting) return
    restarting = true
    updater.quitAndInstall(true, true)
  }
  return { check, restart, get state() { return state } }
}
