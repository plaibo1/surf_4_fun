<script setup lang="ts">
import { computed } from 'vue'
import { Activity, ArrowDown, ArrowUp, X } from 'lucide-vue-next'
import type { Participant } from '@/composables/useVoiceRoom'
import { TooltipProvider } from 'reka-ui'
import roomLimits from '../../server/roomLimits.json'
import DiagnosticHint from './DiagnosticHint.vue'
import PeerRouteBadge from './PeerRouteBadge.vue'

const props = defineProps<{ participants: Participant[]; connected: boolean }>()
defineEmits<{ close: [] }>()

const delayWarning = 200
const delayPoor = 400
const lossWarning = 2
const lossPoor = 5
const delayGuide = `Меньше ${delayWarning} мс — хорошо. От ${delayWarning} мс возможны паузы, от ${delayPoor} мс — заметное отставание.`
const lossGuide = `Меньше ${lossWarning}% — хорошо. От ${lossWarning}% возможны перебои, от ${lossPoor}% звук и видео могут часто прерываться.`

const colors = {
  good: 'text-emerald-400',
  warning: 'text-yellow-300',
  poor: 'text-red-400',
  unknown: 'text-zinc-400',
}

function level(value: number | undefined, warning: number, poor: number): keyof typeof colors {
  if (value == null) return 'unknown'
  if (value >= poor) return 'poor'
  if (value >= warning) return 'warning'
  return 'good'
}

function delayLevel(ms?: number) {
  return level(ms, delayWarning, delayPoor)
}

const metrics = computed(() => {
  let direct = 0, turn = 0, offline = 0, received = 0, lost = 0
  let up: number | undefined, down: number | undefined, rtt: number | undefined
  for (const { route, stats } of props.participants) {
    if (route === 'direct') direct++
    if (route === 'turn') turn++
    if (route === 'disconnected') offline++
    if (!stats) continue
    if (stats.up != null) up = (up ?? 0) + stats.up
    if (stats.down != null) down = (down ?? 0) + stats.down
    if (stats.rtt != null) rtt = Math.max(rtt ?? 0, stats.rtt)
    received += stats.received
    lost += stats.lost
  }
  const loss = received + lost ? 100 * lost / (received + lost) : undefined
  return {
    direct, turn, offline, up, down, rtt, loss,
    delayLevel: delayLevel(rtt),
    lossLevel: level(loss, lossWarning, lossPoor),
  }
})

const quality = computed(() => {
  const { direct, turn, offline, delayLevel, lossLevel } = metrics.value
  if (!props.connected) return { text: 'Нет связи с сервером', color: colors.poor }
  if (!props.participants.length) return { text: 'Вы одни в комнате', color: colors.unknown }
  if (offline) return { text: 'Есть обрывы связи', color: colors.poor }
  if (direct + turn < props.participants.length || delayLevel === 'unknown' || lossLevel === 'unknown') {
    return { text: 'Недостаточно данных', color: colors.unknown }
  }
  if (delayLevel === 'poor' || lossLevel === 'poor') return { text: 'Плохая связь', color: colors.poor }
  if (delayLevel === 'warning' || lossLevel === 'warning') return { text: 'Возможны задержки', color: colors.warning }
  return { text: 'Хорошая связь', color: colors.good }
})

function rate(kbps?: number) {
  if (kbps == null) return '—'
  return kbps >= 1000 ? (kbps / 1000).toFixed(2) + ' Мбит/с' : Math.round(kbps) + ' кбит/с'
}
</script>

<template>
  <TooltipProvider :delay-duration="200">
    <aside aria-label="Статистика звонка"
      class="fixed top-3 right-3 z-40 w-[min(23rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-1.5rem)] overflow-auto overscroll-contain rounded-md border border-white/15 bg-[#141416] text-sm text-zinc-100 shadow-2xl tabular-nums sm:top-5 sm:right-5 sm:max-h-[calc(100dvh-2.5rem)]">
      <header class="flex items-center gap-2.5 px-4 py-3">
        <Activity class="size-5 text-blue-400" aria-hidden="true" />
        <h2 class="flex-1 font-semibold">Статистика звонка</h2>
        <button type="button" aria-label="Закрыть статистику" title="Закрыть (Esc)" @click="$emit('close')"
          class="-mr-1 grid size-8 cursor-pointer place-items-center rounded-sm text-zinc-400 hover:bg-white/10 hover:text-white">
          <X class="size-4" />
        </button>
      </header>
      <dl class="grid grid-cols-2 gap-3 border-y border-white/10 bg-white/[0.03] px-4 py-4">
        <div>
          <dt class="text-xs text-zinc-300">
            <DiagnosticHint hint="Сколько звука и видео вы отправляете всем собеседникам за секунду."
              guide="Единой нормы нет. Чем больше собеседников, тем больше копий отправляет браузер. Камера и показ экрана тоже увеличивают расход.">
              <ArrowUp class="size-4 text-sky-400" />Отправка
            </DiagnosticHint>
          </dt>
          <dd class="mt-1 text-lg font-semibold">{{ rate(metrics.up) }}</dd>
        </div>
        <div>
          <dt class="text-xs text-zinc-300">
            <DiagnosticHint hint="Сколько звука и видео приходит к вам за секунду от всех собеседников."
              guide="Единой нормы нет. Если другие включили камеры, а вы нет, получать больше, чем отправлять, нормально.">
              <ArrowDown class="size-4 text-emerald-400" />Получение
            </DiagnosticHint>
          </dt>
          <dd class="mt-1 text-lg font-semibold">{{ rate(metrics.down) }}</dd>
        </div>
        <div>
          <dt class="text-xs text-zinc-400">
            <DiagnosticHint hint="Сколько времени сигнал идёт до собеседника и обратно. Здесь показана самая большая задержка среди ваших соединений."
              :guide="delayGuide">Макс. задержка RTT</DiagnosticHint>
          </dt>
          <dd class="mt-1 font-medium" :class="colors[metrics.delayLevel]">{{ metrics.rtt == null ? '—' : Math.floor(metrics.rtt) + ' мс' }}</dd>
        </div>
        <div>
          <dt class="text-xs text-zinc-400">
            <DiagnosticHint hint="Какая часть данных от собеседников не дошла до вас за последний замер. Например, 1% — это один потерянный пакет из ста."
              :guide="lossGuide">Потери на приёме</DiagnosticHint>
          </dt>
          <dd class="mt-1 font-medium" :class="colors[metrics.lossLevel]">{{ metrics.loss == null ? '—' : (Math.floor(metrics.loss * 10) / 10).toFixed(1) + ' %' }}</dd>
        </div>
      </dl>
      <div class="px-4 py-3">
        <DiagnosticHint class="font-medium" :class="quality.color" hint="Панель сравнивает самую большую задержку и общие потери. Итог зависит от худшего из двух показателей."
          :guide="`Хорошая связь — задержка меньше ${delayWarning} мс и потери меньше ${lossWarning}%. Прочерк означает, что данных пока нет.`">
          {{ quality.text }}
        </DiagnosticHint>
        <p class="mt-1 text-xs leading-5 text-zinc-400">Оценка по задержке и потерям. Только звук и видео этого браузера.</p>
      </div>
      <section class="border-t border-white/10 px-4 py-3">
        <h3 class="font-semibold">
          <DiagnosticHint hint="Сколько человек в комнате вместе с вами. В списке ниже только ваши собеседники."
            :guide="`В комнате до ${roomLimits.maxParticipants} человек. С шестого участника нагрузка на устройства и сеть может стать заметнее.`">
            Участники · {{ connected ? participants.length + 1 : '—' }}
          </DiagnosticHint>
        </h3>
        <div class="flex flex-wrap gap-x-3 text-xs text-zinc-400">
          <DiagnosticHint hint="Сколько собеседников обмениваются с вами звуком и видео напрямую."
            guide="От нуля до всех собеседников. Пока связь устанавливается, соединение может не попасть ни в один счётчик.">
            Напрямую · {{ metrics.direct }}
          </DiagnosticHint>
          <DiagnosticHint hint="Для скольких собеседников звук и видео идут через сервер-посредник TURN."
            guide="Любое число нормально, даже если через TURN идут все звонки. Для оценки качества смотрите на задержку и потери.">
            Через TURN · {{ metrics.turn }}
          </DiagnosticHint>
        </div>
        <ul v-if="participants.length" class="mt-2 divide-y divide-white/5">
          <li v-for="peer in participants" :key="peer.id" class="flex items-center gap-2 py-2">
            <span class="min-w-0 flex-1 truncate" :title="peer.userName">{{ peer.userName }}</span>
            <DiagnosticHint class="shrink-0 text-xs" :class="colors[delayLevel(peer.stats?.rtt)]" :guide="delayGuide"
              hint="За сколько миллисекунд сигнал доходит до этого участника и возвращается к вам.">
              {{ peer.stats?.rtt == null ? '—' : Math.floor(peer.stats.rtt) + ' мс' }}
            </DiagnosticHint>
            <PeerRouteBadge :route="peer.route" />
          </li>
        </ul>
      </section>
    </aside>
  </TooltipProvider>
</template>
