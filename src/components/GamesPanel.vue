<script setup lang="ts">
import TicTacToe from './TicTacToe.vue'
import CoinFlip from './CoinFlip.vue'
import RockPaperScissors from './RockPaperScissors.vue'
import type { TicTacToeState } from '@/composables/useTicTacToe'
import type { CoinFlipState } from '@/composables/useCoinFlip'
import type { RPSState } from '@/composables/useRPS'
import { Coins, Gamepad2, Grid2x2, Scissors, X } from 'lucide-vue-next'
import Button from '@/components/ui/button/Button.vue'

defineProps<{
  ticTacToeState: TicTacToeState
  coinFlipState: CoinFlipState
  rpsState: RPSState
  myId: string | null
  userName: string | null
}>()

const emit = defineEmits<{
  (e: 'ticTacToeAction', action: any): void
  (e: 'coinFlipAction', action: any): void
  (e: 'rpsAction', action: any): void
  (e: 'resetAllGames'): void
  (e: 'close'): void
}>()

const games = [
  {
    title: 'Крестики-нолики', description: 'Классика для двоих', icon: Grid2x2, color: 'text-blue-300',
    start: () => emit('ticTacToeAction', { type: 'toggle-visibility', isVisible: true }),
  },
  {
    title: 'Монетка', description: 'Орёл или решка?', icon: Coins, color: 'text-amber-300',
    start: () => emit('coinFlipAction', { type: 'toggle-visibility', isVisible: true }),
  },
  {
    title: 'Цуефа', description: 'Камень, ножницы, бумага', icon: Scissors, color: 'text-emerald-300',
    start: () => emit('rpsAction', { type: 'toggle-visibility', isVisible: true }),
  },
]
</script>

<template>
  <section class="panel @container flex w-full flex-col gap-4 p-[var(--pad)]" aria-labelledby="games-title">
    <div class="flex items-center justify-between">
      <h2 id="games-title" class="panel-heading"><Gamepad2 aria-hidden="true" /> Игры</h2>
      <div class="flex items-center gap-1">
        <Button variant="ghost" size="sm" class="text-xs font-semibold text-rose-300 hover:bg-rose-400/10"
          @click="$emit('resetAllGames')">Сбросить всё</Button>
        <Button variant="ghost" size="icon" aria-label="Закрыть игры" @click="$emit('close')"
          class="size-8 text-slate-400 hover:bg-white/10 hover:text-white">
          <X class="size-4" />
        </Button>
      </div>
    </div>

    <div v-if="!ticTacToeState.isVisible && !coinFlipState.isVisible && !rpsState.isVisible"
      class="grid gap-3 @min-[545px]:grid-cols-3">
      <button v-for="game in games" :key="game.title" type="button" @click="game.start"
        class="flex items-center gap-3 rounded-[16px] border border-(--room-border) bg-(--room-control) p-4 text-left hover:bg-(--room-hover) @min-[545px]:flex-col @min-[545px]:py-7 @min-[545px]:text-center">
        <component :is="game.icon" :class="game.color" class="size-6" aria-hidden="true" />
        <span>
          <strong class="block text-sm">{{ game.title }}</strong>
          <span class="mt-1 block text-xs text-(--room-muted)">{{ game.description }}</span>
        </span>
      </button>
    </div>

    <!-- Активные игры -->
    <div v-else-if="ticTacToeState.isVisible" class="flex flex-col gap-4 animate-in fade-in duration-500">
      <TicTacToe
        :state="ticTacToeState"
        :my-id="myId"
        @action="$emit('ticTacToeAction', $event)"
      />
    </div>

    <div v-else-if="coinFlipState.isVisible" class="flex flex-col gap-4 animate-in fade-in duration-500">
      <CoinFlip
        :state="coinFlipState"
        :my-id="myId"
        :user-name="userName"
        @action="$emit('coinFlipAction', $event)"
      />
    </div>

    <div v-else-if="rpsState.isVisible" class="flex flex-col gap-4 animate-in fade-in duration-500">
      <RockPaperScissors
        :state="rpsState"
        :my-id="myId"
        :user-name="userName"
        @action="$emit('rpsAction', $event)"
      />
    </div>
  </section>
</template>
