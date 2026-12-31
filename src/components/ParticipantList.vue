<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef } from 'vue'
import JamalikAvatar from '@/components/download/JamalikAvatar.vue'
import Slider from '@/components/ui/slider/Slider.vue'
import { HeadphoneOff, MicOff, Mic, Link2, Check } from 'lucide-vue-next'
import type { Participant } from '@/composables/useVoiceRoom'

const props = defineProps<{
  participants: (Participant & { isSpeaking: boolean; audioLevel: number })[]
  copied: boolean
}>()

const emit = defineEmits<{
  setVolume: [id: string, volume: number]
  copyLink: []
}>()

const tapped = shallowRef(false)
const awake = computed(() => props.copied || tapped.value)
let sleepTimer: number | undefined

function wakeUp() {
  window.clearTimeout(sleepTimer)
  tapped.value = true
  sleepTimer = window.setTimeout(() => { tapped.value = false }, 2400)
}

onBeforeUnmount(() => window.clearTimeout(sleepTimer))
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
    <button type="button" class="nap" :class="{ awake }" aria-label="Разбудить Джамалика" @click="wakeUp">
      <span class="cloud-edge" aria-hidden="true">
        <JamalikAvatar class="jamalik" :mood="awake ? 'idle' : 'sleepy'" />
      </span>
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
.nap {
  position: absolute;
  right: 5%;
  bottom: 4%;
  width: min(32%, var(--list-height), 156px);
  aspect-ratio: 1;
  border-radius: 50%;
  touch-action: manipulation;
}
/* Clip only the character so the sky fades into the card just once. */
.cloud-edge {
  display: block;
  clip-path: polygon(0 -20%, 100% -20%, 100% 70%, 82% 70%, 82% 73%, 73% 73%, 73% 76%,
    64% 76%, 64% 78%, 48% 78%, 48% 76%, 37% 76%, 37% 73%, 24% 73%, 24% 75%, 0 75%);
}
.nap .jamalik { width: 100%; rotate: 12deg; translate: 0 6% }
.nap.awake .jamalik { rotate: -4deg; translate: 0 -7% }
.nap:not(.awake)::before,
.nap:not(.awake)::after {
  content: '';
  position: absolute;
  left: 86%;
  top: 27%;
  width: 8%;
  aspect-ratio: 1;
  background: #e6edff;
  clip-path: polygon(0 0, 100% 0, 100% 40%, 80% 40%, 80% 60%, 60% 60%, 60% 80%, 100% 80%,
    100% 100%, 0 100%, 0 60%, 20% 60%, 20% 40%, 40% 40%, 40% 20%, 0 20%);
}
.nap:not(.awake)::after { left: 94%; top: 12%; width: 11% }
@media (prefers-reduced-motion: no-preference) {
  .nap .jamalik { transition: translate .45s ease-out, rotate .45s ease-out }
  .nap.awake .jamalik { transition-duration: .25s }
  .nap::before, .nap::after { animation: snooze 3s ease-in-out infinite alternate }
  .nap::after { animation-delay: -1s }
}
@keyframes snooze { to { translate: 12% -25%; opacity: .55 } }
.waiting::after {
  content: '';
  position: absolute;
  inset: 0 0 0 auto;
  width: min(84%, 470px);
  z-index: -1;
  background: url('@/assets/room-dawn.webp') 60% 27% / cover no-repeat;
  image-rendering: pixelated;
  mask-image: linear-gradient(90deg, transparent 5%, #00000008 20%, #00000017 30%,
    #00000038 40%, #0000006b 50%, #000000a6 60%, #000000d9 70%, #000000f7 80%, #000 90%);
}
@container (width < 440px) {
  .waiting { padding-inline: 12px }
  .waiting button { font-size: 12px; gap: 5px }
  .waiting::after { width: 72%; background-position: 64% center }
}
</style>
