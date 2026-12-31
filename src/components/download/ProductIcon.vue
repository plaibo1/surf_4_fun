<script setup lang="ts">
import { MonitorDown } from 'lucide-vue-next'
import { platform } from './products'

defineProps<{ product: 'chrome' | 'desktop' }>()
</script>

<template>
  <svg v-if="product === 'chrome'" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#ea4335" d="M1.6 6A12 12 0 0 1 22.4 6H12L6.8 15Z" />
    <path fill="#34a853" d="M1.6 6a12 12 0 0 0 10.4 18l5.2-9H6.8Z" />
    <path fill="#fbbc04" d="M22.4 6A12 12 0 0 1 12 24l5.2-9L12 6Z" />
    <circle cx="12" cy="12" r="5.35" fill="#4285f4" stroke="white" stroke-width="1.5" />
  </svg>
  <svg v-else-if="platform === 'mac'" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M16.96.9c.12 1.34-.43 2.67-1.22 3.61-.84 1.01-2.09 1.79-3.49 1.7-.16-1.33.51-2.73 1.27-3.59C14.36 1.64 15.78.98 16.96.9ZM20.86 8.31a5.04 5.04 0 0 0-2.4 4.26c0 3.27 2.92 4.36 2.95 4.38-.03.08-.46 1.56-1.54 3.08-1 1.38-2.01 2.75-3.6 2.78-1.56.03-2.08-.9-3.91-.9-1.84 0-2.42.87-3.92.94-1.53.06-2.7-1.5-3.7-2.88-2.01-2.82-3.55-7.99-1.5-11.49a5.79 5.79 0 0 1 4.93-2.91c1.54-.03 2.98 1.02 3.9 1.02.93 0 2.67-1.24 4.51-1.06.76.03 2.96.3 4.28 2.78Z" />
  </svg>
  <svg v-else-if="platform === 'windows'" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M1 1h10.2v10.2H1zm11.8 0H23v10.2H12.8zM1 12.8h10.2V23H1zm11.8 0H23V23H12.8z" />
  </svg>
  <MonitorDown v-else aria-hidden="true" />
</template>
