<script setup lang="ts">
import { ref, computed } from 'vue'
import Input from '@/components/ui/input/Input.vue'
import Button from '@/components/ui/button/Button.vue'
import { Send, PlayCircle, X, AlertCircle } from 'lucide-vue-next'
import Card from '@/components/ui/card/Card.vue'
import CardHeader from '@/components/ui/card/CardHeader.vue'
import CardTitle from '@/components/ui/card/CardTitle.vue'
import CardContent from '@/components/ui/card/CardContent.vue'
import YoutubeAdapter from './YoutubeAdapter.vue'
import RutubeAdapter from './RutubeAdapter.vue'
import VkAdapter from './VkAdapter.vue'
import { useSoundEffects } from '@/composables/useSoundEffects'

const props = defineProps<{
  state: {
    url: string | null;
    platform: string | null;
    playing: boolean;
    currentTime: number;
    lastUpdate: number;
  },
  onCommand: (command: {
    type: "load" | "play" | "pause" | "seek";
    url?: string;
    platform?: string;
    currentTime?: number;
  }) => void
}>()

const videoUrlInput = ref('')
const { initAudioContext } = useSoundEffects()

// Метаданные платформ (паттерн Strategy Configuration)
const PLATFORMS: Record<string, { name: string, notice?: string }> = {
  youtube: {
    name: 'YouTube'
  },
  rutube: {
    name: 'Rutube',
    notice: 'Синхронизация Rutube не работает'
  },
  vk: {
    name: 'VK Video',
    notice: 'Синхронизация VK Video не работает'
  }
}

const detectPlatform = (url: string) => {
  if (url.includes('youtube.com') || url.includes('youtu.be')) return 'youtube'
  if (url.includes('rutube.ru')) return 'rutube'
  if (url.includes('vk.com') || url.includes('vk.video') || url.includes('vkvideo.ru')) return 'vk'
  return null
}

const currentAdapter = computed(() => {
  if (props.state.platform === 'youtube') return YoutubeAdapter
  if (props.state.platform === 'rutube') return RutubeAdapter
  if (props.state.platform === 'vk') return VkAdapter
  return null
})

const currentPlatformInfo = computed(() => {
  return props.state.platform ? PLATFORMS[props.state.platform] : null
})

function handleLoadVideo() {
  const url = videoUrlInput.value.trim()
  if (!url) return

  const platform = detectPlatform(url)
  if (!platform) {
    alert('Платформа не поддерживается. Используйте YouTube, Rutube или VK.')
    return
  }

  initAudioContext()
  props.onCommand({ type: 'load', url, platform })
  videoUrlInput.value = ''
}

function handleAdapterCommand(cmd: { type: string, currentTime: number }) {
  props.onCommand({
    type: cmd.type as any,
    currentTime: cmd.currentTime
  })
}
</script>

<template>
  <Card
    class="@container border-none bg-(--room-inset) overflow-hidden flex flex-col w-full h-full rounded-none sm:rounded-2xl">
    <CardHeader class="border-b border-white/10 bg-white/[.025] px-3 py-3 @min-[510px]:px-5">
      <div class="flex items-center justify-between w-full">
        <div class="flex items-center gap-2">
          <div class="hidden rounded-lg bg-primary/20 p-1.5 text-blue-300 @min-[400px]:block">
            <PlayCircle class="h-4 w-4" />
          </div>
          <CardTitle class="text-base font-extrabold tracking-tight text-white">SyncWatch</CardTitle>
        </div>

        <div v-if="state.url" class="flex items-center gap-2">
          <div
            class="hidden text-[11px] font-semibold text-blue-200 @min-[410px]:block">
            {{ currentPlatformInfo?.name || state.platform }}
          </div>
          <div
            class="text-[11px] font-semibold text-blue-200">
            {{ state.playing ? 'Воспроизведение' : 'Пауза' }}
          </div>
          <Button aria-label="Закрыть видео" variant="ghost" size="icon" class="h-6 w-6 text-zinc-500 hover:text-white hover:bg-white/10"
            @click="onCommand({ type: 'load', url: undefined, platform: undefined })">
            <X class="h-3 w-3" />
          </Button>
        </div>
      </div>
    </CardHeader>

    <CardContent class="flex-1 flex flex-col p-0 overflow-hidden relative">
      <!-- Empty State -->
      <div v-if="!state.url"
        class="absolute inset-0 flex flex-col items-center justify-center text-center gap-4 p-3 @min-[500px]:gap-6 @min-[500px]:p-6">
        <PlayCircle class="hidden size-12 text-blue-300 @min-[540px]:block" aria-hidden="true" />
        <div class="space-y-2">
          <h3 class="text-lg font-extrabold text-white">Смотрите вместе</h3>
          <p class="text-slate-400 text-sm max-w-xs">YouTube, Rutube и VK Видео</p>
        </div>
        <div class="w-full max-w-md flex items-center gap-2">
          <Input v-model="videoUrlInput" aria-label="Ссылка на видео" placeholder="Вставь ссылку на видео"
            class="min-w-0 bg-(--room-control) border-(--room-border) text-white" @keyup.enter="handleLoadVideo" />
          <Button aria-label="Загрузить видео" @click="handleLoadVideo" variant="default" size="icon" class="shrink-0">
            <Send class="h-4 w-4" />
          </Button>
        </div>
      </div>

      <!-- Player Adapter Area -->
      <div class="w-full h-full flex flex-col" v-if="state.url">
        <!-- Platform Notice Banner -->
        <div v-if="currentPlatformInfo?.notice"
          class="bg-yellow-500/10 border-b border-yellow-500/20 px-4 py-1.5 flex items-center gap-2">
          <AlertCircle class="h-3 w-3 text-yellow-500 shrink-0" />
          <p class="text-[9px] font-bold text-yellow-500/80 uppercase tracking-wider">{{ currentPlatformInfo.notice }}
          </p>
        </div>

        <div class="flex-1 min-h-0">
          <component :is="currentAdapter" v-if="currentAdapter" :state="state" @command="handleAdapterCommand" />
          <div v-else class="flex items-center justify-center h-full text-white">
            Платформа {{ state.platform }} не поддерживается
          </div>
        </div>
      </div>

      <!-- Controls for change video -->
      <div v-if="state.url"
        class="p-2 sm:p-3 bg-zinc-900/80 border-t border-white/5 backdrop-blur-xl flex items-center gap-2">
        <Input v-model="videoUrlInput" aria-label="Новая ссылка на видео" placeholder="Сменить видео"
          class="flex-1 h-9 bg-black/40 border-none text-[11px] px-3 text-white" @keyup.enter="handleLoadVideo" />
        <Button aria-label="Загрузить видео" @click="handleLoadVideo" variant="ghost" size="icon" class="h-9 w-9 text-zinc-400 hover:text-white">
          <Send class="h-4 w-4" />
        </Button>
      </div>
    </CardContent>
  </Card>
</template>
