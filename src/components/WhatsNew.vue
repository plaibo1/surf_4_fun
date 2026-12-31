<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import {
  ArrowUpRight, AudioLines, ChevronDown, Copy, Download, FileText, Hash, Megaphone, Paperclip, RefreshCw, Sparkle, Star, X,
} from 'lucide-vue-next'
import {
  CollapsibleContent, CollapsibleRoot, CollapsibleTrigger,
  DialogClose, DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle, DialogTrigger,
} from 'reka-ui'
import { useDesktop } from '@/composables/useDesktop'
import { fileSize } from '@/lib/chatFiles'
import chatLimits from '../../server/chatLimits.json'
import ChromeExtensionLink from './download/ChromeExtensionLink.vue'
import ProductIcon from './download/ProductIcon.vue'
import { downloadLabel, platform } from './download/products'

const JamalikDemo = defineAsyncComponent(() => import('./download/JamalikDemo.vue'))
defineProps<{ home?: boolean }>()
const open = defineModel<boolean>('open', { default: false })
const desktop = useDesktop()
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogTrigger type="button" aria-label="Что нового" title="Что нового"
      class="news-trigger inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400"
      :class="home ? 'home-news text-[#dfe9ff]' : 'px-3 text-xs text-blue-200 hover:bg-blue-400/10'">
      <Megaphone class="size-4 -rotate-12 text-blue-400" aria-hidden="true" />
      <span>Что нового</span>
    </DialogTrigger>
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
      <DialogContent class="news" lang="ru" @keydown="$event.key !== 'Escape' && $event.stopPropagation()">
        <header>
          <DialogTitle class="title">Что нового</DialogTitle>
          <DialogDescription class="sr-only">Обновления Surf4Fun и инструкции к ним</DialogDescription>
          <DialogClose class="close" aria-label="Закрыть"><X :size="19" aria-hidden="true" /></DialogClose>
        </header>

        <div class="updates">
          <article class="update attachments">
            <h3><Paperclip class="text-blue-300" aria-hidden="true" />Картинки и файлы в чате</h3>
            <p>Нажми на скрепку и выбери картинку или текстовый файл (TXT, YAML, JSON и другие). Лимит на файл — <strong class="whitespace-nowrap">{{ fileSize(chatLimits.maxFileBytes) }}</strong>.</p>
            <p v-if="platform === 'mobile'">Перед отправкой можно добавить подпись. Нажми на картинку в чате, чтобы увеличить её.</p>
            <p v-else>Вставь скриншот в поле сообщения через <kbd>{{ platform === 'mac' ? '⌘V' : 'Ctrl+V' }}</kbd> или перетащи файл прямо в чат.</p>
            <div class="file-preview" aria-hidden="true">
              <img src="@/assets/room-dawn.webp" alt="" />
              <span><FileText :size="18" />config.yaml<Download :size="15" class="ml-auto" /></span>
            </div>
          </article>

          <article class="update favorites">
            <h3><Star class="fill-blue-400/25 text-blue-300" aria-hidden="true" />Избранные комнаты</h3>
            <p>Теперь на главной видно, кто в комнате. Нажми на зелёный счётчик, чтобы увидеть всех.</p>
            <p>Если комната уже в избранном, <strong>один раз перезайди в неё</strong>, чтобы появились имена.</p>
            <div class="favorite-preview" aria-hidden="true">
              <div>
                <b class="flex items-center gap-1"><Hash :size="15" class="text-blue-300" />друзья</b>
                <span class="text-xs text-[#a9b5cf]">Мира, Макс +2</span>
              </div>
              <span class="inline-flex items-center gap-1 rounded-xl bg-emerald-400/10 px-2 py-1.5 font-bold text-emerald-200">
                <span class="size-1.5 rounded-full bg-emerald-300" />4<ChevronDown :size="13" />
              </span>
            </div>
          </article>

          <CollapsibleRoot as="article" class="update chrome">
            <div class="keys" aria-hidden="true">
              <Sparkle class="shine" :size="16" />
              <kbd>{{ platform === 'mac' ? '⌘' : 'Ctrl' }}</kbd><kbd>Shift</kbd><kbd>1</kbd>
            </div>
            <h3><ProductIcon product="chrome" />Расширение для Chrome</h3>
            <p>Включай и выключай микрофон в Surf4Fun, не выходя из игры.</p>
            <div class="actions">
              <ChromeExtensionLink v-slot="{ copyOnly }" class="install" label="Установить расширение для Chrome">
                <template v-if="copyOnly"><Copy :size="15" aria-hidden="true" /> Скопировать ссылку</template>
                <template v-else>Установить <ArrowUpRight :size="16" aria-hidden="true" /></template>
              </ChromeExtensionLink>
              <CollapsibleTrigger class="how">Как пользоваться <ChevronDown :size="16" aria-hidden="true" /></CollapsibleTrigger>
            </div>
            <CollapsibleContent class="instructions">
              <ol>
                <li>Установи расширение в Chrome на компьютере. Если комната уже открыта, обнови вкладку.</li>
                <li>Войди в комнату на <strong>jamalvoice.mooo.com</strong> и разреши сайту доступ к микрофону. Оставь открытой только одну комнату.</li>
                <li>
                  Нажми сочетание клавиш, чтобы включить или выключить микрофон в комнате, не возвращаясь в Chrome.
                  <dl class="shortcuts">
                    <dt>Windows</dt>
                    <dd><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>1</kbd></dd>
                    <dt>macOS</dt>
                    <dd><kbd>⌘</kbd> + <kbd>Shift</kbd> + <kbd>1</kbd></dd>
                  </dl>
                </li>
              </ol>
              <p>Открой расширение в Chrome, чтобы проверить, включён ли микрофон, или переключить его мышью.</p>
              <p>Чтобы сменить клавиши, нажми «Изменить». В строке «Микрофон Surf 4 Fun» выбери «В Chrome», задай сочетание и переключи режим на «Глобально».</p>
            </CollapsibleContent>
          </CollapsibleRoot>

          <article class="update app">
            <h3>У Джамала теперь <span>есть приложение!</span></h3>
            <div class="app-demo"><JamalikDemo celebrate /></div>
            <p>На Windows и macOS можно говорить по нажатию клавиши. Оверлей покажет, когда тебя слышно.</p>
            <DialogClose v-if="desktop" class="app-link" @click="desktop.api.checkUpdates()">
              Проверить обновления <RefreshCw :size="15" aria-hidden="true" />
            </DialogClose>
            <a v-else class="app-link" href="/download" target="_blank" rel="noopener noreferrer">
              <ProductIcon product="desktop" class="size-4" />
              {{ downloadLabel }} <ArrowUpRight :size="16" aria-hidden="true" />
              <span class="sr-only">(откроется в новой вкладке)</span>
            </a>
          </article>

          <article class="update sounds">
            <h3><AudioLines class="text-blue-300" aria-hidden="true" />Панель звуков</h3>
            <p>Нажми «Браво», и вся комната услышит аплодисменты. Нажми ещё раз, чтобы запустить звук заново. Ползунок меняет громкость эффектов только у тебя.</p>
            <div class="sound-preview" aria-hidden="true">
              <img src="@/assets/sounds/victory.svg" alt="" />
              <img src="@/assets/sounds/applause.svg" alt="" class="playing" />
              <img src="@/assets/sounds/horn.svg" alt="" />
              <img src="@/assets/sounds/crickets.svg" alt="" />
            </div>
          </article>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
.home-news { margin-right: 10px }
@container (max-width: 730px) {
  .home-news { width: 39px; height: 39px; margin: 0; border: 1px solid #e6edff33; background: #bcd3ff0b }
  .home-news span { display: none }
}
.news {
  position: fixed;
  inset: 50% auto auto 50%;
  translate: -50% -50%;
  z-index: 50;
  width: min(660px, 100vw - 28px);
  max-height: min(90dvh, 880px);
  display: flex;
  flex-direction: column;
  border: 1px solid #bccdff30;
  border-radius: 28px;
  background: #0e111b;
  color: #f7f9ff;
  font: 14px/1.5 'Manrope Variable', sans-serif;
  letter-spacing: -.015em;
  box-shadow: 0 30px 100px #0009;
  outline: none;
  overflow: hidden;
}
header, h3, .actions, .close, .install, .how, .app-link, .keys { display: flex; align-items: center }
header { padding: 21px 24px 19px 28px; justify-content: space-between }
.title { font: 750 24px/1.2 'Unbounded Variable', sans-serif; letter-spacing: -.04em }
.close, .install, .how, .app-link { justify-content: center; gap: 7px; cursor: pointer; font-weight: 750; border-radius: 12px }
.news :is(a, button):focus-visible { outline: 2px solid #98bfff; outline-offset: 3px }
.close { width: 36px; height: 36px; color: #c2cce4; background: #ffffff0a; border: 1px solid #fff2 }
.close:hover { background: #ffffff17 }
.updates { padding: 0 16px 16px; overflow-y: auto; overscroll-behavior: contain }
.update {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: 22px 24px;
  border-radius: 19px;
  border: 1px solid #acc3ff26;
}
.update + .update { margin-top: 12px }
h3 { gap: 10px; font-size: 19px; line-height: 1.3; letter-spacing: -.03em; font-weight: 800 }
h3 svg { width: 22px; height: 22px; flex: none }
.update > p { max-width: 355px; margin-top: 9px; color: #c5cee5; text-wrap: pretty }
.attachments, .favorites {
  display: grid;
  grid-template-columns: minmax(0, 1fr) max-content;
  column-gap: 22px;
}
.attachments {
  background: radial-gradient(ellipse at 87% 45%, #394a9e, transparent 56%), #131c39;
}
.attachments strong, .favorites strong { color: #f3f7ff }
.file-preview {
  grid-area: 1 / 2 / span 3;
  align-self: center;
  width: 172px;
}
.file-preview img {
  width: 154px;
  border: 4px solid #192544;
  border-radius: 14px;
  transform: rotate(-7deg);
}
.file-preview span {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: -7px 0 0 20px;
  padding: 11px 12px;
  transform: rotate(5deg);
  border-radius: 13px 13px 4px 13px;
  background: #285df2;
  box-shadow: inset 0 1px #ffffff42, 0 5px #163690, 0 10px 24px #060f254d;
  font-size: 13px;
  font-weight: 700;
}
.favorites {
  background: radial-gradient(ellipse at 92% 70%, #205466, transparent 56%), #121e36;
}
.favorite-preview {
  grid-area: 1 / 2 / span 3;
  align-self: center;
  transform: rotate(-6deg);
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 12px 14px;
  border: 1px solid #b1ccff40;
  border-radius: 18px;
  background: #121723;
  box-shadow: 0 5px #0e162a, 0 12px 24px #060f254d;
}
.chrome { background: radial-gradient(ellipse at 92% 10%, #3555d4, transparent 57%), #172558 }
.chrome > p { color: #e0e8ff; max-width: 310px }
.actions { margin-top: 18px; gap: 19px; font-size: 13px; flex-wrap: wrap }
.actions > * { min-height: 36px }
.install { color: #142456; background: #f1f5ff; padding: 0 15px }
.install:hover { background: white }
.how { color: #dae6ff }
.how[data-state=open] svg { transform: rotate(180deg) }
.how:hover { color: white }
.instructions { border-top: 1px solid #ffffff30; margin-top: 18px; padding-top: 16px; color: #e6edff }
.instructions ol { list-style: decimal; padding-left: 1.25em }
.instructions li { padding-left: 4px; margin-bottom: 10px }
.instructions li::marker { font-weight: 800; color: #9dc2ff }
.shortcuts { display: grid; grid-template-columns: max-content 1fr; gap: 7px 14px; margin-block: 10px 15px }
.shortcuts dt { font-weight: 700 }
.shortcuts dd { white-space: nowrap }
.attachments kbd, .instructions kbd { font: 700 12px 'Manrope Variable', sans-serif; border-radius: 5px; background: #ffffff17; box-shadow: inset 0 0 0 1px #ffffff20; padding: 1px 5px }
.instructions p { font-size: 13px; color: #becffd; text-wrap: pretty }
.instructions p + p { margin-top: 8px }
.keys {
  position: absolute;
  z-index: -1;
  top: 57px;
  right: 27px;
  gap: 7px;
  transform: rotate(-10deg) skew(7deg);
}
.keys kbd {
  display: grid;
  place-items: center;
  height: 52px;
  min-width: 52px;
  padding-inline: 10px;
  border-radius: 13px;
  border: 1px solid #c8e0ff88;
  background: linear-gradient(155deg, #6e9dff, #2953df);
  box-shadow: 0 6px #1834a3, 0 8px #081e79, 0 16px 15px #09154088, inset 0 2px 6px #ffffff55;
  font: 800 17px 'Manrope Variable', sans-serif;
  letter-spacing: -.04em;
}
.keys kbd:last-child { background: linear-gradient(#fcfdff, #b8d7ff); color: #173794; font-size: 24px }
.shine { position: absolute; top: -27px; right: 17%; fill: #fff; filter: drop-shadow(0 0 6px #cfddff) }
.app {
  padding-right: 36%;
  background:
    linear-gradient(100deg, #080b26 24%, #080b26eb 42%, transparent 80%),
    url('@/assets/surf-night.webp') right bottom / auto 100% no-repeat, #080b26;
}
.app h3 { display: block; text-wrap: balance; font-weight: 850 }
.app h3 span { color: #ffcf46 }
.app > p { color: #c8d1f6 }
.app-demo { position: absolute; width: min(27%, 160px); aspect-ratio: 1; top: 50%; right: 6%; translate: 0 -50% }
.app-link {
  width: fit-content;
  min-height: 36px;
  margin-top: 18px;
  padding: 0 15px;
  border-radius: 999px;
  background: #ffcf46;
  color: #10132e;
  font-size: 13px;
}
.app-link:hover { background: #ffdc77 }
.sounds { background: radial-gradient(ellipse at 82% 55%, #263c77, transparent 56%), #141c32 }
.sound-preview {
  position: absolute;
  top: 50%;
  right: 9%;
  transform: translateY(-50%) rotate(-9deg);
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.sound-preview img {
  width: 46px;
  padding: 9px;
  image-rendering: pixelated;
  border-radius: 12px;
  background: linear-gradient(#384b75, #202c49);
  box-shadow: inset 0 1px 2px #ffffff38, 0 4px #0e162a;
}
.sound-preview .playing { background: #326aff; box-shadow: inset 0 1px 2px #ffffff70, 0 3px #183da3, 0 0 18px #326aff80 }
@media (prefers-reduced-motion: no-preference) {
  .news[data-state=open] { animation: arrive .22s ease-out }
  .how svg { transition: transform .2s }
  .keys kbd { transition: transform .16s }
  .chrome:hover .keys kbd:last-child { transform: translateY(3px) }
}
@keyframes arrive { from { opacity: 0; transform: translateY(10px) scale(.98) } }
@media (max-width: 640px) {
  .news { border-radius: 22px; max-height: 94dvh }
  header { padding: 16px 17px 14px 20px }
  .title { font-size: 20px }
  .updates { padding: 0 10px 10px }
  .update { padding: 18px 16px; border-radius: 16px }
  .update + .update { margin-top: 9px }
  h3 { font-size: 17px; gap: 8px }
  .attachments, .favorites { display: block }
  .keys, .file-preview, .favorite-preview { display: none }
  .update > p { max-width: none }
  .actions { gap: 6px 14px; margin-top: 13px }
  .app { padding-right: 34% }
  .app-link { margin-top: 13px }
  .sound-preview { top: 16px; right: 16px; display: flex; gap: 5px; transform: none }
  .sound-preview img { width: 24px; padding: 0; background: none; box-shadow: none; border-radius: 0 }
  .sound-preview .playing { background: none; box-shadow: none }
}
@media (max-width: 364px) {
  .sound-preview img:not(.playing) { display: none }
}
@media (max-width: 460px) {
  .app {
    padding-right: 16px;
    background:
      linear-gradient(transparent 58px, #080b26 118px),
      linear-gradient(to right, #080b26 15%, transparent 85%),
      url('@/assets/surf-night.webp') right top / auto 112px no-repeat, #080b26;
  }
  .app h3 { padding-right: 112px; min-height: 82px; align-content: center }
  .app-demo { width: 98px; top: 5px; right: 17px; translate: none }
  .app-link { width: 100% }
}
</style>
