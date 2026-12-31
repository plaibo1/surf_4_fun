import type { MicSound, TalkSound } from '../desktop/src/talkSounds'

export type MicState = 'waiting' | 'checking' | 'deafened' | 'muted' | 'live'
export interface RoomStatus {
  connected: boolean
  state: MicState
}

export interface DesktopSettings {
  shortcut: string
  pushToTalk: boolean
  talkShortcut: string
  closeToTray: boolean
  overlayEnabled: boolean
  overlayMode: 'always' | 'muted' | 'temporary'
  overlayStyle: 'icon' | 'plain' | 'label'
  overlayPosition: 'top-left' | 'top' | 'top-right' | 'left' | 'right' | 'bottom-left' | 'bottom' | 'bottom-right' | 'custom'
  overlayX: number
  overlayY: number
  displayId: number | null
  overlaySize: number
  overlayOpacity: number
  muteSound: boolean
  unmuteSound: boolean
  muteSoundStyle: Exclude<MicSound, 'off'>
  unmuteSoundStyle: Exclude<MicSound, 'off'>
  soundVolume: number
  talkPressSound: TalkSound
  talkReleaseSound: TalkSound
  talkSoundVolume: number
}

export interface DesktopInfo {
  settings: DesktopSettings
  overlayStyles?: DesktopSettings['overlayStyle'][]
  displays: { id: number, label: string }[]
  version: string
  platform: string
  defaultShortcut: string
  shortcutRegistered: boolean
  shortcutPaused?: boolean
  inputAccess?: 'global' | 'permission' | 'local'
  error?: string
}

export interface DesktopAPI {
  getInfo(): Promise<DesktopInfo>
  saveSettings(patch: Partial<DesktopSettings>): Promise<DesktopInfo>
  reportRoom(status: RoomStatus): void
  setShortcutTest?(enabled: boolean): void
  onShortcutState?(callback: (held: boolean) => void): () => void
  requestInputAccess?(): Promise<DesktopInfo>
  onMicShortcut(callback: (source: 'shortcut' | 'tray') => void): () => void
  onInfo(callback: (info: DesktopInfo) => void): () => void
  onOpenSettings(callback: () => void): () => void
  previewOverlay(): void
  moveOverlay(): void
  openChromeExtension?(): Promise<void>
  checkUpdates(): void
}

declare global {
  interface Window {
    surfDesktop?: DesktopAPI
  }
}
