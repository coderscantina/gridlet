import { createApp } from 'vue'
import { dayKey } from '@/lib/dates'
import App from './App.vue'
import { useInstall } from './core/install'
import { pruneSessions } from './core/session'
import { i18n } from './i18n'
import { router } from './router'
import './styles.css'

pruneSessions(dayKey())
useInstall()
createApp(App).use(router).use(i18n).mount('#app')

if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')
