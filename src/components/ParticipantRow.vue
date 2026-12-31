<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { HeadphoneOff, Mic, MicOff, Volume1, Volume2, VolumeX } from 'lucide-vue-next'
import ParticipantAvatar from '@/components/ParticipantAvatar.vue'
import Slider from '@/components/ui/slider/Slider.vue'
import type { RoomParticipant } from '@/composables/useVoiceRoom'

const props = defineProps<{ peer: RoomParticipant }>()
const emit = defineEmits<{ setVolume: [volume: number] }>()

const speaking = computed(() => props.peer.isSpeaking
  && !props.peer.muteStatus?.isMuted && !props.peer.muteStatus?.isTotalMuted)
const previousVolume = shallowRef(100)

function toggleVolume() {
  if (props.peer.volume > 0) {
    previousVolume.value = props.peer.volume
    emit('setVolume', 0)
  } else {
    emit('setVolume', previousVolume.value)
  }
}
</script>

<template>
  <li class="peer" :class="{ speaking }">
    <ParticipantAvatar class="portrait" :name="peer.userName" :speaking="speaking" />
    <div class="identity">
      <span class="truncate" :title="peer.userName">{{ peer.userName }}</span>
      <HeadphoneOff v-if="peer.muteStatus?.isTotalMuted" aria-label="Звук отключён" class="text-rose-300" />
      <MicOff v-else-if="peer.muteStatus?.isMuted" aria-label="Микрофон выключен" class="text-rose-300" />
      <span v-else-if="speaking" class="voice" role="img" aria-label="Говорит" :style="{ '--level': peer.audioLevel }">
        <i v-for="bar in 5" :key="bar" />
      </span>
      <Mic v-else aria-label="Микрофон включён" class="text-(--room-muted)" />
    </div>
    <div class="volume">
      <button type="button" class="listen" :aria-pressed="peer.volume === 0"
        :aria-label="'Заглушить у себя — ' + peer.userName"
        :title="peer.volume ? 'Заглушить у себя' : 'Вернуть звук'" @click="toggleVolume">
        <VolumeX v-if="peer.volume === 0" />
        <Volume1 v-else-if="peer.volume < 50" />
        <Volume2 v-else />
      </button>
      <Slider :aria-label="'Громкость ' + peer.userName" :model-value="[peer.volume]"
        @update:model-value="emit('setVolume', $event[0] ?? peer.volume)" />
      <span class="percent" aria-hidden="true">{{ peer.volume }}%</span>
    </div>
  </li>
</template>

<style scoped>
.peer {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 8px clamp(9px, 2cqw, 12px);
  border-radius: 15px;
}
.peer:is(:hover, :focus-within) { background: #ffffff06 }
.peer.speaking { background: linear-gradient(90deg, #51e4b516, #51e4b505) }
.portrait {
  background: var(--room-hover);
  box-shadow: inset 0 0 0 1px var(--room-border);
  color: #e2e7f2;
  font-weight: 800;
}
.identity {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  gap: 8px;
  font-size: 14px;
  font-weight: 750;
}
.identity svg { width: 15px; height: 15px; flex: none }
.voice { display: flex; flex: none; gap: 2px; align-items: center; height: 18px }
.voice i { width: 2px; height: 8px; border-radius: 2px; background: #58dfb5 }
.voice i:nth-child(even) { height: 13px }
.voice i:nth-child(3) { height: 18px }
.volume {
  --slider-fill: #8797b8;
  --slider-thumb-size: 12px;
  display: grid;
  grid-template-columns: 32px 1fr 36px;
  align-items: center;
  gap: 8px;
  width: clamp(150px, 38cqw, 220px);
  color: var(--room-muted);
}
.volume:is(:hover, :focus-within) { --slider-fill: #5687ff; color: white }
.listen { display: grid; place-items: center; height: 36px; border-radius: 10px }
.listen svg { width: 17px; height: 17px }
.listen:hover { background: var(--room-hover) }
.listen[aria-pressed=true] { color: #ff91a4 }
.percent { font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; text-align: right }
@media (prefers-reduced-motion: no-preference) {
  .voice i { scale: 1 calc(.38 + var(--level) * .86); transition: scale 80ms }
  .voice i:nth-child(even) { scale: 1 calc(1.15 - var(--level) * .65) }
}
@container (width < 380px) {
  .peer, .identity, .volume { gap: 6px }
  .peer { padding-inline: 6px }
  .volume { width: 47%; grid-template-columns: 30px 1fr 32px }
  .percent { font-size: 11px }
}
.peer.tile {
  container-type: inline-size;
  flex-direction: column;
  padding: 16px 8px 6px;
  gap: 10px;
  border-radius: 18px;
  background: #1b1e26;
  border: 1px solid #ffffff0f;
}
.tile:is(:hover, :focus-within) { background: #202430 }
.tile.speaking { background: linear-gradient(#16332f, #192729); border-color: #5fe9c352 }
.tile .portrait { width: 52px; font-size: 20px; background: #323847 }
.tile.speaking .portrait { background: #195143; color: #c1ffeb }
.tile .identity { max-width: 100%; flex: none; gap: 6px }
.tile .volume { width: min(100%, 240px); gap: 5px; grid-template-columns: 28px 1fr 32px; padding-right: 4px }
.tile .percent { font-size: 11px }
@container (width < 460px) {
  .peer.tile { padding: 13px 5px 5px; gap: 7px; border-radius: 14px }
}
@container (width < 145px) {
  .tile .portrait { width: 40px; font-size: 16px }
  .tile .identity { font-size: 13px; gap: 4px }
  .tile .volume { grid-template-columns: 26px 1fr; gap: 2px; padding-right: 5px }
  .tile .percent { display: none }
}
</style>
