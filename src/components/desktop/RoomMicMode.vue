<script setup lang="ts">
import { AudioLines } from 'lucide-vue-next'
import {
  SwitchRoot, SwitchThumb, TooltipArrow, TooltipContent, TooltipPortal, TooltipProvider, TooltipRoot, TooltipTrigger,
} from 'reka-ui'
import { useDesktop } from '@/composables/useDesktop'

defineProps<{ enabled: boolean, shortcut: string, manualMute: boolean, deafened: boolean, live: boolean }>()
const emit = defineEmits<{ error: [message: string] }>()
const { savingMode, setPushToTalk } = useDesktop()!

async function changeMode(enabled: boolean) {
  const error = await setPushToTalk(enabled)
  if (error) emit('error', error)
}
</script>

<template>
  <TooltipProvider :delay-duration="200">
    <TooltipRoot>
      <TooltipTrigger as-child>
        <SwitchRoot :model-value="enabled" :disabled="savingMode" aria-label="Говорить по удержанию (Push-to-talk)"
          class="flex h-9 cursor-pointer items-center gap-2 rounded-[12px] px-2 text-xs font-medium transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-blue-300 sm:h-11"
          :class="enabled ? 'text-blue-300' : 'text-zinc-300 hover:text-white'"
          @update:model-value="changeMode">
          <AudioLines aria-hidden="true" class="size-[18px] transition-colors sm:size-5"
            :class="{ 'text-green-400': enabled && live }" />
          <span class="hidden @min-[540px]:inline">По удержанию</span>
          <span class="flex h-5 w-8 items-center rounded-full p-0.5 transition-colors"
            :class="enabled ? 'bg-primary' : 'bg-zinc-700'">
            <SwitchThumb class="size-4 rounded-full bg-white shadow-sm motion-safe:transition-transform data-[state=checked]:translate-x-3" />
          </span>
        </SwitchRoot>
      </TooltipTrigger>
      <TooltipPortal>
        <TooltipContent side="top" :side-offset="8" :collision-padding="12"
          class="z-50 w-64 rounded-[14px] bg-[#191e29] px-4 py-3 text-xs leading-5 text-zinc-300 shadow-xl ring-1 ring-white/10">
          <strong class="mb-1 block text-[13px] text-white">Говорить по удержанию</strong>
          <span v-if="enabled">Вас слышно, пока вы удерживаете <kbd>{{ shortcut }}</kbd>. Обычный мут в этом режиме не действует.</span>
          <span v-else>Включите режим и удерживайте <kbd>{{ shortcut }}</kbd>, чтобы говорить. Отпустите клавишу, чтобы выключить микрофон.</span>
          <span v-if="deafened" class="mt-1.5 block text-amber-300">Сначала отключите тотальный мут.</span>
          <span v-else-if="enabled" class="mt-1.5 block text-blue-200">
            {{ manualMute ? 'При выходе из режима микрофон останется выключенным.' : 'Выключите режим, чтобы снова говорить без клавиш.' }}
          </span>
          <span v-else class="mt-1.5 block text-blue-200">В обычном режиме можно говорить без клавиш.</span>
          <TooltipArrow class="fill-[#191e29]" />
        </TooltipContent>
      </TooltipPortal>
    </TooltipRoot>
  </TooltipProvider>
</template>

<style scoped>
kbd {
  padding: 1px 5px;
  border-radius: 5px;
  background: #ffffff14;
  box-shadow: inset 0 -1px 0 #ffffff35;
  color: white;
  font: inherit;
  font-weight: 600;
  white-space: nowrap;
}
</style>
