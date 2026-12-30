// Use physical positions so the same key works in Latin and Cyrillic layouts.
export function shortcutKey(code: string) {
  if (code === 'BracketLeft') return '['
  if (code === 'BracketRight') return ']'
  return code.replace(/^(Key|Digit)/, '')
}

// Electron consumes registered keys globally. Observe single keys without
// intercepting them in other applications. Brackets use physical codes too.
export function usesKeyMonitor(binding: string, pushToTalk = false) {
  return pushToTalk || !binding.includes('+') || binding.endsWith('[') || binding.endsWith(']') || binding.endsWith('+Space')
}

export function isTypingShortcut(shortcut: string) {
  return /^Shift\+[A-Z0-9]$/.test(shortcut)
}

export const defaultTalkShortcut = 'V'
export const mouseShortcuts = ['Mouse3', 'Mouse4', 'Mouse5']

// DOM numbers the middle button before the right button.
export function mouseShortcut(button: number) {
  return button === 1 ? 'Mouse3' : button === 3 ? 'Mouse4' : button === 4 ? 'Mouse5' : undefined
}

export function isSupportedShortcut(value: unknown, mac: boolean, pushToTalk = false): value is string {
  if (typeof value !== 'string' || value.length > 40) return false
  if (mouseShortcuts.includes(value)) return true
  const keys = value.split('+')
  const key = keys.pop()!
  const modifiers = mac ? ['Command', 'Control', 'Alt', 'Shift'] : ['Control', 'Alt', 'Shift']
  if (new Set(keys).size !== keys.length || keys.some(k => !modifiers.includes(k))) return false
  if (key === '[' || key === ']' || key === 'Space') return true
  // macOS only defines physical key codes through F20.
  if (mac && usesKeyMonitor(value, pushToTalk) && /^F2[1-4]$/.test(key)) return false
  return /^([A-Z0-9]|F([1-9]|1\d|2[0-4]))$/.test(key)
}
