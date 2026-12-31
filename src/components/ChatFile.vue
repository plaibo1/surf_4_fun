<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue'
import { Download, FileText, ImageOff, LoaderCircle, RefreshCw, X } from 'lucide-vue-next'
import type { ChatAttachment, GetAttachment } from '@/composables/useChat'
import { fileSize } from '@/lib/chatFiles'

const props = defineProps<{ file: ChatAttachment; getAttachment: GetAttachment }>()
const thumbnail = useTemplateRef('thumbnail')
const viewer = useTemplateRef('viewer')
const url = shallowRef('')
const loading = shallowRef(false)
const failed = shallowRef(false)
const expired = shallowRef(false)
const brokenImage = shallowRef(false)
const imageReady = shallowRef(false)
let observer: IntersectionObserver | undefined
let disposed = false

async function load() {
  if (loading.value || expired.value) return
  loading.value = true
  failed.value = false
  const result = await props.getAttachment(props.file.id)
  if (disposed) return
  loading.value = false
  if (!result.ok) {
    expired.value = result.error === 'unavailable'
    failed.value = !expired.value
    return
  }
  const type = props.file.type.startsWith('image/') ? props.file.type : 'application/octet-stream'
  url.value = URL.createObjectURL(new Blob([result.data], { type }))
}

async function download() {
  if (!url.value) await load()
  if (disposed || !url.value) return
  const link = document.createElement('a')
  link.download = props.file.name
  link.href = url.value
  link.click()
}

onMounted(() => {
  // Joining a room should not pull the entire image history over the signaling socket.
  if (!thumbnail.value) return
  observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return
    observer?.disconnect()
    void load()
  })
  observer.observe(thumbnail.value)
})

onBeforeUnmount(() => {
  disposed = true
  observer?.disconnect()
  if (url.value) URL.revokeObjectURL(url.value)
})
</script>

<template>
  <div class="attachment">
    <span v-if="expired" class="inline-flex items-center gap-2 text-xs"><ImageOff :size="16" /> Файл удалён</span>
    <template v-else-if="file.type.startsWith('image/') && !brokenImage">
      <button ref="thumbnail" type="button" class="thumbnail" :class="{ pending: !imageReady }" :disabled="!url && !failed"
        :aria-label="failed ? 'Загрузить снова' : 'Открыть ' + file.name" aria-haspopup="dialog"
        @click="failed ? load() : viewer?.showModal()">
        <img v-if="url" :src="url" :alt="file.name" decoding="async" @load="imageReady = true" @error="brokenImage = true" />
        <span v-else-if="failed" class="flex items-center gap-2 text-xs"><RefreshCw :size="15" /> Загрузить снова</span>
        <LoaderCircle v-else :size="20" class="animate-spin" />
      </button>
      <dialog ref="viewer" :aria-label="file.name" @click.self="viewer?.close()">
        <div class="flex items-center gap-2 px-3 py-2">
          <span class="min-w-0 flex-1 truncate text-sm font-bold">{{ file.name }}</span>
          <span class="text-xs text-(--room-muted)">{{ fileSize(file.size) }}</span>
          <button type="button" class="action" aria-label="Скачать изображение" title="Скачать" @click="download">
            <Download :size="18" />
          </button>
          <button type="button" class="action" aria-label="Закрыть" autofocus @click="viewer?.close()">
            <X :size="19" />
          </button>
        </div>
        <img v-if="url" :src="url" :alt="file.name" loading="lazy" class="max-h-[78dvh] w-full bg-black/30 object-contain" />
      </dialog>
    </template>
    <button v-else type="button" class="document" :title="file.name" :aria-label="'Скачать ' + file.name"
      :disabled="loading" @click="download">
      <FileText class="shrink-0" :size="22" aria-hidden="true" />
      <span class="min-w-0 flex-1 text-left">
        <span class="block truncate text-[13px] font-bold">{{ file.name }}</span>
        <span class="block text-xs opacity-80">{{ failed ? 'Нажми, чтобы повторить' : fileSize(file.size) }}</span>
      </span>
      <LoaderCircle v-if="loading" class="shrink-0 animate-spin" :size="17" />
      <Download v-else class="shrink-0" :size="17" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.attachment { max-width: 100%; white-space: normal }
.thumbnail, .document {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: min(260px, 72cqw);
  max-width: 100%;
  border-radius: 11px;
  background: #070b1645;
  overflow: hidden;
  color: white;
}
.thumbnail.pending { height: 192px }
.thumbnail img { width: 100%; max-height: 192px; object-fit: contain }
.thumbnail:enabled { cursor: zoom-in }
.document { padding: 10px }
.document:hover { background: #070b1666 }
dialog {
  margin: auto;
  border-radius: 18px;
  background: var(--room-panel);
  border: 1px solid var(--room-border);
  color: white;
  width: fit-content;
  min-width: min(340px, 90vw);
  max-width: 92vw;
  max-height: 94dvh;
  overflow: auto;
}
dialog::backdrop { background: #02040bc9; backdrop-filter: blur(6px) }
.action { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px }
.action:hover { background: var(--room-control) }
</style>
