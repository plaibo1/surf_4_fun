<script setup lang="ts">
import { Settings } from 'lucide-vue-next'
import Button from '@/components/ui/button/Button.vue'
import { useDesktop } from '@/composables/useDesktop'

const desktop = useDesktop()
</script>

<template>
  <Button v-if="desktop" type="button" variant="outline"
    class="group/settings h-10 shrink-0 rounded-full border-blue-400/40 bg-blue-500/15 px-4 font-semibold text-blue-100 hover:border-blue-300/70 hover:bg-blue-500/25 hover:text-white focus-visible:ring-offset-background active:bg-blue-500/30"
    title="Микрофон, горячая клавиша и оверлей" aria-haspopup="dialog" aria-label="Настройки приложения"
    :aria-expanded="desktop.open.value" @click="desktop.openSettings">
    <span class="relative">
      <Settings class="text-blue-300 motion-safe:transition-transform motion-safe:group-hover/settings:rotate-45" aria-hidden="true" />
      <span v-if="desktop.info.value?.shortcutRegistered === false && !desktop.info.value.shortcutPaused"
        class="absolute -top-1 -right-1 size-2 rounded-full bg-amber-400 ring-2 ring-blue-950">
        <span class="sr-only">Горячая клавиша недоступна</span>
      </span>
    </span>
    Настройки
  </Button>
</template>
