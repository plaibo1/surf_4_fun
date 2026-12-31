<script setup lang="ts">
import { onMounted, onBeforeUnmount, useTemplateRef, watch } from 'vue'
import { createAvatar, type AvatarController } from '@bible-strong/avatar-web'
import character from './jamalik.avatar.json'

const props = defineProps<{ mood: 'idle' | 'surprised' | 'sleepy' | 'angry' }>()
const face = useTemplateRef('face')
let avatar: AvatarController | undefined

function followPointer(event: PointerEvent) {
  if (event.pointerType !== 'mouse') return
  const x = event.clientX / window.innerWidth
  const y = event.clientY / window.innerHeight
  avatar?.setLookAt([x * .55 - .36, .22 - y * .38])
}

onMounted(() => {
  avatar = createAvatar(face.value!, {
    character, size: '100%', clip: 'Idle_B', lookAt: [-.15, .02], settleAfterMs: 12000,
    face: props.mood === 'idle' || props.mood === 'angry' ? undefined : props.mood,
    state: props.mood === 'angry' ? 'angry' : undefined,
    ariaLabel: 'Джамалик',
  })
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.addEventListener('pointermove', followPointer)
  }
})
watch(() => props.mood, (mood, previous) => {
  if (mood === 'angry') {
    avatar?.setFace(null)
    avatar?.setState('angry')
    return
  }
  if (previous === 'angry') avatar?.playClip('Idle_B')
  avatar?.setFace(mood === 'idle' ? null : mood)
  if (mood === 'surprised') avatar?.poke('bounce')
  if (mood === 'sleepy') avatar?.poke('nod')
})
onBeforeUnmount(() => {
  window.removeEventListener('pointermove', followPointer)
  avatar?.destroy()
})
</script>

<template>
  <span ref="face" class="block aspect-square rotate-[6deg]" :class="mood"></span>
</template>

<style scoped>
/* avatar-web animates the eyes. Keep the little "o" on its moving mouth path. */
@supports (clip-path: ellipse(19% 68%) fill-box) {
  .surprised :deep(g[clip-path] > path:last-child) {
    stroke: #11132c;
    stroke-width: 22;
    clip-path: ellipse(19% 68%) fill-box;
    transform: translateY(6px);
  }
}
/* The head precedes the clipped face. Keep the frown attached as the head moves. */
.angry :deep(path:has(+ g[clip-path])) { fill: #ffaba2 }
.angry :deep(g[clip-path] > path) {
  transform-box: fill-box;
  transform-origin: center;
}
.angry :deep(g[clip-path] > path:first-child) { transform: rotate(20deg) }
.angry :deep(g[clip-path] > path:nth-child(2)) { transform: rotate(-20deg) }
.angry :deep(g[clip-path] > path:last-child) { transform: scaleY(-1) }
</style>
