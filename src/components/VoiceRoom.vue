<script setup lang="ts">
import { markRaw, ref, watch, computed, onMounted, onUnmounted } from 'vue'
import { toast } from 'vue-sonner'
import CallDiagnostics from './CallDiagnostics.vue'
import RoomToast from './RoomToast.vue'
import { useVoiceRoom } from '@/composables/useVoiceRoom'
import roomLimits from '../../server/roomLimits.json'
import Button from '@/components/ui/button/Button.vue'
import Card from '@/components/ui/card/Card.vue'
import CardContent from '@/components/ui/card/CardContent.vue'
import NoiseModePicker from '@/components/NoiseModePicker.vue'
import DesktopSettingsButton from '@/components/desktop/DesktopSettingsButton.vue'
import RoomMicMode from '@/components/desktop/RoomMicMode.vue'
import AboutAppButton from '@/components/download/AboutAppButton.vue'
import DesktopAnnouncement from '@/components/download/DesktopAnnouncement.vue'
import WhatsNew from '@/components/WhatsNew.vue'
import { keyLabel, useDesktop } from '@/composables/useDesktop'
import { Ear, Square, Mic, MicOff, Copy, Check, Headphones, LogOut, Video, Monitor, Share2, Star, PlayCircle, HeadphoneOff, RefreshCw } from 'lucide-vue-next'
import { useFavorites } from '@/composables/useFavorites'
import ChatPanel from '@/components/ChatPanel.vue'
import ParticipantList from '@/components/ParticipantList.vue'
import VideoStreamGrid from '@/components/VideoStreamGrid.vue'
import GamesPanel from '@/components/GamesPanel.vue'
import { Gamepad2, TriangleAlert, X } from 'lucide-vue-next'

const props = defineProps<{
  roomId: string
  userName: string
}>()

const emit = defineEmits<{ leave: [] }>()

const { toggleFavorite, isFavorite } = useFavorites()
const desktop = useDesktop()
const newsOpen = ref(false)
// Fail closed until the desktop settings arrive, including on a direct room link.
const pushToTalk = computed(() => !!desktop && (!desktop.info.value || !!desktop.info.value.settings.pushToTalk))
const micModeInfo = computed(() => desktop?.api.onShortcutState ? desktop.info.value : undefined)
const talkShortcut = computed(() => {
  const info = micModeInfo.value
  if (!info) return ''
  return info.settings.talkShortcut.split('+').map(key => keyLabel(key, info.platform === 'darwin')).join(' + ')
})
const localTalkOnly = computed(() => micModeInfo.value?.inputAccess === 'permission' || micModeInfo.value?.inputAccess === 'local')

const {
  myId,
  diagnosticsOpen,
  isConnected,
  connectionLost,
  hasMicrophone,
  participants,
  roomId,
  setVolume,
  isMuted,
  manualMute,
  isTotalMuted,
  isVideoEnabled,
  currentFacingMode,
  isScreenSharing,
  roomFull,
  error,
  sharedPlayerState,
  join,
  leave,
  toggleMute,
  setTalking,
  toggleTotalMute,
  toggleVideo,
  switchCamera,
  toggleScreenShare,
  sendPlayerCommand,
  cameraTrack,
  myStream,
  isLocalSpeaking,
  localAudioLevel,
  volumeKing,
  checking,
  checkLevel,
  checkError,
  toggleMicCheck,
  noiseMode,
  noisePending,
  noiseNotice,
  supportsStandard,
  setNoiseMode,
  messages,
  sendMessage,
  ticTacToeState,
  sendTicTacToeAction,
  coinFlipState,
  sendCoinFlipAction,
  rpsState,
  sendRPSAction,
  resetAllGames,
} = useVoiceRoom({ stopOnDisconnect: !!desktop, pushToTalk })

function showRoomError(title: string, description: string, duration: number) {
  return toast.custom(markRaw(RoomToast), {
    duration,
    componentProps: { title, description },
  })
}

watch(roomFull, (full) => {
  if (!full) return
  showRoomError('Комната заполнена',
    `Все ${roomLimits.maxParticipants} мест заняты. Попробуйте войти позже.`, 7000)
  emit('leave')
})

watch(connectionLost, (lost, _, onCleanup) => {
  if (!lost) return
  const id = showRoomError('Соединение потеряно',
    'Нет связи с сервером комнаты. Проверьте интернет и войдите в комнату заново.', Infinity)
  onCleanup(() => toast.dismiss(id))
})

// Count the local user too. A dismissal lasts until the room drops below six.
const showCapacityWarning = ref(false)
watch(() => isConnected.value && participants.value.length + 1 > 5, (crowded) => {
  showCapacityWarning.value = crowded
}, { immediate: true })

// Keep the marker while joining so the extension never falls back to legacy controls.
const shortcutState = computed(() => {
  if (!isConnected.value || !hasMicrophone.value) return 'waiting'
  if (checking.value) return 'checking'
  if (isTotalMuted.value) return 'deafened'
  return isMuted.value ? 'muted' : 'live'
})

desktop?.bindRoom(isConnected, shortcutState, onMicShortcut, held => {
  const settings = desktop.info.value?.settings
  const sound = held ? settings?.talkPressSound : settings?.talkReleaseSound
  // Older desktop builds only expose the shared mute volume and switches.
  const volume = settings?.talkSoundVolume
  setTalking(held, sound ?? 'drop', volume === undefined ? micVolume(held) : volume / 100)
})

function micVolume(live: boolean) {
  const settings = desktop?.info.value?.settings
  const sound = live ? settings?.unmuteSound : settings?.muteSound
  return sound === false ? 0 : (settings?.soundVolume ?? 100) / 100
}

function onMicShortcut() {
  if (shortcutState.value === 'muted' || shortcutState.value === 'live') {
    toggleRoomMic(true)
  }
}

function toggleRoomMic(shortcut = false) {
  const settings = desktop?.info.value?.settings
  const style = isMuted.value ? settings?.unmuteSoundStyle : settings?.muteSoundStyle
  // Keep the browser and older desktop builds silent on a button click.
  toggleMute(style ?? (shortcut ? 'classic' : 'off'), micVolume(isMuted.value))
}

const isSharedPlayerVisible = ref(false)
const isGamesVisible = ref(false)

watch(() => ticTacToeState.value.isVisible, (visible) => {
  if (visible) isGamesVisible.value = true
})

watch(() => coinFlipState.value.isVisible, (visible) => {
  if (visible) isGamesVisible.value = true
})

watch(() => rpsState.value.isVisible, (visible) => {
  if (visible) isGamesVisible.value = true
})

const hasStreams = computed(() =>
  (myStream.value?.getVideoTracks()?.length ?? 0) > 0 ||
  participants.value.some(p => (p.stream?.getVideoTracks()?.length ?? 0) > 0) ||
  isSharedPlayerVisible.value ||
  isGamesVisible.value
)

watch(() => sharedPlayerState.value.url, (newUrl) => {
  if (newUrl) isSharedPlayerVisible.value = true
})

const viewMode = ref<'grid' | 'row'>('grid')

const copiedLink = ref<string | null>(null)
const currentUrl = window.location.href

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    copiedLink.value = text
    setTimeout(() => {
      if (copiedLink.value === text) {
        copiedLink.value = null
      }
    }, 2000)
  } catch (err) {
    console.error('Failed to copy', err)
  }
}

watch(
  () => [props.roomId, props.userName] as const,
  ([rId, uName]) => {
    if (rId && uName) join(rId, uName)
  },
  { immediate: true }
)

function onLeave() {
  leave()
  emit('leave')
}

const konami = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight KeyB KeyA'.split(' ')
let recentKeys: string[] = []

function handleKeyDown(event: KeyboardEvent) {
  if (desktop?.open.value) return
  if (event.repeat || event.defaultPrevented || event.shiftKey || event.altKey) return
  const activeElement = document.activeElement
  const isInput = activeElement instanceof HTMLInputElement ||
    activeElement instanceof HTMLTextAreaElement ||
    (activeElement as HTMLElement)?.isContentEditable

  if (isInput || event.ctrlKey || event.metaKey || event.isComposing) {
    recentKeys = []
    return
  } else if (event.code === 'Escape' && diagnosticsOpen.value) {
    diagnosticsOpen.value = false
    recentKeys = []
    return
  } else {
    recentKeys = [...recentKeys.slice(1 - konami.length), event.code]
    if (konami.every((key, index) => recentKeys[index] === key)) {
      diagnosticsOpen.value = !diagnosticsOpen.value
      recentKeys = []
      return
    }
  }

  if (event.code === 'KeyM' || event.key.toLowerCase() === 'm') {
    toggleRoomMic()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
})
</script>

<template>
  <Teleport to="body">
    <CallDiagnostics v-if="diagnosticsOpen" :participants="participants" :connected="isConnected"
      @close="diagnosticsOpen = false" />
  </Teleport>
  <div class="w-full mx-auto flex flex-col gap-4 sm:gap-6 p-0 sm:p-4 transition-all duration-700"
    :class="hasStreams ? 'max-w-[1600px] xl:flex-row' : 'max-w-2xl items-center'">
    <!-- Левая колонка: Управление и Чат -->
    <div class="w-full space-y-4 sm:space-y-6 shrink-0 transition-all duration-700"
      :class="hasStreams ? 'xl:w-[550px] order-2 xl:order-1' : ''">
      <!-- Главная панель комнаты (Command Center) -->
      <div class="flex flex-col gap-4">
        <!-- Room Identity & Top Actions -->
        <div class="bg-card/40 backdrop-blur-3xl p-5 sm:p-8 rounded-3xl border border-white/5 shadow-2xl relative overflow-hidden group flex flex-col gap-5 justify-between items-start"
          :class="{ 'xl:flex-row xl:gap-6 xl:items-center': !desktop }">
          <!-- Ambient glow -->
          <div class="absolute -top-24 -right-24 w-48 h-48 bg-primary/20 blur-[80px] rounded-full pointer-events-none group-hover:bg-primary/30 transition-colors duration-1000"></div>
          
          <div class="flex flex-col gap-3 relative z-10 w-full min-w-0" :class="{ 'xl:w-auto xl:flex-1': !desktop }">
            <div class="flex items-center justify-between gap-4 w-full">
              <h2 class="text-3xl sm:text-4xl font-black tracking-tighter text-foreground uppercase truncate">
                {{ roomId }}
              </h2>
              <Button variant="destructive" size="icon"
                class="h-10 w-10 sm:h-12 sm:w-12 rounded-full shadow-lg shadow-destructive/20 hover:-translate-y-1 active:scale-90 shrink-0 transition-all"
                :class="{ 'xl:hidden': !desktop }"
                @click="onLeave" title="Выйти из комнаты" aria-label="Выйти из комнаты">
                <LogOut class="h-4 w-4 sm:h-5 sm:w-5 sm:ml-1" />
              </Button>
            </div>
            
            <div class="flex items-center gap-3 flex-wrap">
              <div v-if="isConnected" class="flex items-center gap-2 px-2.5 py-1 rounded-full bg-green-500/10 border border-green-500/20 shrink-0">
                <span class="relative flex h-1.5 w-1.5">
                  <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span class="relative inline-flex rounded-full h-1.5 w-1.5 bg-green-500"></span>
                </span>
                <span class="text-[10px] font-bold uppercase tracking-widest text-green-500">Live</span>
              </div>
              
              <!-- Small Participants Avatars -->
              <div v-if="participants.length" class="flex -space-x-2 shrink-0">
                <div v-for="p in participants.slice(0, 3)" :key="p.id"
                  class="w-6 h-6 rounded-full border border-background bg-gradient-to-br from-primary to-primary/50 flex items-center justify-center text-[9px] font-black shadow-sm cursor-default">
                  {{ p.userName.charAt(0).toUpperCase() }}
                </div>
                <div v-if="participants.length > 3"
                  class="w-6 h-6 rounded-full border border-background bg-muted flex items-center justify-center text-[9px] font-black shadow-sm">
                  +{{ participants.length - 3 }}
                </div>
              </div>
              <AboutAppButton v-if="!desktop" in-room />
              <WhatsNew v-model:open="newsOpen" />
              <DesktopAnnouncement :connected="isConnected && !newsOpen" />
            </div>
          </div>

          <div class="flex items-center justify-between gap-4 relative z-10 w-full shrink-0"
            :class="{ 'xl:w-auto xl:justify-end': !desktop }">
            <!-- Action Pill (Scrollable on small screens if needed) -->
            <div class="flex-1 xl:flex-none overflow-x-auto hide-scrollbar -mx-2 px-2 sm:mx-0 sm:px-0">
              <div class="flex items-center gap-1 bg-black/20 p-1 rounded-full border border-white/5 backdrop-blur-md w-max">
                <Button aria-label="Скопировать ID" variant="ghost" size="icon" class="h-8 w-8 rounded-full hover:bg-white/10 transition-all active:scale-95 text-muted-foreground hover:text-foreground shrink-0"
                  @click="copyToClipboard(roomId)">
                  <Check v-if="copiedLink === roomId" class="h-4 w-4 text-green-400" />
                  <Copy v-else class="h-4 w-4" />
                </Button>
                
                <Button aria-label="В избранное" variant="ghost" size="icon" class="h-8 w-8 rounded-full hover:bg-white/10 transition-all active:scale-95 group/star text-muted-foreground hover:text-foreground shrink-0"
                  @click="toggleFavorite(roomId)">
                  <Star class="h-4 w-4 transition-all"
                    :class="isFavorite(roomId) ? 'text-yellow-400 fill-yellow-400' : 'group-hover/star:text-yellow-400'" />
                </Button>
                
                <Button aria-label="Пригласить друзей" variant="ghost" class="h-8 px-3 rounded-full hover:bg-white/10 transition-all active:scale-95 text-muted-foreground hover:text-foreground flex items-center gap-2 shrink-0"
                  @click="copyToClipboard(currentUrl)"
                  :class="{'text-green-400': copiedLink === currentUrl}">
                  <Share2 v-if="copiedLink !== currentUrl" class="h-4 w-4 transition-all group-hover:scale-110" />
                  <Check v-else class="h-4 w-4" />
                  <span class="text-[10px] sm:text-xs font-bold uppercase tracking-widest">{{ copiedLink === currentUrl ? 'Скопировано' : 'Пригласить' }}</span>
                </Button>
              </div>
            </div>

            <DesktopSettingsButton />
            <Button v-if="!desktop" variant="destructive" size="icon"
              class="hidden xl:flex h-12 w-12 rounded-full shadow-lg shadow-destructive/20 hover:-translate-y-1 active:scale-90 shrink-0 transition-all" 
              @click="onLeave" title="Выйти из комнаты" aria-label="Выйти из комнаты">
              <LogOut class="h-5 w-5 ml-1" />
            </Button>
          </div>
        </div>

        <div v-if="showCapacityWarning"
          class="flex items-start gap-3 rounded-md border border-amber-300/20 bg-amber-300/5 p-4 text-amber-300">
          <TriangleAlert class="size-5 shrink-0" aria-hidden="true" />
          <div role="status" class="flex-1 text-sm leading-5">
            <p class="font-semibold">В комнате больше 5 человек</p>
            <p class="mt-1 text-zinc-300">Звук может прерываться, а видео — зависать. Если это мешает, выключите камеру или показ экрана.</p>
          </div>
          <button type="button" aria-label="Закрыть предупреждение" @click="showCapacityWarning = false"
            class="-m-2 grid size-9 shrink-0 cursor-pointer place-items-center rounded-sm transition-colors hover:bg-amber-300/10 focus-visible:outline-amber-300">
            <X class="size-4" aria-hidden="true" />
          </button>
        </div>

        <!-- Action Grid -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button aria-label="Демонстрация экрана" :disabled="desktop && !isConnected"
            class="flex flex-col items-center justify-center gap-3 p-4 rounded-[20px] border transition-all duration-300 active:scale-95 group cursor-pointer"
            :class="isScreenSharing ? 'bg-primary border-primary shadow-lg shadow-primary/20 text-primary-foreground' : 'bg-card/40 border-white/5 hover:bg-white/5 text-foreground'"
            @click="toggleScreenShare">
            <Monitor class="h-6 w-6 transition-transform group-hover:scale-110" />
            <span class="text-[10px] font-bold uppercase tracking-widest">{{ isScreenSharing ? 'Экран в эфире' : 'Экран' }}</span>
          </button>

          <button aria-label="Включить камеру" :disabled="desktop && !isConnected"
            class="flex flex-col items-center justify-center gap-3 p-4 rounded-[20px] border transition-all duration-300 active:scale-95 group cursor-pointer"
            :class="isVideoEnabled ? 'bg-primary border-primary shadow-lg shadow-primary/20 text-primary-foreground' : 'bg-card/40 border-white/5 hover:bg-white/5 text-foreground'"
            @click="toggleVideo">
            <Video class="h-6 w-6 transition-transform group-hover:scale-110" />
            <span class="text-[10px] font-bold uppercase tracking-widest">{{ isVideoEnabled ? 'Камера вкл' : 'Камера' }}</span>
          </button>

          <button aria-label="Совместный просмотр" 
            class="flex flex-col items-center justify-center gap-3 p-4 rounded-[20px] border transition-all duration-300 active:scale-95 group relative overflow-hidden cursor-pointer"
            :class="isSharedPlayerVisible ? 'bg-primary border-primary shadow-lg shadow-primary/20 text-primary-foreground' : 'bg-card/40 border-white/5 hover:bg-white/5 text-foreground'"
            @click="isSharedPlayerVisible = !isSharedPlayerVisible">
            <div class="absolute top-2 right-2 px-1.5 py-0.5 bg-yellow-400 text-yellow-950 text-[8px] font-black uppercase rounded-full shadow-sm">Beta</div>
            <div class="relative">
              <PlayCircle class="h-6 w-6 transition-transform group-hover:scale-110" />
              <div v-if="sharedPlayerState.url && !isSharedPlayerVisible" class="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]"></div>
            </div>
            <span class="text-[10px] font-bold uppercase tracking-widest">SyncWatch</span>
          </button>

          <button aria-label="Крестики-Нолики" 
            class="flex flex-col items-center justify-center gap-3 p-4 rounded-[20px] border transition-all duration-300 active:scale-95 group relative overflow-hidden cursor-pointer"
            :class="isGamesVisible ? 'bg-primary border-primary shadow-lg shadow-primary/20 text-primary-foreground' : 'bg-card/40 border-white/5 hover:bg-white/5 text-foreground'"
            @click="isGamesVisible = !isGamesVisible">
            <div class="absolute top-2 right-2 px-1.5 py-0.5 bg-yellow-400 text-yellow-950 text-[8px] font-black uppercase rounded-full shadow-sm">Beta</div>
            <div class="relative">
              <Gamepad2 class="h-6 w-6 transition-transform group-hover:scale-110" />
            </div>
            <span class="text-[10px] font-bold uppercase tracking-widest">Игры</span>
          </button>
        </div>

        <!-- Camera Switcher (Mobile Only) -->
        <Button v-if="isVideoEnabled" aria-label="Переключить камеру" variant="outline"
          class="h-12 w-full rounded-full gap-2 border-white/5 hover:bg-white/5 transition-all bg-card/40 sm:hidden mt-2"
          @click="switchCamera">
          <RefreshCw class="h-4 w-4" />
          <span class="text-xs font-bold uppercase tracking-widest">Swap Camera ({{ currentFacingMode === 'user' ? 'Front' : 'Back' }})</span>
        </Button>

        <!-- Dynamic Status Messages -->
        <div v-if="error || volumeKing" class="flex flex-col gap-2 mt-2">
          <div v-if="error" class="flex items-center gap-3 p-3 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-bold">
            <div class="w-1.5 h-1.5 rounded-full bg-destructive shrink-0"></div>
            {{ error }}
          </div>
          
          <div v-if="volumeKing" class="flex items-center justify-between p-4 rounded-3xl bg-gradient-to-r from-yellow-500/10 to-transparent border border-yellow-500/20 relative overflow-hidden group">
            <div class="absolute top-0 right-0 w-32 h-32 bg-yellow-500/10 blur-[40px] rounded-full pointer-events-none"></div>
            <div class="flex items-center gap-4 relative z-10">
              <div class="relative">
                <div class="w-10 h-10 rounded-full bg-yellow-400 text-yellow-950 flex items-center justify-center text-lg font-black shadow-lg">
                  {{ volumeKing.name.charAt(0).toUpperCase() }}
                </div>
                <div class="absolute -top-3 -right-2 text-xl drop-shadow-md">👑</div>
              </div>
              <div class="flex flex-col">
                <span class="text-[9px] font-black uppercase tracking-widest text-yellow-500/80">Volume King</span>
                <span class="text-sm font-bold text-yellow-400 truncate max-w-[120px] sm:max-w-none">{{ volumeKing.name }}</span>
              </div>
            </div>
            <div class="text-[10px] font-mono font-bold bg-yellow-500/20 px-2 py-1 rounded-full text-yellow-400 border border-yellow-500/20 relative z-10">
              PWR: {{ Math.round(volumeKing.maxVolume + 100) }}%
            </div>
          </div>
        </div>
      </div>

      <!-- Моя карточка -->
      <Card class="border-primary/30 bg-primary/5 shadow-lg shadow-primary/5 relative overflow-hidden rounded-3xl">
        <CardContent class="p-3 sm:p-4 flex flex-col items-center justify-between gap-4 sm:gap-6 relative z-10">
          <div class="@container flex items-center gap-4 sm:gap-6 w-full">
            <div class="relative group">
              <div
                class="w-12 h-12 sm:w-16 sm:h-16 rounded-3xl sm:rounded-3xl flex items-center justify-center text-xl sm:text-2xl font-black shrink-0 transition-all duration-75 shadow-2xl overflow-hidden"
                :class="isLocalSpeaking ? 'bg-primary text-primary-foreground ring-4 ring-green-500/30' : 'bg-primary/20 text-primary'"
                :style="{ transform: `scale(${1 + localAudioLevel * 0.15})` }">
                {{ userName.charAt(0).toUpperCase() }}
                <!-- Анимация волн когда говоришь -->
                <span v-if="isLocalSpeaking"
                  class="absolute -inset-1 rounded-3xl sm:rounded-3xl border-2 border-green-500 animate-ping opacity-20"></span>
              </div>
              <div
                class="absolute -bottom-1 -right-1 flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full border-2 sm:border-4 border-background shadow-lg transition-colors duration-300"
                :class="!hasMicrophone ? 'bg-zinc-600' : isMuted ? 'bg-destructive' : 'bg-green-500'">
                <HeadphoneOff v-if="isTotalMuted" aria-hidden="true" class="h-3 sm:h-3.5 w-3 sm:w-3.5 text-white" />
                <MicOff v-else-if="isMuted || !hasMicrophone" aria-hidden="true" class="h-3 sm:h-3.5 w-3 sm:w-3.5 text-white" />
                <Mic v-else aria-hidden="true" class="h-3 sm:h-3.5 w-3 sm:w-3.5 text-white" />
              </div>
            </div>

            <div class="flex-1 overflow-hidden">
              <div class="flex items-center gap-2">
                <h3 class="font-black text-lg sm:text-xl truncate tracking-tight text-foreground">{{ userName }}</h3>
                <span
                  class="text-[9px] sm:text-[10px] font-bold bg-primary text-primary-foreground px-1.5 sm:px-2 py-0.5 rounded-full uppercase tracking-tighter shadow-sm">Вы</span>
              </div>
              <p class="text-[11px] sm:text-sm font-medium flex items-center gap-1.5 mt-0.5">
                <span v-if="!hasMicrophone" class="text-muted-foreground">Нет звука</span>
                <span v-else-if="checking" class="text-sky-400">Проверка</span>
                <button v-else-if="pushToTalk && talkShortcut && isMuted && !isTotalMuted" type="button" aria-haspopup="dialog"
                  class="cursor-pointer rounded text-left text-blue-300 hover:underline focus-visible:outline-blue-300"
                  :title="localTalkOnly ? 'Клавиша работает только в окне Surf 4 Fun. Настроить работу в фоне' : 'Настроить клавишу Push-to-talk'"
                  @click="desktop?.openSettings()">
                  Удерживайте <strong>{{ talkShortcut }}</strong>
                  <TriangleAlert v-if="localTalkOnly" class="inline size-3.5 text-amber-300" aria-label="Только в окне приложения" />
                </button>
                <span v-else-if="isMuted" class="text-destructive flex items-center gap-1.5">
                  <span class="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-destructive"></span>
                  Мут
                </span>
                <span v-else class="text-green-500 flex items-center gap-1.5">
                  <span class="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-green-500"></span>
                  Вас слышно
                </span>
              </p>
            </div>

            <div
              class="flex items-center gap-1 sm:gap-2 bg-background/80 backdrop-blur-sm p-1 sm:p-2 rounded-[24px] sm:rounded-[24px] border border-primary/10 shadow-inner">
              <template v-if="micModeInfo">
                <RoomMicMode :enabled="micModeInfo.settings.pushToTalk" :shortcut="talkShortcut"
                  :manual-mute="manualMute" :deafened="isTotalMuted" :live="shortcutState === 'live'"
                  @error="showRoomError('Не удалось сменить режим микрофона', $event, 5000)" />
                <span aria-hidden="true" class="h-5 w-px bg-white/10" />
              </template>
              <Button :variant="isTotalMuted ? 'destructive' : 'ghost'" @click="toggleTotalMute" size="icon"
                class="h-9 w-9 sm:h-11 sm:w-11 rounded-[16px] sm:rounded-[16px] transition-all hover:scale-105 active:scale-95 group relative overflow-hidden"
                title="Тотальный мут" aria-label="Тотальный мут">
                <div v-if="isTotalMuted" class="relative z-10 flex items-center justify-center">
                  <Headphones class="h-4 w-4 sm:h-5 sm:w-5" />
                  <div class="absolute w-[18px] sm:w-[22px] h-[2px] bg-white rotate-45 shadow-sm rounded-full"></div>
                </div>
                <Headphones v-else class="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
              <span v-if="pushToTalk" role="img" title="В режиме удержания обычный мут недоступен"
                :aria-label="shortcutState === 'live' ? 'Push-to-talk, вас слышно' : 'Push-to-talk, микрофон выключен'"
                class="grid size-9 place-items-center rounded-[16px] transition-colors sm:size-11"
                :class="shortcutState === 'live' ? 'bg-green-500/15 text-green-400' : 'bg-white/5 text-zinc-400'">
                <Mic v-if="shortcutState === 'live'" aria-hidden="true" class="size-4 sm:size-5" />
                <MicOff v-else aria-hidden="true" class="size-4 sm:size-5" />
              </span>
              <Button v-else :variant="isMuted ? 'destructive' : 'default'" @click="toggleRoomMic()" :disabled="checking || !hasMicrophone" size="icon"
                :data-s4f-mic="shortcutState" @s4f-toggle-mic="onMicShortcut"
                class="h-9 w-9 sm:h-11 sm:w-11 rounded-[16px] sm:rounded-[16px] transition-all hover:scale-105 active:scale-95 shadow-lg shadow-primary/20"
                title="Микрофон" aria-label="Включить/выключить микрофон">
                <MicOff v-if="isMuted || !hasMicrophone" class="h-4 w-4 sm:h-5 sm:w-5" />
                <Mic v-else class="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
            </div>
          </div>
          <div class="w-full border-t border-white/10 pt-3 sm:pt-4">
            <NoiseModePicker :mode="noiseMode" :pending="noisePending" :disabled="!hasMicrophone"
              :supports-standard="supportsStandard" @select="setNoiseMode" />
            <p v-if="noiseNotice" role="status" class="mt-2 text-xs text-amber-400">{{ noiseNotice }}</p>
            <div class="mt-3 flex flex-wrap items-center gap-3">
              <Button type="button" :variant="checking ? 'secondary' : 'outline'"
                class="w-full sm:w-52 rounded-xl text-xs" :aria-pressed="checking"
                :disabled="!checking && (!hasMicrophone || isTotalMuted || noisePending)"
                @click="toggleMicCheck">
                <Square v-if="checking" aria-hidden="true" class="fill-current" />
                <Ear v-else aria-hidden="true" />
                {{ checking ? 'Остановить проверку' : 'Проверить микрофон' }}
              </Button>
              <div role="meter" aria-label="Уровень микрофона" aria-valuemin="0" aria-valuemax="100"
                :aria-valuenow="Math.round(checkLevel * 100)"
                class="flex flex-1 min-w-32 items-center gap-0.5 h-4">
                <span v-for="i in 32" :key="i" class="h-full flex-1 rounded-sm transition-colors duration-75"
                  :class="i > checkLevel * 32 ? 'bg-white/10' : i > 29 ? 'bg-amber-400' : 'bg-green-400'" />
              </div>
            </div>
            <p class="mt-2 text-xs leading-relaxed text-muted-foreground" role="status">
              <span v-if="checkError" class="text-amber-400">{{ checkError }}</span>
              <template v-else-if="checking">В комнате вас не слышно. Говорите и переключайте режимы. Звук возвращается с задержкой 0,45 с.</template>
              <template v-else-if="!hasMicrophone">Для проверки нужен доступ к микрофону.</template>
              <template v-else-if="isTotalMuted">Для проверки отключите тотальный мут.</template>
              <template v-else>Проверку слышите только вы. Используйте наушники, чтобы избежать эха.</template>
            </p>
          </div>
        </CardContent>
      </Card>

      <ParticipantList 
        :participants="participants" 
        :current-url="currentUrl" 
        :copied-link="copiedLink"
        @set-volume="setVolume"
        @copy-to-clipboard="copyToClipboard"
      />

      <ChatPanel 
        :messages="messages" 
        :my-id="myId"
        @send-message="sendMessage"
      />
    </div>

    <!-- Правая колонка: Видеопотоки и Игры -->
    <div v-if="hasStreams"
      class="flex-1 min-w-0 order-1 xl:order-2 space-y-4 sm:space-y-6 animate-in slide-in-from-right-10 duration-700">
      
      <VideoStreamGrid
        v-if="(myStream?.getVideoTracks()?.length ?? 0) > 0 || participants.some(p => (p.stream?.getVideoTracks()?.length ?? 0) > 0) || isSharedPlayerVisible"
        v-model:view-mode="viewMode"
        :my-stream="myStream"
        :participants="participants"
        :is-shared-player-visible="isSharedPlayerVisible"
        :shared-player-state="sharedPlayerState"
        :is-local-speaking="isLocalSpeaking"
        :camera-track="cameraTrack"
        :current-facing-mode="currentFacingMode"
        :user-name="userName"
        :is-total-muted="isTotalMuted"
        :is-muted="isMuted"
        @send-player-command="sendPlayerCommand"
      />

      <GamesPanel
        v-if="isGamesVisible"
        :tic-tac-toe-state="ticTacToeState"
        :coin-flip-state="coinFlipState"
        :rps-state="rpsState"
        :my-id="myId"
        :user-name="userName"
        @tic-tac-toe-action="sendTicTacToeAction"
        @coin-flip-action="sendCoinFlipAction"
        @rps-action="sendRPSAction"
        @reset-all-games="resetAllGames"
        @close="isGamesVisible = false"
      />
    </div>
  </div>
</template>
