<template>
  <span class="surf-logo">
    <img src="@/assets/surf-reply.svg" width="147" height="30" alt="Surf4Fun" />
    <small lang="en">by <strong>Jamal</strong></small>
  </span>
</template>

<style scoped>
.surf-logo {
  display: inline-grid;
  flex-shrink: 0;
  justify-items: end;
  gap: .06em;
}
img { width: 6.1em; height: auto }
small {
  font: 550 max(10px, .53em)/1.1 'Manrope Variable', sans-serif;
  color: #98a7c3;
  padding-right: .08em;
}
strong { color: #c1d0ed; font-weight: 750 }
</style>
