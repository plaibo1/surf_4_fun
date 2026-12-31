<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { ArrowUpRight, AudioLines, ChevronRight, ShieldCheck, Users, X } from 'lucide-vue-next'
import roomLimits from '../../server/roomLimits.json'
import chatLimits from '../../server/chatLimits.json'

const about = useTemplateRef('about')
</script>

<template>
  <footer>
    <div class="facts">
      <span><Users :size="17" aria-hidden="true" /> До {{ roomLimits.maxParticipants }} человек</span>
      <span><AudioLines :size="17" aria-hidden="true" /> P2P-соединение</span>
    </div>
    <button class="privacy" type="button" aria-haspopup="dialog" @click="about?.showModal()">
      <ShieldCheck :size="17" aria-hidden="true" />
      <span>Мы не записываем звонки и не храним их историю.</span>
      <ChevronRight class="arrow" :size="14" aria-hidden="true" />
    </button>
    <button type="button" aria-haspopup="dialog" @click="about?.showModal()">
      О сервисе <ArrowUpRight :size="15" aria-hidden="true" />
    </button>
  </footer>

  <dialog ref="about" aria-labelledby="aboutTitle" @click.self="about?.close()">
    <div class="space-y-4 p-6">
      <div class="flex items-center justify-between gap-3 text-white">
        <h2 id="aboutTitle" class="text-2xl font-extrabold tracking-tight">О сервисе</h2>
        <button type="button" class="size-9 rounded-xl hover:bg-white/10" aria-label="Закрыть" @click="about?.close()">
          <X :size="19" aria-hidden="true" />
        </button>
      </div>
      <p>
        Проект создан исключительно в образовательных целях. Регистрация не нужна.
        Аудио и видео передаются по технологии P2P. Мы не записываем разговоры и не храним историю звонков.
      </p>
      <p>
        Имя и избранное сохраняются на твоём устройстве. Для подключения серверу нужны имя и название комнаты.
      </p>
      <p>
        Последние {{ chatLimits.maxMessages }} сообщений и вложения хранятся в памяти сервера и доступны всем,
        кто входит в комнату. Когда все выходят, чат очищается. Если серверу не хватает места,
        он удаляет самые старые файлы раньше.
      </p>
      <p>
        Если сохранить комнату в избранном и войти в неё, на главной будут видны имена участников.
        Для обновления списка браузер отправляет серверу название комнаты и ключ доступа.
        Те, кто уже заходил в комнату, могут видеть твоё имя, пока ты в ней.
        Ключ действует до 30 дней после входа. Убери звезду, чтобы удалить его с устройства.
      </p>
      <p>Используя данный сервис, вы полностью берёте на себя ответственность за любые совершаемые действия.</p>
      <a class="inline-block text-blue-300 underline underline-offset-2 hover:text-white" href="/extension-privacy.html">
        Конфиденциальность расширения для Chrome
      </a>
    </div>
  </dialog>
</template>

<style scoped>
footer, .facts, .facts span, button { display: flex; align-items: center }
footer {
  position: relative;
  justify-content: space-between;
  padding: 24px var(--gutter);
  min-height: 82px;
  gap: 14px;
  color: #acbbd4;
  font-size: 13px;
  font-weight: 650;
  text-shadow: 0 1px 5px #090b12;
}
.facts { gap: 33px; white-space: nowrap }
.facts span { gap: 9px }
button { justify-content: center; gap: 8px; text-shadow: inherit }
button:hover { color: white }
.privacy { font-weight: 550; text-align: left; letter-spacing: -.01em; gap: 7px }
dialog {
  margin: auto;
  width: min(92vw, 490px);
  max-height: 90dvh;
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: 24px;
  background: #111827;
  border: 1px solid #37435e;
  color: #c6d1eb;
  font-size: 14px;
  line-height: 1.62;
}
dialog::backdrop { background: #030719aa; backdrop-filter: blur(8px) }
@container (max-width: 1140px) {
  footer { font-size: 12px }
}
@container (max-width: 950px) {
  footer { flex-wrap: wrap; min-height: 84px; justify-content: center; gap: 12px 30px; padding-block: 12px }
  .facts { gap: 20px }
  .privacy { order: 3; width: 100% }
}
@container (max-width: 730px) {
  footer { gap: 10px 14px; padding-inline: 4cqw }
  .privacy { font-size: 11px }
  .arrow { display: none }
}
@container (max-width: 460px) {
  footer { min-height: 80px }
}
@container (max-width: 398px) {
  .facts { gap: 10px }
  .facts span { gap: 5px }
}
@container (max-width: 360px) {
  footer { font-size: 11px; gap: 8px }
  .facts span { gap: 3px }
  .facts { gap: 7px }
}
</style>
