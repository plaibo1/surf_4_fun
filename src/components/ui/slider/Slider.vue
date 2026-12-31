<script setup lang="ts">
import { SliderRoot, SliderTrack, SliderRange, SliderThumb } from 'reka-ui'
import { computed, shallowRef } from 'vue'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    modelValue?: number[]
    class?: string
    ariaLabel?: string
    variant?: 'default' | 'volume'
    min?: number
    max?: number
    step?: number
    disabled?: boolean
  }>(),
  {
    modelValue: () => [50],
    min: 0,
    max: 100,
    step: 1,
    disabled: false,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: number[]]
}>()

const value = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

const tickCount = 17
const ticks = Array.from({ length: tickCount }, (_, index) => (index + 0.5) / tickCount)
const progress = computed(() =>
  ((props.modelValue[0] ?? props.min) - props.min) / (props.max - props.min || 1)
)
// Reka focuses the thumb programmatically on pointer input, which can match :focus-visible.
const pointerFocus = shallowRef(false)
</script>

<template>
  <SliderRoot
    v-model="value"
    :min="min"
    :max="max"
    :step="step"
    :disabled="disabled"
    :data-pointer-focus="pointerFocus || undefined"
    @pointerdown.capture="pointerFocus = true"
    @keydown="pointerFocus = false"
    @focusout="pointerFocus = false"
    :class="cn(
      'relative flex h-9 w-full cursor-pointer touch-none select-none items-center',
      variant === 'volume' && 'volume-slider',
      props.class
    )"
  >
    <SliderTrack v-if="variant === 'volume'" class="volume-track" aria-hidden="true"
      :style="{ '--progress': progress }">
      <span v-for="position in ticks" :key="position" class="tick"
        :class="{ filled: position <= progress }" :style="{ '--position': position }" />
    </SliderTrack>
    <SliderTrack v-else class="relative h-1 w-full grow overflow-hidden rounded-full bg-[#394159]">
      <SliderRange class="absolute h-full bg-[var(--slider-fill,#5687ff)] motion-safe:transition-colors" />
    </SliderTrack>
    <SliderThumb
      v-for="(level, i) in modelValue"
      :key="i"
      :aria-label="ariaLabel"
      :aria-valuetext="variant === 'volume' ? level + '%' : undefined"
      class="thumb block size-[var(--slider-thumb-size,0.875rem)] rounded-full bg-white shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
      :class="{ 'motion-safe:transition-transform hover:scale-110': variant !== 'volume' }"
    />
  </SliderRoot>
</template>

<style scoped>
.volume-slider { --pulse: 0 }
.volume-track {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  place-items: center;
  width: 100%;
  pointer-events: none;
}
.tick {
  width: min(62%, 4px);
  height: 6px;
  border-radius: 3px;
  background: #464e60;
}
.tick.filled { background: #5886ff }
.volume-slider .thumb {
  width: 5px;
  height: 16px;
  box-shadow: 0 0 0 1.5px #121520, 0 1px 4px #0005;
}
.volume-slider[data-pointer-focus] .thumb { outline: none }
@media (prefers-reduced-motion: no-preference) {
  @media (hover: hover) and (pointer: fine) {
    .volume-slider:not([data-disabled]):hover { --pulse: 1 }
  }
  .volume-slider:not([data-pointer-focus]):has(.thumb:focus-visible) { --pulse: 1 }
  .volume-slider:not([data-disabled]):active { --pulse: 1.25 }

  .tick {
    /* A half-cosine tapers the pulse to zero within four ticks of the thumb. */
    --distance: max(var(--position) - var(--progress), var(--progress) - var(--position));
    --rise: calc(var(--pulse) * (0.5 + 0.5 * cos(min(1, var(--distance) * 4.2) * 0.5turn)));
    scale: 1 calc(1 + 2.5 * var(--rise));
    background-color: color-mix(in srgb, #464e60, #73809d calc(55% * var(--rise)));
    transition: scale .22s cubic-bezier(.21, .89, .23, 1.52), background-color .11s;
  }
  .tick.filled {
    background-color: color-mix(in srgb, #5886ff, #96daff calc(80% * var(--rise)));
  }
  .volume-slider .thumb {
    scale: 1 calc(1 + .6 * var(--pulse));
    transition: scale .15s;
  }
}
</style>
