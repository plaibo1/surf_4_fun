import type { GlobalShortcut } from 'electron'

export function validShortcut(value: unknown, mac = process.platform === 'darwin'): value is string {
  if (typeof value !== 'string' || value.length > 40) return false
  const keys = value.split('+')
  const key = keys.pop()!
  const modifiers = mac ? ['Command', 'Control', 'Alt', 'Shift'] : ['Control', 'Alt', 'Shift']
  if (new Set(keys).size !== keys.length || keys.some(k => !modifiers.includes(k))) return false
  if (/^F([1-9]|1\d|2[0-4])$/.test(key)) return true
  if (!/^[A-Z0-9]$/.test(key) || !keys.some(k => k !== 'Shift')) return false
  // The room already uses M and Ctrl/Command+M for local mute and deafen.
  return !(key === 'M' && keys.length === 1 && keys[0] !== 'Alt')
}

export function createShortcut(registry: Pick<GlobalShortcut, 'register' | 'unregister'>, onPress: () => void) {
  let active: string | undefined
  let lastPress = -Infinity

  function pressed() {
    // OS auto-repeat can deliver a burst of callbacks for a single physical press.
    const now = performance.now()
    const elapsed = now - lastPress
    lastPress = now
    if (elapsed >= 600) onPress()
  }

  return {
    get registered() { return active !== undefined },
    release() {
      if (active) registry.unregister(active)
      active = undefined
    },
    change(next: string, commit: () => void = () => {}) {
      if (next === active) {
        commit()
        return true
      }
      // Reserve the new combination before giving up a working one.
      if (!validShortcut(next)) return false
      try {
        if (!registry.register(next, pressed)) return false
      } catch {
        return false
      }
      try {
        commit()
      } catch (error) {
        registry.unregister(next)
        throw error
      }
      if (active) registry.unregister(active)
      active = next
      lastPress = -Infinity
      return true
    },
  }
}
