const fs = require('node:fs')
const path = require('node:path')

const DEFAULTS = {
  port: 47821,
  activePet: 'mochi',
  desktop: {
    size: 1,
    sound: true,
    vibration: false,
    autoPlay: true,
    autoPlayMs: 6500,
  },
  voice: {
    enabled: true,
    volume: 0.6,
    packId: 'chime',
  },
  mapping: {},
  customPet: null,
  features: {
    emotion: true,
    memory: true,
    growth: false,
  },
  gesture: {
    minConfidence: 0.6,
    stableFrames: 5,
    cooldownMs: 3000,
  },
  pet: {
    name: '麻薯',
    affection: 50,
    energy: 80,
    exp: 0,
  },
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function merge(base, patch) {
  const out = { ...base }
  for (const [key, value] of Object.entries(patch ?? {})) {
    out[key] = isPlainObject(value) && isPlainObject(base[key]) ? merge(base[key], value) : value
  }
  return out
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, n))

class Store {
  constructor(dir) {
    this.dir = dir
    this.file = path.join(dir, 'state.json')
    this.data = { ...DEFAULTS }
    this.load()
  }

  load() {
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'))
      this.data = merge(DEFAULTS, raw)
    } catch {
      this.data = structuredClone(DEFAULTS)
      this.save()
    }
  }

  get() {
    return this.data
  }

  patch(partial) {
    const next = merge(this.data, partial ?? {})
    if (next.pet) {
      next.pet.affection = clamp(Number(next.pet.affection) || 0, 0, 100)
      next.pet.energy = clamp(Number(next.pet.energy) || 0, 0, 100)
      next.pet.exp = Math.max(0, Number(next.pet.exp) || 0)
    }
    if (next.port) {
      const port = Number(next.port)
      next.port = port >= 1024 && port <= 65535 ? port : DEFAULTS.port
    }
    this.data = next
    this.save()
    return this.data
  }

  save() {
    fs.mkdirSync(this.dir, { recursive: true })
    const tmp = `${this.file}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8')
    fs.renameSync(tmp, this.file)
  }
}

module.exports = { Store, DEFAULTS }
