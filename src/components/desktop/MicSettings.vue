<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { CircleCheck, CircleAlert, RotateCcw } from 'lucide-vue-next'
import type { DesktopInfo } from '@/desktop-contract'
import { accelerator, useDesktop } from '@/composables/useDesktop'
import { defaultTalkShortcut, isSupportedShortcut, isTypingShortcut, mouseShortcut, mouseShortcuts, usesKeyMonitor } from '../../../desktop/src/accelerators'
import Button from '@/components/ui/button/Button.vue'
import DesktopSwitch from './DesktopSwitch.vue'
import DesktopRange from './DesktopRange.vue'
import ShortcutKeys from './ShortcutKeys.vue'

const props = defineProps<{ info: DesktopInfo }>()
const { api, save, savingMode, setPushToTalk, requestInputAccess, shortcutMode: mode } = useDesktop()!
const settings = computed(() => props.info.settings)
const mac = computed(() => props.info.platform === 'darwin')
const pushToTalk = computed(() => settings.value.pushToTalk)
const binding = computed(() => pushToTalk.value ? settings.value.talkShortcut : settings.value.shortcut)
const resetKey = computed(() => pushToTalk.value ? defaultTalkShortcut : props.info.defaultShortcut)
const invalid = ref('')
const pending = ref('')
const saving = computed(() => !!pending.value || savingMode.value)
const available = computed(() => props.info.shortcutRegistered || props.info.shortcutPaused)
const monitored = computed(() => !!props.info.inputAccess)
const needsUpdate = ref(false)
const statusText = computed(() => {
  if (mode.value === 'confirmed') return 'Команда получена'
  if (monitored.value) return 'Работает и в фоне'
  return props.info.shortcutPaused ? 'Сохранено для комнаты' : 'Сочетание зарегистрировано'
})

async function assign(shortcut: string) {
  mode.value = 'idle'
  pending.value = shortcut
  await save(pushToTalk.value ? { talkShortcut: shortcut } : { shortcut })
  pending.value = ''
}

function testShortcut() {
  if (!available.value && mode.value !== 'testing') {
    void assign(binding.value)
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

  needsUpdate.value = false
  const shortcut = accelerator(event)
  if (event.metaKey && !mac.value) {
    invalid.value = 'Выберите сочетание без клавиши Windows.'
    return
  }
  if (!api.onShortcutState && (usesKeyMonitor(shortcut) || shortcut === 'Control+M' || shortcut === 'Command+M')) {
    needsUpdate.value = true
    invalid.value = 'Чтобы назначить это сочетание, обновите приложение.'
    return
  }
  if (!isSupportedShortcut(shortcut, mac.value, pushToTalk.value)) {
    invalid.value = 'Выберите букву, цифру, [ или ], пробел или F1–F' + (mac.value ? 20 : 24) + '.'
    return
  }
  if (isTypingShortcut(shortcut) && !api.setShortcutTest) {
    needsUpdate.value = true
    invalid.value = 'Для Shift с буквой или цифрой обновите приложение до 0.1.1.'
    return
  }
  void assign(shortcut)
}

function recordMouse(event: MouseEvent) {
  if (mode.value !== 'recording' || !api.onShortcutState) return
  const button = mouseShortcut(event.button)
  if (!button) return
  event.preventDefault()
  event.stopPropagation()
  void assign(button)
}

function cancelRecording() {
  if (mode.value === 'recording') mode.value = 'idle'
}

watch(mode, () => {
  invalid.value = ''
  needsUpdate.value = false
})
onMounted(() => {
  window.addEventListener('keydown', record, true)
  window.addEventListener('mousedown', recordMouse, true)
  window.addEventListener('blur', cancelRecording)
})
onUnmounted(() => {
  window.removeEventListener('keydown', record, true)
  window.removeEventListener('mousedown', recordMouse, true)
  window.removeEventListener('blur', cancelRecording)
  mode.value = 'idle'
})
</script>

<template>
  <div class="space-y-5">
    <section>
      <DesktopSwitch v-if="api.onShortcutState" label="Push-to-talk" :checked="pushToTalk" :disabled="saving" @change="setPushToTalk" />
      <h3 v-else class="font-semibold">Глобальная горячая клавиша</h3>
      <p v-if="api.onShortcutState" class="mt-1 text-xs leading-5 text-zinc-400">
        {{ pushToTalk ? 'Удерживайте кнопку, чтобы говорить.' : 'Говорите без клавиш. Горячая клавиша нужна только для включения и выключения микрофона.' }}
        Можно выбрать одну клавишу, например [ или ], сочетание или кнопку мыши.
      </p>
      <p v-else class="mt-1 text-xs leading-5 text-zinc-400">
        Удерживайте {{ mac ? '⌘, Ctrl, ⌥ или Shift' : 'Ctrl, Alt или Shift' }} и нажмите букву, цифру или F1–F24.
      </p>

      <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
        <ShortcutKeys :shortcut="pending || binding" :mac="mac" :recording="mode === 'recording'" />
        <div class="flex gap-2">
          <Button class="rounded-xl" :disabled="saving" @click="mode = mode === 'recording' ? 'idle' : 'recording'">
            {{ mode === 'recording' ? 'Отмена' : 'Изменить' }}
          </Button>
          <Button variant="secondary" size="icon" class="rounded-xl" :disabled="saving || mode === 'recording'"
            :title="'Сбросить на ' + resetKey" aria-label="Сбросить сочетание"
            @click="assign(resetKey)">
            <RotateCcw aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div v-if="api.onShortcutState" class="mt-3 flex flex-wrap gap-2">
        <Button v-for="button in mouseShortcuts" :key="button" size="sm" :variant="binding === button ? 'default' : 'secondary'"
          :aria-pressed="binding === button" :disabled="saving" class="rounded-lg" @click="assign(button)">
          {{ button === 'Mouse3' ? 'Mouse 3 · Колесо' : button.replace('Mouse', 'Mouse ') }}
        </Button>
      </div>

      <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div role="status" class="flex min-h-8 items-center gap-1.5 leading-5">
          <span v-if="saving" class="text-zinc-400">Сохраняем…</span>
          <template v-else-if="mode === 'recording'">
            <span v-if="invalid" class="text-amber-300">{{ invalid }}</span>
            <span v-else class="text-zinc-400">{{ api.onShortcutState ? 'Нажмите клавишу или кнопку мыши.' : 'Например, Shift + V.' }} Esc — отмена.</span>
            <button v-if="needsUpdate" type="button" class="shrink-0 cursor-pointer text-blue-300 underline"
              @click="cancelRecording(); api.checkUpdates()">Обновить</button>
          </template>
          <template v-else-if="monitored && !available">
            <CircleAlert class="size-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span class="text-amber-300">{{ info.inputAccess === 'permission' ? 'Для клавиатуры нет доступа в фоне.' : 'Работает только в окне Surf 4 Fun.' }}</span>
          </template>
          <template v-else-if="!available">
            <CircleAlert class="size-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span class="text-amber-300">Сочетание недоступно. Проверьте его в расширении Chrome или выберите другое.</span>
          </template>
          <span v-else-if="mode === 'testing'" class="max-w-72 text-blue-200">
            Перейдите в другую программу и нажмите сочетание. Микрофон останется в текущем состоянии.
          </span>
          <template v-else>
            <CircleCheck class="size-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span class="text-emerald-300">{{ statusText }}</span>
          </template>
        </div>
        <Button v-if="mode !== 'recording' && info.inputAccess === 'permission'"
          size="sm" variant="ghost" class="rounded-lg text-blue-300" @click="requestInputAccess">
          Разрешить в фоне
        </Button>
        <Button v-else-if="mode !== 'recording' && (!monitored || available)" size="sm" variant="ghost" class="rounded-lg text-blue-300"
          :disabled="saving" @click="testShortcut">
          {{ mode === 'testing' ? 'Отмена' : !available ? 'Повторить' : 'Проверить сочетание' }}
        </Button>
      </div>
      <p v-if="info.inputAccess === 'permission'" class="mt-1 text-xs leading-5 text-zinc-400">
        Для клавиатуры включите «Мониторинг ввода» в настройках конфиденциальности macOS. Кнопки мыши можно использовать без этого разрешения.
      </p>
      <p v-else-if="monitored && available && !mouseShortcuts.includes(binding)" class="mt-1 text-xs leading-5 text-zinc-400">
        Во время звонка эта клавиша {{ pushToTalk ? 'включает' : 'переключает' }} микрофон и в других программах, даже при наборе текста. В чате Surf 4 Fun можно печатать как обычно.
      </p>
      <p v-else-if="!pushToTalk && isTypingShortcut(binding)" class="mt-1 text-xs leading-5 text-zinc-400">
        Во время звонка это сочетание может перехватываться в других программах. В чате Surf 4 Fun можно печатать как обычно.
      </p>
    </section>

    <section class="space-y-2 border-t border-white/10 pt-5">
      <h3 class="font-semibold">Звуки переключения</h3>
      <p class="text-xs leading-5 text-zinc-400">
        <template v-if="pushToTalk">При нажатии и отпускании клавиши.</template>
        <template v-else>Для глобальной горячей клавиши и {{ mac ? 'строки меню' : 'трея' }}.</template>
      </p>
      <DesktopSwitch label="При включении микрофона" :checked="settings.unmuteSound" @change="save({ unmuteSound: $event })" />
      <DesktopSwitch label="При выключении микрофона" :checked="settings.muteSound" @change="save({ muteSound: $event })" />
      <DesktopRange label="Громкость" unit="%" :value="settings.soundVolume" :min="0" :max="100" @change="save({ soundVolume: $event })" />
    </section>
  </div>
</template>
