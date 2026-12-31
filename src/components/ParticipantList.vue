<script setup lang="ts">
import Slider from '@/components/ui/slider/Slider.vue'
import { HeadphoneOff, MicOff, Mic, Link2, Check } from 'lucide-vue-next'
import type { Participant } from '@/composables/useVoiceRoom'

defineProps<{
  participants: (Participant & { isSpeaking: boolean; audioLevel: number })[]
  copied: boolean
}>()

const emit = defineEmits<{
  setVolume: [id: string, volume: number]
  copyLink: []
}>()
</script>

<template>
  <ul v-if="participants.length" class="peers">
    <li v-for="p in participants" :key="p.id" class="flex items-center gap-3">
      <div class="grid size-10 shrink-0 place-items-center rounded-[14px] bg-(--room-hover) font-extrabold text-slate-100"
        :class="{ 'ring-2 ring-emerald-400': p.isSpeaking }"
        :style="{ transform: 'scale(' + (1 + p.audioLevel * 0.1) + ')' }">
        {{ p.userName.charAt(0).toUpperCase() }}
      </div>
      <span class="min-w-0 flex-1 truncate text-sm font-bold" :title="p.userName">{{ p.userName }}</span>
      <HeadphoneOff v-if="p.muteStatus?.isTotalMuted" aria-label="Звук отключён" class="size-4 shrink-0 text-rose-400" />
      <MicOff v-else-if="p.muteStatus?.isMuted" aria-label="Микрофон выключен" class="size-4 shrink-0 text-rose-400" />
      <Mic v-else aria-label="Микрофон включён" class="size-4 shrink-0" :class="p.isSpeaking ? 'text-emerald-300' : 'text-slate-400'" />
      <Slider :aria-label="'Громкость ' + p.userName" :model-value="[p.volume]" class="w-[28%]"
        @update:model-value="emit('setVolume', p.id, $event[0] ?? 100)" />
      <span class="w-9 text-right text-xs text-(--room-muted) tabular-nums">{{ p.volume }}%</span>
    </li>
  </ul>

  <div v-else class="waiting">
    <p>Ждём друзей</p>
    <button type="button" class="mt-1 flex min-h-9 items-center gap-2 rounded-lg text-sm font-bold text-[#91b2ff] hover:text-white"
      @click="emit('copyLink')">
      <Check v-if="copied" class="size-4 text-emerald-300" />
      <Link2 v-else class="size-4" />
      {{ copied ? 'Ссылка скопирована' : 'Скопировать ссылку' }}
    </button>
  </div>
</template>

<style scoped>
.peers { min-height: min(var(--list-height), 90px); max-height: max(30dvh, 190px); overflow-y: auto }
.peers li { margin-inline: 5px; padding: 10px 6px }
.peers li + li { border-top: 1px solid #ffffff0f }
.waiting {
  min-height: var(--list-height);
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  overflow: hidden;
  border-radius: 16px;
  padding: clamp(12px, 3cqw, 20px);
  background: var(--room-inset);
}
.waiting p { font: 650 clamp(14px, 3cqw, 18px)/1.4 'Unbounded Variable', sans-serif; letter-spacing: -.035em }
.waiting::after {
  content: '';
  position: absolute;
  inset: 0 0 0 auto;
  width: min(74%, 420px);
  z-index: -1;
  background: url('@/assets/room-dawn.webp') 60% 27% / cover no-repeat;
  image-rendering: pixelated;
  mask-image: linear-gradient(90deg, transparent, #0003 23%, #000 65%);
}
@container (width < 440px) {
  .waiting { padding-inline: 12px }
  .waiting button { font-size: 12px; gap: 5px }
  .waiting::after { width: 60%; background-position: 64% center }
}
</style>
