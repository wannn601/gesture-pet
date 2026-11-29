const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const MAX_BODY = 1024 * 1024 // 1 MB
const ID_RE = /^[a-z0-9][a-z0-9._-]{1,63}$/

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
}

function serveFile(rootDir, relative, res) {
  if (!rootDir) return send(res, 404, { error: 'not found' })
  const root = path.resolve(rootDir)
  const resolved = path.resolve(root, decodeURIComponent(relative))
  if (!resolved.startsWith(root + path.sep)) return send(res, 403, { error: 'forbidden' })
  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    return send(res, 404, { error: 'not found' })
  }
  res.writeHead(200, {
    'content-type': MIME[path.extname(resolved).toLowerCase()] ?? 'application/octet-stream',
    'cache-control': 'no-cache',
  })
  fs.createReadStream(resolved).pipe(res)
}

function serveStatic(webDir, pathname, res) {
  if (!webDir) return send(res, 404, { error: 'web ui not bundled' })
  const root = path.resolve(webDir)
  const rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1))
  const resolved = path.resolve(root, rel)
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    return send(res, 403, { error: 'forbidden' })
  }
  let target = resolved
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) target = path.join(root, 'index.html')
  if (!fs.existsSync(target)) return send(res, 404, { error: 'not found' })

  res.writeHead(200, {
    'content-type': MIME[path.extname(target).toLowerCase()] ?? 'application/octet-stream',
    'cache-control': 'no-cache',
  })
  fs.createReadStream(target).pipe(res)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (!chunks.length) return resolve({})
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(new Error('invalid json'))
      }
    })
    req.on('error', reject)
  })
}

function send(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': 'http://127.0.0.1',
    'access-control-allow-headers': 'content-type, x-api-token',
    'access-control-allow-methods': 'GET, PUT, POST, DELETE, OPTIONS',
  })
  res.end(body)
}

function listPets(petsDir) {
  if (!fs.existsSync(petsDir)) return []
  return fs
    .readdirSync(petsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) => {
      const file = path.join(petsDir, d.name, 'manifest.json')
      try {
        const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
        return [
          {
            id: manifest.id ?? d.name,
            name: manifest.name ?? d.name,
            version: manifest.version ?? '0.0.0',
            engine: manifest.engine ?? 'unknown',
            thumbnail: manifest.thumbnail ?? null,
            dir: d.name,
          },
        ]
      } catch {
        return []
      }
    })
}

function installPet(petsDir, sourcePath) {
  if (typeof sourcePath !== 'string' || !sourcePath) throw new Error('sourcePath required')
  const src = path.resolve(sourcePath)
  if (!fs.existsSync(src) || !fs.statSync(src).isDirectory()) throw new Error('sourcePath must be a folder')

  const manifestFile = path.join(src, 'manifest.json')
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'))

  if (manifest.spec !== 'petpack/1') throw new Error('unsupported manifest spec, expected petpack/1')
  if (!ID_RE.test(manifest.id ?? '')) throw new Error('invalid pet id')
  if (!manifest.entry || !fs.existsSync(path.join(src, manifest.entry))) throw new Error('entry file missing')

  const target = path.join(petsDir, manifest.id)
  fs.mkdirSync(petsDir, { recursive: true })
  fs.rmSync(target, { recursive: true, force: true })
  fs.cpSync(src, target, { recursive: true })

  return { id: manifest.id, name: manifest.name ?? manifest.id, installedTo: target }
}

function removePet(petsDir, id) {
  if (!ID_RE.test(id)) throw new Error('invalid pet id')
  const target = path.join(petsDir, id)
  if (!fs.existsSync(target)) throw new Error('pet not found')
  fs.rmSync(target, { recursive: true, force: true })
  return { id, removed: true }
}

function applyEvent({ store, eventsFile, body }) {
  const features = store.get().features ?? {}
  const pet = store.get().pet ?? {}
  const delta = Number(body.affectionDelta) || 0

  if (features.memory) {
    fs.mkdirSync(path.dirname(eventsFile), { recursive: true })
    fs.appendFileSync(eventsFile, JSON.stringify({ ...body, at: Date.now() }) + '\n', 'utf8')
  }
  if (features.emotion && delta !== 0) {
    store.patch({ pet: { affection: pet.affection + delta } })
  }
  if (features.growth && body.countsForGrowth) {
    store.patch({ pet: { exp: (pet.exp ?? 0) + 1 } })
  }
  return store.get().pet
}

function startApi({ store, petsDir, token, version, eventsFile, webDir, voiceDir, logger = console }) {
  const route = async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const pathname = url.pathname

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': 'http://127.0.0.1',
        'access-control-allow-headers': 'content-type, x-api-token',
        'access-control-allow-methods': 'GET, PUT, POST, DELETE, OPTIONS',
      })
      return res.end()
    }

    if (req.method === 'GET' && pathname.startsWith('/voicepacks/')) {
      return serveFile(voiceDir, pathname.slice('/voicepacks/'.length), res)
    }

    if (req.method === 'GET' && !pathname.startsWith('/api/')) {
      return serveStatic(webDir, pathname, res)
    }

    if (req.method === 'GET' && pathname === '/api/health') {
      return send(res, 200, { ok: true, app: 'gesture-pet', version })
    }

    if (req.headers['x-api-token'] !== token) {
      return send(res, 401, { error: 'unauthorized', hint: 'send x-api-token header' })
    }

    if (req.method === 'GET' && pathname === '/api/settings') {
      return send(res, 200, store.get())
    }

    if (req.method === 'PUT' && pathname === '/api/settings') {
      const body = await readBody(req)
      return send(res, 200, store.patch(body))
    }

    if (req.method === 'GET' && pathname === '/api/pets') {
      return send(res, 200, { pets: listPets(petsDir) })
    }

    if (req.method === 'POST' && pathname === '/api/pets/install') {
      const body = await readBody(req)
      return send(res, 200, installPet(petsDir, body.sourcePath))
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/pets/')) {
      const id = decodeURIComponent(pathname.slice('/api/pets/'.length))
      return send(res, 200, removePet(petsDir, id))
    }

    if (req.method === 'POST' && pathname === '/api/events') {
      const body = await readBody(req)
      return send(res, 200, { ok: true, pet: applyEvent({ store, eventsFile, body }) })
    }

    return send(res, 404, { error: 'not found', path: pathname })
  }

  const server = http.createServer((req, res) => {
    route(req, res).catch((err) => {
      logger.warn?.('[api]', err.message)
      if (!res.headersSent) send(res, 400, { error: err.message })
      else res.end()
    })
  })

  const tryListen = (port, attemptsLeft) =>
    new Promise((resolve, reject) => {
      const onError = (err) => {
        server.off('listening', onListening)
        if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
          resolve(tryListen(port + 1, attemptsLeft - 1))
        } else reject(err)
      }
      const onListening = () => {
        server.off('error', onError)
        resolve({ port })
      }
      server.once('error', onError)
      server.once('listening', onListening)
      server.listen(port, '127.0.0.1')
    })

  return tryListen(store.get().port ?? 47821, 20).then(({ port }) => ({
    port,
    token,
    close: () => new Promise((resolve) => server.close(resolve)),
  }))
}

module.exports = { startApi, listPets, applyEvent, installPet, removePet }
