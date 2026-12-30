<script setup lang="ts">
import { Toaster } from 'vue-sonner'
import 'vue-sonner/style.css'
</script>

<template>
  <router-view />
  <Toaster theme="dark" position="top-center" container-aria-label="Уведомления"
    :toast-options="{ classes: { toast: 'w-full' } }" />
</template>
