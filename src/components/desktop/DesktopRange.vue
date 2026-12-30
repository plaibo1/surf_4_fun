<script setup lang="ts">
import { ref, watch } from 'vue'
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from 'reka-ui'

const props = defineProps<{ label: string, value: number, min: number, max: number, unit: string }>()
defineEmits<{ change: [value: number], preview: [value: number] }>()

// Update the readout as the thumb moves, write to disk only on release.
const preview = ref([props.value])
watch(() => props.value, value => { preview.value = [value] })
</script>

<template>
  <div class="grid grid-cols-[7.25rem_1fr_3.5rem] items-center gap-2 text-sm sm:gap-4">
    {{ label }}
    <SliderRoot v-model="preview" :min="min" :max="max" :step="1" class="relative flex h-9 cursor-pointer touch-none items-center"
      @update:model-value="$event && $emit('preview', $event[0]!)"
      @value-commit="$emit('change', $event[0]!)">
      <SliderTrack class="relative h-1.5 grow overflow-hidden rounded-full bg-white/10">
        <SliderRange class="absolute h-full bg-primary" />
      </SliderTrack>
      <SliderThumb :aria-label="label" :aria-valuetext="preview[0] + unit"
        class="block size-4 rounded-full bg-white shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400" />
    </SliderRoot>
    <span class="text-right text-zinc-300 tabular-nums">{{ preview[0] }}{{ unit }}</span>
  </div>
</template>
