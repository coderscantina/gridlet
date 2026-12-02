import { createI18n } from 'vue-i18n'
import de from './de'
import en from './en'

export type MessageSchema = typeof en

export const locales = ['en', 'de'] as const

export const i18n = createI18n<[MessageSchema], (typeof locales)[number]>({
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
  messages: { en, de },
})
