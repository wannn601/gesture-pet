import type { GestureId } from '../lib/types'

export interface MotionSample {
  t: number
  x: number
  y: number
  /** hand size proxy: wrist to middle knuckle */
  span: number
}

export interface DynamicResult {
  gesture: GestureId | null
  confidence: number
}

const WINDOW_MS = 700

/**
 * Temporal gestures from the palm trajectory: push (hand approaching), wave
 * (several direction changes) and swipes (fast horizontal travel).
 */
export function classifyDynamic(samples: MotionSample[], now: number): DynamicResult {
  const recent = samples.filter((s) => now - s.t <= WINDOW_MS)
  if (recent.length < 6) return { gesture: null, confidence: 0 }

  const first = recent[0]
  const last = recent[recent.length - 1]
  const dx = last.x - first.x
  const dy = last.y - first.y
  const dt = Math.max(1, last.t - first.t)

  const spanRatio = last.span / Math.max(first.span, 1e-6)
  if (spanRatio > 1.22 && recent.length > 8) {
    return { gesture: 'Push', confidence: 0.8 }
  }

  let flips = 0
  let previousSign = 0
  let amplitude = 0
  for (let i = 1; i < recent.length; i += 1) {
    const step = recent[i].x - recent[i - 1].x
    if (Math.abs(step) < 0.004) continue
    const sign = Math.sign(step)
    if (previousSign && sign !== previousSign) flips += 1
    previousSign = sign
    amplitude = Math.max(amplitude, Math.abs(step))
  }
  if (flips >= 3 && amplitude > 0.015) {
    return { gesture: 'Wave', confidence: 0.82 }
  }

  if (Math.abs(dx) > 0.16 && Math.abs(dx) > Math.abs(dy) * 1.6 && dt < 650) {
    return { gesture: dx > 0 ? 'Swipe_Right' : 'Swipe_Left', confidence: 0.85 }
  }

  return { gesture: null, confidence: 0 }
}
