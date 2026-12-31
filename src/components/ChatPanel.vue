<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import Input from '@/components/ui/input/Input.vue'
import Button from '@/components/ui/button/Button.vue'
import { MessageSquare, Check, Copy, Swords, Send } from 'lucide-vue-next'
import { parseMessage } from '@/lib/utils'
import type { ChatMessage } from '@/composables/useVoiceRoom'

const props = defineProps<{
  messages: ChatMessage[]
  myId: string | null
  connected: boolean
}>()

const emit = defineEmits<{
  (e: 'sendMessage', text: string): void
}>()

const newMessage = ref('')
const messagesContainer = ref<HTMLElement | null>(null)
const copiedLink = ref<string | null>(null)

watch(
  () => props.messages.length,
  async () => {
    await nextTick()
    scrollToBottom()
  }
)

function scrollToBottom() {
  if (messagesContainer.value) {
    messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
  }
}

async function onSendMessage() {
  if (!props.connected || !newMessage.value.trim()) return
  emit('sendMessage', newMessage.value)
  newMessage.value = ''
  await nextTick()
  scrollToBottom()
}

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    copiedLink.value = text
    setTimeout(() => {
      if (copiedLink.value === text) {
        copiedLink.value = null
      }
    }, 2000)
  } catch (err) {
    console.error('Failed to copy', err)
  }
}

function handleLinkClick(part: ReturnType<typeof parseMessage>[number]) {
  if (part.isCS && part.ip) {
    window.location.href = `steam://connect/${part.ip}`
  } else {
    copyToClipboard(part.text)
  }
}
</script>

<template>
  <section class="chat" aria-labelledby="chat-title">
    <h2 id="chat-title" class="panel-heading">
      <MessageSquare aria-hidden="true" /> Чат
      <span v-if="messages.length" class="text-sm font-semibold text-slate-400">{{ messages.length }}</span>
    </h2>
    <div class="feed">
      <div ref="messagesContainer" role="log" aria-labelledby="chat-title"
        class="absolute inset-0 space-y-4 overflow-y-auto overscroll-contain px-[var(--pad)]"
        :class="{ 'py-3': messages.length }">
        <div v-if="!messages.length" class="flex h-full flex-col items-center justify-center gap-3 text-center">
          <svg width="84" height="56" viewBox="0 0 42 28" aria-hidden="true" shape-rendering="crispEdges">
            <path fill="#33436c" d="M17 11h16v1h2v2h1v8h-1v1h-2v4h-2v-1h-2v-2H17z" />
            <path fill="#739eff" d="M9 3h16v1h2v2h1v11h-1v2h-2v1H15v2h-2v1h-2v2H9v-5H8v-1H6v-2H5V6h1V4h3z" />
            <path fill="#305cec" d="M9 4h16v1h2v12h-2v2H14v2h-2v1h-2v-3H8v-2H6V6h3z" />
            <path fill="#dae6ff" d="M10 10h3v3h-3zm5 0h3v3h-3zm5 0h3v3h-3z" />
            <path fill="#ffd387" d="M34 1h1v2h2v1h-2v2h-1V4h-2V3h2zM1 22h2v2H1z" />
            <path fill="#86acff" d="M1 8h1v1H1zM40 17h1v1h-1zM22 26h1v1h-1z" />
          </svg>
          <p class="text-sm font-semibold text-(--room-muted)">Пока нет сообщений</p>
        </div>

        <div v-for="msg in messages" :key="msg.id" class="flex flex-col"
          :class="msg.senderId === myId ? 'items-end' : 'items-start'">
          <span v-if="msg.senderId !== myId" class="mb-1 ml-1 max-w-full truncate text-xs font-bold text-blue-300">
            {{ msg.senderName }}
          </span>
          <div class="max-w-[94%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]"
            :class="msg.senderId === myId ? 'rounded-br-sm bg-[#2357f2] text-white' : 'rounded-bl-sm bg-(--room-control)'">
            <template v-for="part in parseMessage(msg.text)" :key="part.id">
              <button v-if="part.isLink" type="button"
                class="inline-flex max-w-full items-center gap-1.5 rounded-md bg-black/20 px-1.5 py-0.5 align-middle hover:bg-black/35"
                :title="part.isCS ? 'Открыть в Steam' : 'Скопировать ссылку'" @click="handleLinkClick(part)">
                <Swords v-if="part.isCS" class="size-3 shrink-0 text-orange-300" />
                <Check v-else-if="copiedLink === part.text" class="size-3 shrink-0 text-green-300" />
                <Copy v-else class="size-3 shrink-0" />
                <span class="max-w-48 truncate font-semibold underline underline-offset-2">{{ part.text }}</span>
              </button>
              <span v-else>{{ part.text }}</span>
            </template>
            <time class="float-right mt-1 ml-3 text-[10px] tabular-nums opacity-75">
              {{ new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }}
            </time>
          </div>
        </div>
      </div>
    </div>

    <form class="flex items-center gap-1 rounded-2xl border border-(--room-border) bg-(--room-inset) p-1.5 focus-within:border-[#608cff]"
      @submit.prevent="onSendMessage">
      <Input id="chatMessageInput" name="message" autocomplete="off" aria-label="Сообщение" v-model="newMessage"
        placeholder="Написать сообщение" class="min-w-0 flex-1 border-none shadow-none placeholder:text-[#9198a9] focus-visible:ring-0" />
      <Button aria-label="Отправить сообщение" type="submit" size="icon"
        class="size-9 shrink-0 rounded-[11px] bg-primary hover:bg-blue-500 disabled:bg-(--room-control) disabled:text-(--room-muted)"
        :disabled="!connected || !newMessage.trim()">
        <Send class="mr-0.5 size-4" />
      </Button>
    </form>
  </section>
</template>

<style scoped>
.chat { display: flex; flex-direction: column; padding: var(--pad) }
.feed { flex: 1; position: relative; min-height: 92px; margin: 8px calc(-1 * var(--pad)) }
</style>
