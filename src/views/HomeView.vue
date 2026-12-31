<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import HomeEntry from '@/components/home/HomeEntry.vue'
import { roomLocation } from '@/router/rooms'

const route = useRoute()
const router = useRouter()

function onJoined(id: string) {
  router.push({ ...roomLocation(id), query: route.query, hash: route.hash })
}
</script>

<template>
  <div class="min-h-[100dvh] w-full bg-background text-foreground selection:bg-primary selection:text-primary-foreground overflow-hidden">
    <HomeEntry @joined="onJoined" />
  </div>
</template>
