<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { ArrowRight, Dices, Hash, Link2, Star, UserRound } from 'lucide-vue-next'
import { useFavorites } from '@/composables/useFavorites'
import FavoriteRooms from '@/components/home/FavoriteRooms.vue'
import { normalizeUserName, rememberUserName, savedUserName } from '@/lib/userName'
import { invitationId, normalizeRoom, roomError } from '@/router/rooms'
import roomLimits from '../../server/roomLimits.json'

const props = defineProps<{ invite?: string }>()
const emit = defineEmits<{
  joined: [roomId: string, userName: string]
  react: [mood: 'curious' | 'happy' | 'dice', duration?: number]
}>()
const { favorites, isFavorite, toggleFavorite } = useFavorites()
const nameInput = useTemplateRef('nameInput')
const roomInput = useTemplateRef('roomInput')
const userName = ref(savedUserName())
const room = ref(props.invite || randomRoom())
// An already decoded invitation or favorite can itself look like a URL.
const chosenRoom = ref(props.invite)
const roomId = computed(() => chosenRoom.value ?? invitationId(room.value.trim()) ?? normalizeRoom(room.value))
const saved = computed(() => isFavorite(roomId.value))
const starLabel = computed(() => saved.value ? 'Убрать из избранного' : 'Добавить в избранное')
const favoriteNotice = shallowRef<{ room: string, added: boolean }>()
let noticeTimer: ReturnType<typeof setTimeout>

function randomRoom() {
  return `surf-${Math.floor(1000 + Math.random() * 9000)}`
}

onMounted(() => {
  if (window.matchMedia('(pointer: fine)').matches) {
    if (userName.value.trim()) roomInput.value?.focus({ preventScroll: true })
    else nameInput.value?.focus({ preventScroll: true })
  }
})

function updateField(event: Event) {
  const input = event.target as HTMLInputElement
  if (input === roomInput.value) chosenRoom.value = undefined
  input.setCustomValidity('')
  emit('react', 'curious', 550)
}

function chooseRoom(value: string) {
  room.value = value
  chosenRoom.value = value
  roomInput.value?.setCustomValidity('')
}

function pasteRoom(event: ClipboardEvent) {
  const text = event.clipboardData?.getData('text')?.trim()
  if (!text) return
  const id = invitationId(text)
  if (id === null) return
  event.preventDefault()
  chooseRoom(id)
  if (id) emit('react', 'happy')
  else {
    room.value = text
    validateRoom()
  }
}

function roll() {
  chooseRoom(randomRoom())
  emit('react', 'dice')
}

function validateRoom() {
  const message = !roomId.value && room.value.trim()
    ? 'В ссылке нет названия комнаты. Проверь приглашение.'
    : roomError(roomId.value)
  if (!message) return true
  roomInput.value?.setCustomValidity(message)
  roomInput.value?.reportValidity()
  return false
}

function toggleSaved() {
  if (!validateRoom()) return
  chooseRoom(roomId.value)
  if (!toggleFavorite(roomId.value)) return
  emit('react', saved.value ? 'happy' : 'curious')
  clearTimeout(noticeTimer)
  favoriteNotice.value = { room: roomId.value, added: saved.value }
  noticeTimer = setTimeout(hideNotice, 2300)
}

function hideNotice() {
  clearTimeout(noticeTimer)
  favoriteNotice.value = undefined
}

watch(roomId, hideNotice)
onBeforeUnmount(hideNotice)

function pickFavorite(id: string) {
  chooseRoom(id)
  if (userName.value.trim()) join()
  else {
    nameInput.value?.focus()
    emit('react', 'happy')
  }
}

function join() {
  const name = normalizeUserName(userName.value)
  if (!name) {
    nameInput.value?.setCustomValidity('Укажи имя.')
    nameInput.value?.reportValidity()
    return
  }
  if (!validateRoom()) return
  rememberUserName(name)
  emit('joined', roomId.value, name)
}
</script>

<template>
  <div class="controls">
    <form aria-label="Вход в комнату" @submit.prevent="join">
      <div class="field">
        <label for="userNameInput">Твоё имя</label>
        <UserRound :size="20" aria-hidden="true" />
        <input id="userNameInput" ref="nameInput" v-model="userName" name="username" placeholder="Имя"
          autocomplete="username" :maxlength="roomLimits.maxUserNameLength" required spellcheck="false" @input="updateField" />
      </div>
      <div class="field">
        <label for="roomIdInput">Комната</label>
        <Hash :size="20" aria-hidden="true" />
        <input id="roomIdInput" ref="roomInput" v-model="room" name="room" placeholder="Название или ссылка"
          aria-describedby="roomHint" autocomplete="off" autocapitalize="off" spellcheck="false" required
          @focus="roomInput?.select()" @paste="pasteRoom" @input="updateField" />
        <button type="button" class="icon dice" title="Случайное название" aria-label="Случайное название" @click="roll">
          <Dices :size="18" aria-hidden="true" />
        </button>
        <button type="button" class="icon star" :aria-pressed="saved" :title="starLabel" :aria-label="starLabel" @click="toggleSaved">
          <Star :size="18" aria-hidden="true" />
        </button>
      </div>
      <button class="join" type="submit">Войти <ArrowRight :size="21" aria-hidden="true" /></button>
    </form>
    <div class="feedback">
      <p id="roomHint" class="hint" :class="{ 'opacity-0': favoriteNotice }">
        <Link2 :size="16" aria-hidden="true" /> Придумай название комнаты или вставь ссылку
      </p>
      <div class="notice-slot" role="status" aria-atomic="true">
        <Transition name="notice">
          <div v-if="favoriteNotice" class="notice" :class="{ added: favoriteNotice.added }">
            <span class="badge" aria-hidden="true"><Star :size="16" /></span>
            <bdi class="truncate">{{ favoriteNotice.room }}</bdi>
            <span>{{ favoriteNotice.added ? 'теперь в избранном' : 'больше не в избранном' }}</span>
          </div>
        </Transition>
      </div>
    </div>

    <FavoriteRooms :rooms="favorites" :selected="roomId" @choose="pickFavorite" />
  </div>
</template>

<style scoped>
.controls { display: flex; flex-direction: column; align-items: center; width: min(760px, 68cqw) }
form {
  display: grid;
  grid-template-columns: 1fr 1px 1.38fr auto;
  align-items: center;
  width: 100%;
  gap: 9px;
  padding: 9px;
  margin-top: clamp(28px, 4.7dvh, 61px);
  background: linear-gradient(115deg, #171d2d, #141a28);
  border: 1px solid #92aff347;
  border-radius: 28px;
  box-shadow: 0 12px 50px #01082f33, inset 0 1px #c5dfff14;
}
form::before {
  content: '';
  grid-area: 1 / 2;
  height: 80%;
  background: #a6bfe04f;
}
.field {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 0;
  height: 60px;
  gap: 12px;
  padding: 0 6px 0 19px;
  color: #93b6ff;
  border-radius: 15px;
}
.field:focus-within { background: #2950ab29; box-shadow: 0 0 0 1px #77a2ff99 }
label {
  position: absolute;
  top: 7px;
  left: 52px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0;
  color: #afbddb;
  cursor: text;
}
input {
  min-width: 0;
  flex: 1;
  height: 100%;
  padding: 20px 0 0;
  outline: none;
  color: #fbfbff;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -.02em;
}
input::placeholder { color: #8f97a8; font-weight: 500; font-size: 15px }
input::selection { color: white; background: #355aab }
button, .hint { display: flex; align-items: center; justify-content: center }
.icon {
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: #ffffff0b;
  color: #a8b4ce;
}
.icon + .icon { margin-left: -10px }
.icon:hover { background: #ffffff20; color: white }
.star:hover, .star[aria-pressed=true] { color: #6298ff }
.star[aria-pressed=true] svg { fill: currentColor }
.join {
  gap: 15px;
  width: 142px;
  height: 60px;
  border-radius: 20px;
  background: linear-gradient(#427bff, #2357f2);
  box-shadow: inset 0 1px #a4c9ff80, 0 4px 18px #1557ff29;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -.018em;
  color: white;
}
.join:hover { box-shadow: inset 0 1px #bbd5ff88, 0 3px 22px #2560ff55; filter: brightness(1.055) }
.feedback { position: relative; width: 100%; margin-top: 13px }
.hint { color: #a1aec9; gap: 8px; font-size: 14px; font-weight: 500 }
.notice-slot { position: absolute; inset: 6px 0 0; display: flex; align-items: center; justify-content: center; pointer-events: none }
.notice {
  display: flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 6px 15px 6px 11px;
  border: 1px solid #b1ccff2a;
  border-radius: 999px;
  background: #141a28;
  color: #b6c1d9;
  font-size: 13px;
  font-weight: 550;
  white-space: nowrap;
}
.notice bdi { color: #f3f6ff; font-weight: 800 }
.badge { position: relative; display: grid; place-items: center; flex: none; width: 23px }
.added {
  background: linear-gradient(110deg, #203767, #131c32 78%);
  border-color: #709fff66;
  color: #cedeff;
}
.added .badge svg { fill: #ffce50; color: #ffe093; filter: drop-shadow(0 0 5px #ffbc3966) }
.added .badge::before, .added .badge::after {
  content: '';
  position: absolute;
  width: 6px;
  height: 6px;
  background: #ffecab;
  clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
}
.added .badge::before { top: -2px; right: 0 }
.added .badge::after { left: 0; bottom: 0; width: 4px; height: 4px }
@media (prefers-reduced-motion: no-preference) {
  .hint { transition: opacity .16s .1s }
  .hint.opacity-0 { transition-delay: 0s }
  .notice-enter-active, .notice-leave-active { transition: opacity .15s, transform .2s ease-out }
  .notice-enter-from, .notice-leave-to { opacity: 0; transform: translateY(3px) scale(.96) }
  .added .badge { animation: star-pop .48s ease-out }
  button, .field { transition: background .18s, color .18s, transform .15s, box-shadow .18s, border-color .2s }
  form button:active { transform: translateY(1px) }
  button svg { transition: transform .2s }
  .dice:hover svg { transform: rotate(22deg) }
  .join:hover svg { transform: translateX(4px) }
}
@keyframes star-pop {
  0% { transform: scale(.4) rotate(-35deg) }
  60% { transform: scale(1.2) rotate(10deg) }
}
@media (min-width: 951px) and (max-height: 768px) {
  form { margin-top: 26px }
}
@container (max-width: 1140px) {
  .controls { width: min(740px, 77cqw) }
  .join { width: 120px }
}
@container (max-width: 950px) {
  .controls { width: 90cqw }
  .hint { font-size: 13px }
}
@container (max-width: 730px) {
  .controls { width: 91cqw }
  form { grid-template-columns: 1fr 1px 1.45fr auto }
  .field { height: 56px; padding-left: 14px; gap: 8px }
  label { left: 42px }
  .icon + .icon { margin-left: -5px }
  .join { width: 115px; height: 56px; border-radius: 16px }
}
@container (max-width: 649px) {
  .controls { width: min(90cqw, 470px) }
  form { grid-template-columns: 1fr; gap: 5px; margin-top: 24px; border-radius: 24px }
  form::before { display: none }
  .field { background: #ffffff05 }
  .join { width: 100%; height: 51px; margin-top: 4px }
  .feedback { margin-top: 16px }
  .hint { font-size: 12px; gap: 6px; text-wrap: balance }
  .notice { padding-block: 5px; font-size: 12px }
}
@container (max-width: 460px) {
  form { margin-top: 18px }
  .field { height: 51px }
  label { top: 5px }
  .feedback { margin-top: 11px }
  .hint { font-size: 11px }
}
</style>
