// Copies the MediaPipe wasm runtime into public/ so Vite can serve it.
import { cp, mkdir, access } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const src = resolve(root, 'node_modules/@mediapipe/tasks-vision/wasm')
const dest = resolve(root, 'public/wasm')

try {
  await access(src)
} catch {
  console.warn('[copy-wasm] @mediapipe/tasks-vision not installed yet, skipping')
  process.exit(0)
}

await mkdir(dest, { recursive: true })
await cp(src, dest, { recursive: true })
console.log('[copy-wasm] wasm runtime copied to public/wasm')
