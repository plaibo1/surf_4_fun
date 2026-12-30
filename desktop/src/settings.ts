import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { Rectangle } from 'electron'
import type { DesktopSettings, RoomStatus } from '../../src/desktop-contract'
import { defaultTalkShortcut, isSupportedShortcut } from './accelerators'
import { validShortcut } from './shortcuts'
import { initialTalkSounds, talkSounds } from './talkSounds'

export const overlayStyles: DesktopSettings['overlayStyle'][] = ['icon', 'plain', 'label']

export const defaults: DesktopSettings = {
  shortcut: process.platform === 'darwin' ? 'Command+Shift+1' : 'Control+Shift+1',
  pushToTalk: false,
  talkShortcut: defaultTalkShortcut,
  closeToTray: true,
  overlayEnabled: true,
  overlayMode: 'always',
  overlayStyle: 'icon',
  overlayPosition: 'bottom-right',
  overlayX: 1,
  overlayY: 1,
  displayId: null,
  overlaySize: 32,
  overlayOpacity: 80,
  muteSound: true,
  unmuteSound: true,
  muteSoundStyle: 'classic',
  unmuteSoundStyle: 'classic',
  soundVolume: 100,
  ...initialTalkSounds(),
}

type Validator = (v: unknown) => boolean
const bool: Validator = value => typeof value === 'boolean'
const oneOf = (...values: string[]): Validator => value => typeof value === 'string' && values.includes(value)
const range = (min: number, max: number): Validator => value =>
  typeof value === 'number' && value >= min && value <= max
const validTalkSound = oneOf('off', ...Object.keys(talkSounds))
const validMicSoundStyle = oneOf('classic', ...Object.keys(talkSounds))
const fields: Record<keyof DesktopSettings, Validator> = {
  shortcut: validShortcut,
  pushToTalk: bool,
  talkShortcut: value => isSupportedShortcut(value, process.platform === 'darwin', true),
  closeToTray: bool,
  overlayEnabled: bool,
  overlayMode: oneOf('always', 'temporary', 'muted'),
  overlayStyle: oneOf(...overlayStyles),
  overlayPosition: oneOf('top-left', 'top', 'top-right', 'left', 'right', 'bottom-left', 'bottom', 'bottom-right', 'custom'),
  overlayX: range(0, 1),
  overlayY: range(0, 1),
  displayId: id => id === null || Number.isSafeInteger(id),
  overlaySize: range(20, 64),
  overlayOpacity: range(20, 100),
  muteSound: bool,
  unmuteSound: bool,
  muteSoundStyle: validMicSoundStyle,
  unmuteSoundStyle: validMicSoundStyle,
  soundVolume: range(0, 100),
  talkPressSound: validTalkSound,
  talkReleaseSound: validTalkSound,
  talkSoundVolume: range(0, 100),
}

export function validPatch(value: unknown): value is Partial<DesktopSettings> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.entries(value).every(([key, v]) => Object.hasOwn(fields, key) && fields[key as keyof DesktopSettings](v))
}

export function validStatus(value: unknown): value is RoomStatus {
  return !!value && typeof value === 'object'
    && 'connected' in value && bool(value.connected)
    && 'state' in value && oneOf('live', 'deafened', 'muted', 'waiting', 'checking')(value.state)
}

interface Preferences {
  settings: DesktopSettings
  bounds?: Rectangle
}

export function readPreferences(file: string): Preferences {
  try {
    if (existsSync(file)) {
      const { settings, bounds } = JSON.parse(readFileSync(file, 'utf8'))
      // Preserve other preferences from 0.1.0 if a physical F-key is unavailable on Mac.
      if (process.platform === 'darwin' && /^F2[1-4]$/.test(settings?.shortcut)) {
        settings.shortcut = defaults.shortcut
      }
      const validBounds = bounds && [bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isSafeInteger)
        && bounds.width >= 460 && bounds.height >= 480 && bounds.width <= 32000 && bounds.height <= 32000
      return {
        settings: validPatch(settings) ? { ...defaults, ...initialTalkSounds(settings), ...settings } : { ...defaults },
        bounds: validBounds ? bounds : undefined,
      }
    }
  } catch (error) {
    console.warn('Cannot read desktop preferences', error)
  }
  return { settings: { ...defaults } }
}

export function savePreferences(file: string, preferences: Preferences) {
  writeFileSync(file + '.tmp', JSON.stringify(preferences), { mode: 0o600 })
  renameSync(file + '.tmp', file)
}
