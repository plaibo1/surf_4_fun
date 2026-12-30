<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { ArrowDown, ArrowUpRight, AudioLines, ChevronDown, Download, Laptop, Monitor, Plus, RefreshCw } from 'lucide-vue-next'
import { PopoverRoot, PopoverTrigger, PopoverContent } from 'reka-ui'
import '@fontsource-variable/manrope'
import '@fontsource-variable/unbounded'
import JamalikDemo from '@/components/download/JamalikDemo.vue'
import { useDesktopDownload } from '@/composables/useDesktopDownload'
import { releasesUrl } from '../../desktop/src/releases'

const { platform, version, status, installers, recommended, reload, checkUpdates } = useDesktopDownload()
const desktop = computed(() => platform.value === 'electron')
const browserOnly = computed(() => platform.value === 'mobile' || platform.value === 'unsupported')
const macInstallers = computed(() => installers.value.filter(item => item.id.startsWith('mac-')))
const choosingChip = ref(false)

const questions = [
  {
    title: 'Как установить Surf 4 Fun на Mac?',
    text: 'Открой меню Apple → «Об этом Mac». Для чипов Apple M выбирай Apple Silicon, для процессоров Intel — Intel. Открой файл DMG и перетащи Surf 4 Fun в «Программы». Сборка без нотарификации Apple, поэтому macOS может заблокировать первый запуск.',
  },
  {
    title: 'Как установить приложение на Windows?',
    text: 'Скачай EXE для Windows x64 и запусти установщик. У этой сборки нет цифровой подписи издателя, поэтому Windows может показать предупреждение. Устанавливай приложение только из доверенного источника.',
  },
  {
    title: 'Как переключать микрофон из игры?',
    text: 'Войди в комнату и нажми Ctrl + Shift + 1 на Windows или ⌘ + Shift + 1 на Mac. В разделе «Настройки» → «Микрофон» можно назначить другую комбинацию и сразу проверить её в игре. Если сочетание уже занято, выбери другое.',
  },
  {
    title: 'Где настраивается оверлей?',
    text: 'Открой «Настройки» → «Оверлей». Выбери значок, размер, прозрачность и место на экране. Можно показывать его только при выключенном микрофоне или вовсе скрыть. Для игр лучше подходит безрамочный режим. В эксклюзивном полноэкранном режиме индикатор может быть не виден.',
  },
  {
    title: 'Разговор продолжится, если закрыть окно?',
    text: 'Да, по умолчанию приложение останется в трее Windows или в строке меню macOS. Нажми на его значок, чтобы вернуть окно или выйти совсем. Поведение кнопки закрытия можно изменить в настройках.',
  },
  {
    title: 'Как приходят обновления?',
    text: 'При запуске приложение проверяет версию на GitHub Releases. Если доступно обновление, можно скачать установщик сразу или отложить до конца разговора. Ручная проверка есть в настройках.',
  },
]

const previousTitle = document.title
onMounted(() => { document.title = 'Скачать Surf 4 Fun для Windows и macOS' })
onBeforeUnmount(() => { document.title = previousTitle })
</script>

<template>
  <div class="download-page" lang="ru">
    <div class="ocean">
      <header class="wrap flex items-center justify-between gap-4">
        <RouterLink class="brand" to="/" aria-label="Surf 4 Fun — на главную">
          <AudioLines :stroke-width="3" aria-hidden="true" /> Surf 4 Fun
        </RouterLink>
        <nav class="hidden items-center gap-9 md:flex" aria-label="На странице">
          <a v-if="!desktop" href="#platforms">Скачать</a>
          <a href="#help">Установка и вопросы</a>
        </nav>
        <RouterLink class="web-link" to="/">
          {{ desktop ? 'К комнатам' : 'В браузере' }} <ArrowUpRight :size="18" aria-hidden="true" />
        </RouterLink>
      </header>

      <section class="hero wrap" aria-labelledby="headline">
        <div class="intro">
          <p class="eyebrow">Surf 4 Fun <span>/</span> Desktop</p>
          <h1 id="headline">На одной<br><em>волне.</em></h1>
          <p class="lead">
            Голосовые комнаты для тебя и друзей. Выключай микрофон горячей клавишей и проверяй его статус прямо в игре.
          </p>
          <div class="actions">
            <button v-if="desktop" class="primary" type="button" @click="checkUpdates">
              <RefreshCw /> Проверить обновления
            </button>
            <RouterLink v-else-if="browserOnly || status === 'empty'" class="primary" to="/">
              Открыть в браузере <ArrowUpRight />
            </RouterLink>
            <button v-else-if="status === 'loading'" class="primary" disabled>Проверяем версию…</button>
            <button v-else-if="status === 'error'" class="primary" type="button" @click="reload">
              <RefreshCw /> Повторить загрузку
            </button>
            <a v-else-if="recommended" class="primary" :href="recommended.href">
              <Download /> Скачать для {{ platform === 'win-x64' ? 'Windows' : 'macOS' }}
            </a>
            <PopoverRoot v-else-if="platform === 'mac'" v-model:open="choosingChip">
              <PopoverTrigger class="primary">
                <Download /> Скачать для macOS <ChevronDown :size="18" />
              </PopoverTrigger>
              <PopoverContent class="chip-menu" align="start" :side-offset="10" :collision-padding="12" aria-label="Чип Mac">
                <strong>Какой у тебя Mac?</strong>
                <p>Меню Apple → «Об этом Mac»</p>
                <a v-for="item in macInstallers" :key="item.id" :href="item.href"
                  @click="choosingChip = false">
                  {{ item.label }} <Download :size="18" />
                </a>
              </PopoverContent>
            </PopoverRoot>
            <a v-if="!desktop" href="#platforms" class="secondary">Все платформы <ArrowDown :size="17" /></a>
          </div>
          <p v-if="!desktop" class="version" role="status">
            <template v-if="status === 'empty'">Готовим первый выпуск для Windows и macOS</template>
            <template v-else-if="browserOnly">Версии для компьютера доступны на GitHub</template>
            <template v-else-if="version">Версия {{ version }} · {{ recommended?.label ?? 'Apple Silicon и Intel' }}</template>
            <template v-else-if="status === 'error'">Не удалось узнать последнюю версию</template>
          </p>
        </div>
        <JamalikDemo class="mascot" />
      </section>
    </div>

    <main class="wrap">
      <section v-if="!desktop" id="platforms" class="split">
        <div>
          <p class="eyebrow">Загрузки <span v-if="version">/</span> {{ version }}</p>
          <h2>Скачать <br>Surf 4 Fun</h2>
          <p class="tip">На Mac загляни в меню Apple → «Об этом Mac», чтобы узнать тип процессора.</p>
        </div>
        <div v-if="status === 'ready'" class="installers">
          <a v-for="item in installers" :key="item.id" :href="item.href">
            <Monitor v-if="item.id === 'win-x64'" aria-hidden="true" />
            <Laptop v-else aria-hidden="true" />
            <strong>{{ item.label }}</strong>
            <small>{{ item.id === 'win-x64' ? '.exe' : '.dmg' }}</small>
            <Download class="download-icon" :size="22" aria-hidden="true" />
          </a>
        </div>
        <div v-else role="status">
          <p v-if="status === 'loading'">Получаем список сборок…</p>
          <template v-else-if="status === 'empty'">
            <p>Здесь появятся установщики для Windows x64, Mac с Apple Silicon и Mac с Intel. Пока можно войти в комнату через браузер.</p>
            <RouterLink class="secondary" to="/">Войти в комнату <ArrowUpRight :size="18" /></RouterLink>
          </template>
          <template v-else>
            <p>Не удалось загрузить список сборок. Проверь доступные версии на GitHub.</p>
            <div class="flex flex-wrap gap-x-6">
              <a class="secondary" :href="releasesUrl">GitHub Releases <ArrowUpRight :size="18" /></a>
              <button class="secondary" type="button" @click="reload"><RefreshCw :size="16" /> Попробовать снова</button>
            </div>
          </template>
        </div>
      </section>

      <section id="help" class="split">
        <div>
          <p class="eyebrow">Помощь</p>
          <h2>Установка <br>и вопросы</h2>
        </div>
        <div>
          <details v-for="question in questions" :key="question.title" name="help">
            <summary>{{ question.title }}<Plus :size="22" aria-hidden="true" /></summary>
            <p>{{ question.text }}</p>
          </details>
        </div>
      </section>
    </main>
    <footer class="wrap flex flex-wrap items-center justify-between gap-5">
      <RouterLink to="/" class="brand"><AudioLines :stroke-width="3" aria-hidden="true" /> Surf 4 Fun</RouterLink>
      <RouterLink class="secondary" to="/">Войти в комнату <ArrowUpRight :size="18" /></RouterLink>
    </footer>
  </div>
</template>

<style scoped>
.download-page {
  --sun: #ffcf46;
  --display: 'Unbounded Variable', system-ui, sans-serif;
  color: #fff;
  background: #080b26;
  font: 550 16px/1.6 'Manrope Variable', system-ui, sans-serif;
}
.wrap { width: min(86%, 1216px); margin-inline: auto }
.ocean {
  background: linear-gradient(transparent 90%, #080b26), url('@/assets/surf-night.webp') center bottom / 100% 100% no-repeat, #06074b;
}
header { height: 96px; font-size: 15px; font-weight: 750 }
.brand {
  display: inline-flex;
  gap: .45em;
  align-items: center;
  font: 800 21px/1 var(--display);
  letter-spacing: -.035em;
  white-space: nowrap;
}
.brand svg { width: 1.65em; height: 1.65em; color: var(--sun); transform: skewX(-10deg) }
.web-link, .primary, .secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 46px;
  font-weight: 800;
  white-space: nowrap;
}
.web-link {
  border-radius: 100px;
  padding: 0 21px;
  border: 1px solid #ffffff59;
  background: #fff1;
}
.hero {
  display: grid;
  grid-template-columns: 52% 48%;
  align-items: center;
  min-height: clamp(590px, 47vw, 780px);
  padding-block: 35px clamp(115px, 10vw, 168px);
}
.intro { z-index: 1 }
.eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
  text-transform: uppercase;
  letter-spacing: .15em;
  font-weight: 800;
  color: #bcc7ff;
}
.eyebrow span { color: var(--sun) }
h1, h2 {
  font-family: var(--display);
  letter-spacing: -.035em;
  text-wrap: balance;
}
h1 {
  margin: 22px 0;
  font-size: clamp(52px, 6.7vw, 96px);
  font-weight: 820;
  line-height: 1.02;
}
h1 em { display: inline-block; font-style: normal; color: var(--sun); transform: skewX(-8deg) }
.lead {
  max-width: 465px;
  color: #e3e7ff;
  font-size: clamp(17px, 1.45vw, 21px);
  line-height: 1.55;
}
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 25px; margin-top: 32px }
.primary {
  min-height: 60px;
  padding: 0 27px;
  border-radius: 100px;
  background: var(--sun);
  color: #10112e;
  font-size: 17px;
  box-shadow: 0 4px 0 #e4961b;
}
.primary svg { flex: none }
.secondary { font-size: 15px }
.version { margin-top: 16px; color: #bcc7ff; font-size: 14px; min-height: 1.6em }
.chip-menu {
  z-index: 2;
  min-width: 265px;
  padding: 20px;
  border-radius: 20px;
  background: #171b44;
  border: 1px solid #fff3;
  box-shadow: 0 12px 35px #02042585;
}
.chip-menu p { font-size: 14px; color: #c4caff; margin-bottom: 12px }
.chip-menu a, .installers a, summary { display: flex; align-items: center; gap: 14px }
.chip-menu a { min-height: 47px; font-weight: 750; justify-content: space-between; border-top: 1px solid #fff2 }
.mascot { width: 98%; max-width: 555px; justify-self: end; transform: translateY(3%) }
.split {
  display: grid;
  grid-template-columns: 45% 55%;
  padding-block: clamp(62px, 7vw, 108px);
  border-bottom: 1px solid #ffffff24;
}
h2 { margin-top: 16px; font-weight: 780; font-size: clamp(34px, 3.6vw, 54px); line-height: 1.12 }
.tip, details p { color: #c2c8e3; font-weight: 500 }
.tip { max-width: 335px; margin-top: 20px }
.installers a {
  min-height: 80px;
  font-size: clamp(17px, 1.5vw, 22px);
  letter-spacing: -.02em;
}
.installers a + a, details + details { border-top: 1px solid #ffffff24 }
.installers small { color: #a4aed1; font-size: 14px; margin-left: auto }
.download-icon { color: var(--sun) }
summary { justify-content: space-between; padding: 22px 0; font-size: 18px; font-weight: 750; line-height: 1.4 }
summary::-webkit-details-marker { display: none }
summary svg { flex-shrink: 0; color: var(--sun) }
details[open] svg { transform: rotate(45deg) }
details p { padding-bottom: 24px }
footer { min-height: 150px }
a, button, summary { cursor: pointer; touch-action: manipulation }
:where(a, button, summary):focus-visible { outline: 3px solid #84eaff; outline-offset: 5px }
@media (hover: hover) {
  nav a:hover, .secondary:hover, summary:hover, .installers a:hover, .chip-menu a:hover { color: var(--sun) }
  .web-link:hover { background: white; color: #111332 }
  .primary:hover { background: #ffdf71 }
}
@media (prefers-reduced-motion: no-preference) {
  a, button, summary { transition: color .16s, background-color .16s, transform .16s }
  .primary:active { transform: translateY(3px); box-shadow: 0 1px 0 #e4961b }
}
@media (max-width: 1060px) {
  .wrap { width: 90% }
  .actions { column-gap: 17px }
  .primary { padding: 0 20px; font-size: 16px; min-height: 55px }
  .tip { width: 85% }
}
@media (max-width: 850px) {
  .hero { grid-template-columns: 54% 46% }
  .hero .actions { flex-direction: column; align-items: start }
  .version { margin-top: 2px }
  .intro .lead { max-width: 365px }
  .secondary { min-height: 40px }
  .installers a { gap: 9px }
}
@media (max-width: 740px) {
  .wrap { width: 89% }
  .ocean {
    background-size: 100% 100%, auto 78%;
    background-position: center bottom, 83% bottom;
    background-image: linear-gradient(#060647 22%, transparent 54%, transparent 93%, #080b26), url('@/assets/surf-night.webp');
  }
  header { height: 78px; font-size: 13px }
  .brand { font-size: clamp(15px, 4vw, 19px); gap: 6px }
  .web-link { min-height: 40px; padding: 0 13px; gap: 5px }
  .hero { display: flex; flex-direction: column; padding: 38px 0 65px; text-align: center }
  .eyebrow { font-size: 11px }
  .intro .eyebrow { justify-content: center }
  h1 { font-size: clamp(44px, 12.5vw, 72px); margin-block: 17px }
  .intro .lead { font-size: 16px; margin-inline: auto; text-wrap: pretty }
  .hero .actions { margin-top: 23px; align-items: center }
  .version { font-size: 12px }
  .mascot { width: min(92%, 380px) }
  .split { display: block; padding-block: 52px }
  .split > div:first-child { margin-bottom: 22px }
  h2 { font-size: clamp(27px, 6.6vw, 37px); margin-top: 10px }
  h2 br { display: none }
  .tip { font-size: 15px; width: auto; margin-top: 14px }
  summary { font-size: 16px; padding-block: 17px }
  .installers a { min-height: 70px; font-size: 16px }
  .installers a > svg:first-child { display: none }
  footer { padding-block: 36px; min-height: 0 }
}
</style>
