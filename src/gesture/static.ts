import type { GestureId } from '../lib/types'
import type { HandFeatures } from './features'

export interface StaticResult {
  gesture: GestureId | null
  confidence: number
  note: string
}

const count = (values: boolean[]) => values.filter(Boolean).length

export interface StaticThresholds {
  pinch: number
  reach: number
}

const DEFAULT_THRESHOLDS: StaticThresholds = { pinch: 0.34, reach: 0.95 }

export function classifyStatic(features: HandFeatures, thresholds: StaticThresholds = DEFAULT_THRESHOLDS): StaticResult {
  const { extended: e, pinchRatio, indexReach } = features

  const pinch = pinchRatio < thresholds.pinch && indexReach > thresholds.reach && features.angles.index > 120
  if (pinch) {
    if (e.middle && e.ring && e.pinky) {
      return { gesture: 'OK', confidence: 0.94, note: 'pinch + 3 straight' }
    }
    return { gesture: 'Pinch', confidence: 0.9, note: `pinch ${pinchRatio.toFixed(2)}` }
  }

  const spread = count([e.index, e.middle, e.ring, e.pinky])

  if (e.thumb && e.index && !e.middle && !e.ring && !e.pinky) {
    return { gesture: 'Gun', confidence: 0.9, note: 'thumb + index' }
  }

  if (e.thumb && e.pinky && !e.index && !e.middle && !e.ring) {
    return { gesture: 'Six', confidence: 0.9, note: 'thumb + pinky' }
  }

  if (!e.thumb && e.index && e.pinky && !e.middle && !e.ring) {
    return { gesture: 'Rock', confidence: 0.92, note: 'index + pinky' }
  }

  if (!e.thumb && spread === 4) {
    return { gesture: 'Four', confidence: 0.92, note: 'four fingers, thumb tucked' }
  }

  if (spread === 4 && e.thumb) {
    return { gesture: 'Open_Palm', confidence: 0.95, note: 'all five straight' }
  }

  if (spread === 0 && !e.thumb) {
    return { gesture: 'Closed_Fist', confidence: 0.95, note: 'all fingers curled' }
  }

  if (e.index && e.middle && e.ring && !e.pinky) {
    return { gesture: 'Three', confidence: 0.9, note: 'index + middle + ring' }
  }

  if (e.index && e.middle && !e.ring && !e.pinky) {
    return { gesture: 'Two', confidence: 0.9, note: 'index + middle' }
  }

  if (e.index && !e.middle && !e.ring && !e.pinky) {
    if (features.indexDown) {
      return { gesture: 'Pointing_Down', confidence: 0.85, note: 'index points down' }
    }
    return { gesture: 'One', confidence: 0.9, note: 'index only' }
  }

  return { gesture: null, confidence: 0, note: `unclassified (spread ${spread})` }
}
