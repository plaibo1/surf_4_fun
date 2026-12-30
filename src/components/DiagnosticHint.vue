<script setup lang="ts">
import { ref } from 'vue'
import { TooltipArrow, TooltipContent, TooltipPortal, TooltipRoot, TooltipTrigger } from 'reka-ui'

defineOptions({ inheritAttrs: false })
defineProps<{ hint: string; guide?: string }>()
const open = ref(false)
</script>

<template>
  <TooltipRoot v-model:open="open" disable-closing-trigger>
    <TooltipTrigger v-bind="$attrs" @click="open = !open"
      class="inline-flex min-h-6 cursor-help items-center gap-1 text-left underline decoration-dotted decoration-current/50 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2">
      <slot />
    </TooltipTrigger>
    <TooltipPortal>
      <TooltipContent side="left" fallback-axis-side-direction="start" :side-offset="7" :collision-padding="12"
        class="z-50 max-w-[min(18rem,calc(100vw-24px))] rounded-sm bg-neutral-800 px-4 py-3 text-xs leading-5 text-neutral-100 shadow-xl ring-1 ring-white/10">
        {{ hint }}
        <span v-if="guide" class="mt-1.5 block font-medium text-sky-200">{{ guide }}</span>
        <TooltipArrow class="fill-neutral-800" />
      </TooltipContent>
    </TooltipPortal>
  </TooltipRoot>
</template>
