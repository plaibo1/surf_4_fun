<script setup lang="ts">
import { DrawerContent, DrawerHandle, DrawerOverlay, DrawerPortal } from 'reka-ui'
import { cn } from '@/lib/utils'

defineOptions({ inheritAttrs: false })
defineProps<{ class?: string }>()
</script>

<template>
  <DrawerPortal>
    <DrawerOverlay class="drawer-overlay fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
    <DrawerContent v-bind="$attrs"
      :class="cn('drawer-panel fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-[28px] border border-b-0 bg-card text-foreground outline-none', $props.class)">
      <DrawerHandle class="mx-auto mt-3 h-1 w-12 shrink-0 touch-none rounded-full bg-white/25" />
      <slot />
    </DrawerContent>
  </DrawerPortal>
</template>

<style scoped>
.drawer-panel {
  transform: translateY(var(--drawer-swipe-movement-y, 0px));
}

@media (prefers-reduced-motion: no-preference) {
  .drawer-panel:not([data-swiping]) {
    transition: transform 230ms ease-out;
  }
  .drawer-panel[data-state="open"] {
    animation: slide-up 280ms cubic-bezier(.2, .8, .2, 1);
  }
  .drawer-panel[data-state="closed"] {
    animation: slide-down 180ms ease-in forwards;
  }
  .drawer-overlay[data-state="open"] {
    animation: fade-in 220ms ease-out;
  }
  .drawer-overlay[data-state="closed"] {
    animation: fade-out 180ms ease-in forwards;
  }
}

@keyframes slide-up {
  from { transform: translateY(100%); }
}

@keyframes slide-down {
  to { transform: translateY(100%); }
}

@keyframes fade-out {
  to { opacity: 0; }
}

@keyframes fade-in {
  from { opacity: 0; }
}
</style>
