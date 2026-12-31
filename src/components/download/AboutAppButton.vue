<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'
import jamalik from './jamalik.avatar.json'
import ProductIcon from './ProductIcon.vue'
import { downloadLabel, platform } from './products'

defineProps<{ inRoom?: boolean }>()
</script>

<template>
  <RouterLink to="/download" :title="downloadLabel" :target="inRoom ? '_blank' : undefined" :rel="inRoom ? 'noopener noreferrer' : undefined"
    class="about-app inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full pr-3 pl-2 font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
    :class="inRoom ? 'room-app h-9 text-xs' : 'h-11 text-sm'">
    <!-- A small, static sticker keeps the animation engine off the join screen. -->
    <svg viewBox="0 0 36 34" :class="inRoom ? 'size-6' : 'size-8'" class="sticker" aria-hidden="true">
      <path d="M18 2C8 2 1.5 13 1.5 22S9 32 18 32 34.5 31 34.5 22 28 2 18 2Z"
        :fill="jamalik.colors.body" :stroke="jamalik.style.outline.color" stroke-width="1.5" />
      <g :stroke="jamalik.colors.eyes" stroke-linecap="round" fill="none">
        <path class="eyes" stroke-width="3.3" d="M13 14v4.5M23 14v4.5" />
        <path class="smile" stroke-width="1.4" d="M15.5 20.5q2.5 2.5 5 0" />
        <ellipse class="gasp" cx="18" cy="22" rx="1.3" ry="1.6" :fill="jamalik.colors.eyes" stroke="none" />
      </g>
      <path :stroke="jamalik.body.nodes[0]?.color" stroke-width="2" stroke-linecap="round" d="M7.5 21h2M26.5 21h2" />
    </svg>
    <span class="app-label">Скачать</span>
    <ArrowUpRight class="arrow size-4 text-[#ffdb68]" :stroke-width="2.5" aria-hidden="true" />
    <ProductIcon v-if="inRoom && (platform === 'mac' || platform === 'windows')"
      product="desktop" class="platform size-4" />
    <span v-if="inRoom" class="sr-only"> (откроется в новой вкладке)</span>
  </RouterLink>
</template>

<style scoped>
.about-app {
  background: linear-gradient(115deg, #224fd3, #193887 75%);
  box-shadow: inset 0 0 0 1px #729dff80, inset 0 2px 6px #8fc1ff33;
}
.sticker { transform: rotate(-10deg) }
.eyes { transform-origin: 50% 48% }
.gasp, .about-app:is(:hover, :focus-visible) .smile { display: none }
.about-app:is(:hover, :focus-visible) .gasp { display: block }
.about-app:is(:hover, :focus-visible) .eyes { transform: scale(1.05, 1.4); stroke-width: 4.5 }
.about-app:hover { filter: brightness(1.16) }
@media (width < 500px) {
  .room-app { position: relative; width: 36px; padding: 0 }
  .room-app .arrow { display: none }
  .room-app .platform {
    position: absolute;
    right: -2px;
    bottom: -1px;
    padding: 3px;
    border-radius: 50%;
    background: var(--room-control, #1e2129);
  }
  .room-app .app-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%) }
}
@media (prefers-reduced-motion: no-preference) {
  .about-app, .sticker, .eyes { transition: transform .18s ease, filter .18s ease }
  .about-app:hover .sticker { transform: translateY(-2px) rotate(7deg) }
  .about-app:active { transform: scale(.97) }
}
</style>
