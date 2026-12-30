<script setup lang="ts">
import {
  DialogClose, DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle,
  TabsContent, TabsList, TabsRoot, TabsTrigger,
} from 'reka-ui'
import { AppWindow, Keyboard, PanelsTopLeft, RefreshCw, X } from 'lucide-vue-next'
import { useDesktop } from '@/composables/useDesktop'
import Button from '@/components/ui/button/Button.vue'
import DesktopSwitch from './DesktopSwitch.vue'
import MicSettings from './MicSettings.vue'
import OverlaySettings from './OverlaySettings.vue'

const { api, info, open, shortcutMode, error, load, save } = useDesktop()!
const sections = [
  { id: 'mic', label: 'Микрофон', icon: Keyboard },
  { id: 'overlay', label: 'Оверлей', icon: PanelsTopLeft },
  { id: 'app', label: 'Приложение', icon: AppWindow },
]
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
      <DialogContent
        class="fixed top-1/2 left-1/2 z-50 flex max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-[548px] -translate-1/2 flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0d1017] text-zinc-100 shadow-2xl outline-none">
        <header class="flex items-start justify-between gap-3 px-5 pt-5 pb-4 sm:px-7 sm:pt-6">
          <div>
            <DialogTitle class="text-xl font-bold tracking-tight">Настройки приложения</DialogTitle>
            <DialogDescription class="mt-1 text-xs text-zinc-400">Изменения сохраняются на этом устройстве.</DialogDescription>
          </div>
          <DialogClose aria-label="Закрыть настройки"
            class="-mt-1 -mr-2 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-zinc-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-blue-400">
            <X class="size-5" aria-hidden="true" />
          </DialogClose>
        </header>

        <div v-if="error" role="alert" class="mx-5 mb-4 rounded-xl border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-sm text-amber-300 sm:mx-7">
          {{ error }}
          <button v-if="!info" class="ml-1 cursor-pointer underline" @click="load">Повторить</button>
        </div>
        <p v-else-if="!info" role="status" class="px-5 pb-5 text-sm text-zinc-400 sm:px-7">Загружаем настройки…</p>

        <TabsRoot v-if="info" default-value="mic" class="flex min-h-0 flex-col" @update:model-value="shortcutMode = 'idle'">
          <TabsList aria-label="Разделы настроек" class="mx-5 grid shrink-0 grid-cols-3 gap-1 rounded-[14px] bg-black/40 p-1 sm:mx-7">
            <TabsTrigger v-for="section in sections" :key="section.id" :value="section.id"
              class="flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-[10px] text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-100 focus-visible:outline-blue-400 data-[state=active]:bg-white/10 data-[state=active]:text-white sm:text-sm">
              <component :is="section.icon" class="hidden size-4 sm:block" aria-hidden="true" />
              {{ section.label }}
            </TabsTrigger>
          </TabsList>
          <div class="min-h-0 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7 sm:py-6">
            <TabsContent value="mic">
              <MicSettings :info="info" />
            </TabsContent>
            <TabsContent value="overlay">
              <OverlaySettings :info="info" />
            </TabsContent>
            <TabsContent value="app" class="space-y-5">
              <div>
                <DesktopSwitch :label="info.platform === 'darwin' ? 'Оставлять в строке меню' : 'Сворачивать в трей'"
                  :checked="info.settings.closeToTray" @change="save({ closeToTray: $event })" />
                <p class="mt-1 text-xs leading-5 text-zinc-400">
                  {{ info.settings.closeToTray ? 'При закрытии окна вы останетесь в комнате. Микрофон и горячая клавиша продолжат работать.' : 'При закрытии окна приложение завершит работу.' }}
                </p>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                <div>
                  <h3 class="text-sm font-semibold">Surf 4 Fun</h3>
                  <p class="mt-1 text-xs text-zinc-400">Версия {{ info.version }}</p>
                </div>
                <Button variant="secondary" class="rounded-xl" @click="api.checkUpdates()">
                  <RefreshCw aria-hidden="true" />
                  Проверить обновления
                </Button>
              </div>
            </TabsContent>
          </div>
        </TabsRoot>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
