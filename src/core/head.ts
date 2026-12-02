import { useTitle } from '@vueuse/core'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

/** Document title follows the current game. */
export function useHead() {
  const route = useRoute()
  const { t } = useI18n()
  useTitle(
    computed(() => {
      const id = route.params.gameId
      return typeof id === 'string' ? `${t(`games.${id}.name`)} · ${t('app.name')}` : t('app.name')
    }),
  )
}
