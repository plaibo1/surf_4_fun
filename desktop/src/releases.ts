// Shared by the Vue landing page and the Electron main process.
const repository = 'plaibo1/surf_4_fun'
export const releasesUrl = `https://github.com/${repository}/releases`
const latestUrl = `https://api.github.com/repos/${repository}/releases/latest`
export const stableVersion = /^(0|[1-9]\d{0,4})(\.(0|[1-9]\d{0,4})){2}$/

export const installerNames = {
  'win-x64': 'Surf4Fun-win-x64.exe',
  'mac-arm64': 'Surf4Fun-mac-arm64.dmg',
  'mac-x64': 'Surf4Fun-mac-x64.dmg',
} as const
export type DownloadTarget = keyof typeof installerNames

// Never pass a URL provided by a release author to shell.openExternal.
export function releaseDownloadUrl(version?: string) {
  if (version !== undefined && !stableVersion.test(version)) throw new Error('Invalid release version')
  const path = version === undefined ? 'latest/download' : `download/desktop-v${version}`
  return `${releasesUrl}/${path}/`
}

export function installerUrl(target: DownloadTarget, version?: string) {
  return releaseDownloadUrl(version) + installerNames[target]
}

export async function latestDesktopVersion(signal: AbortSignal): Promise<string | null> {
  const response = await fetch(latestUrl, { signal, redirect: 'error', credentials: 'omit' })
  // GitHub returns 404 before the first full release is published.
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`GitHub Releases: HTTP ${response.status}`)

  const release: unknown = await response.json()
  if (!release || typeof release !== 'object'
    || !('draft' in release) || release.draft !== false
    || !('prerelease' in release) || release.prerelease !== false
    || !('tag_name' in release) || typeof release.tag_name !== 'string'
    || !release.tag_name.startsWith('desktop-v')
    || !('assets' in release) || !Array.isArray(release.assets)) {
    throw new Error('Invalid desktop release')
  }

  const version = release.tag_name.slice('desktop-v'.length)
  if (!stableVersion.test(version)) throw new Error('Invalid desktop version')
  const assets = release.assets
  for (const name of Object.values(installerNames)) {
    if (!assets.some(asset => asset?.name === name && asset.state === 'uploaded'
      && Number.isSafeInteger(asset.size) && asset.size > 0)) {
      throw new Error(`Missing release asset: ${name}`)
    }
  }
  return version
}
