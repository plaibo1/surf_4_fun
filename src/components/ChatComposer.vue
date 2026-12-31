<script setup lang="ts">
import { shallowRef, useTemplateRef, watch } from 'vue'
import { FileText, LoaderCircle, Paperclip, Send, X } from 'lucide-vue-next'
import Button from '@/components/ui/button/Button.vue'
import Input from '@/components/ui/input/Input.vue'
import type { SendMessage } from '@/composables/useChat'
import { acceptedFiles, extensions, fileExtension, fileSize, pastedFile } from '@/lib/chatFiles'
import limits from '../../server/chatLimits.json'

const props = defineProps<{ connected: boolean; sendMessage: SendMessage }>()

const input = useTemplateRef('input')
const picker = useTemplateRef('picker')
const draft = shallowRef('')
const file = shallowRef<File>()
const thumbnail = shallowRef('')
const sending = shallowRef(false)
const error = shallowRef('')

const errors = {
  'too-large': `Выбери файл до ${fileSize(limits.maxFileBytes)}.`,
  unsupported: 'Подойдут PNG, JPG, GIF, WebP или текст в UTF-8 (TXT, YAML, JSON, MD, CSV, LOG).',
  invalid: 'Не удалось прочитать файл. Проверь, что он не пуст.',
  'rate-limited': 'Слишком много файлов. Повтори через несколько секунд.',
  'not-connected': 'Нет связи с комнатой. Повтори после подключения.',
  unavailable: 'Не удалось подтвердить отправку. Проверь чат и попробуй снова.',
}

watch(file, (value, _, onCleanup) => {
  thumbnail.value = ''
  if (value && limits.imageExtensions.includes(fileExtension(value.name))) {
    const url = URL.createObjectURL(value)
    thumbnail.value = url
    onCleanup(() => URL.revokeObjectURL(url))
  }
})

function attach(value?: File) {
  if (sending.value) return
  if (value && !value.size) error.value = errors.invalid
  else if (value && value.size > limits.maxFileBytes) error.value = errors['too-large']
  else if (value && !extensions.includes(fileExtension(value.name))) error.value = errors.unsupported
  else {
    error.value = ''
    file.value = value
  }
  input.value?.input?.focus()
}

function chooseFile() {
  const element = picker.value
  if (!element?.files?.length) return
  attach(element.files[0])
  element.value = ''
}

function paste(event: ClipboardEvent) {
  const pasted = event.clipboardData && pastedFile(event.clipboardData)
  if (!pasted) return
  event.preventDefault()
  attach(pasted)
}

async function submit() {
  if (!props.connected || sending.value || (!draft.value.trim() && !file.value)) return
  sending.value = true
  error.value = ''
  const result = await props.sendMessage(draft.value, file.value)
  sending.value = false
  if (!result.ok) {
    error.value = errors[result.error]
    return
  }
  draft.value = ''
  file.value = undefined
  input.value?.input?.focus()
}

defineExpose({ attach })
</script>

<template>
  <form class="rounded-[17px] border border-(--room-border) bg-(--room-inset) p-1.5 focus-within:border-[#608cff]"
    @submit.prevent="submit" @paste="paste">
    <div v-if="file" class="mb-1.5 flex items-center gap-2.5 rounded-[11px] bg-(--room-control) p-2" role="status">
      <img v-if="thumbnail" :src="thumbnail" alt="" class="size-10 shrink-0 rounded-[7px] object-cover" />
      <FileText v-else class="mx-1.5 size-6 shrink-0 text-blue-300" aria-hidden="true" />
      <div class="min-w-0 flex-1 text-xs">
        <p class="truncate font-bold" :title="file.name">{{ file.name }}</p>
        <p class="text-(--room-muted)">{{ sending ? 'Отправляем…' : fileSize(file.size) }}</p>
      </div>
      <Button type="button" size="icon" variant="ghost" class="size-8 shrink-0 rounded-[9px]" aria-label="Убрать вложение"
        :disabled="sending" @click="attach()">
        <X />
      </Button>
    </div>
    <p v-if="error" class="px-2 pt-1 pb-2 text-xs text-[#ffa4b4]" role="alert">{{ error }}</p>
    <div class="flex items-center gap-1">
      <input ref="picker" hidden type="file" :accept="acceptedFiles" @change="chooseFile" />
      <Button type="button" size="icon" variant="ghost" aria-label="Прикрепить файл"
        :title="`Картинка или текстовый файл до ${fileSize(limits.maxFileBytes)}`"
        class="size-9 shrink-0 rounded-[11px] text-(--room-muted) hover:bg-(--room-control) hover:text-blue-300 [&_svg]:size-[19px]"
        :disabled="sending" @click="picker?.click()">
        <Paperclip />
      </Button>
      <Input ref="input" id="chatMessageInput" v-model="draft" name="message" autocomplete="off" aria-label="Сообщение"
        :maxlength="limits.maxTextLength" :readonly="sending" :placeholder="file ? 'Добавить подпись' : 'Написать сообщение'"
        class="min-w-0 flex-1 border-none px-1 shadow-none placeholder:text-[#9198a9] focus-visible:ring-0" />
      <Button :aria-label="sending ? 'Отправляем…' : 'Отправить сообщение'" type="submit" size="icon"
        class="size-9 shrink-0 rounded-[11px] bg-primary hover:bg-blue-500 disabled:bg-(--room-control) disabled:text-(--room-muted)"
        :disabled="!connected || sending || (!draft.trim() && !file)">
        <LoaderCircle v-if="sending" class="animate-spin" />
        <Send v-else class="mr-0.5" />
      </Button>
    </div>
  </form>
</template>
