import { createApp } from 'vue'
import { dayKey } from '@/lib/dates'
import App from './App.vue'
import { pruneSessions } from './core/session'
import { i18n } from './i18n'
import { router } from './router'
import './styles.css'

pruneSessions(dayKey())
createApp(App).use(router).use(i18n).mount('#app')
