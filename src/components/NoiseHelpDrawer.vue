<script setup lang="ts">
import { CircleHelp, FlaskConical, X } from 'lucide-vue-next'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerTitle, DrawerTrigger,
} from '@/components/ui/drawer'
import voicePath from '@/assets/voice-path.svg'
</script>

<template>
  <Drawer>
    <DrawerTrigger aria-label="Как работает шумоподавление?"
      class="ml-auto -my-2 -mr-2 grid size-10 cursor-pointer place-items-center rounded-full text-zinc-400 hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400">
      <CircleHelp class="size-[18px]" aria-hidden="true" />
    </DrawerTrigger>

    <DrawerContent class="bg-[#0d1017]">
      <header class="flex shrink-0 items-center justify-between px-5 pt-2 pb-3 sm:px-7">
        <DrawerTitle class="text-xl font-bold tracking-tight">Шумоподавление</DrawerTitle>
        <DrawerClose aria-label="Закрыть подсказку"
          class="-mr-2 grid size-10 cursor-pointer place-items-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400">
          <X class="size-5" aria-hidden="true" />
        </DrawerClose>
      </header>

      <div class="min-h-0 overflow-y-auto overscroll-contain px-5 pb-2 text-sm leading-[1.5] text-zinc-300 sm:px-7">
        <figure class="mb-4 overflow-hidden rounded-[18px] bg-[#080b12] ring-1 ring-inset ring-white/5">
          <img :src="voicePath" alt="" width="480" height="116" draggable="false" class="w-full" />
          <figcaption class="grid grid-cols-2 pb-3 text-center text-xs font-medium text-blue-200">
            <span>Ваш микрофон</span>
            <span>Что слышат друзья</span>
          </figcaption>
        </figure>

        <h3 class="text-base font-semibold text-white">Фильтр включает тот, у кого шумно</h3>
        <DrawerDescription class="mt-1.5">
          Он приглушает шум только с вашего микрофона. Если вы слышите, как друг печатает,
          попросите его включить фильтр у себя.
        </DrawerDescription>

        <Alert role="note" class="mt-4 border-blue-400/20! bg-blue-500/[0.08] text-blue-300">
          <FlaskConical aria-hidden="true" />
          <AlertTitle>Бета · Тестируем фильтры вместе</AlertTitle>
          <AlertDescription>Спросите друзей, в каком режиме ваш голос звучит чётче, а фоновый шум — тише.</AlertDescription>
        </Alert>

        <h3 class="mt-5 text-base font-semibold text-white">Как выбрать режим</h3>
        <ol class="mt-3 space-y-3">
          <li>
            <p>
              Наденьте наушники и нажмите <strong>«Проверить микрофон»</strong>.
              Только вы услышите свой голос с небольшой задержкой.
            </p>
          </li>
          <li>
            <p>
              Сравните <strong>«Выкл.»</strong> и <strong>RNNoise 0.2</strong>.
              В каждом режиме скажите «Раз, два» и сделайте паузу.
            </p>
          </li>
          <li>
            <p>
              Оставьте режим, где фон тише, а голос звучит естественно.
              Нажмите <strong>«Остановить проверку»</strong>.
            </p>
          </li>
        </ol>
      </div>

      <footer class="shrink-0 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-7">
        <DrawerClose class="h-11 w-full cursor-pointer rounded-[14px] bg-primary text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400">
          Понятно
        </DrawerClose>
      </footer>
    </DrawerContent>
  </Drawer>
</template>

<style scoped>
li {
  display: grid;
  grid-template-columns: 1.5rem 1fr;
  column-gap: 0.75rem;
  counter-increment: step;
}

li::before {
  content: counter(step) / "";
  display: grid;
  place-items: center;
  height: 1.5rem;
  border-radius: 50%;
  color: #93c5fd;
  background: #16294b;
  font-size: 0.75rem;
  font-weight: 600;
}

strong {
  font-weight: 600;
  color: white;
}
</style>
