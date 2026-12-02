import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'

/** Serves `/api` from `api/dev.ts` while developing. */
const devApi: Plugin = {
  name: 'gridlet-dev-api',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith('/api/')) return next()
      try {
        const { serveDev } = (await server.ssrLoadModule('/api/dev.ts')) as typeof import('./api/dev')
        await serveDev(req, res)
      } catch (error) {
        next(error)
      }
    })
  },
}

export default defineConfig({
  plugins: [vue(), tailwindcss(), devApi],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
