<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div role="alert" data-slot="alert"
    :class="cn('grid w-full grid-cols-[0_1fr] gap-y-1 rounded-[14px] border bg-card px-4 py-3 text-sm text-card-foreground has-[>svg]:grid-cols-[1rem_1fr] has-[>svg]:gap-x-2.5 [&>svg]:mt-0.5 [&>svg]:size-4', $props.class)">
    <slot />
  </div>
</template>
