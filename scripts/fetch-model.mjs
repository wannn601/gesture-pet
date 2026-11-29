// Downloads the MediaPipe gesture recognizer model (float16, ~8 MB).
import { createWriteStream } from 'node:fs'
import { mkdir, stat } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import https from 'node:https'

const URL_MODEL =
  'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dest = resolve(root, 'public/models/gesture_recognizer.task')

try {
  const s = await stat(dest)
  if (s.size > 1_000_000) {
    console.log(`[fetch-model] already present (${(s.size / 1024 / 1024).toFixed(1)} MB)`)
    process.exit(0)
  }
} catch {
  /* not downloaded yet */
}

await mkdir(dirname(dest), { recursive: true })

const get = (url, redirects = 0) =>
  https.get(url, (res) => {
    if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
      if (redirects > 5) throw new Error('too many redirects')
      return get(res.headers.location, redirects + 1)
    }
    if (res.statusCode !== 200) throw new Error(`HTTP ${res.statusCode}`)
    res.pipe(createWriteStream(dest)).on('finish', () => {
      console.log(`[fetch-model] saved to ${dest}`)
    })
  })

get(URL_MODEL).on('error', (err) => {
  console.error('[fetch-model] failed:', err.message)
  process.exit(1)
})
