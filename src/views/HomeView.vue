<script setup lang="ts">
import { shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import VoiceRoom from '@/components/VoiceRoom.vue'
import HomeEntry from '@/components/home/HomeEntry.vue'

const route = useRoute()
const router = useRouter()
const room = shallowRef<{ id: string, userName: string }>()

async function onJoined(id: string, userName: string) {
  // VoiceRoom reads the invitation URL when it mounts.
  if (route.query.room !== id) {
    const failure = await router.replace({ query: { ...route.query, room: id }, hash: route.hash })
    if (failure) return
  }
  room.value = { id, userName }
}

async function onLeave() {
  const query = { ...route.query }
  delete query.room
  await router.replace({ query, hash: route.hash })
  room.value = undefined
}
</script>

<template>
  <div class="min-h-[100dvh] w-full bg-background text-foreground selection:bg-primary selection:text-primary-foreground overflow-hidden">
    <HomeEntry v-if="!room" @joined="onJoined" />
    <div v-else class="min-h-[100dvh] p-2 sm:p-6 flex flex-col">
      <VoiceRoom :room-id="room.id" :user-name="room.userName" @leave="onLeave" />
    </div>
  </div>
</template>
