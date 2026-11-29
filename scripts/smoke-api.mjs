// Smoke test for the local HTTP API without launching Electron.
// Usage: node scripts/smoke-api.mjs
import { createRequire } from 'node:module'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const { Store } = require(path.join(root, 'electron/store.cjs'))
const { startApi } = require(path.join(root, 'electron/api.cjs'))

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gesture-pet-'))
const store = new Store(dir)
const api = await startApi({
  store,
  petsDir: path.join(dir, 'pets'),
  eventsFile: path.join(dir, 'events.jsonl'),
  webDir: path.join(root, 'dist'),
  token: 'smoke-token',
  version: '0.1.0',
})

const base = `http://127.0.0.1:${api.port}`
const check = (name, ok, detail = '') => console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`)

try {
  let res = await fetch(`${base}/api/health`)
  check('health is public', res.status === 200, `${res.status}`)

  res = await fetch(`${base}/api/settings`)
  check('settings requires token', res.status === 401, `${res.status}`)

  res = await fetch(`${base}/api/settings`, { headers: { 'x-api-token': 'smoke-token' } })
  check('settings returns defaults', res.status === 200, JSON.stringify(await res.json()).slice(0, 60))

  res = await fetch(`${base}/`)
  const html = await res.text()
  check('bundled UI is served', res.status === 200 && html.includes('id="root"'))

  // fetch() normalizes "..", so use a raw request to prove the server itself blocks it.
  const raw = await new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port: api.port, path: '/..%2fpackage.json' }, (r) => {
        let body = ''
        r.on('data', (d) => (body += d))
        r.on('end', () => resolve({ status: r.statusCode, body }))
      })
      .on('error', reject)
  })
  check('path traversal blocked', raw.status === 403 && !raw.body.includes('gesture-pet'))

  res = await fetch(`${base}/api/events`, {
    method: 'POST',
    headers: { 'x-api-token': 'smoke-token', 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'gesture', gesture: 'ILoveYou', affectionDelta: 5, countsForGrowth: true }),
  })
  check('event accepted', res.status === 200, JSON.stringify(await res.json()))
} finally {
  await api.close()
}
console.log(`\nAPI smoke test finished (port ${api.port})`)
