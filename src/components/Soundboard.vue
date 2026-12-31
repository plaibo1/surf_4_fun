<script setup lang="ts">
import { shallowRef } from 'vue'
import { AudioLines, Volume2, VolumeX } from 'lucide-vue-next'
import Slider from '@/components/ui/slider/Slider.vue'
import type { SoundId } from '@/composables/useSoundboard'
import victory from '@/assets/sounds/victory.svg'
import applause from '@/assets/sounds/applause.svg'
import horn from '@/assets/sounds/horn.svg'
import crickets from '@/assets/sounds/crickets.svg'
import petrik from '@/assets/sounds/petrik.svg'

defineProps<{ active: SoundId | null, connected: boolean, deafened: boolean }>()
defineEmits<{ play: [id: SoundId] }>()
const volume = defineModel<number>('volume', { required: true })
const previousVolume = shallowRef(60)

const pads = [
  { id: 'victory', label: 'W', title: 'Победный клич', icon: victory },
  { id: 'applause', label: 'Браво', title: 'Аплодисменты', icon: applause },
  { id: 'horn', label: 'Гудок', title: 'Сигнальный гудок', icon: horn },
  { id: 'crickets', label: 'Сверчки', title: 'Стрекот сверчков', icon: crickets },
  { id: 'petrik', label: 'Петрик', title: 'Петрик', icon: petrik },
] as const

function setVolume(value: number) {
  if (volume.value > 0) previousVolume.value = volume.value
  volume.value = value
}
</script>

<template>
  <section class="soundboard @container" aria-labelledby="sounds-title">
    <div class="flex flex-wrap items-center justify-between gap-x-1">
      <h2 id="sounds-title" class="panel-heading">
        <AudioLines aria-hidden="true" /> <span>Звуки<span class="hidden @min-[305px]:inline"> комнаты</span></span>
      </h2>
      <div class="flex items-center gap-2 text-xs font-semibold text-(--room-muted)">
        <button type="button" class="flex h-9 min-w-8 items-center justify-center gap-2 rounded-xl px-1 hover:text-white"
          :aria-pressed="volume === 0" aria-label="Заглушить звуки комнаты у себя"
          :title="volume ? 'Заглушить только у себя' : 'Включить звуки у себя'"
          @click="setVolume(volume ? 0 : previousVolume)">
          <VolumeX v-if="volume === 0 || deafened" class="size-[18px]" />
          <Volume2 v-else class="size-[18px]" />
          <span class="hidden @min-[435px]:inline">У меня</span>
        </button>
        <Slider variant="volume" aria-label="Громкость звуков комнаты у меня" :model-value="[volume]"
          class="w-[clamp(64px,21cqw,124px)]" @update:model-value="setVolume($event[0] ?? 0)" />
        <span class="w-9 text-right tabular-nums">{{ volume }}%</span>
      </div>
    </div>
    <div class="pads">
      <button v-for="pad in pads" :key="pad.id" class="pad" type="button" :disabled="!connected"
        :title="pad.title + ' для всей комнаты'" :class="{ playing: active === pad.id }"
        @click="$emit('play', pad.id)">
        <img :src="pad.icon" alt="" width="32" height="32" draggable="false" />
        {{ pad.label }}
      </button>
    </div>
    <p v-if="deafened" class="mt-2 text-xs text-amber-200">У тебя отключён весь звук. Остальные слышат эффекты.</p>
  </section>
</template>

<style scoped>
.soundboard { padding: calc(var(--pad) - 7px) var(--pad) var(--pad) }
.pads {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: clamp(6px, 2cqw, 12px);
  margin-top: clamp(6px, 2cqw, 12px);
}
.pad {
  display: grid;
  touch-action: manipulation;
  place-items: center;
  align-content: center;
  gap: 7px;
  min-height: clamp(70px, 16cqw, 90px);
  border-radius: clamp(12px, 3cqw, 16px);
  color: #ebeef6;
  background: linear-gradient(#ffffff06, transparent), var(--room-control);
  border: 1px solid var(--room-border);
  box-shadow: inset 0 1px #ffffff08, 0 2px 0 var(--room-inset);
  font-size: clamp(10px, 3cqw, 13px);
  font-weight: 750;
}
.pad img { image-rendering: pixelated }
.pad:disabled { opacity: .6 }
.pad:hover:enabled { border-color: #ffffff30; background: var(--room-hover) }
.pad.playing, .pad:active:enabled { color: white; background: #234fd2; border-color: #5687ff }
@media (prefers-reduced-motion: no-preference) {
  .pad, .pad img { transition: transform .14s, border-color .14s }
  .pad:hover:enabled img { transform: translateY(-2px) }
  .pad:active:enabled { transform: translateY(2px); box-shadow: none }
  .playing img { animation: bounce .35s ease-in-out infinite alternate }
}
@keyframes bounce { to { transform: translateY(-3px) rotate(8deg) } }
</style>
