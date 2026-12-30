<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref, shallowRef } from 'vue'
import { accelerator, useDesktop } from '@/composables/useDesktop'

const props = defineProps<{ shortcut: string, mac: boolean, recording: boolean }>()
const { api } = useDesktop()!
const macLabels: Record<string, string> = { Control: '⌃', Command: '⌘', Alt: '⌥', Shift: '⇧' }
const modifiers = shallowRef<string[]>([])
const heldKey = ref('')
const flash = ref(false)
let timer: number | undefined

const keys = computed(() => props.recording ? modifiers.value : props.shortcut.split('+'))

function label(key: string) {
  if (props.mac) return macLabels[key] ?? key
  return key === 'Control' ? 'Ctrl' : key
}

function highlight(event: KeyboardEvent) {
  if (!event.code || event.isComposing || event.repeat) return
  const parts = accelerator(event).split('+')
  const key = parts.pop()!
  modifiers.value = parts
  if (event.type === 'keydown') {
    if (props.recording || keys.value.includes(key)) heldKey.value = key
  } else if (key === heldKey.value || event.code.startsWith('Meta')) {
    // macOS may omit keyup for the main key while Command is held.
    heldKey.value = ''
  }
}

// A global shortcut can be consumed by the OS before keydown reaches the window.
onScopeDispose(api.onMicShortcut(source => {
  if (source !== 'shortcut') return
  flash.value = true
  window.clearTimeout(timer)
  timer = window.setTimeout(() => { flash.value = false }, 180)
}))

function reset() {
  window.clearTimeout(timer)
  flash.value = false
  heldKey.value = ''
  modifiers.value = []
}

onMounted(() => {
  window.addEventListener('keydown', highlight, true)
  window.addEventListener('keyup', highlight, true)
  window.addEventListener('blur', reset)
})
onScopeDispose(() => {
  window.removeEventListener('keydown', highlight, true)
  window.removeEventListener('keyup', highlight, true)
  window.removeEventListener('blur', reset)
  reset()
})
</script>

<template>
  <div class="flex min-h-[50px] items-center gap-1.5 select-none" aria-live="polite">
    <span v-if="!keys.length" class="text-sm font-medium text-blue-300">Нажмите сочетание…</span>
    <span v-else class="sr-only">{{ keys.join(' + ') }}</span>
    <template v-for="(key, index) in keys" :key="key">
      <span v-if="index" class="text-sm text-zinc-500" aria-hidden="true">+</span>
      <kbd aria-hidden="true" :title="key" :class="{
        primary: !recording && index === keys.length - 1,
        pressed: flash || modifiers.includes(key) || heldKey === key,
        long: label(key).length > 1,
      }">
        <span>{{ label(key) }}</span>
      </kbd>
    </template>
  </div>
</template>

<style scoped>
kbd {
  --edge: #939fb4;
  border-radius: 11px;
  padding-bottom: 4px;
  background: linear-gradient(transparent 50%, var(--edge) 50%);
  box-shadow: 0 4px 7px #0006;
  color: #1c273c;
  font: 600 21px/1 system-ui, sans-serif;
}
kbd > span {
  display: grid;
  place-items: center;
  min-width: 48px;
  height: 42px;
  padding-inline: 10px;
  border-radius: inherit;
  background: linear-gradient(#f9fbff, #dce4f1);
  box-shadow: inset 0 1px #fff, inset 0 -1px #0001;
}
.long { font-size: 15px }
.primary {
  --edge: #103da9;
  color: white;
  font-weight: 700;
}
.primary > span {
  background: linear-gradient(#3f80fc, #1455df);
  box-shadow: inset 0 1px #84b5ff, inset 0 -1px #0001;
}
.pressed > span {
  transform: translateY(4px);
  filter: brightness(.86);
  box-shadow: inset 0 2px 6px #0003;
}
@media (prefers-reduced-motion: no-preference) {
  kbd > span { transition: transform 110ms ease-out }
  .pressed > span { transition-duration: 55ms }
}
</style>
