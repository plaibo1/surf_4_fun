<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowDown, ArrowUp, ChevronDown, Mic, MicOff, Play, VolumeX } from 'lucide-vue-next'
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'
import type { DesktopSettings } from '@/desktop-contract'
import type { MicSound, TalkSound } from '../../../desktop/src/talkSounds'
import { useDesktop } from '@/composables/useDesktop'
import { useSoundEffects } from '@/composables/useSoundEffects'
import DesktopRange from './DesktopRange.vue'
import DesktopSwitch from './DesktopSwitch.vue'

const props = defineProps<{ settings: DesktopSettings }>()
const { save, error } = useDesktop()!
const { playMicSound } = useSoundEffects()
const tab = ref('toggle')
const separateSounds = computed(() => props.settings.talkPressSound !== undefined)
const shortLabels: Record<TalkSound, string> = { drop: 'Капля', click: 'Щелчок', pulse: 'Импульс', off: 'Без звука' }
const modes = [
  {
    id: 'toggle', label: 'Обычный режим', volume: 'soundVolume',
    options: { classic: 'Классика', ...shortLabels },
    events: [
      { field: 'unmuteSoundStyle', enabled: 'unmuteSound', label: 'При включении', preview: 'Прослушать включение микрофона', icon: Mic, live: true },
      { field: 'muteSoundStyle', enabled: 'muteSound', label: 'При выключении', preview: 'Прослушать выключение микрофона', icon: MicOff, live: false },
    ],
  },
  {
    id: 'talk', label: 'Push-to-talk', volume: 'talkSoundVolume',
    options: shortLabels,
    events: [
      { field: 'talkPressSound', label: 'При нажатии', preview: 'Прослушать нажатие', icon: ArrowDown, live: true },
      { field: 'talkReleaseSound', label: 'При отпускании', preview: 'Прослушать отпускание', icon: ArrowUp, live: false },
    ],
  },
] as const
type SoundEvent = typeof modes[number]['events'][number]

// Browsing sound settings must never change how a live microphone works.
watch(() => props.settings.pushToTalk, enabled => {
  tab.value = enabled && separateSounds.value ? 'talk' : 'toggle'
}, { immediate: true })

function selected(item: SoundEvent): MicSound {
  if ('enabled' in item && !props.settings[item.enabled]) return 'off'
  return props.settings[item.field]
}

function preview(item: SoundEvent, sound = selected(item)) {
  const volume = 'enabled' in item ? props.settings.soundVolume : props.settings.talkSoundVolume
  playMicSound(item.live, sound, volume / 100)
}

async function choose(item: SoundEvent, event: Event) {
  const select = event.target as HTMLSelectElement
  const sound = select.value as MicSound
  // Keep the legacy on/off flag in sync without losing the last audible style.
  const patch: Partial<DesktopSettings> = {}
  if ('enabled' in item) {
    patch[item.enabled] = sound !== 'off'
    if (sound !== 'off') patch[item.field] = sound
  } else if (sound !== 'classic') {
    patch[item.field] = sound
  }
  const saving = save(patch)
  preview(item, sound)
  await saving
  if (error.value) select.value = selected(item)
}
</script>

<template>
  <TabsRoot v-model="tab" class="space-y-3 border-t border-white/10 pt-5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="font-semibold">Звуки</h3>
      <TabsList v-if="separateSounds" aria-label="Звуки микрофона"
        class="flex rounded-[12px] bg-black/40 p-1">
        <TabsTrigger v-for="mode in modes" :key="mode.id" :value="mode.id"
          class="min-h-8 cursor-pointer rounded-[9px] px-3 text-xs font-medium text-zinc-400 hover:text-white focus-visible:outline-blue-400 data-[state=active]:bg-white/10 data-[state=active]:text-white">
          {{ mode.label }}
        </TabsTrigger>
      </TabsList>
    </div>
    <TabsContent v-for="mode in modes" :key="mode.id" :value="mode.id" class="space-y-2">
      <template v-if="mode.id === 'toggle' && settings.muteSoundStyle === undefined">
        <DesktopSwitch label="При включении микрофона" :checked="settings.unmuteSound" @change="save({ unmuteSound: $event })" />
        <DesktopSwitch label="При выключении микрофона" :checked="settings.muteSound" @change="save({ muteSound: $event })" />
      </template>
      <template v-else>
        <p class="text-xs leading-5 text-zinc-400">При выборе звук проиграется только для вас. Состояние микрофона не изменится.</p>
        <div v-for="item in mode.events" :key="item.field" class="flex items-center gap-2">
          <label class="flex flex-1 items-center gap-2 text-sm">
            <component :is="item.icon" class="size-4 text-zinc-400" aria-hidden="true" />
            {{ item.label }}
            <span class="relative ml-auto">
              <select :value="selected(item)" @change="choose(item, $event)"
                class="h-9 w-32 cursor-pointer appearance-none rounded-[10px] bg-white/5 pr-8 pl-3 text-[13px] ring-1 ring-white/10 hover:bg-white/10 focus-visible:outline-blue-400 sm:w-40">
                <option v-for="(name, id) in mode.options" :key="id" :value="id" class="bg-zinc-900">{{ name }}</option>
              </select>
              <ChevronDown class="pointer-events-none absolute top-2.5 right-2.5 size-4 text-zinc-400" aria-hidden="true" />
            </span>
          </label>
          <button type="button" :aria-label="item.preview" :title="item.preview"
            class="grid size-9 place-items-center rounded-[10px] bg-blue-500/15 text-blue-300 transition-colors enabled:cursor-pointer enabled:hover:bg-blue-500/25 focus-visible:outline-blue-400 disabled:bg-white/5 disabled:text-zinc-500"
            :disabled="selected(item) === 'off' || !settings[mode.volume]" @click="preview(item)">
            <VolumeX v-if="selected(item) === 'off' || !settings[mode.volume]" class="size-4" aria-hidden="true" />
            <Play v-else class="size-3.5 fill-current" aria-hidden="true" />
          </button>
        </div>
      </template>
      <DesktopRange label="Громкость" unit="%" :value="settings[mode.volume]" :min="0" :max="100" @change="save({ [mode.volume]: $event })" />
    </TabsContent>
  </TabsRoot>
</template>
