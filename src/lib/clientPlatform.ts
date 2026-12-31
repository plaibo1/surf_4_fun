interface ClientHints {
  platform: string
  mobile: boolean
  getHighEntropyValues(keys: string[]): Promise<{ architecture?: string, bitness?: string, wow64?: boolean }>
}

export type ClientNavigator = Navigator & { userAgentData?: ClientHints }
export type ClientPlatform = 'mac' | 'windows' | 'mobile' | 'unsupported'

export function deviceSignature(nav: ClientNavigator) {
  return [nav.userAgentData?.platform, nav.platform, nav.userAgent].join(' ')
}

export function clientPlatform(nav: ClientNavigator): ClientPlatform {
  const device = deviceSignature(nav)
  const mac = /Macintosh|MacIntel|macOS/i.test(device)
  // iPadOS may present a desktop Mac user agent.
  if (nav.userAgentData?.mobile || /Android|\biOS\b|iPhone|iPad|iPod|Mobile/i.test(device) || (mac && nav.maxTouchPoints > 1)) {
    return 'mobile'
  }
  if (mac) return 'mac'
  return /Windows|Win32|Win64/i.test(device) ? 'windows' : 'unsupported'
}
