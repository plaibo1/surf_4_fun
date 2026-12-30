<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Mic, MicOff, Sparkle } from 'lucide-vue-next'
import JamalikAvatar from './JamalikAvatar.vue'

const props = defineProps<{ celebrate?: boolean }>()
const muted = ref(false)
const surprised = ref(false)
const protest = ref('')
const angry = computed(() => !!protest.value)
const mood = computed(() => angry.value ? 'angry' : surprised.value ? 'surprised' : muted.value ? 'sleepy' : 'idle')
let presses = 0
let lastPress = -Infinity
let protestedBefore = false
let calmTimer: number | undefined
let timer: number | undefined

function react(duration?: number) {
  if (angry.value) return
  window.clearTimeout(timer)
  surprised.value = true
  if (duration) timer = window.setTimeout(relax, duration)
}

function relax() {
  window.clearTimeout(timer)
  surprised.value = false
}

function onFocus(event: FocusEvent) {
  if (event.target instanceof HTMLElement && event.target.matches(':focus-visible')) react()
}

// This only toggles the demo. Never touch the microphone in the room.
function toggleDemo(event: MouseEvent) {
  muted.value = !muted.value
  const now = performance.now()
  presses = now - lastPress < 800 ? presses + 1 : 1
  lastPress = now
  if (presses === 5) {
    presses = 0
    protest.value = protestedBefore ? 'Саси!' : 'Ну хватит!'
    protestedBefore = true
  }
  if (angry.value) {
    relax()
    window.clearTimeout(calmTimer)
    calmTimer = window.setTimeout(() => { protest.value = '' }, 2600)
    return
  }
  if (('pointerType' in event && event.pointerType === 'touch') || window.matchMedia('(hover: none)').matches) react(650)
  else relax()
}

onMounted(() => {
  if (props.celebrate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) react(1250)
})
onBeforeUnmount(() => {
  window.clearTimeout(timer)
  window.clearTimeout(calmTimer)
})
</script>

<template>
  <button type="button" class="demo" :class="{ muted, surprised, angry }" :aria-pressed="muted"
    aria-label="Выключить микрофон Джамалика в демо"
    :title="muted ? 'Включить микрофон Джамалика' : 'Выключить микрофон Джамалика'"
    @pointerenter="$event.pointerType !== 'touch' && react()"
    @pointerleave="$event.pointerType !== 'touch' && relax()"
    @focus="onFocus" @blur="relax" @click="toggleDemo">
    <svg v-if="angry" class="temper" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M19 5Q19 19 5 19M29 5Q29 19 43 19M5 29Q19 29 19 43M43 29Q29 29 29 43"
        stroke="currentColor" stroke-linecap="round" stroke-width="6" />
    </svg>
    <svg v-else-if="surprised" class="rays" viewBox="0 0 42 46" fill="none" aria-hidden="true">
      <path d="M27 5l8 13M7 16l17 11M5 38l14-1" stroke="#ffcf46" stroke-linecap="round" stroke-width="6" />
    </svg>
    <Sparkle v-else class="spark" aria-hidden="true" />
    <Sparkle class="spark small" aria-hidden="true" />
    <span class="board" aria-hidden="true">
      <span class="top">
        <MicOff v-if="muted" :stroke-width="2.6" />
        <Mic v-else :stroke-width="2.6" />
        <span class="shadow"></span>
      </span>
    </span>
    <JamalikAvatar class="surfer" :mood="mood" />
    <span class="voice" :class="{ reply: celebrate }" aria-hidden="true">
      <MicOff v-if="muted" :stroke-width="2.5" />
      <span v-else class="levels"><i v-for="i in 5" :key="i"></i></span>
      <template v-if="angry">{{ protest }}</template>
      <template v-else-if="celebrate">{{ surprised ? 'Ого!' : muted ? 'Тс-с…' : 'Ура!' }}</template>
      <template v-else>Jamalik</template>
    </span>
    <span class="sr-only" aria-live="polite">
      <template v-if="angry">Джамалик сердится. {{ protest }}</template>
      <template v-else>Микрофон Джамалика {{ muted ? 'выключен' : 'включён' }}</template>
    </span>
  </button>
</template>

<style scoped>
.demo {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  background: transparent;
  cursor: pointer;
  position: relative;
  container-type: inline-size;
  isolation: isolate;
  touch-action: manipulation;
  user-select: none;
  border-radius: 20%;
  -webkit-tap-highlight-color: transparent;
}
.surfer { position: absolute; width: 86%; top: 0; left: 10% }
.board {
  position: absolute;
  left: 6%;
  bottom: 11%;
  width: 85%;
  height: 23%;
  border-radius: 6cqw;
  background: linear-gradient(90deg, #827aca, #acafff 7%, #8395fc 83%, #676ad6);
  box-shadow: inset 0 -1.6cqw #5143ac, 0 0 0 1.15cqw #111336, 0 3cqw 0 -1cqw #18184480;
  transform: rotate(12deg) skewX(-11deg);
}
.top {
  position: absolute;
  inset: -1% 0 27%;
  display: flex;
  align-items: center;
  background: #e4ecff;
  color: #242450;
  border-radius: 6cqw;
  box-shadow: inset 0 1cqw white, inset 0 -1cqw #c2cbff, 0 .8cqw #48428b;
}
.top svg { width: 10cqw; height: 10cqw; margin-left: 7% }
.shadow {
  position: absolute;
  inset: 14% 20% 28% 22%;
  border-radius: 100%;
  background: #aab4f9;
}
.voice {
  position: absolute;
  right: 0;
  top: 14%;
  font-size: 4cqw;
  font-weight: 800;
  display: flex;
  align-items: center;
  gap: 2cqw;
  background: #111332;
  border: .5cqw solid #fff9;
  box-shadow: 0 1cqw 0 #090b29;
  padding: 1.6cqw 3.5cqw;
  border-radius: 12cqw;
  transform: rotate(9deg);
}
.reply {
  right: -7%;
  font-size: clamp(11px, 6cqw, 15px);
  line-height: 1.25;
  padding: 2cqw 4cqw;
}
.reply .levels, .reply svg { width: .95em; height: .9em }
.levels, .voice svg {
  color: #66ffbc;
  width: 6cqw;
  height: 5cqw;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.levels i { height: 38%; width: 12%; background: currentColor; border-radius: 4cqw }
.levels i:nth-child(even) { height: 74%; animation-delay: -.3s }
.levels i:nth-child(3) { height: 100%; animation-delay: -.65s }
.muted .voice svg { color: #ff828c }
.muted .top { color: #c63045; background: #ffe3eb }
.spark { position: absolute; width: 7%; height: auto; top: 31%; left: 6%; fill: #fff; stroke-width: 1 }
.small { width: 4.5%; left: 90%; top: 61% }
.rays { position: absolute; width: 12%; left: 10%; top: 21% }
.temper {
  position: absolute;
  z-index: 1;
  width: 15%;
  top: 19%;
  left: 15%;
  color: #ff615a;
  transform: rotate(-14deg);
  filter: drop-shadow(0 .8cqw #351026);
}
.angry .voice {
  background: #651c32;
  border-color: #ffa39c;
  color: #fff6f1;
  white-space: nowrap;
}
.angry .levels, .angry .voice svg { color: #ffac9e }
@media (prefers-reduced-motion: no-preference) {
  .rays, .temper { animation: pop .22s ease-out }
  .angry .surfer { animation: grumble .32s ease-in-out }
  .board, .surfer { transition: translate .18s ease-out }
  .demo:hover .surfer { translate: 0 -1.6cqw }
  .demo:active :is(.board, .surfer) { translate: 0 2cqw; transition-duration: .06s }
  .levels i { animation: level .68s ease-in-out 7 alternate }
}
@keyframes grumble {
  25%, 75% { rotate: -5deg }
  50% { rotate: 4deg }
}
@keyframes level { to { transform: scaleY(.4) } }
@keyframes pop { from { transform: translate(20%, 30%) scale(.5); opacity: 0 } }
</style>
