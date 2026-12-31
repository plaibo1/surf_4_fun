<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Check, ChevronDown, Crown, LoaderCircle } from 'lucide-vue-next'
import NoiseHelpDrawer from '@/components/NoiseHelpDrawer.vue'
import type { NoiseMode } from '@/composables/useMicrophone'

const props = defineProps<{
  mode: NoiseMode
  pending: boolean
  disabled: boolean
  checking: boolean
  supportsStandard: boolean
}>()
defineEmits<{ select: [mode: NoiseMode] }>()

const options = [
  { mode: 'off', label: 'Выкл.', hint: 'Без обработки звука', bars: [2, 2, 2, 2, 2, 2, 2, 2, 2] },
  { mode: 'standard', label: 'Браузер', hint: 'Стандартное шумоподавление браузера', bars: [3, 6, 12, 6, 16, 10, 4, 8, 3] },
  { mode: 'enhanced', label: 'RNNoise', hint: 'Классическая версия RNNoise', bars: [3, 6, 10, 16, 10, 5, 9, 6, 3] },
  { mode: 'rnnoise-v2', label: 'RNNoise 0.2', hint: 'Обновлённая версия RNNoise', bars: [2, 4, 8, 14, 18, 14, 8, 4, 2] },
  { mode: 'gtcrn', label: 'GTCRN', hint: 'Нейросетевой фильтр GTCRN', bars: [2, 6, 14, 10, 4, 10, 14, 6, 2] },
] as const

const expanded = shallowRef(false)
const modeLabel = computed(() => {
  if (props.pending) return 'Загрузка…'
  if (props.disabled) return 'Недоступно'
  return options.find(option => option.mode === props.mode)?.label
})
</script>

<template>
  <div class="@container mt-2 border-t border-white/[.08] pt-1" :class="{ '-mb-1.5': !expanded }">
    <div class="flex items-center">
      <button type="button" class="noise-trigger" title="Шумоподавление и проверка микрофона"
        aria-controls="mic-settings" :aria-expanded="expanded" :disabled="checking"
        :class="{ enabled: !disabled && mode !== 'off' }" @click="expanded = !expanded">
        <LoaderCircle v-if="pending" aria-hidden="true" class="size-5 shrink-0 text-blue-300 motion-safe:animate-spin" />
        <svg v-else class="noise-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
          <path d="M2 11v4m4-8v12m4-15v18m4-12v7m4-5v3m4-1v1" />
          <path v-if="mode !== 'off' && !disabled" fill="currentColor" stroke="none"
            d="M18 0c.6 3.6 1.4 4.4 5 5-3.6.6-4.4 1.4-5 5-.6-3.6-1.4-4.4-5-5 3.6-.6 4.4-1.4 5-5Z" />
        </svg>
        <span id="noise-label">Шумоподавление</span>
        <ChevronDown class="chevron" aria-hidden="true" />
        <span v-if="expanded && !pending"
          class="mr-1.5 ml-auto shrink-0 rounded-full border border-blue-400/60! bg-blue-500/10 px-2 py-0.5 text-[11px] leading-4 font-semibold text-blue-300">
          Бета
        </span>
        <span v-else class="mode">{{ modeLabel }}</span>
      </button>
      <NoiseHelpDrawer v-if="expanded" />
    </div>

    <div v-show="expanded" id="mic-settings" class="pt-2">
      <div role="group" aria-labelledby="noise-label" :aria-busy="pending"
        class="grid grid-cols-6 gap-1.5 @min-[480px]:grid-cols-5 @min-[480px]:gap-2">
        <button v-for="option in options" :key="option.mode" type="button"
          :aria-pressed="mode === option.mode"
          :aria-disabled="pending || undefined"
          :disabled="disabled || (option.mode === 'standard' && !supportsStandard)"
          :title="option.mode === 'standard' && !supportsStandard ? 'Недоступно в этом браузере' : option.hint"
          class="relative flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[14px] border text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 disabled:cursor-default @min-[300px]:text-xs @min-[480px]:col-span-1"
          :class="[
            (option.mode === 'off' || option.mode === 'standard') ? 'col-span-3' : 'col-span-2',
            mode === option.mode
              ? 'border-blue-500! bg-primary/20 text-white'
              : 'border-white/10 bg-white/[0.025] text-zinc-300 enabled:hover:border-white/20! enabled:hover:bg-white/[0.06] disabled:text-zinc-500',
          ]"
          @click="!pending && $emit('select', option.mode)">
          <span aria-hidden="true" class="flex h-[18px] items-center gap-0.5"
            :class="mode === option.mode ? 'text-blue-400' : 'text-zinc-500'">
            <span v-for="(height, index) in option.bars" :key="index" class="w-0.5 rounded-full bg-current" :style="{ height: height + 'px' }" />
          </span>
          {{ option.label }}
          <span v-if="option.mode === 'rnnoise-v2'"
            class="absolute bottom-0 flex translate-y-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-amber-300 px-1.5 py-0.5 text-[9px] leading-3 font-bold text-amber-950 @min-[300px]:text-[10px]">
            <Crown aria-hidden="true" class="hidden size-3 @min-[300px]:block" />
            Выбор Jamal
          </span>
          <Check v-if="mode === option.mode" aria-hidden="true" :stroke-width="3"
            class="absolute top-1.5 right-1.5 size-3.5 rounded-full bg-primary p-0.5 text-white" />
        </button>
      </div>
      <slot />
    </div>
  </div>
</template>

<style scoped>
.noise-trigger {
  display: flex;
  align-items: center;
  flex: 1;
  gap: 7px;
  min-height: 36px;
  padding: 3px 6px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  color: #d7dbe6;
}
.noise-trigger:hover:enabled { background: var(--room-control); color: white }
.noise-icon { width: 20px; flex: none; color: var(--room-muted) }
.chevron { width: 15px; height: 15px; color: var(--room-muted) }
.noise-trigger[aria-expanded=true] .chevron { rotate: 180deg }
.mode { margin-left: auto; font-size: 12px; color: var(--room-muted) }
.enabled :is(.noise-icon, .mode) { color: #8eb6ff }
@media (prefers-reduced-motion: no-preference) {
  .noise-trigger { transition: background-color .15s, color .15s }
  .chevron { transition: rotate .18s }
}
@container (width < 300px) {
  .noise-trigger { gap: 5px; padding-inline: 1px; font-size: 12px }
  .mode { font-size: 11px }
}
</style>
