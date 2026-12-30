<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { CircleCheck, CircleAlert, RotateCcw } from 'lucide-vue-next'
import type { DesktopInfo } from '@/desktop-contract'
import { accelerator, useDesktop } from '@/composables/useDesktop'
import Button from '@/components/ui/button/Button.vue'
import DesktopSwitch from './DesktopSwitch.vue'
import DesktopRange from './DesktopRange.vue'
import ShortcutKeys from './ShortcutKeys.vue'

const props = defineProps<{ info: DesktopInfo }>()
const { save, shortcutMode: mode } = useDesktop()!
const settings = computed(() => props.info.settings)
const mac = computed(() => props.info.platform === 'darwin')
const invalid = ref('')
const pending = ref('')
const saving = computed(() => !!pending.value)

async function assign(shortcut: string) {
  mode.value = 'idle'
  pending.value = shortcut
  await save({ shortcut })
  pending.value = ''
}

function testShortcut() {
  if (!props.info.shortcutRegistered) {
    void assign(settings.value.shortcut)
    return
  }
  mode.value = mode.value === 'testing' ? 'idle' : 'testing'
}

function record(event: KeyboardEvent) {
  if (mode.value !== 'recording') return
  if (event.code === 'Tab') {
    mode.value = 'idle'
    return
  }
  event.preventDefault()
  event.stopPropagation()
  if (event.code === 'Escape') {
    mode.value = 'idle'
    return
  }
  if (event.repeat || event.isComposing || /^(Shift|Control|Alt|Meta)(Left|Right)$/.test(event.code)) return

  // Keep the physical key stable when switching between Russian and English.
  const key = event.code.replace(/^(Key|Digit)/, '')
  const functionKey = /^F([1-9]|1\d|2[0-4])$/.test(key)
  if (event.metaKey && !mac.value) {
    invalid.value = 'Выберите сочетание без клавиши Windows.'
    return
  }
  if (!functionKey && (!/^[A-Z0-9]$/.test(key) || !(event.ctrlKey || event.metaKey || event.altKey))) {
    invalid.value = mac.value
      ? 'Добавьте ⌘, Ctrl или ⌥ к букве или цифре. Можно выбрать F1–F24.'
      : 'Добавьте Ctrl или Alt к букве или цифре. Можно выбрать F1–F24.'
    return
  }
  if (key === 'M' && !event.altKey && !event.shiftKey) {
    invalid.value = 'Сочетание занято тотальным мутом. Добавьте Shift или Alt.'
    return
  }
  void assign(accelerator(event))
}

function cancelRecording() {
  if (mode.value === 'recording') mode.value = 'idle'
}

watch(mode, () => { invalid.value = '' })
onMounted(() => {
  window.addEventListener('keydown', record, true)
  window.addEventListener('blur', cancelRecording)
})
onUnmounted(() => {
  window.removeEventListener('keydown', record, true)
  window.removeEventListener('blur', cancelRecording)
  mode.value = 'idle'
})
</script>

<template>
  <div class="space-y-5">
    <section>
      <h3 class="font-semibold">Глобальная горячая клавиша</h3>
      <p class="mt-1 text-xs leading-5 text-zinc-400">Включайте и выключайте микрофон, оставаясь в игре.</p>

      <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
        <ShortcutKeys :shortcut="pending || settings.shortcut" :mac="mac" :recording="mode === 'recording'" />
        <div class="flex gap-2">
          <Button class="rounded-xl" :disabled="saving" @click="mode = mode === 'recording' ? 'idle' : 'recording'">
            {{ mode === 'recording' ? 'Отмена' : 'Изменить' }}
          </Button>
          <Button variant="secondary" size="icon" class="rounded-xl" :disabled="saving || mode === 'recording'"
            :title="'Сбросить на ' + info.defaultShortcut" aria-label="Сбросить сочетание"
            @click="assign(info.defaultShortcut)">
            <RotateCcw aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div role="status" class="flex min-h-8 items-center gap-1.5 leading-5">
          <template v-if="mode === 'recording'">
            <span v-if="invalid" class="text-amber-300">{{ invalid }}</span>
            <span v-else class="text-zinc-400">Esc — отменить запись</span>
          </template>
          <template v-else-if="!info.shortcutRegistered">
            <CircleAlert class="size-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span class="text-amber-300">Сочетание недоступно. Проверьте его в расширении Chrome или выберите другое.</span>
          </template>
          <span v-else-if="mode === 'testing'" class="max-w-72 text-blue-200">
            Перейдите в другую программу и нажмите сочетание. Микрофон останется в текущем состоянии.
          </span>
          <template v-else>
            <CircleCheck class="size-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span class="text-emerald-300">{{ mode === 'confirmed' ? 'Команда получена' : 'Сочетание зарегистрировано' }}</span>
          </template>
        </div>
        <Button v-if="mode !== 'recording'" size="sm" variant="ghost" class="rounded-lg text-blue-300"
          :disabled="saving" @click="testShortcut">
          {{ !info.shortcutRegistered ? 'Повторить' : mode === 'testing' ? 'Отмена' : 'Проверить сочетание' }}
        </Button>
      </div>
    </section>

    <section class="space-y-2 border-t border-white/10 pt-5">
      <h3 class="font-semibold">Звуки переключения</h3>
      <p class="text-xs leading-5 text-zinc-400">
        Для глобальной горячей клавиши и {{ mac ? 'строки меню' : 'трея' }}.
      </p>
      <DesktopSwitch label="При включении микрофона" :checked="settings.unmuteSound" @change="save({ unmuteSound: $event })" />
      <DesktopSwitch label="При выключении микрофона" :checked="settings.muteSound" @change="save({ muteSound: $event })" />
      <DesktopRange label="Громкость" unit="%" :value="settings.soundVolume" :min="0" :max="100" @change="save({ soundVolume: $event })" />
    </section>
  </div>
</template>
