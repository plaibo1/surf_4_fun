<script setup lang="ts">
import { shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import HomeEntry from '@/components/home/HomeEntry.vue'
import VoiceRoom from '@/components/VoiceRoom.vue'
import { savedUserName } from '@/lib/userName'
import { roomLocation } from '@/router/rooms'

const props = defineProps<{ roomId: string }>()
const route = useRoute()
const router = useRouter()
const userName = shallowRef(savedUserName())

// A first-time visitor can change the suggested room before entering a name.
async function enter(id: string, name: string) {
  if (id !== props.roomId) {
    const failure = await router.replace({ ...roomLocation(id), query: route.query, hash: route.hash })
    if (failure) return
  }
  userName.value = name
}

function leave() {
  router.replace({ name: 'home', query: route.query, hash: route.hash })
}
</script>

<template>
  <div :key="roomId" class="min-h-[100dvh] w-full bg-background text-foreground selection:bg-primary selection:text-primary-foreground overflow-hidden">
    <VoiceRoom v-if="userName" :room-id="roomId" :user-name="userName" @leave="leave" />
    <HomeEntry v-else :invite="roomId" @joined="enter" />
  </div>
</template>
