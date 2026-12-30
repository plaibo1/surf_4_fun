<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { Toaster } from 'vue-sonner'
import { provideDesktop } from '@/composables/useDesktop'
import 'vue-sonner/style.css'

const desktop = provideDesktop()
const DesktopSettings = defineAsyncComponent(() => import('@/components/desktop/DesktopSettings.vue'))
</script>

<template>
  <router-view />
  <DesktopSettings v-if="desktop" />
  <Toaster theme="dark" position="top-center" container-aria-label="Уведомления"
    :toast-options="{ classes: { toast: 'w-full' } }" />
</template>
