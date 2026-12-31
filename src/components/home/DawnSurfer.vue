<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { createAvatar, type AvatarController } from '@bible-strong/avatar-web'
import { surferCharacter } from './surferCharacter'

const props = defineProps<{ paused: boolean }>()
const emit = defineEmits<{ touch: [] }>()
const rider = useTemplateRef<HTMLButtonElement>('rider')
const face = useTemplateRef<HTMLSpanElement>('face')
const rest = [-.21, .1] as const
const reactions = {
  curious: ['inspecting'],
  happy: ['happy', 'nod'],
  dice: ['surprised', 'bounce'],
  hover: ['surprised'],
  hello: ['happy', 'bounce'],
} as const

type Mood = keyof typeof reactions
const reaction = ref<Mood>()
let avatar: AvatarController | undefined
let timer: number | undefined

function reset() {
  reaction.value = undefined
  avatar?.setFace(null)
}

function react(mood: Mood = 'happy', duration = 1450) {
  if (!avatar || props.paused) return
  window.clearTimeout(timer)
  if (reaction.value !== mood) {
    reaction.value = mood
    const [expression, gesture] = reactions[mood]
    avatar.setFace(expression)
    if (gesture) avatar.poke(gesture)
  }
  timer = window.setTimeout(reset, duration)
}

function greet() {
  react('hello')
  emit('touch')
}

function followPointer(event: PointerEvent) {
  if (props.paused || event.pointerType === 'touch' || !face.value) return
  const rect = face.value.getBoundingClientRect()
  const dx = event.clientX - rect.left - rect.width / 2
  const dy = event.clientY - rect.top - rect.height / 2
  const distance = Math.max(240, Math.hypot(dx, dy))
  avatar?.setLookAt([.4 * dx / distance, -.27 * dy / distance])
}

function lookAhead() {
  avatar?.setLookAt(rest)
}

onMounted(() => {
  avatar = createAvatar(face.value!, {
    character: surferCharacter, clip: 'Idle_B', size: '100%', lookAt: rest,
    ariaLabel: 'Джамалик', paused: props.paused, settleAfterMs: 0,
  })
  window.addEventListener('pointermove', followPointer)
  document.documentElement.addEventListener('pointerleave', lookAhead)
})

watch(() => props.paused, paused => {
  if (paused) {
    avatar?.pause()
    window.clearTimeout(timer)
    reset()
    lookAhead()
  } else {
    avatar?.resume()
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', followPointer)
  document.documentElement.removeEventListener('pointerleave', lookAhead)
  window.clearTimeout(timer)
  avatar?.destroy()
})

defineExpose({ rider, react })
</script>

<template>
  <button
    ref="rider"
    class="surfer"
    type="button"
    :disabled="paused"
    :data-reaction="reaction"
    aria-label="Помахать Джамалику"
    @click="greet"
    @pointerenter="$event.pointerType === 'mouse' && !reaction && react('hover', 600)"
    @focus="rider?.matches(':focus-visible') && react('happy', 600)"
  >
    <span class="ride" aria-hidden="true">
      <svg class="deck" viewBox="0 0 360 70" fill="none">
        <defs>
          <radialGradient id="surf-pearl" cx=".35" cy=".21" r=".83">
            <stop stop-color="#fff"/><stop offset=".45" stop-color="#f8fcff"/>
            <stop offset=".76" stop-color="#d0e0ff"/><stop offset=".93" stop-color="#8eabff"/><stop offset="1" stop-color="#86daff"/>
          </radialGradient>
          <radialGradient id="surf-iris" cx=".25" cy=".22" r=".83">
            <stop stop-color="#fff"/><stop offset=".1" stop-color="#f5faff"/>
            <stop offset=".15" stop-color="#172358"/><stop offset="1" stop-color="#080c24"/>
          </radialGradient>
          <radialGradient id="surf-headband">
            <stop offset=".82" stop-color="#0a1857" stop-opacity="0"/>
            <stop offset=".825" stop-color="#091858"/><stop offset=".87" stop-color="#233db5"/>
            <stop offset=".90" stop-color="#1b44ed"/><stop offset=".96" stop-color="#488dff"/>
            <stop offset="1" stop-color="#dcf6ff"/>
          </radialGradient>
          <linearGradient id="surf-blue" x1=".2" y1="0" x2=".6" y2="1">
            <stop stop-color="#b3edff"/><stop offset=".18" stop-color="#589cff"/>
            <stop offset=".48" stop-color="#1b55ff"/><stop offset=".86" stop-color="#142dbe"/><stop offset="1" stop-color="#4f89ff"/>
          </linearGradient>
          <radialGradient id="surf-pads" cx=".42" cy=".48" r=".58">
            <stop stop-color="#162687"/><stop offset=".79" stop-color="#06134f"/><stop offset=".95" stop-color="#283ea4"/>
            <stop offset="1" stop-color="#7399ff"/>
          </radialGradient>
          <linearGradient id="surf-rail" x1=".48" y1=".24" x2=".47" y2="1">
            <stop stop-color="#84dbff"/><stop offset=".36" stop-color="#326aff"/>
            <stop offset=".8" stop-color="#152eae"/><stop offset="1" stop-color="#2e6af6"/>
          </linearGradient>
          <radialGradient id="surf-deck" cx=".62" cy=".36" r=".57">
            <stop stop-color="#121e72"/><stop offset=".6" stop-color="#294ef4"/><stop offset="1" stop-color="#86d5ff"/>
          </radialGradient>
        </defs>
        <path d="M5 8C32 31 115 26 171 23S318 19 350 30Q361 35 341 42C290 65 47 74 5 19Q-1 10 5 8" fill="url(#surf-rail)" stroke="#699dff" stroke-width="1.5"/>
        <path d="M5 8C35 26 79 21 171 19S312 15 350 30C337 45 53 63 5 8" fill="url(#surf-deck)" stroke="#bbecff" stroke-width="2"/>
        <ellipse cx="188" cy="31" rx="83" ry="10" fill="#060d6f" opacity=".62"/>
        <path d="M53 41C107 54 214 53 287 45C235 54 95 59 53 41Z" fill="#d0f9ff"/>
        <path d="M50 24Q65 40 95 44M64 24Q75 36 96 41" stroke="#f8fbff" stroke-width="3" stroke-linecap="round"/>
      </svg>
      <span ref="face" class="jamalik"></span>
      <svg class="signals" viewBox="0 0 40 44" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="4">
        <path d="M6 22v2M14 15v15M22 8v28M30 14v16M38 20v4"/>
      </svg>
    </span>
  </button>
</template>

<style scoped>
.surfer {
  position: absolute;
  top: 0;
  left: 0;
  width: min(18cqw, calc(var(--height, 100dvh) * .30), 300px);
  aspect-ratio: 1.26;
  border-radius: 50%;
  color: #74b0ff;
  transform-origin: 50% 95%;
  transition: none;
  cursor: pointer;
  pointer-events: auto;
  touch-action: manipulation;
}
.surfer:focus-visible { outline: 2px solid #78a7ff; outline-offset: 3px }
.ride { position: absolute; inset: 0 }
.jamalik {
  display: block;
  position: absolute;
  width: 82%;
  aspect-ratio: 1;
  left: 13%;
  top: 1.6%;
  transform-origin: 50% 82%;
  rotate: calc(6deg + var(--lean, 0rad));
  line-height: 0;
  pointer-events: none;
}
.deck {
  width: 100%;
  position: absolute;
  left: 0;
  bottom: -1%;
  filter: drop-shadow(0 6px 11px #164cff35);
}
.surfer:disabled { pointer-events: none }
.surfer:hover .deck { filter: drop-shadow(0 5px 13px #3166ff84) }
.signals {
  position: absolute;
  top: 17%;
  left: 0;
  width: 12%;
  opacity: 0;
  rotate: -20deg;
}

/* The renderer moves these paths between front and back groups as the head turns. */
.jamalik :deep(path[fill="#f1f5ff"]),
.jamalik :deep(path[fill="#e3ecff"]) { fill: url(#surf-pearl) }
.jamalik :deep(path[fill="#4573fe"]) { fill: url(#surf-headband); clip-path: inset(0 0 49% 0) fill-box }
.jamalik :deep(path[fill="#1d327d"]) { fill: url(#surf-pads) }
.jamalik :deep(path[fill="#235fff"]),
.jamalik :deep(path[fill="#273df0"]) { fill: url(#surf-blue) }
.jamalik :deep(g[fill="#11132c"] path:nth-child(-n+2)) { fill: url(#surf-iris) }
@supports (clip-path: ellipse(19% 68%) fill-box) {
  [data-reaction="dice"] .jamalik :deep(g[clip-path] > path:last-child) {
    stroke: #11132c;
    stroke-width: 22;
    clip-path: ellipse(19% 68%) fill-box;
    transform: translateY(6px);
  }
}

[data-reaction="hello"] .ride::after {
  content: "";
  position: absolute;
  left: 0;
  top: 12%;
  width: 14%;
  aspect-ratio: 11/9;
  background:
    linear-gradient(#fff4dc, #fff4dc) 22% 21% / 18% 22% no-repeat,
    linear-gradient(#ff89ad 33%, #ff487c 33% 78%, #b82e69 78%);
  clip-path: polygon(
    0 22%, 9% 22%, 9% 11%, 18% 11%, 18% 0, 36% 0, 36% 11%, 45% 11%, 45% 22%,
    55% 22%, 55% 11%, 64% 11%, 64% 0, 82% 0, 82% 11%, 91% 11%, 91% 22%, 100% 22%, 100% 55%,
    91% 55%, 91% 66%, 82% 66%, 82% 77%, 73% 77%, 73% 88%, 64% 88%, 64% 100%, 36% 100%, 36% 88%,
    27% 88%, 27% 77%, 18% 77%, 18% 66%, 9% 66%, 9% 55%, 0 55%
  );
}
@media (prefers-reduced-motion: no-preference) {
  [data-reaction="happy"] .signals { animation: greet 1.3s ease both }
  [data-reaction="hello"] .ride::after { animation: pixel-heart 1.4s both }
}
@keyframes greet {
  0%, 100% { opacity: 0; scale: .63 }
  25%, 72% { opacity: 1; scale: 1 }
  48% { scale: .85 }
}
@keyframes pixel-heart {
  0% { scale: .45; translate: 0 40%; opacity: 0 }
  24% { scale: 1.15; opacity: 1 }
  42%, 76% { scale: 1; opacity: 1 }
  100% { translate: 0 -85%; opacity: 0 }
}
@container (max-width: 950px) {
  .surfer { width: clamp(134px, 26cqw, 210px) }
}
@container (max-width: 649px) {
  .surfer { width: clamp(134px, 36cqw, 174px) }
}
</style>
