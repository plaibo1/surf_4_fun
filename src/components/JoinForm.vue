<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { ArrowRight, Dices, Hash, Link2, Star, UserRound } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { useFavorites } from '@/composables/useFavorites'

const emit = defineEmits<{
  joined: [roomId: string, userName: string]
  react: [mood: 'curious' | 'happy' | 'dice', duration?: number]
}>()
const { favorites, isFavorite, toggleFavorite } = useFavorites()
const nameInput = useTemplateRef('nameInput')
const roomInput = useTemplateRef('roomInput')
const invite = new URLSearchParams(window.location.search).get('room')?.trim()
const userName = ref(localStorage.getItem('surf4fun_username') ?? '')
const room = ref(invite || randomRoom())
const roomId = computed(() => invitationId(room.value.trim()) ?? room.value.trim().toLowerCase())
const saved = computed(() => isFavorite(roomId.value))
const starLabel = computed(() => saved.value ? 'Убрать из избранного' : 'Добавить в избранное')

function randomRoom() {
  return `surf-${Math.floor(1000 + Math.random() * 9000)}`
}

// Only extract the room ID. An invitation never changes the server we connect to.
function invitationId(value: string) {
  const absolute = /^https?:\/\//i.test(value)
  const relative = /^\/?\?/.test(value)
  const bareHost = /^(?:localhost|[^/\s]+\.\w+)(?::\d+)?\//i.test(value)
  if (!absolute && !relative && !bareHost) return null
  try {
    const url = new URL(bareHost ? 'https://' + value : value, window.location.origin)
    return url.searchParams.get('room')?.trim().toLowerCase() ?? ''
  } catch {
    return ''
  }
}

onMounted(() => {
  // A suggested name must never cause an automatic connection.
  if (invite && userName.value.trim()) {
    join()
  } else if (window.matchMedia('(pointer: fine)').matches) {
    if (userName.value.trim()) roomInput.value?.focus({ preventScroll: true })
    else nameInput.value?.focus({ preventScroll: true })
  }
})

function updateField(event: Event) {
  const input = event.target as HTMLInputElement
  input.setCustomValidity('')
  emit('react', 'curious', 550)
}

function chooseRoom(value: string) {
  room.value = value
  roomInput.value?.setCustomValidity('')
}

function pasteRoom(event: ClipboardEvent) {
  const text = event.clipboardData?.getData('text')?.trim()
  if (!text) return
  const id = invitationId(text)
  if (id === null) return
  event.preventDefault()
  chooseRoom(id || text)
  if (id) emit('react', 'happy')
  else validateRoom()
}

function roll() {
  chooseRoom(randomRoom())
  emit('react', 'dice')
}

function validateRoom() {
  if (roomId.value) return true
  roomInput.value?.setCustomValidity(room.value.trim() ? 'В ссылке нет названия комнаты. Проверь параметр room.' : 'Укажи название комнаты.')
  roomInput.value?.reportValidity()
  return false
}

function toggleSaved() {
  if (!validateRoom()) return
  chooseRoom(roomId.value)
  toggleFavorite(roomId.value)
  emit('react', saved.value ? 'happy' : 'curious')
  toast(saved.value ? 'Комната добавлена в избранное' : 'Комната удалена из избранного', {
    id: 'home-favorite', duration: 1800,
  })
}

onBeforeUnmount(() => toast.dismiss('home-favorite'))

function pickFavorite(id: string) {
  chooseRoom(id)
  if (userName.value.trim()) join()
  else {
    nameInput.value?.focus()
    emit('react', 'happy')
  }
}

function join() {
  const name = userName.value.trim().slice(0, 20)
  if (!name) {
    nameInput.value?.setCustomValidity('Укажи имя.')
    nameInput.value?.reportValidity()
    return
  }
  if (!validateRoom()) return
  localStorage.setItem('surf4fun_username', name)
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
          autocomplete="username" maxlength="20" required spellcheck="false" @input="updateField" />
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
    <p id="roomHint" class="hint"><Link2 :size="16" aria-hidden="true" /> Придумай название комнаты или вставь ссылку</p>

    <section class="saved" aria-labelledby="favoritesTitle">
      <h2 id="favoritesTitle"><Star :size="16" aria-hidden="true" /> Избранное</h2>
      <div v-if="favorites.length" class="picks">
        <button v-for="fav in favorites" :key="fav" type="button" :title="fav"
          :class="{ selected: fav === roomId }" @click="pickFavorite(fav)">
          <Hash :size="15" aria-hidden="true" /><span>{{ fav }}</span>
        </button>
      </div>
      <p v-else class="empty">Нажми на звезду рядом с названием комнаты.</p>
    </section>
  </div>
</template>

<style scoped>
.controls { display: flex; flex-direction: column; align-items: center }
form {
  display: grid;
  grid-template-columns: 1fr 1px 1.38fr auto;
  align-items: center;
  width: min(760px, 68cqw);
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
button, .hint, h2, .saved, .picks { display: flex; align-items: center; justify-content: center }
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
.hint { color: #a1aec9; gap: 8px; margin-top: 13px; font-size: 14px; font-weight: 500 }
.saved { margin-top: clamp(20px, 7.1dvh - 32px, 48px); gap: 17px; max-width: clamp(468px, 44cqw, 850px) }
h2 {
  gap: 9px;
  color: #f4f6ff;
  line-height: 1.4;
  font-weight: 750;
  font-size: 14px;
  letter-spacing: 0;
}
h2 svg { color: #6394ff }
.empty { font-size: 13px; color: #a9b5cf }
.picks { flex-wrap: wrap; gap: 8px; max-height: 92px; overflow: auto; min-width: 0 }
.picks button {
  gap: 6px;
  min-width: 0;
  color: #d9e3fc;
  background: #121722;
  border: 1px solid #b1ccff2a;
  border-radius: 21px;
  font-size: 13px;
  font-weight: 600;
  padding: 9px 15px;
}
.picks span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 15ch }
.picks svg { color: #9dbfff }
.picks button:hover, .picks .selected { background: #193064; border-color: #638dff99 }
.picks button:focus-visible { outline-offset: -3px }
@media (prefers-reduced-motion: no-preference) {
  button, .field { transition: background .18s, color .18s, transform .15s, box-shadow .18s, border-color .2s }
  form button:active { transform: translateY(1px) }
  .picks button:active { transform: scale(.96) }
  button svg { transition: transform .2s }
  .dice:hover svg { transform: rotate(22deg) }
  .join:hover svg { transform: translateX(4px) }
}
@media (min-width: 951px) and (max-height: 768px) {
  form, .saved { margin-top: 26px }
}
@container (max-width: 1180px) {
  .saved { gap: 10px }
  .picks button { padding-inline: 11px }
}
@container (max-width: 1140px) {
  form { width: min(740px, 77cqw) }
  .join { width: 120px }
}
@container (max-width: 950px) {
  form { width: 90cqw }
  .saved { max-width: 90cqw; margin-top: 24px }
  .picks { gap: 6px }
  .picks button { padding: 8px 11px }
  h2, .hint { font-size: 13px }
}
@container (max-width: 730px) {
  form { grid-template-columns: 1fr 1px 1.45fr auto; width: 91cqw }
  .field { height: 56px; padding-left: 14px; gap: 8px }
  label { left: 42px }
  .icon + .icon { margin-left: -5px }
  .join { width: 115px; height: 56px; border-radius: 16px }
}
@container (max-width: 649px) {
  form { grid-template-columns: 1fr; gap: 5px; margin-top: 24px; width: min(90cqw, 470px); border-radius: 24px }
  form::before { display: none }
  .field { background: #ffffff05 }
  .join { width: 100%; height: 51px; margin-top: 4px }
  .hint { margin-top: 16px; font-size: 12px; max-width: 90cqw; gap: 6px; text-wrap: balance }
  .saved { flex-direction: column; max-width: 93cqw }
  h2 { font-size: 14px }
  .picks { max-height: 80px }
  .picks button { padding: 8px 10px; font-size: 12px; gap: 3px }
}
@container (max-width: 460px) {
  form { margin-top: 18px }
  .field { height: 51px }
  label { top: 5px }
  .hint { margin-top: 11px; font-size: 11px }
  .saved { margin-top: 13px; gap: 8px }
  .empty { font-size: 12px }
}
@container (max-width: 398px) {
  .picks button { padding-inline: 7px }
  .picks svg { display: none }
}
</style>
