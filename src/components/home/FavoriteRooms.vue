<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { ChevronDown, ChevronLeft, ChevronRight, Hash, LockKeyhole, Star, X } from 'lucide-vue-next'
import { PopoverClose, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { useFavoritePresence } from '@/composables/useFavoritePresence'

const props = defineProps<{ rooms: string[], selected: string }>()
defineEmits<{ choose: [roomId: string] }>()

const pageSize = 3
const page = shallowRef(0)
const pages = computed(() => Math.ceil(props.rooms.length / pageSize))
const visibleRooms = computed(() => props.rooms.slice(page.value * pageSize, (page.value + 1) * pageSize))
const presence = useFavoritePresence(visibleRooms)

watch(() => props.rooms, (rooms, previous) => {
  if (rooms.length > previous.length) page.value = pages.value - 1
  else page.value = Math.max(0, Math.min(page.value, pages.value - 1))
})

const captions = {
  loading: 'Обновляем…',
  unavailable: 'Нет данных о составе',
  unconfirmed: 'Участники после входа',
}

const cards = computed(() => visibleRooms.value.map(id => {
  const state = presence.value.get(id) ?? 'loading'
  const names = Array.isArray(state) ? state : []
  const caption = Array.isArray(state) ? names.slice(0, 2).join(', ') || 'Сейчас никого' : captions[state]
  return { id, names, caption, locked: state === 'unconfirmed' }
}))
</script>

<template>
  <section class="saved" :class="{ empty: !rooms.length }" aria-labelledby="favoritesTitle">
    <div class="heading">
      <h2 id="favoritesTitle"><Star :size="16" aria-hidden="true" /> Избранное</h2>
      <div v-if="pages > 1" class="pages">
        <button type="button" aria-label="Предыдущие комнаты" :disabled="page === 0" @click="page--">
          <ChevronLeft :size="16" aria-hidden="true" />
        </button>
        <span aria-live="polite">{{ page + 1 }} / {{ pages }}</span>
        <button type="button" aria-label="Следующие комнаты" :disabled="page + 1 >= pages" @click="page++">
          <ChevronRight :size="16" aria-hidden="true" />
        </button>
      </div>
    </div>
    <p v-if="!rooms.length">Нажми на звезду рядом с названием комнаты.</p>
    <ul v-else class="picks">
      <li v-for="(card, i) in cards" :key="card.id" :class="{ selected: selected === card.id }">
        <button type="button" class="pick" :title="card.id" :aria-label="'Войти в ' + card.id"
          :aria-describedby="'favorite-status-' + i" @click="$emit('choose', card.id)">
          <span class="room-name">
            <Hash :size="15" aria-hidden="true" /><bdi class="truncate">{{ card.id }}</bdi>
          </span>
          <span :id="'favorite-status-' + i" class="summary">
            <LockKeyhole v-if="card.locked" :size="12" aria-hidden="true" />
            <bdi class="truncate">{{ card.caption }}</bdi>
            <span v-if="card.names.length > 2">+{{ card.names.length - 2 }}</span>
          </span>
        </button>
        <PopoverRoot v-if="card.names.length">
          <PopoverTrigger class="count" :aria-label="'Участники комнаты ' + card.id + ', ' + card.names.length"
            title="Показать всех участников">
            <span class="dot" />{{ card.names.length }}<ChevronDown :size="13" aria-hidden="true" />
          </PopoverTrigger>
          <PopoverPortal>
            <PopoverContent class="z-50" side="bottom" align="end" :side-offset="8" :collision-padding="12"
              :aria-label="'Участники комнаты ' + card.id">
              <div class="roster">
                <div class="roster-title">
                  <Hash :size="16" aria-hidden="true" /><bdi class="truncate">{{ card.id }}</bdi>
                  <PopoverClose aria-label="Закрыть список участников"><X :size="16" aria-hidden="true" /></PopoverClose>
                </div>
                <ul>
                  <li v-for="(name, index) in card.names" :key="index">
                    <span class="initial" aria-hidden="true">{{ Array.from(name)[0]?.toUpperCase() }}</span>
                    <bdi>{{ name }}</bdi>
                  </li>
                </ul>
              </div>
            </PopoverContent>
          </PopoverPortal>
        </PopoverRoot>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.saved { width: 100%; margin-top: clamp(20px, 7.1dvh - 32px, 46px); font-size: 13px; color: #a9b5cf }
.empty, .heading, h2, .pages, .picks, .picks li, .room-name, .summary, .count, .roster-title, .roster li {
  display: flex;
  align-items: center;
}
.empty, .heading, .picks { justify-content: center; gap: 12px }
.empty { gap: 17px }
.heading { min-height: 28px }
h2 { gap: 9px; color: #f4f6ff; font-weight: 750; font-size: 14px; letter-spacing: 0 }
h2 svg { color: #6394ff }
.pages { gap: 3px; font-size: 12px; font-variant-numeric: tabular-nums }
.pages button, .roster-title button { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 9px }
.pages button:disabled { opacity: .35; cursor: default }
.pages button:enabled:hover, .roster-title button:hover { color: white; background: #ffffff10 }
.picks { margin-top: 9px; gap: 10px }
.picks li {
  flex: 1;
  min-width: 0;
  max-width: 246px;
  background: #121723;
  border: 1px solid #b1ccff2a;
  border-radius: 18px;
}
.picks li:hover, .picks li.selected { background: #192849; border-color: #638dff99 }
.pick { flex: 1; min-width: 0; padding: 11px 14px; text-align: left; border-radius: inherit }
.room-name { color: #edf3ff; font-weight: 750; gap: 6px; font-size: 14px }
.room-name svg, .roster-title svg { color: #96baff }
.summary { font-size: 12px; gap: 5px; margin-top: 3px; white-space: nowrap; font-weight: 550 }
.count {
  justify-content: center;
  flex: none;
  gap: 5px;
  margin-right: 10px;
  padding: 0 7px 0 10px;
  height: 33px;
  border-radius: 12px;
  background: #46dbaf14;
  color: #8decca;
  font-weight: 750;
}
.count:hover, .count[data-state=open] { background: #46dbaf29 }
.dot { height: 6px; width: 6px; border-radius: 50%; background: #53e3b2 }
.roster {
  width: min(280px, 92vw);
  max-height: min(410px, var(--reka-popover-content-available-height, 80dvh));
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 10px 14px;
  border-radius: 18px;
  border: 1px solid #aec5ff35;
  background: #161c2b;
  box-shadow: 0 14px 42px #03071966;
  color: #edf3ff;
  font: 650 14px/1.4 'Manrope Variable', sans-serif;
}
.roster-title { gap: 6px; font-weight: 800; border-bottom: 1px solid #ffffff14; padding-bottom: 7px }
.roster-title button { margin-left: auto; flex: none; cursor: pointer }
.roster ul { padding-top: 5px }
.roster li { gap: 10px; padding-block: 5px; overflow-wrap: anywhere }
.initial { display: grid; place-items: center; flex: none; width: 28px; height: 28px; background: #273f70; border-radius: 10px }
@media (prefers-reduced-motion: no-preference) {
  .picks li, .count { transition: background-color .18s, border-color .18s }
  .count svg { transition: transform .18s }
  .count[data-state=open] svg { transform: rotate(180deg) }
}
@media (min-width: 951px) and (max-height: 768px) {
  .saved { margin-top: 18px }
}
@container (min-width: 951px) {
  /* Keep the rightmost card clear of the surfer's path. */
  .picks { max-width: 53cqw; margin-inline: auto }
}
@container (951px <= width < 1200px) {
  .picks { gap: 6px }
  .pick { padding-inline: 9px }
  .count { margin-right: 6px; gap: 3px; padding-inline: 7px 5px }
}
@container (max-width: 950px) {
  .saved { margin-top: 20px }
  .picks { gap: 6px }
  .pick { padding-inline: 10px }
}
@container (max-width: 649px) {
  .empty, .picks { flex-direction: column; gap: 6px }
  .picks li { width: 100%; max-width: none; flex: none }
  .pick { padding: 8px 13px }
  .saved { margin-top: 13px }
  .empty { font-size: 12px }
}
</style>
