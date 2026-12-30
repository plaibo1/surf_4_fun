import type { GlobalShortcut } from 'electron'
import { isSupportedShortcut, isTypingShortcut, usesKeyMonitor } from './accelerators'

export function validShortcut(value: unknown, mac = process.platform === 'darwin'): value is string {
  return isSupportedShortcut(value, mac)
}

export function createShortcut(registry: Pick<GlobalShortcut, 'register' | 'unregister'>, onPress: () => void) {
  let active: string | undefined
  let paused = false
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
    get paused() { return paused },
    release() {
      if (active) registry.unregister(active)
      active = undefined
      paused = false
    },
    sync(binding: string, context: { connected: boolean, focused: boolean, testing: boolean }) {
      // The OS consumes registered keys even when the callback does nothing.
      // In the focused room the renderer handles printable keys outside text fields.
      if (isTypingShortcut(binding) && !context.testing && (!context.connected || context.focused)) {
        this.release()
        paused = true
      } else {
        paused = false
        if (active !== binding) this.change(binding)
      }
    },
    change(next: string, commit: () => void = () => {}) {
      if (next === active) {
        commit()
        return true
      }
      // Reserve the new combination before giving up a working one.
      if (!validShortcut(next) || usesKeyMonitor(next)) return false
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
      paused = false
      lastPress = -Infinity
      return true
    },
  }
}
