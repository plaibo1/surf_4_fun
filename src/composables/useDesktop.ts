import { inject, onScopeDispose, provide, ref, shallowRef, watch, type InjectionKey, type Ref } from 'vue'
import type { DesktopAPI, DesktopInfo, DesktopSettings, MicState } from '@/desktop-contract'

const desktopKey: InjectionKey<ReturnType<typeof createDesktop>> = Symbol('desktop')

export function accelerator(event: KeyboardEvent) {
  const key = event.code.replace(/^(Key|Digit)/, '')
  return [event.ctrlKey && 'Control', event.metaKey && 'Command', event.altKey && 'Alt',
    event.shiftKey && 'Shift', key].filter(Boolean).join('+')
}

function createDesktop(api: DesktopAPI) {
  const info = shallowRef<DesktopInfo>()
  const open = ref(false)
  const error = ref('')
  const shortcutMode = ref<'idle' | 'recording' | 'testing' | 'confirmed'>('idle')
  let toggleMic: (() => void) | undefined
  let lastShortcut = -Infinity

  // The focused renderer and macOS/Windows can deliver the same keystroke.
  function pressShortcut() {
    const now = performance.now()
    if (now - lastShortcut < 600) return
    lastShortcut = now
    toggleMic?.()
  }

  function openSettings() {
    open.value = true
  }

  function apply(next: DesktopInfo) {
    info.value = next
    error.value = next.error ?? ''
  }

  async function load() {
    error.value = ''
    try {
      apply(await api.getInfo())
    } catch {
      error.value = 'Не удалось прочитать настройки приложения.'
    }
  }

  async function save(patch: Partial<DesktopSettings>) {
    try {
      apply(await api.saveSettings(patch))
    } catch {
      error.value = 'Не удалось сохранить настройки. Попробуйте ещё раз.'
    }
  }

  watch(shortcutMode, (mode, _, onCleanup) => {
    if (mode !== 'testing') return
    api.setShortcutTest?.(true)
    // Outside a room, don't keep a printable key reserved indefinitely.
    // Inside a room a delayed test press should never unmute the user.
    const timer = window.setTimeout(() => {
      if (!toggleMic) shortcutMode.value = 'idle'
    }, 20000)
    onCleanup(() => {
      window.clearTimeout(timer)
      api.setShortcutTest?.(false)
    })
  })

  // A test is a real OS shortcut, even before joining a room. It must not unmute anyone.
  onScopeDispose(api.onMicShortcut(source => {
    if (source === 'shortcut') {
      if (shortcutMode.value === 'recording') {
        shortcutMode.value = 'idle'
        return
      }
      if (shortcutMode.value === 'testing') {
        shortcutMode.value = 'confirmed'
        return
      }
      pressShortcut()
      return
    }
    toggleMic?.()
  }))
  onScopeDispose(api.onOpenSettings(openSettings))
  onScopeDispose(api.onInfo(apply))
  void load()

  // Called in the room's setup scope, which ends before a new room can join.
  function bindRoom(connected: Ref<boolean>, state: Ref<MicState>, shortcut: () => void) {
    toggleMic = shortcut
    // A key delivered directly to the focused app must never confirm the OS test.
    function onKey(event: KeyboardEvent) {
      const current = info.value
      if (!event.isTrusted || event.isComposing || event.defaultPrevented || open.value ||
        !current || (!current.shortcutRegistered && !current.shortcutPaused) || !connected.value ||
        current.settings.shortcut !== accelerator(event)) return
      const target = event.target
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)) return
      event.preventDefault()
      if (!event.repeat) pressShortcut()
    }
    window.addEventListener('keydown', onKey)
    watch([connected, state], ([connected, state]) => {
      api.reportRoom({ connected, state })
    }, { immediate: true })
    onScopeDispose(() => {
      window.removeEventListener('keydown', onKey)
      toggleMic = undefined
      api.reportRoom({ connected: false, state: 'waiting' })
    })
  }

  return { api, info, open, openSettings, shortcutMode, error, load, save, bindRoom }
}

export function provideDesktop() {
  const api = window.surfDesktop
  if (!api?.onMicShortcut) return
  const desktop = createDesktop(api)
  provide(desktopKey, desktop)
  return desktop
}

export function useDesktop() {
  return inject(desktopKey, undefined)
}
