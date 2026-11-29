import type { VoicePack } from './types'

export const BUILTIN_VOICE_PACKS: VoicePack[] = [
  { id: 'chime', name: '电子音', builtin: true, sounds: {} },
  { id: 'soft', name: '柔和音', builtin: true, sounds: {} },
]

const BASE_PITCH: Record<string, number> = {
  idle: 440,
  pet: 520,
  happy: 700,
  sleep: 300,
}

/** Fallback synth used by the built-in packs. */
export function playSynth(kind: string, packId: string, volume: number) {
  try {
    const ctx = new AudioContext()
    void ctx.resume()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const base = (BASE_PITCH[kind] ?? 440) * (packId === 'soft' ? 0.75 : 1)
    osc.type = packId === 'soft' ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(base, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(base * 1.3, ctx.currentTime + 0.12)
    const peak = Math.max(0.0001, 0.12 * Math.min(1, Math.max(0, volume)))
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(peak, ctx.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.32)
    osc.onended = () => ctx.close()
  } catch {
    /* audio unavailable */
  }
}

export function playSoundFile(url: string, volume: number) {
  try {
    const audio = new Audio(url)
    audio.volume = Math.min(1, Math.max(0, volume))
    void audio.play().catch(() => {})
  } catch {
    /* ignore */
  }
}

export function soundFor(pack: VoicePack | undefined, kind: string): string | undefined {
  if (!pack) return undefined
  return pack.sounds[kind] ?? pack.sounds.idle
}
