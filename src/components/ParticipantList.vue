<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef } from 'vue'
import JamalikAvatar from '@/components/download/JamalikAvatar.vue'
import ParticipantRow from '@/components/ParticipantRow.vue'
import { Link2, Check } from 'lucide-vue-next'
import type { RoomParticipant } from '@/composables/useVoiceRoom'

const props = defineProps<{
  participants: RoomParticipant[]
  copied: boolean
  tiles: boolean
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
  <ul v-if="participants.length" class="peers" :class="{ tiles }">
    <ParticipantRow v-for="peer in participants" :key="peer.id" :peer="peer" :class="{ tile: tiles }"
      @set-volume="emit('setVolume', peer.id, $event)" />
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
.peers {
  display: grid;
  grid-auto-rows: max-content;
  gap: 3px;
  max-height: max(30dvh, 190px);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.tiles {
  gap: clamp(6px, 1.8cqw, 12px);
  grid-template-columns: repeat(auto-fit, minmax(max(104px, 30%), 1fr));
  max-height: 320px;
}
.tiles:has(> :nth-child(4):last-child) { grid-template-columns: repeat(2, minmax(0, 1fr)) }
@container (width < 460px) {
  .tiles { max-height: 268px }
}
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
