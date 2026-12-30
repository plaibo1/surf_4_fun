import { inject, onScopeDispose, provide, ref, shallowRef, watch, type InjectionKey, type Ref } from 'vue'
import { mouseShortcut, mouseShortcuts, shortcutKey } from '../../desktop/src/accelerators'
import type { DesktopAPI, DesktopInfo, DesktopSettings, MicState } from '@/desktop-contract'

const desktopKey: InjectionKey<ReturnType<typeof createDesktop>> = Symbol('desktop')

const macLabels: Record<string, string> = { Control: '⌃', Command: '⌘', Alt: '⌥', Shift: '⇧' }

export function keyLabel(key: string, mac: boolean) {
  if (key.startsWith('Mouse')) return key.replace('Mouse', 'Mouse ')
  if (key === 'Space') return 'Пробел'
  if (mac) return macLabels[key] ?? key
  return key === 'Control' ? 'Ctrl' : key
}

export function accelerator(event: KeyboardEvent) {
  const key = shortcutKey(event.code)
  return [event.ctrlKey && 'Control', event.metaKey && 'Command', event.altKey && 'Alt',
    event.shiftKey && 'Shift', key].filter(Boolean).join('+')
}

function isTyping(target: EventTarget | null) {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable)
}

function createDesktop(api: DesktopAPI) {
  const info = shallowRef<DesktopInfo>()
  const open = ref(false)
  const error = ref('')
  const shortcutMode = ref<'idle' | 'recording' | 'testing' | 'confirmed'>('idle')
  const savingMode = ref(false)
  const talkHeld = ref(false)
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

  async function setPushToTalk(enabled: boolean) {
    if (!api.onShortcutState || !info.value || savingMode.value || info.value.settings.pushToTalk === enabled) return
    shortcutMode.value = 'idle'
    savingMode.value = true
    try {
      await save({ pushToTalk: enabled })
      return error.value
    } finally {
      savingMode.value = false
    }
  }

  async function requestInputAccess() {
    if (!api.requestInputAccess) return
    try {
      apply(await api.requestInputAccess())
    } catch {
      error.value = 'Не удалось проверить доступ к клавиатуре.'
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
  if (api.onShortcutState) {
    onScopeDispose(api.onShortcutState(held => {
      if (held && shortcutMode.value === 'testing') {
        shortcutMode.value = 'confirmed'
        return
      }
      const settings = info.value?.settings
      if (!settings?.pushToTalk) {
        // The native monitor only handles background toggle presses.
        if (held && !open.value && !document.hasFocus()) toggleMic?.()
        return
      }
      const binding = settings.talkShortcut
      const typing = document.hasFocus() && isTyping(document.activeElement)
      talkHeld.value = held && !open.value && (!typing || mouseShortcuts.includes(binding))
    }))
  }
  onScopeDispose(api.onOpenSettings(openSettings))
  onScopeDispose(api.onInfo(apply))
  void load()

  // Called in the room's setup scope, which ends before a new room can join.
  function bindRoom(connected: Ref<boolean>, state: Ref<MicState>, shortcut: () => void, talk: (held: boolean) => void) {
    toggleMic = shortcut
    function release() {
      talkHeld.value = false
    }
    function onFocus(event: FocusEvent) {
      const binding = info.value?.settings.talkShortcut
      if (binding && !mouseShortcuts.includes(binding) && isTyping(event.target)) release()
    }
    function onKey(event: KeyboardEvent) {
      const current = info.value
      if (!event.isTrusted || event.isComposing || event.defaultPrevented || open.value ||
        !current || !connected.value || isTyping(event.target)) return
      const { pushToTalk, talkShortcut, shortcut } = current.settings
      if (pushToTalk) {
        if (talkShortcut !== accelerator(event)) return
        event.preventDefault()
        // Without background access the focused window handles both edges.
        if (current.inputAccess !== 'global' && !event.repeat) talkHeld.value = true
      } else if (shortcut === accelerator(event) && (current.inputAccess || current.shortcutRegistered || current.shortcutPaused)) {
        event.preventDefault()
        if (event.repeat) return
        if (current.inputAccess) toggleMic?.()
        else pressShortcut()
      }
    }
    function onMouse(event: MouseEvent) {
      const current = info.value
      if (!current || !event.isTrusted || open.value || !connected.value) return
      const { pushToTalk, talkShortcut, shortcut } = current.settings
      if (mouseShortcut(event.button) !== (pushToTalk ? talkShortcut : shortcut)) return
      event.preventDefault()
      if (event.type === 'mouseup') release()
      else if (!pushToTalk) toggleMic?.()
      else if (current.inputAccess !== 'global') talkHeld.value = true
    }
    function onKeyUp(event: KeyboardEvent) {
      const current = info.value
      if (!talkHeld.value || !event.isTrusted || !current?.settings.pushToTalk) return
      const key = shortcutKey(event.code).replace(/(Left|Right)$/, '').replace('Meta', 'Command')
      if (current.settings.talkShortcut.split('+').includes(key)) release()
    }

    watch(talkHeld, talk, { flush: 'sync' })
    watch([open, () => info.value?.settings.pushToTalk, () => info.value?.settings.talkShortcut,
      () => info.value?.inputAccess], release, { flush: 'sync' })
    window.addEventListener('mousedown', onMouse, true)
    window.addEventListener('mouseup', onMouse, true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('blur', release)
    window.addEventListener('focusin', onFocus)
    watch([connected, state], ([connected, state]) => {
      if (!connected || (state !== 'live' && state !== 'muted')) release()
      api.reportRoom({ connected, state })
    }, { immediate: true })
    onScopeDispose(() => {
      window.removeEventListener('mousedown', onMouse, true)
      window.removeEventListener('mouseup', onMouse, true)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('blur', release)
      window.removeEventListener('focusin', onFocus)
      release()
      toggleMic = undefined
      api.reportRoom({ connected: false, state: 'waiting' })
    })
  }

  return { api, info, open, openSettings, shortcutMode, error, load, save, savingMode, setPushToTalk, requestInputAccess, bindRoom }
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
