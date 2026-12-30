import { computed, onScopeDispose, shallowRef } from 'vue'
import { installerUrl, latestDesktopVersion, type DownloadTarget } from '../../desktop/src/releases'

export const DOWNLOAD_LABELS = {
  'win-x64': 'Windows x64',
  'mac-arm64': 'macOS · Apple Silicon',
  'mac-x64': 'macOS · Intel',
} as const satisfies Record<DownloadTarget, string>

export type DownloadPlatform = DownloadTarget | 'mac' | 'mobile' | 'unsupported' | 'electron'

interface ClientHints {
  platform: string
  mobile: boolean
  getHighEntropyValues(keys: string[]): Promise<{ architecture?: string, bitness?: string, wow64?: boolean }>
}

async function detectPlatform(nav: Navigator & { userAgentData?: ClientHints }): Promise<DownloadPlatform> {
  const hints = nav.userAgentData
  const device = [hints?.platform, nav.platform, nav.userAgent].join(' ')
  const mac = /Macintosh|MacIntel|macOS/i.test(device)
  // iPadOS may present a desktop Mac user agent.
  if (hints?.mobile || /Android|\biOS\b|iPhone|iPad|iPod|Mobile/i.test(device) || (mac && nav.maxTouchPoints > 1)) {
    return 'mobile'
  }
  if (!mac && !/Windows|Win32|Win64/i.test(device)) return 'unsupported'

  if (hints?.getHighEntropyValues) {
    try {
      const { architecture, bitness, wow64 } = await hints.getHighEntropyValues(['architecture', 'bitness', 'wow64'])
      if (architecture === 'arm') return mac && bitness !== '32' ? 'mac-arm64' : 'unsupported'
      if (architecture === 'x86' && (bitness === '64' || wow64)) return mac ? 'mac-x64' : 'win-x64'
      if (bitness === '32') return 'unsupported'
    } catch {
      // Some browsers restrict high-entropy hints. Manual downloads remain available.
    }
  }
  // Both Intel and Apple Silicon Macs can identify themselves as MacIntel.
  if (mac) return 'mac'
  return /Win64|WOW64|x64/i.test(device) && !/ARM|aarch64/i.test(device) ? 'win-x64' : 'unsupported'
}

const targets = Object.keys(DOWNLOAD_LABELS) as DownloadTarget[]

export function useDesktopDownload() {
  const desktop = window.surfDesktop
  const platform = shallowRef<DownloadPlatform>(desktop ? 'electron' : 'unsupported')
  if (!desktop) void detectPlatform(navigator).then(value => { platform.value = value })

  const version = shallowRef<string | null>(null)
  const status = shallowRef<'loading' | 'ready' | 'empty' | 'error'>('loading')
  let request: AbortController | undefined

  async function reload() {
    request?.abort()
    const current = new AbortController()
    request = current
    const timer = window.setTimeout(() => current.abort(), 8000)
    status.value = 'loading'
    version.value = null
    try {
      const latest = await latestDesktopVersion(current.signal)
      if (request !== current) return
      version.value = latest
      status.value = latest === null ? 'empty' : 'ready'
    } catch {
      if (request === current) status.value = 'error'
    } finally {
      window.clearTimeout(timer)
      if (request === current) request = undefined
    }
  }
  onScopeDispose(() => {
    request?.abort()
    request = undefined
  })
  if (!desktop) void reload()

  const installers = computed(() => version.value ? targets.map(id => ({
    id, label: DOWNLOAD_LABELS[id], href: installerUrl(id),
  })) : [])
  const recommended = computed(() => installers.value.find(item => item.id === platform.value) ?? null)
  const checkUpdates = () => desktop?.checkUpdates()
  return { platform, version, status, installers, recommended, reload, checkUpdates }
}
