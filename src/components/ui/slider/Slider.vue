<script setup lang="ts">
import { SliderRoot, SliderTrack, SliderRange, SliderThumb } from 'reka-ui'
import { computed } from 'vue'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    modelValue?: number[]
    class?: string
    ariaLabel?: string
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

</script>

<template>
  <SliderRoot
    v-model="value"
    :min="min"
    :max="max"
    :step="step"
    :disabled="disabled"
    :class="cn('relative flex h-9 w-full cursor-pointer touch-none select-none items-center', props.class)"
  >
    <SliderTrack
      class="relative h-1 w-full grow overflow-hidden rounded-full bg-[#394159]"
    >
      <SliderRange class="absolute h-full bg-[var(--slider-fill,#5687ff)] motion-safe:transition-colors" />
    </SliderTrack>
    <SliderThumb
      v-for="(_, i) in modelValue"
      :key="i"
      :aria-label="ariaLabel"
      class="block size-[var(--slider-thumb-size,0.875rem)] rounded-full bg-white shadow motion-safe:transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
    />
  </SliderRoot>
</template>
