import { mouseShortcuts } from './accelerators'
import type { DesktopInfo } from '../../src/desktop-contract'

// Physical positions from HIToolbox/Events.h, matching KeyboardEvent.code.
const macCodes: Record<string, number[]> = {
  Control: [59, 62], Alt: [58, 61], Shift: [56, 60], Command: [55, 54], Space: [49],
  '[': [33], ']': [30],
  A: [0], B: [11], C: [8], D: [2], E: [14], F: [3], G: [5], H: [4], I: [34],
  J: [38], K: [40], L: [37], M: [46], N: [45], O: [31], P: [35], Q: [12], R: [15],
  S: [1], T: [17], U: [32], V: [9], W: [13], X: [7], Y: [16], Z: [6],
  0: [29], 1: [18], 2: [19], 3: [20], 4: [21], 5: [23], 6: [22], 7: [26], 8: [28], 9: [25],
  F1: [122], F2: [120], F3: [99], F4: [118], F5: [96], F6: [97], F7: [98], F8: [100],
  F9: [101], F10: [109], F11: [103], F12: [111], F13: [105], F14: [107], F15: [113],
  F16: [106], F17: [64], F18: [79], F19: [80], F20: [90],
}

const winCodes: Record<string, number[]> = {
  Control: [0x11], Alt: [0x12], Shift: [0x10], Command: [0x5b, 0x5c], Space: [0x20],
  '[': [0xdb], ']': [0xdd],
  Mouse3: [0x04], Mouse4: [0x05], Mouse5: [0x06],
}

function nativeInput() {
  const { load } = require('koffi') as typeof import('koffi')
  if (process.platform === 'win32') {
    const state = load('user32.dll').func('short GetAsyncKeyState(int)')
    return {
      access: () => true,
      down(key: string) {
        const codes = winCodes[key] ?? [key.length === 1 ? key.charCodeAt(0) : 0x70 + Number(key.slice(1)) - 1]
        return codes.some(code => state(code) < 0)
      },
    }
  }
  if (process.platform !== 'darwin') return
  const cg = load('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics')
  const state = cg.func('bool CGEventSourceKeyState(int32_t, uint16_t)')
  const preflight = cg.func('bool CGPreflightListenEventAccess(void)')
  const request = cg.func('bool CGRequestListenEventAccess(void)')
  // NSEvent.pressedMouseButtons includes side buttons and needs no keyboard access.
  const objc = load('/usr/lib/libobjc.A.dylib')
  const event = objc.func('void *objc_getClass(const char *)')('NSEvent')
  const buttons = objc.func('void *sel_registerName(const char *)')('pressedMouseButtons')
  const pressedButtons = objc.func('uintptr_t objc_msgSend(void *, void *)')
  return {
    access: (prompt: boolean) => preflight() || (prompt && request()),
    down(key: string) {
      if (mouseShortcuts.includes(key)) {
        const index = Number(key.slice('Mouse'.length)) - 1
        return (pressedButtons(event, buttons) & (1 << index)) !== 0
      }
      return macCodes[key].some(code => state(0, code))
    },
  }
}

// globalShortcut consumes printable keys and has no release event. Only sample
// the bound key and modifiers, and only send transitions for the entire chord.
export function trackChord(binding: string, down: (key: string) => boolean, notify: (held: boolean) => void) {
  const keys = binding.split('+')
  const key = keys.pop()!
  const modifiers = mouseShortcuts.includes(key) ? [] : ['Control', 'Command', 'Alt', 'Shift']
  let wasDown = down(key)
  let held = false
  return () => {
    const pressed = down(key)
    // Require a fresh press after a focus change, rebind or modifier release.
    const next = pressed && (held || !wasDown) && modifiers.every(mod => down(mod) === keys.includes(mod))
    wasDown = pressed
    if (held === next) return
    held = next
    notify(held)
  }
}

export function createKeyMonitor(notify: (held: boolean) => void) {
  let input: ReturnType<typeof nativeInput>
  let timer: NodeJS.Timeout | undefined
  let access: DesktopInfo['inputAccess'] = 'local'

  function stop() {
    if (!timer) return
    clearInterval(timer)
    timer = undefined
    notify(false)
  }

  return {
    get access() { return access },
    stop,
    sync(binding: string, active: boolean, prompt = false) {
      stop()
      try {
        input ??= nativeInput()
        if (!input) return
        access = mouseShortcuts.includes(binding) || input.access(prompt) ? 'global' : 'permission'
        if (access === 'global' && active) {
          timer = setInterval(trackChord(binding, input.down, notify), 16)
        }
      } catch (error) {
        console.warn('Shortcut monitoring unavailable', error)
        access = 'local'
      }
    },
  }
}
