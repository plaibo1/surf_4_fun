<script setup lang="ts">
import { onMounted, onBeforeUnmount, useTemplateRef, watch } from 'vue'
import { createAvatar, type AvatarController } from '@bible-strong/avatar-web'
import character from './jamalik.avatar.json'

const props = defineProps<{ muted: boolean, surprised: boolean }>()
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
    face: props.muted ? 'sleepy' : undefined, ariaLabel: 'Джамалик',
  })
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.addEventListener('pointermove', followPointer)
  }
})
watch(() => [props.surprised, props.muted] as const, ([surprised, muted]) => {
  avatar?.setFace(surprised ? 'surprised' : muted ? 'sleepy' : null)
  if (surprised) avatar?.poke('bounce')
  else if (muted) avatar?.poke('nod')
})
onBeforeUnmount(() => {
  window.removeEventListener('pointermove', followPointer)
  avatar?.destroy()
})
</script>

<template>
  <span ref="face" class="block aspect-square rotate-[6deg]" :class="{ surprised }"></span>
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
</style>
