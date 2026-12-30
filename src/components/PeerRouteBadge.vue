<script setup lang="ts">
import DiagnosticHint from './DiagnosticHint.vue'
import type { PeerRoute } from '@/lib/peerRoute'

defineProps<{ route: PeerRoute }>()

const routes = {
  direct: {
    label: 'Напрямую',
    hint: 'Ваши браузеры передают звук и видео друг другу без помощи TURN-сервера. Это обычный способ связи.',
    color: 'bg-emerald-400/10 text-emerald-300',
  },
  turn: {
    label: 'Через TURN',
    hint: 'TURN — это сервер-посредник. Он пересылает звук и видео между вами. Это нормально и само по себе не означает плохую связь.',
    color: 'bg-sky-400/10 text-sky-300',
  },
  connecting: {
    label: 'Подключение',
    hint: 'Браузер ищет способ связаться с этим участником. Обычно это занимает несколько секунд.',
    color: 'bg-white/5 text-neutral-300',
  },
  disconnected: {
    label: 'Нет связи',
    hint: 'Звук и видео между вами сейчас не передаются. Чат при этом может работать.',
    color: 'bg-rose-400/10 text-rose-300',
  },
  unknown: {
    label: 'Неизвестно',
    hint: 'Браузер не сообщил, идёт ли звонок через TURN. Сам звонок может работать нормально.',
    color: 'bg-white/5 text-neutral-300',
  },
} satisfies Record<PeerRoute, { label: string; hint: string; color: string }>
</script>

<template>
  <DiagnosticHint :hint="routes[route].hint" :class="routes[route].color"
    class="shrink-0 rounded-full px-2 text-[11px] font-medium">
    <span class="size-1.5 rounded-full bg-current" aria-hidden="true"></span>
    {{ routes[route].label }}
  </DiagnosticHint>
</template>
