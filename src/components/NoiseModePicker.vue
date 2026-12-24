<script setup lang="ts">
import { Check, CircleHelp, Crown, LoaderCircle, X } from 'lucide-vue-next'
import { PopoverRoot, PopoverTrigger, PopoverPortal, PopoverContent, PopoverClose } from 'radix-vue'
import type { NoiseMode } from '@/composables/useMicrophone'

defineProps<{
  mode: NoiseMode
  pending: boolean
  disabled: boolean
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
</script>

<template>
  <div class="@container">
    <div class="mb-3 flex items-center gap-2">
      <h4 id="noise-label" class="text-sm font-semibold">Шумоподавление</h4>
      <span class="rounded-md border border-blue-400/20 bg-blue-400/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-blue-300 uppercase">Бета</span>
      <LoaderCircle v-if="pending" class="size-4 motion-safe:animate-spin text-blue-300" aria-hidden="true" />
      <PopoverRoot>
        <PopoverTrigger aria-label="Как сравнить режимы шумоподавления?"
          class="ml-auto -my-2 -mr-2 grid size-9 cursor-pointer place-items-center rounded-full text-zinc-400 hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400 data-[state=open]:text-blue-300">
          <CircleHelp class="size-[18px]" aria-hidden="true" />
        </PopoverTrigger>
        <PopoverPortal>
          <PopoverContent align="end" :side-offset="6" :collision-padding="12" aria-label="Как сравнить режимы шумоподавления?"
            class="z-50 w-80 max-w-[calc(100vw-24px)] rounded-2xl border border-white/10 bg-zinc-900 p-4 text-[13px] leading-relaxed text-zinc-300 shadow-xl shadow-black/50">
            <div class="mb-2 flex items-center justify-between gap-2">
              <strong class="text-sm font-semibold text-white">Вместе выбираем лучший звук</strong>
              <PopoverClose aria-label="Закрыть подсказку" class="-m-2 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-zinc-400 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400">
                <X class="size-4" aria-hidden="true" />
              </PopoverClose>
            </div>
            <p>Тестируем шумоподавление вместе. Выберите один режим и послушайте, как меняется звук.</p>
            <p class="mt-2">В наушниках нажмите «Проверить микрофон» и повторите одну фразу в разных режимах.</p>
            <p class="mt-2">После проверки спросите друзей, где меньше шума и голос звучит естественнее.</p>
          </PopoverContent>
        </PopoverPortal>
      </PopoverRoot>
    </div>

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
  </div>
</template>
