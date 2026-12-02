<template>
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle v-for="i in 9" :key="i" :cx="4 + ((i - 1) % 3) * 8" :cy="4 + Math.floor((i - 1) / 3) * 8" r="2" fill="var(--color-muted)" opacity="0.45" />
    <path d="M4 4h16v8h-8v8" fill="none" stroke="var(--color-flame)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
    <circle cx="12" cy="20" r="3.2" fill="var(--color-flame)" />
  </svg>
</template>
