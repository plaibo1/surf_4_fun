// Shared by the settings recorder and the native shortcut registry.
export function isTypingShortcut(shortcut: string) {
  return /^Shift\+[A-Z0-9]$/.test(shortcut)
}

export function isSupportedShortcut(value: unknown, mac: boolean): value is string {
  if (typeof value !== 'string' || value.length > 40) return false
  const keys = value.split('+')
  const key = keys.pop()!
  const modifiers = mac ? ['Command', 'Control', 'Alt', 'Shift'] : ['Control', 'Alt', 'Shift']
  if (!keys.length || new Set(keys).size !== keys.length || keys.some(k => !modifiers.includes(k))) return false
  // Keep the room's deafen shortcut.
  if (value === 'Control+M' || value === 'Command+M') return false
  return /^([A-Z0-9]|F([1-9]|1\d|2[0-4]))$/.test(key)
}
