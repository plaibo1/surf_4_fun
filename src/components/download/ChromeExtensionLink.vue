<script setup lang="ts">
import { toast } from 'vue-sonner'
import { useDesktop } from '@/composables/useDesktop'
import { chromeExtensionUrl } from './products'

withDefaults(defineProps<{ label?: string }>(), { label: 'Расширение для Chrome' })
const desktop = useDesktop()
const openInBrowser = desktop?.api.openChromeExtension

async function openFromDesktop() {
  if (openInBrowser) {
    try {
      await openInBrowser()
    } catch {
      toast.error('Не удалось открыть браузер', {
        action: { label: 'Скопировать ссылку', onClick: copyLink },
      })
    }
    return
  }
  await copyLink()
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(chromeExtensionUrl)
    toast.success('Ссылка скопирована. Открой её в Chrome на компьютере.')
  } catch {
    toast.error('Не удалось скопировать ссылку')
  }
}
</script>

<template>
  <a v-if="!desktop" :href="chromeExtensionUrl" target="_blank" rel="noopener noreferrer"
    :aria-label="label + ' (откроется в новой вкладке)'"
    title="Расширение для Chrome — переключай микрофон горячей клавишей">
    <slot :copyOnly="false" />
  </a>
  <button v-else type="button" @click="openFromDesktop"
    :aria-label="openInBrowser ? label + ' (откроется в браузере)' : 'Скопировать ссылку на расширение для Chrome'"
    :title="openInBrowser ? 'Открыть расширение для Chrome в браузере' : 'Скопировать ссылку на расширение для Chrome'">
    <slot :copyOnly="!openInBrowser" />
  </button>
</template>
