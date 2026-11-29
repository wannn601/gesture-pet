export interface Landmark {
  x: number
  y: number
  z?: number
}

export type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky'

export interface HandFeatures {
  /** true when the finger is (mostly) straight */
  extended: Record<FingerName, boolean>
  /** angle at the main knuckle, in degrees (180 = fully straight) */
  angles: Record<FingerName, number>
  /** thumb-tip to index-tip distance, normalised by palm width */
  pinchRatio: number
  /** index-tip to wrist distance, normalised by palm width (fist ≈ 0.7, pinch ≈ 1.1) */
  indexReach: number
  /** true when the index tip is clearly below the wrist (pointing down) */
  indexDown: boolean
  /** palm width in normalised units, useful for tuning */
  palmWidth: number
  /** 0 = fist, 1 = fully spread */
  openness: number
}

const distance = (a: Landmark, b: Landmark) => {
  const dx = a.x - b.x
  const dy = a.y - b.y
  const dz = (a.z ?? 0) - (b.z ?? 0)
  return Math.hypot(dx, dy, dz)
}

/** Angle at `b`, between the vectors b→a and b→c, in degrees. */
const jointAngle = (a: Landmark, b: Landmark, c: Landmark) => {
  const v1 = { x: a.x - b.x, y: a.y - b.y, z: (a.z ?? 0) - (b.z ?? 0) }
  const v2 = { x: c.x - b.x, y: c.y - b.y, z: (c.z ?? 0) - (b.z ?? 0) }
  const dot = v1.x * v2.x + v1.y * v2.y + v1.z * v2.z
  const len = Math.hypot(v1.x, v1.y, v1.z) * Math.hypot(v2.x, v2.y, v2.z)
  if (len < 1e-6) return 0
  return (Math.acos(Math.min(1, Math.max(-1, dot / len))) * 180) / Math.PI
}

/**
 * MediaPipe hand landmark indices:
 * 0 wrist, thumb 1-4, index 5-8, middle 9-12, ring 13-16, pinky 17-20.
 */
export function extractFeatures(landmarks: Landmark[], straightThreshold = 150): HandFeatures {
  const angle = {
    thumb: jointAngle(landmarks[2], landmarks[3], landmarks[4]),
    index: jointAngle(landmarks[5], landmarks[6], landmarks[8]),
    middle: jointAngle(landmarks[9], landmarks[10], landmarks[12]),
    ring: jointAngle(landmarks[13], landmarks[14], landmarks[16]),
    pinky: jointAngle(landmarks[17], landmarks[18], landmarks[20]),
  }

  const extended: Record<FingerName, boolean> = {
    thumb: angle.thumb > 150,
    index: angle.index > straightThreshold,
    middle: angle.middle > straightThreshold,
    ring: angle.ring > straightThreshold,
    pinky: angle.pinky > straightThreshold,
  }

  const palmWidth = Math.max(
    distance(landmarks[5], landmarks[17]),
    distance(landmarks[0], landmarks[9]) * 0.8,
    1e-6,
  )

  const pinchRatio = distance(landmarks[4], landmarks[8]) / palmWidth
  const indexReach = distance(landmarks[0], landmarks[8]) / palmWidth
  const indexDown = landmarks[8].y > landmarks[0].y + 0.1

  const tips = [4, 8, 12, 16, 20]
  const avgTip = tips.reduce((sum, i) => sum + distance(landmarks[0], landmarks[i]), 0) / tips.length
  const openness = Math.min(1, Math.max(0, (avgTip / Math.max(distance(landmarks[0], landmarks[9]), 1e-6) - 1.25) / 0.75))

  return { extended, angles: angle, pinchRatio, indexReach, indexDown, palmWidth, openness }
}
