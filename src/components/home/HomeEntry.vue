<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { ArrowUpRight, Download } from 'lucide-vue-next'
import '@fontsource-variable/manrope'
import '@fontsource-variable/unbounded'
import { useDesktop } from '@/composables/useDesktop'
import DesktopSettingsButton from '@/components/desktop/DesktopSettingsButton.vue'
import WhatsNew from '@/components/WhatsNew.vue'
import ProductIcon from '@/components/download/ProductIcon.vue'
import { chromeExtensionUrl, downloadLabel } from '@/components/download/products'
import Disclaimer from '@/components/Disclaimer.vue'
import JoinForm from '@/components/JoinForm.vue'
import DawnSurfer from './DawnSurfer.vue'
import { mountDawn } from './dawn'

const emit = defineEmits<{ joined: [roomId: string, userName: string] }>()
const desktop = useDesktop()
const canvas = useTemplateRef('canvas')
const surfer = useTemplateRef('surfer')
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const paused = ref(reducedMotion.matches)
let scene: ReturnType<typeof mountDawn> | undefined

function syncMotion() {
  paused.value = reducedMotion.matches
  scene?.setPaused(paused.value)
}

onMounted(() => {
  const rider = surfer.value?.rider
  if (canvas.value && rider) scene = mountDawn(canvas.value, rider, paused.value)
  reducedMotion.addEventListener('change', syncMotion)
})

onBeforeUnmount(() => {
  reducedMotion.removeEventListener('change', syncMotion)
  scene?.destroy()
})

function touchClouds(event?: MouseEvent) {
  const rider = surfer.value?.rider
  if (!canvas.value || !rider || paused.value) return
  const sky = canvas.value.getBoundingClientRect()
  const target = event ? (event.currentTarget as HTMLElement) : rider
  const rect = target.getBoundingClientRect()
  // Keyboard activation has no pointer coordinates. Use the center or the board's contact point.
  const x = event?.detail ? event.clientX : rect.left + rect.width / 2
  const y = event?.detail ? event.clientY : rect.top + rect.height * (event ? .5 : .96)
  scene?.touch((x - sky.left) / sky.width, (y - sky.top) / sky.height)
  if (event) surfer.value?.react('happy', 1800)
}
</script>

<template>
  <main class="entry" lang="ru">
    <header>
      <div class="brand">
        <img src="@/assets/jamalik.svg" alt="" width="46" height="46" />
        <span>Surf<span class="accent">4</span>Fun</span>
      </div>
      <div class="tools">
        <WhatsNew home />
        <DesktopSettingsButton v-if="desktop" />
        <template v-else>
          <a class="extension" :href="chromeExtensionUrl"
            target="_blank" rel="noopener noreferrer" aria-label="Расширение для Chrome (откроется в новой вкладке)"
            title="Расширение для Chrome — переключай микрофон горячей клавишей">
            <ProductIcon product="chrome" class="product-icon" />
            <span>Расширение<span> для Chrome</span></span>
            <ArrowUpRight class="action-icon" :size="16" aria-hidden="true" />
          </a>
          <RouterLink class="download" to="/download" :aria-label="downloadLabel" :title="downloadLabel">
            <ProductIcon product="desktop" class="product-icon" />
            <span>{{ downloadLabel }}</span>
            <Download class="action-icon" :size="15" aria-hidden="true" />
          </RouterLink>
        </template>
      </div>
    </header>

    <section class="sunrise" aria-labelledby="entry-title">
      <h1 id="entry-title">Создай. <em>Общайся.<svg viewBox="0 0 400 26" preserveAspectRatio="none" aria-hidden="true">
        <path fill="currentColor" d="M1 25Q41 13 154 7Q332-4 399 6Q334 5 224 11Q57 19 1 25Z" />
      </svg></em></h1>
      <p class="subtitle">Голосовые комнаты для тебя и друзей. Без регистрации.</p>
      <JoinForm @joined="(id, name) => emit('joined', id, name)" @react="(mood, duration) => surfer?.react(mood, duration)" />
    </section>

    <div class="surf-track">
      <canvas ref="canvas" aria-hidden="true"></canvas>
      <button v-if="!paused" type="button" class="cloud-touch" aria-label="Коснуться облаков" @click="touchClouds" />
      <DawnSurfer ref="surfer" :paused="paused" @touch="touchClouds" />
    </div>
    <Disclaimer />
  </main>
</template>

<style scoped>
.entry {
  --height: 100dvh;
  --action: #326aff;
  --gutter: 3.6cqw;
  min-height: var(--height);
  position: relative;
  isolation: isolate;
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #f8f9ff;
  background: #090b12;
  font: 15px/1.45 'Manrope Variable', sans-serif;
  letter-spacing: -.02em;
}
.entry :deep(:is(button, a)) { cursor: pointer }
.entry :deep(:is(button, a):focus-visible) { outline: 2px solid #78a7ff; outline-offset: 3px }
.entry :deep(svg) { flex-shrink: 0 }
header, .brand, .tools, .tools a { display: flex; align-items: center }
header {
  height: clamp(82px, 7cqw, 114px);
  flex-shrink: 0;
  justify-content: space-between;
  padding-inline: var(--gutter);
}
.brand {
  gap: 9px;
  font: 800 clamp(18px, 1.64cqw, 29px)/1 'Unbounded Variable', sans-serif;
  letter-spacing: -.045em;
}
.brand img { width: clamp(37px, 3.2cqw, 58px); height: auto; transform: rotate(-8deg) }
.accent, h1 em { color: var(--action) }
.tools { gap: 12px; font-size: 14px; letter-spacing: -.01em }
.tools a {
  justify-content: center;
  height: 44px;
  padding: 0 16px;
  gap: 10px;
  font-weight: 700;
  white-space: nowrap;
  border-radius: 15px;
  border: 1px solid #aec5ff35;
  box-shadow: inset 0 1px #ffffff0f;
}
.product-icon { width: 20px; height: 20px }
.action-icon { color: #a7b9da }
.extension { background: linear-gradient(#1b2232, #121824); color: #edf2ff }
.tools .download {
  color: #102047;
  border-color: #e6eeff;
  background: linear-gradient(#fff, #cbdcff);
  box-shadow: inset 0 -2px #6891ef35, 0 3px 18px #265ce81c;
}
.download .action-icon { color: #2e5097 }
.tools a:hover { filter: brightness(1.12); border-color: #97b8ff }
.sunrise {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: clamp(20px, 16dvh - 108px, 148px) 25px 0;
  margin-bottom: -9.4dvh;
  position: relative;
  z-index: 1;
  pointer-events: none;
}
.sunrise > * { pointer-events: auto }
h1 {
  font: 800 min(6.35cqw, 12.6dvh, 116px)/1.15 'Unbounded Variable', sans-serif;
  letter-spacing: -.032em;
  word-spacing: .06em;
}
h1 em {
  position: relative;
  display: inline-block;
  font-style: normal;
  transform: rotate(-2deg) skew(-11deg);
}
h1 svg { position: absolute; bottom: -.16em; left: 1%; width: 100%; height: .3em }
.subtitle {
  margin-top: clamp(24px, 2.4cqw, 44px);
  color: #bac4db;
  font-size: clamp(16px, 1.44cqw, 23px);
  line-height: 1.48;
  letter-spacing: -.025em;
  font-weight: 500;
}
.surf-track {
  --depth: clamp(232px, 38dvh, 464px);
  position: relative;
  flex: none;
  height: var(--depth);
  width: 100%;
  margin-top: auto;
  margin-bottom: calc(var(--depth) * -.23);
  pointer-events: none;
}
.surf-track::before {
  content: '';
  position: absolute;
  inset: -45% 0 0;
  background:
    radial-gradient(ellipse 44% 43% at 20% 54%, #c86d8724, transparent),
    radial-gradient(ellipse 90% 50% at 58% 50%, #364eaf30, transparent);
}
canvas {
  --fade: linear-gradient(to bottom,
    transparent, #0002 5%, #000a 12%, #000e 17%, #000 22%,
    #000 58%, #000e 66%, #0008 75%, #0002 85%, #00000008 92%, transparent);
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
  mask-image: radial-gradient(ellipse 42% 25% at 50% 0%, transparent 24%, #000 100%), var(--fade);
  mask-composite: intersect;
}
.cloud-touch {
  position: absolute;
  inset: 10% 0 24%;
  pointer-events: auto;
  touch-action: manipulation;
  border-radius: 12px;
}
.entry .cloud-touch:focus-visible { outline-offset: -4px }
@media (prefers-reduced-motion: no-preference) {
  .brand img { transition: transform .35s }
  .brand:hover img { transform: rotate(9deg) translateY(-2px) }
  .tools a, .tools svg { transition: transform .2s, filter .2s, border-color .2s }
  .extension:hover .product-icon { transform: rotate(30deg) }
  .extension:hover .action-icon { transform: translate(2px, -2px) }
  .download:hover .action-icon { transform: translateY(2px) }
  .tools a:active { transform: scale(.97) }
}
@media (min-width: 951px) and (max-height: 768px) {
  header { height: 80px }
  .subtitle { margin-top: 32px }
}
@container (max-width: 950px) {
  .sunrise { margin-bottom: 0; padding-block: 26px 36px }
  .surf-track { --depth: clamp(210px, 32dvh, 268px); margin-bottom: calc(var(--depth) * -.18) }
  canvas { mask-image: var(--fade) }
}
@container (max-width: 900px) {
  .extension span span, .action-icon { display: none }
}
@container (max-width: 730px) {
  header { height: 76px; padding-inline: 5cqw }
  .tools { gap: 9px }
  .tools a { width: 39px; height: 39px; padding: 0 }
  .tools a span { display: none }
  .brand { gap: 6px; font-size: 17px }
  .brand img { width: 35px }
  h1 { font-size: 7.55cqw }
}
@container (max-width: 649px) {
  header { height: 66px }
  .sunrise { padding: 25px 0 clamp(14px, 4cqw, 32px) }
  h1 { font-size: min(12cqw, 72px); line-height: 1.04 }
  h1 em { display: block; margin-top: .06em }
  .subtitle { max-width: 83cqw; margin-top: 22px; font-size: 15px; text-wrap: balance }
  .surf-track { --depth: clamp(164px, 54cqw, 240px); margin-bottom: calc(var(--depth) * -.23) }
}
@container (max-width: 460px) {
  .sunrise { padding-top: 18px }
  h1 { font-size: min(11.5cqw, 54px) }
  .subtitle { margin-top: 16px }
}
@container (max-width: 398px) {
  .tools { gap: 4px }
  .subtitle { font-size: 14px }
}
@container (max-width: 345px) {
  .brand { font-size: 15px }
  .brand img { width: 29px }
}
</style>
