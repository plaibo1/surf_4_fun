<script setup lang="ts">
import { SwitchRoot, SwitchThumb } from 'reka-ui'

defineProps<{ label: string, checked: boolean, disabled?: boolean }>()
defineEmits<{ change: [checked: boolean] }>()
</script>

<template>
  <label class="flex min-h-9 cursor-pointer items-center justify-between gap-4 text-sm font-medium">
    {{ label }}
    <SwitchRoot :model-value="checked" :aria-label="label" :disabled="disabled" @update:model-value="$emit('change', $event)"
      class="h-6 w-11 shrink-0 cursor-pointer rounded-full bg-zinc-700 p-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 data-[state=checked]:bg-primary">
      <SwitchThumb class="block size-4 rounded-full bg-white motion-safe:transition-transform data-[state=checked]:translate-x-5" />
    </SwitchRoot>
  </label>
</template>
