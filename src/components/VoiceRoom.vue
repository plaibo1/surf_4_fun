<script setup lang="ts">
import { markRaw, ref, watch, computed, onMounted, onUnmounted } from 'vue'
import { toast } from 'vue-sonner'
import CallDiagnostics from './CallDiagnostics.vue'
import RoomToast from './RoomToast.vue'
import { useVoiceRoom } from '@/composables/useVoiceRoom'
import roomLimits from '../../server/roomLimits.json'
import Button from '@/components/ui/button/Button.vue'
import SurfLogo from '@/components/SurfLogo.vue'
import Soundboard from '@/components/Soundboard.vue'
import NoiseModePicker from '@/components/NoiseModePicker.vue'
import DesktopSettingsButton from '@/components/desktop/DesktopSettingsButton.vue'
import RoomMicMode from '@/components/desktop/RoomMicMode.vue'
import ChromeExtensionLink from '@/components/download/ChromeExtensionLink.vue'
import DesktopAnnouncement from '@/components/download/DesktopAnnouncement.vue'
import ProductIcon from '@/components/download/ProductIcon.vue'
import { downloadLabel } from '@/components/download/products'
import WhatsNew from '@/components/WhatsNew.vue'
import { keyLabel, useDesktop } from '@/composables/useDesktop'
import {
  ArrowUpRight, Check, Copy, Crown, Ear, Gamepad2, Hash, HeadphoneOff, Headphones, LayoutGrid, List, LogOut, Mic, MicOff,
  Monitor, PlayCircle, RefreshCw, Square, Star, TriangleAlert, UserPlus, Users, Video, X,
} from 'lucide-vue-next'
import { useFavorites } from '@/composables/useFavorites'
import ChatPanel from '@/components/ChatPanel.vue'
import ParticipantAvatar from '@/components/ParticipantAvatar.vue'
import ParticipantList from '@/components/ParticipantList.vue'
import VideoStreamGrid from '@/components/VideoStreamGrid.vue'
import GamesPanel from '@/components/GamesPanel.vue'

const props = defineProps<{
  roomId: string
  userName: string
}>()

const emit = defineEmits<{ leave: [] }>()

const { toggleFavorite, isFavorite, rememberFavoriteToken } = useFavorites()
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
  joinFailure,
  favoriteToken,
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
  activeSound,
  soundboardVolume,
  playSound,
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

// A room can be starred on the home page or during the call.
watch([() => isFavorite(props.roomId), favoriteToken], ([saved, token]) => {
  if (saved && token) rememberFavoriteToken(props.roomId, token)
})

watch(joinFailure, (reason) => {
  if (!reason) return
  if (reason === 'full') {
    showRoomError('Комната заполнена',
      `Все ${roomLimits.maxParticipants} мест заняты. Попробуйте войти позже.`, 7000)
  } else if (reason === 'rate-limited') {
    showRoomError('Слишком много входов', 'Подождите несколько минут и попробуйте снова.', 7000)
  } else {
    showRoomError('Не удалось войти', 'Проверьте имя и название комнаты.', 7000)
  }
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
const speaking = computed(() => shortcutState.value === 'live' && isLocalSpeaking.value)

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

const hasVideo = computed(() =>
  (myStream.value?.getVideoTracks()?.length ?? 0) > 0 ||
  participants.value.some(p => (p.stream?.getVideoTracks()?.length ?? 0) > 0) ||
  isSharedPlayerVisible.value
)
const hasStage = computed(() => hasVideo.value || isGamesVisible.value)

watch(() => sharedPlayerState.value.url, (newUrl) => {
  if (newUrl) isSharedPlayerVisible.value = true
})

const participantTiles = ref(false)
const videoLayout = ref<'grid' | 'row'>('grid')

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
    toast.error('Не удалось скопировать в буфер обмена')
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
  <main class="room" lang="ru" :class="{ 'has-stage': hasStage }">
    <div class="shell">
      <header class="topbar">
        <SurfLogo class="brand" />
        <div class="flex items-center gap-1 sm:gap-3">
          <WhatsNew v-model:open="newsOpen" />
          <ChromeExtensionLink v-slot="{ copyOnly }" class="product-link extension">
            <ProductIcon product="chrome" class="size-[18px]" />
            <span class="hidden min-[360px]:inline">Расширение<span class="hidden min-[740px]:inline"> для Chrome</span></span>
            <Copy v-if="copyOnly" class="size-3.5 text-blue-200" aria-hidden="true" />
            <ArrowUpRight v-else class="hidden size-4 text-blue-200 min-[560px]:block" aria-hidden="true" />
          </ChromeExtensionLink>
          <DesktopSettingsButton v-if="desktop" />
          <RouterLink v-else to="/download" target="_blank" rel="noopener noreferrer" class="product-link download"
            :title="downloadLabel" :aria-label="downloadLabel + ' (откроется в новой вкладке)'">
            <ProductIcon product="desktop" class="size-[18px]" />
            <span class="hidden min-[500px]:inline">Скачать</span>
            <ArrowUpRight class="hidden size-4 text-blue-200 min-[560px]:block" aria-hidden="true" />
          </RouterLink>
        </div>
      </header>
      <DesktopAnnouncement :connected="isConnected && !newsOpen" />

      <div class="room-bar">
        <div class="flex min-w-0 items-center">
          <Hash class="room-hash" aria-hidden="true" :stroke-width="2.8" />
          <h1 class="truncate" :title="roomId">{{ roomId }}</h1>
          <button type="button" class="icon-action" aria-label="Скопировать ID" title="Скопировать название комнаты"
            @click="copyToClipboard(roomId)">
            <Check v-if="copiedLink === roomId" class="text-emerald-300" />
            <Copy v-else />
          </button>
          <button type="button" class="icon-action" aria-label="В избранное" :aria-pressed="isFavorite(roomId)"
            :title="isFavorite(roomId) ? 'Убрать из избранного' : 'Добавить в избранное'" @click="toggleFavorite(roomId)">
            <Star :class="{ 'fill-amber-300 text-amber-300': isFavorite(roomId) }" />
          </button>
        </div>
        <div class="flex shrink-0 items-center gap-2 sm:gap-3">
          <button type="button" class="room-action invite" aria-label="Пригласить друзей"
            title="Скопировать ссылку на комнату" @click="copyToClipboard(currentUrl)">
            <Check v-if="copiedLink === currentUrl" />
            <UserPlus v-else />
            <span>{{ copiedLink === currentUrl ? 'Скопировано' : 'Пригласить' }}</span>
          </button>
          <button type="button" class="room-action leave" title="Выйти из комнаты" aria-label="Выйти из комнаты" @click="onLeave">
            <LogOut /><span>Выйти</span>
          </button>
        </div>
      </div>

      <div class="workspace">
        <section class="panel people @container" aria-labelledby="people-title">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 id="people-title" class="panel-heading">
              <Users aria-hidden="true" /> Участники
              <span class="text-sm font-semibold text-slate-400 tabular-nums">{{ participants.length + 1 }}/{{ roomLimits.maxParticipants }}</span>
            </h2>
            <div class="flex items-center gap-3">
              <span role="status" class="flex items-center gap-2 text-xs font-semibold"
                :class="isConnected ? 'text-emerald-300' : 'text-slate-400'">
                <span class="size-1.5 rounded-full bg-current"></span>
                <span class="@max-[365px]:sr-only">
                  {{ isConnected ? 'На связи' : connectionLost || error ? 'Нет связи' : 'Подключение' }}
                </span>
              </span>
              <div class="participant-layout" role="group" aria-label="Вид участников">
                <button type="button" aria-label="Список" title="Список участников"
                  :aria-pressed="!participantTiles" @click="participantTiles = false">
                  <List aria-hidden="true" />
                </button>
                <button type="button" aria-label="Плитки" title="Участники плитками"
                  :aria-pressed="participantTiles" @click="participantTiles = true">
                  <LayoutGrid aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div v-if="showCapacityWarning"
            class="flex items-start gap-3 rounded-2xl border border-amber-300/20 bg-amber-300/5 p-4 text-amber-300">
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

          <div v-if="error && hasMicrophone" role="alert" class="flex items-center gap-3 rounded-xl bg-rose-400/10 px-4 py-2 text-sm font-semibold text-rose-200">
            <TriangleAlert class="size-4 shrink-0" aria-hidden="true" />{{ error }}
          </div>

          <ParticipantList v-if="participants.length || !hasStage"
            :participants="participants" :tiles="participantTiles" :copied="copiedLink === currentUrl"
            @set-volume="setVolume" @copy-link="copyToClipboard(currentUrl)" />

          <div v-if="volumeKing" class="flex items-center gap-2 text-xs text-amber-200">
            <Crown aria-hidden="true" class="size-4 shrink-0" />
            <span class="truncate font-bold">Volume King · {{ volumeKing.name }}</span>
            <span class="tabular-nums">{{ Math.round(volumeKing.maxVolume + 100) }}%</span>
          </div>

          <div class="local">
            <div class="local-controls flex min-w-0 items-center gap-3">
              <ParticipantAvatar class="avatar" :name="userName" :speaking="speaking"
                :style="{ '--level': speaking ? localAudioLevel : 0 }" />
              <div class="min-w-0 flex-1">
                <h3 class="flex items-center gap-2 font-extrabold">
                  <span class="truncate" :title="userName">{{ userName }}</span>
                  <span class="text-xs font-semibold text-(--room-muted)">Вы</span>
                </h3>
                <div class="mt-0.5 text-xs font-semibold text-(--room-muted)">
                  <span v-if="!hasMicrophone && error" role="alert" class="text-rose-300">{{ error }}</span>
                  <span v-else-if="!hasMicrophone">Нет микрофона</span>
                  <span v-else-if="checking" class="text-sky-300">Проверка</span>
                  <span v-else-if="isTotalMuted">Звук выключен</span>
                  <button v-else-if="pushToTalk && talkShortcut && isMuted && !isTotalMuted" type="button" aria-haspopup="dialog"
                    class="cursor-pointer rounded text-left text-blue-300 hover:underline focus-visible:outline-blue-300"
                    :title="localTalkOnly ? 'Клавиша работает только в окне Surf 4 Fun. Настроить работу в фоне' : 'Настроить клавишу Push-to-talk'"
                    @click="desktop?.openSettings()">
                    Удерживайте <strong>{{ talkShortcut }}</strong>
                    <TriangleAlert v-if="localTalkOnly" class="inline size-3.5 text-amber-300" aria-label="Только в окне приложения" />
                  </button>
                  <span v-else-if="isMuted">Микрофон выключен</span>
                  <span v-else-if="isConnected" :class="{ 'text-emerald-300': speaking }">Микрофон включён</span>
                  <span v-else>Нет связи</span>
                </div>
              </div>

              <div class="mic-actions">
                <template v-if="micModeInfo">
                  <RoomMicMode :enabled="micModeInfo.settings.pushToTalk" :shortcut="talkShortcut"
                    :manual-mute="manualMute" :deafened="isTotalMuted" :live="shortcutState === 'live'"
                    @error="showRoomError('Не удалось сменить режим микрофона', $event, 5000)" />
                  <span aria-hidden="true" class="h-5 w-px bg-white/10" />
                </template>
                <button type="button" class="mic-action" title="Тотальный мут" aria-label="Тотальный мут"
                  :aria-pressed="isTotalMuted" :class="{ muted: isTotalMuted }" @click="toggleTotalMute">
                  <HeadphoneOff v-if="isTotalMuted" />
                  <Headphones v-else />
                </button>
                <span v-if="pushToTalk" role="img" title="В режиме удержания обычный мут недоступен"
                  :aria-label="shortcutState === 'live' ? 'Push-to-talk, вас слышно' : 'Push-to-talk, микрофон выключен'"
                  class="mic-action" :class="{ live: shortcutState === 'live' }">
                  <Mic v-if="shortcutState === 'live'" aria-hidden="true" />
                  <MicOff v-else aria-hidden="true" />
                </span>
                <button v-else type="button" class="mic-action" :class="{ muted: isMuted, live: shortcutState === 'live' }"
                  :disabled="checking || !hasMicrophone" :aria-pressed="isMuted" :data-s4f-mic="shortcutState"
                  title="Микрофон (M)" aria-label="Включить/выключить микрофон"
                  @s4f-toggle-mic="onMicShortcut" @click="toggleRoomMic()">
                  <MicOff v-if="isMuted || !hasMicrophone" />
                  <Mic v-else />
                </button>
              </div>
            </div>

            <NoiseModePicker :mode="noiseMode" :pending="noisePending" :disabled="!hasMicrophone"
              :checking="checking" :supports-standard="supportsStandard" @select="setNoiseMode">
              <div class="mt-5 flex flex-wrap items-center gap-3">
                <Button type="button" :variant="checking ? 'secondary' : 'outline'"
                  class="rounded-xl text-xs border-slate-600" :aria-pressed="checking"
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
            </NoiseModePicker>
            <p v-if="noiseNotice" role="status" class="mt-2 text-xs text-amber-300">{{ noiseNotice }}</p>
          </div>

          <div class="activities">
            <button type="button" aria-label="Демонстрация экрана" :disabled="desktop && !isConnected"
              :aria-pressed="isScreenSharing" @click="toggleScreenShare">
              <Monitor /> Экран
            </button>
            <button type="button" aria-label="Камера" :disabled="desktop && !isConnected"
              :aria-pressed="isVideoEnabled" @click="toggleVideo">
              <Video /> Камера
            </button>
            <button type="button" aria-label="Совместный просмотр" title="Совместный просмотр · Бета"
              :aria-pressed="isSharedPlayerVisible" @click="isSharedPlayerVisible = !isSharedPlayerVisible">
              <PlayCircle /> SyncWatch
              <span v-if="sharedPlayerState.url && !isSharedPlayerVisible"
                class="absolute top-2 right-2 size-2 rounded-full bg-rose-400"></span>
            </button>
            <button type="button" aria-label="Игры" title="Игры · Бета"
              :aria-pressed="isGamesVisible" @click="isGamesVisible = !isGamesVisible">
              <Gamepad2 /> Игры
            </button>
          </div>
          <Button v-if="isVideoEnabled" aria-label="Переключить камеру" variant="outline"
            class="h-10 w-full rounded-xl sm:hidden" @click="switchCamera">
            <RefreshCw /> {{ currentFacingMode === 'user' ? 'На заднюю камеру' : 'На фронтальную камеру' }}
          </Button>
        </section>

        <div v-if="hasStage" class="stage">
          <VideoStreamGrid
            v-if="hasVideo"
            v-model:view-mode="videoLayout"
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

        <Soundboard v-model:volume="soundboardVolume" class="panel sounds"
          :connected="isConnected" :active="activeSound" :deafened="isTotalMuted" @play="playSound" />

        <ChatPanel class="panel messages" :messages="messages" :my-id="myId" :connected="isConnected"
          @send-message="sendMessage" />
      </div>
    </div>
  </main>
</template>

<style scoped>
.room {
  --color-primary: #326aff;
  --room-panel: #13151b;
  --room-inset: #0c0e14;
  --room-control: #1e2129;
  --room-hover: #292d38;
  --room-border: #ffffff14;
  --room-muted: #a9afbf;
  --pad: clamp(16px, min(2vw, 4dvh - 10px), 24px);
  --gap: clamp(14px, min(1.6vw, 4dvh - 12px), 22px);
  --list-height: clamp(112px, 100dvh - 650px, 190px);
  min-height: 100dvh;
  background: #090b12;
  color: #f7f9ff;
  font: 15px/1.45 'Manrope Variable', sans-serif;
  letter-spacing: -.015em;
}
.room :deep(button:enabled) { cursor: pointer }
.room :deep(button:focus-visible) { outline: 2px solid #78a7ff; outline-offset: 3px }
.shell { width: min(1112px, 93%); margin: auto; padding-bottom: 24px }
.topbar, .room-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px }
.topbar { height: clamp(70px, 10dvh, 98px) }
.brand { font-size: 21px }
.product-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  height: 36px;
  gap: 8px;
  padding: 0 12px;
  border: 1px solid var(--room-border);
  border-radius: 999px;
  background: var(--room-control);
  color: #edf2ff;
  font-size: 12px;
  font-weight: 750;
  white-space: nowrap;
}
.product-link:hover { border-color: #749bf2; filter: brightness(1.15) }
.product-link:focus-visible { outline: 2px solid #78a7ff; outline-offset: 3px }
.room-bar { margin: clamp(14px, 3.5dvh, 40px) 0 var(--gap) }
h1 { margin-right: 10px; font: 800 clamp(22px, 2.45vw, 32px)/1.35 'Unbounded Variable', sans-serif; letter-spacing: -.045em }
.room-hash { flex-shrink: 0; width: 1.1em; height: 1.1em; margin-right: 6px; color: var(--color-primary); font-size: clamp(20px, 2.4vw, 30px) }
.icon-action, .mic-action, .room-action, .activities button {
  display: inline-flex;
  position: relative;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  gap: 9px;
  border-radius: 13px;
}
.icon-action { width: 38px; height: 38px; color: var(--room-muted) }
.icon-action:hover { color: white; background: #ffffff0e }
.icon-action svg, .room-action svg, .activities svg { width: 18px; height: 18px }
.room-action { height: 44px; padding: 0 18px; font-size: 14px; font-weight: 750 }
.invite, .mic-action.live {
  color: white;
  background: linear-gradient(#427bff, #2357f2);
  box-shadow: inset 0 1px #a4c9ff80, 0 4px 18px #1557ff29;
}
.leave, .mic-action.muted { background: #321a26; color: #ff91a4; border: 1px solid #f567792b }
.room-action:hover, .mic-action:hover:enabled { filter: brightness(1.16) }
.workspace { display: grid; gap: var(--gap); grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr) }
.panel { min-width: 0; border-radius: 24px; border: 1px solid var(--room-border); background: var(--room-panel) }
.room :deep(.panel-heading) { display: flex; align-items: center; gap: 10px; font-size: 17px; font-weight: 800; letter-spacing: -.025em }
.room :deep(.panel-heading svg) { width: 20px; height: 20px; color: var(--room-muted) }
.people { display: flex; flex-direction: column; padding: var(--pad); gap: clamp(12px, 2dvh, 18px) }
.participant-layout {
  display: flex;
  padding: 3px;
  gap: 2px;
  margin-block: -5px;
  border-radius: 12px;
  background: var(--room-inset);
  box-shadow: inset 0 0 0 1px var(--room-border);
}
.participant-layout button {
  display: grid;
  place-items: center;
  width: 34px;
  height: 30px;
  border-radius: 9px;
  color: var(--room-muted);
}
.participant-layout svg { width: 17px; height: 17px }
.participant-layout button:hover { color: white }
.participant-layout button[aria-pressed=true] {
  color: #fff;
  background: var(--room-hover);
  box-shadow: inset 0 0 0 1px var(--room-border);
}
.messages { grid-column: 2; grid-row: 1 / 3 }
.sounds { grid-column: 1; grid-row: 2 }
.stage { display: grid; grid-template-columns: minmax(0, 1fr); grid-column: 1 / -1; gap: var(--gap); min-width: 0; align-self: start }
.local {
  margin-top: auto;
  padding: clamp(9px, 2cqw, 12px);
  border-radius: 17px;
  background: var(--room-inset);
  border: 1px solid var(--room-border);
}
.avatar {
  --avatar-radius: 37.5%;
  font-family: 'Unbounded Variable', sans-serif;
  font-weight: 700;
  color: #e3ebff;
  background: linear-gradient(145deg, #375fc2, #223b78);
  box-shadow: inset 0 0 0 1px #91baff40;
}
.mic-actions { display: flex; align-items: center; gap: 6px }
.mic-action { height: 40px; width: 40px; color: #d7dbe6; background: var(--room-control) }
.mic-action svg { width: 19px; height: 19px }
.mic-action:disabled, .activities button:disabled { opacity: .5 }
.activities { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px }
.activities button {
  min-height: 46px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: -.02em;
  color: #e7e9f1;
  background: var(--room-control);
  border: 1px solid var(--room-border);
}
.activities button:hover:enabled { color: white; background: var(--room-hover) }
.activities button[aria-pressed=true] { background: #234fd2; border-color: #5687ff; color: white }
.activities button[aria-pressed=true]:hover { background: #2b5ae6 }
@media (prefers-reduced-motion: no-preference) {
  .product-link svg { transition: transform .2s }
  .extension:hover svg:first-child { transform: rotate(30deg) }
  .download:hover svg:last-child { transform: translate(2px, -2px) }
  .mic-action, .room-action, .icon-action, .activities button, .participant-layout button { transition: transform .14s, background-color .18s, filter .18s }
  .room-action:active, .icon-action:active, .activities button:active:enabled, .mic-action:active:enabled { transform: scale(.96) }
  .avatar.speaking { scale: calc(1 + var(--level) * .06); transition: scale 80ms }
}
@media (height < 820px) and (width >= 800px) {
  .room { --list-height: clamp(110px, 100dvh - 590px, 175px); --gap: 14px; --pad: 16px }
  .shell { padding-bottom: 12px }
  .topbar { height: 64px }
  .room-bar { margin-top: 10px }
  .people { gap: 12px }
}
.has-stage { --pad: 14px; --gap: 12px; --list-height: 60px }
.has-stage .shell { width: min(1560px, 95%); padding-bottom: 12px }
.has-stage .people { gap: 10px }
@media (width >= 800px) {
  .has-stage .workspace { grid-template-columns: clamp(360px, 36vw, 460px) minmax(0, 1fr); grid-template-rows: max-content max-content 1fr }
  .has-stage .stage { grid-column: 2; grid-row: 1 / 4 }
  .has-stage .messages { grid-column: 1; grid-row: 3; min-height: clamp(206px, 30dvh, 360px); max-height: 500px }
  .has-stage .topbar { height: 58px }
  .has-stage .room-bar { margin-top: 6px }
}
@container (width < 516px) {
  .activities { gap: 6px }
  .activities button { flex-direction: column; min-height: 56px; gap: 4px; font-size: clamp(10px, 3cqw, 12px) }
  .mic-actions { gap: 4px }
  .mic-action { height: 36px; width: 36px; border-radius: 11px }
  .mic-action svg { width: 17px; height: 17px }
}
@container (width < 390px) {
  .local-controls:has([role=switch]) { flex-wrap: wrap }
  .mic-actions:has([role=switch]) { width: 100%; justify-content: flex-end }
}
@container (width < 320px) {
  .local-controls { gap: 8px }
  .avatar { width: 32px; font-size: 14px }
}
@media (width < 800px) {
  .room { --pad: 14px; --gap: 12px; --list-height: 94px }
  .shell, .has-stage .shell { width: min(600px, calc(100% - 24px)); padding-bottom: 12px }
  .topbar { height: 62px }
  .brand { font-size: 17px }
  .room-bar { margin-top: 8px; margin-bottom: 16px }
  .workspace { display: flex; flex-direction: column }
  .messages { min-height: clamp(210px, 100dvh - 612px, 350px) }
  .people { gap: 10px }
  .room :deep(.panel-heading) { font-size: 15px; gap: 7px }
  .panel { border-radius: 19px }
}
@media (width < 640px) {
  .topbar :deep(.news-trigger span) { display: none }
}
@media (width < 560px) {
  .room-action span { display: none }
  h1 { margin-right: 4px; font-size: clamp(15px, 4vw, 21px) }
  .room-bar { gap: 6px }
  .room-hash { margin-right: 3px; font-size: 17px }
  .icon-action { width: 32px; height: 36px }
  .icon-action svg { width: 16px; height: 16px }
  .room-action { width: 38px; height: 38px; padding: 0 }
}
@media (width < 500px) {
  .download { width: 36px; padding: 0 }
}
@media (width < 360px) {
  .extension { width: 36px; padding: 0 }
  .room { --pad: 10px }
  .topbar { gap: 0 }
  .brand { font-size: 15px }
  .topbar :deep(.news-trigger) { padding-inline: 8px }
}
</style>
