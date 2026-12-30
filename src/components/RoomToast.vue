<script setup lang="ts">
import { CircleAlert, X } from 'lucide-vue-next'

defineProps<{
  title: string
  description: string
  isPaused: boolean
  onCloseToast: () => void
}>()
</script>

<template>
  <div class="relative flex gap-3 overflow-hidden rounded-md border bg-[#19191c] p-4 text-left shadow-xl border-rose-400/25 text-rose-400">
    <div class="grid size-9 shrink-0 place-items-center rounded-sm bg-current/10">
      <CircleAlert :size="20" aria-hidden="true" />
    </div>
    <div class="min-w-0 flex-1">
      <p class="pr-7 text-sm font-semibold leading-5 text-white">{{ title }}</p>
      <p class="mt-1.5 text-[13px] leading-5 text-zinc-300">{{ description }}</p>
    </div>
    <button type="button" aria-label="Закрыть" @click="onCloseToast"
      class="absolute top-2 right-2 grid size-8 cursor-pointer place-items-center rounded-sm text-zinc-400 hover:bg-white/10 hover:text-white">
      <X :size="16" />
    </button>
  </div>
</template>
