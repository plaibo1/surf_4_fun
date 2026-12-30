<script setup lang="ts">
import { computed, ref } from 'vue'
import { Eye, Mic, MicOff, Move } from 'lucide-vue-next'
import type { DesktopInfo, DesktopSettings } from '@/desktop-contract'
import { useDesktop } from '@/composables/useDesktop'
import Button from '@/components/ui/button/Button.vue'
import DesktopSwitch from './DesktopSwitch.vue'
import DesktopRange from './DesktopRange.vue'
import '../../../desktop/ui/indicator.css'

const props = defineProps<{ info: DesktopInfo }>()
const { api, save } = useDesktop()!
const settings = computed(() => props.info.settings)
const positions = [
  ['top-left', 'Слева сверху'], ['top', 'Сверху'], ['top-right', 'Справа сверху'],
  ['left', 'Слева'], ['right', 'Справа'],
  ['bottom-left', 'Слева снизу'], ['bottom', 'Снизу'], ['bottom-right', 'Справа снизу'],
] as const
const labels = { icon: 'Значок', plain: 'Без фона', label: 'С подписью' }
const styles = computed(() => props.info.overlayStyles ?? ['icon', 'label'] as const)
const size = ref<number>()
const opacity = ref<number>()

async function commitSize(overlaySize: number) {
  await save({ overlaySize })
  size.value = undefined
}
async function commitOpacity(overlayOpacity: number) {
  await save({ overlayOpacity })
  opacity.value = undefined
}

const mode = computed({
  get: () => settings.value.overlayMode,
  set: (overlayMode: DesktopSettings['overlayMode']) => { void save({ overlayMode }) },
})
const display = computed({
  get: () => props.info.displays.some(d => d.id === settings.value.displayId) ? settings.value.displayId : null,
  set: (displayId: number | null) => { void save({ displayId }) },
})
</script>

<template>
  <div class="space-y-4">
    <DesktopSwitch label="Показывать оверлей" :checked="settings.overlayEnabled" @change="save({ overlayEnabled: $event })" />
    <p v-if="!settings.overlayEnabled" class="text-sm leading-5 text-zinc-400">
      Оверлей скрыт. Горячая клавиша и звуковые сигналы работают независимо от него.
    </p>

    <template v-else>
      <section aria-label="Вид индикатора">
        <div class="samples grid min-h-28 grid-cols-2 items-center justify-items-center rounded-[16px] border border-white/10"
          :style="{ '--mic-size': (size ?? settings.overlaySize) + 'px', '--strength': (opacity ?? settings.overlayOpacity) / 100 }">
          <div class="surf-indicator" data-state="live" :data-style="settings.overlayStyle" role="img" aria-label="Микрофон включён">
            <Mic class="glyph" :stroke-width="2.4" />
            <span v-if="settings.overlayStyle === 'label'" class="caption">Включён</span>
          </div>
          <div class="surf-indicator" data-state="muted" :data-style="settings.overlayStyle" role="img" aria-label="Микрофон выключен">
            <MicOff class="glyph" :stroke-width="2.4" />
            <span v-if="settings.overlayStyle === 'label'" class="caption">Выключен</span>
          </div>
        </div>
        <div role="group" aria-label="Стиль оверлея" class="mt-2 flex gap-1">
          <button v-for="style in styles" :key="style" type="button" :aria-pressed="settings.overlayStyle === style"
            class="h-9 flex-1 cursor-pointer rounded-xl border border-transparent text-xs font-medium text-zinc-400 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-blue-400 aria-pressed:border-blue-400/35 aria-pressed:bg-blue-500/15 aria-pressed:text-blue-200"
            @click="save({ overlayStyle: style })">
            {{ labels[style] }}
          </button>
        </div>
      </section>

      <div>
        <DesktopRange label="Размер" unit=" px" :value="settings.overlaySize" :min="20" :max="64"
          @preview="size = $event" @change="commitSize" />
        <DesktopRange label="Непрозрачность" unit="%" :value="settings.overlayOpacity" :min="20" :max="100"
          @preview="opacity = $event" @change="commitOpacity" />
      </div>

      <div class="grid grid-cols-[2fr_3fr] items-center gap-5 border-t border-white/10 pt-4">
        <div role="group" aria-label="Расположение оверлея"
          class="relative grid h-28 grid-cols-3 grid-rows-3 rounded-[14px] border border-white/20 bg-black/40 p-0.5">
          <button v-for="([position, title], index) in positions" :key="position" type="button" :title="title"
            :aria-label="title" :aria-pressed="settings.overlayPosition === position"
            class="group grid cursor-pointer place-items-center rounded-lg hover:bg-white/5 focus-visible:outline-blue-400"
            :class="{ 'col-start-3': index === 4 }" @click="save({ overlayPosition: position })">
            <span class="size-2 rounded-full bg-zinc-600 group-hover:bg-zinc-300 group-aria-pressed:bg-blue-400 group-aria-pressed:ring-4 group-aria-pressed:ring-blue-400/25" />
          </button>
          <span v-if="settings.overlayPosition === 'custom'" aria-hidden="true"
            class="pointer-events-none absolute size-2 -translate-1/2 rounded-full bg-blue-400 ring-4 ring-blue-400/25"
            :style="{ left: 7 + settings.overlayX * 86 + '%', top: 10 + settings.overlayY * 80 + '%' }" />
        </div>
        <div class="grid min-w-0 gap-2 text-xs text-zinc-400">
          <label>
            Видимость
            <select v-model="mode">
              <option value="always">Всегда в комнате</option>
              <option value="muted">Только в муте</option>
              <option value="temporary">На 3 с при смене статуса</option>
            </select>
          </label>
          <label>
            Монитор
            <select v-model="display">
              <option :value="null">Основной</option>
              <option v-for="monitor in info.displays" :key="monitor.id" :value="monitor.id">{{ monitor.label }}</option>
            </select>
          </label>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <Button class="grow rounded-xl" @click="api.previewOverlay()"><Eye aria-hidden="true" />Предпросмотр</Button>
        <Button class="grow rounded-xl" variant="secondary" @click="api.moveOverlay()"><Move aria-hidden="true" />Переместить</Button>
      </div>
      <p class="text-xs leading-5 text-zinc-400">
        <span v-if="settings.overlayPosition === 'custom'" class="text-blue-300">Позиция задана вручную.</span>
        Выберите точку на схеме или нажмите «Переместить» и перетащите индикатор в течение 15 секунд.
      </p>
    </template>
  </div>
</template>

<style scoped>
.samples {
  background:
    linear-gradient(90deg, transparent calc(50% - .5px), #ffffff19 50%, transparent calc(50% + .5px)),
    radial-gradient(#ffffff16 .8px, transparent 1px) center / 12px 12px,
    linear-gradient(125deg, #303f57, #1d273b 54%, #343146);
}
.surf-indicator { opacity: var(--strength) }
select {
  display: block;
  width: 100%;
  margin-top: 0.25rem;
  padding: 0.5rem;
  border: 1px solid rgb(255 255 255 / 12%);
  border-radius: 0.65rem;
  color-scheme: dark;
  color: #fafafa;
  background: #171a22;
  cursor: pointer;
  font-size: 0.875rem;
}
</style>
