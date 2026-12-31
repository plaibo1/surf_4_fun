<script setup lang="ts">
defineProps<{ name: string; speaking: boolean }>()
</script>

<template>
  <span class="initial" :class="{ speaking }" aria-hidden="true">{{ name.charAt(0).toUpperCase() }}</span>
</template>

<style scoped>
.initial {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  aspect-ratio: 1;
  border-radius: var(--avatar-radius, 14px);
  font-size: 16px;
  line-height: 1;
}
.speaking { outline: 2px solid #58dfb5; outline-offset: 2px }
@container (width < 516px) {
  .initial { width: 36px; font-size: 15px }
}
</style>
