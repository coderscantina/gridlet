import type { IncomingMessage, ServerResponse } from 'node:http'
import { createApp } from './app'
import { memoryStore } from './memoryStore'

const store = memoryStore()

/** Runs the API inside Vite's dev server, with a store that forgets everything on restart. */
export async function serveDev(req: IncomingMessage, res: ServerResponse) {
  const origin = `http://${req.headers.host}`
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  const response = await createApp({ store, origin })(
    new Request(new URL(req.url!, origin), {
      method: req.method,
      headers: req.headers as Record<string, string>,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    }),
  )
  res.statusCode = response.status
  response.headers.forEach((value, key) => res.setHeader(key, value))
  res.end(await response.text())
}
