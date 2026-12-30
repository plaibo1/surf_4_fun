<script lang="ts">
const storageKey = 'surf4fun_desktop_announcement_dismissed'
let dismissedThisSession = false
</script>

<script setup lang="ts">
import { defineAsyncComponent, ref, watch } from 'vue'
import { ArrowUpRight, Megaphone, RefreshCw, X } from 'lucide-vue-next'
import {
  DialogClose, DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle, DialogTrigger,
} from 'reka-ui'
import { useDesktop } from '@/composables/useDesktop'

const JamalikDemo = defineAsyncComponent(() => import('./JamalikDemo.vue'))
const props = defineProps<{ connected?: boolean }>()
const desktop = useDesktop()
const open = ref(false)

// Only joining a browser room can trigger the one-time announcement.
watch(() => props.connected, connected => {
  if (!connected || desktop || dismissedThisSession || open.value) return
  try {
    if (localStorage.getItem(storageKey)) return
  } catch {
    // The in-memory flag still covers rejoining when storage is unavailable.
  }
  open.value = true
}, { immediate: true })

function setOpen(value: boolean) {
  open.value = value
  if (value) return
  dismissedThisSession = true
  try {
    localStorage.setItem(storageKey, '1')
  } catch {
    // Private browsing can block storage writes.
  }
}
</script>

<template>
  <DialogRoot :open="open" @update:open="setOpen">
    <DialogTrigger type="button"
      class="inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-full px-3 text-xs font-semibold whitespace-nowrap text-blue-200 hover:bg-blue-400/10 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400">
      <Megaphone class="size-4 -rotate-12 text-blue-400" aria-hidden="true" />
      Что нового
    </DialogTrigger>
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
      <DialogContent
        @keydown="$event.key !== 'Escape' && $event.stopPropagation()"
        class="announcement fixed top-1/2 left-1/2 z-50 max-h-[92dvh] w-[calc(100%-2rem)] max-w-[440px] -translate-1/2 overflow-y-auto overscroll-contain rounded-3xl border border-white/15 bg-[#080b26] text-center text-white shadow-2xl outline-none">
        <DialogClose aria-label="Закрыть объявление"
          class="absolute top-3 right-3 z-10 grid size-9 cursor-pointer place-items-center rounded-full border border-white/15 bg-black/25 hover:bg-white/15 focus-visible:outline-blue-300">
          <X class="size-5" aria-hidden="true" />
        </DialogClose>
        <div class="ocean">
          <div class="mx-auto aspect-square w-[min(56%,29dvh)]">
            <JamalikDemo celebrate />
          </div>
        </div>
        <div class="px-5 pb-6 sm:px-8 sm:pb-8">
          <DialogTitle class="text-[clamp(1.5rem,6.6vw,2rem)] leading-[1.1] font-black tracking-tight text-balance">
            У Джамала теперь <span class="text-[#ffcf46]">есть приложение!</span>
          </DialogTitle>
          <DialogDescription class="mt-3 text-[15px] leading-relaxed text-pretty text-[#c8d1f6]">
            В Surf 4 Fun для Windows и macOS можно выключать микрофон прямо из игры. Оверлей подскажет, когда тебя слышно.
          </DialogDescription>
          <div class="mt-6 flex gap-3 text-sm font-bold">
            <DialogClose v-if="desktop"
              class="flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#ffcf46] px-3 text-[#10132e] hover:bg-[#ffdc77] focus-visible:outline-white"
              @click="desktop.api.checkUpdates()">
              <RefreshCw class="size-4 shrink-0" aria-hidden="true" /> Проверить обновления
            </DialogClose>
            <DialogClose v-else as-child>
              <a href="/download" target="_blank" rel="noopener noreferrer"
                class="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#ffcf46] px-3 text-[#10132e] hover:bg-[#ffdc77] focus-visible:outline-white">
                О приложении <ArrowUpRight class="size-4" :stroke-width="2.5" aria-hidden="true" />
                <span class="sr-only"> (откроется в новой вкладке)</span>
              </a>
            </DialogClose>
            <DialogClose class="min-h-12 cursor-pointer rounded-full border border-white/20 bg-white/5 px-6 hover:bg-white/15 focus-visible:outline-blue-300 sm:px-8">
              ОК
            </DialogClose>
          </div>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
.ocean {
  padding: 8px 0 16px;
  background: linear-gradient(transparent 74%, #080b26), url('@/assets/surf-night.webp') 95% bottom / cover, #06074b;
}
@media (prefers-reduced-motion: no-preference) {
  .announcement[data-state="open"] { animation: arrive .25s ease-out }
}
@keyframes arrive { from { opacity: 0; transform: translateY(10px) scale(.98) } }
</style>
