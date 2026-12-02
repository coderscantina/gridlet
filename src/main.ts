import { VueQueryPlugin } from '@tanstack/vue-query'
import { createApp } from 'vue'
import { dayKey } from '@/lib/dates'
import App from './App.vue'
import { useInstall } from './core/install'
import { useOutbox } from './core/outbox'
import { usePlayer } from './core/player'
import { queryClient } from './core/queries'
import { pruneSessions } from './core/session'
import { useSync } from './core/sync'
import { i18n } from './i18n'
import { router, startNewDays } from './router'
import './styles.css'

pruneSessions(dayKey())
useInstall()
startNewDays()
useOutbox()
useSync()
void usePlayer().refresh()
createApp(App).use(router).use(i18n).use(VueQueryPlugin, { queryClient }).mount('#app')

if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')
