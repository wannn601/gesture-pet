export type GestureId =
  | 'Open_Palm'
  | 'Closed_Fist'
  | 'ILoveYou'
  | 'Victory'
  | 'Thumb_Up'
  | 'Thumb_Down'
  | 'Pointing_Up'

export type Emotion = 'idle' | 'happy' | 'scared' | 'love' | 'play' | 'curious' | 'sad' | 'sleepy'

export type Overlay = 'none' | 'hearts' | 'sweat' | 'sparkle' | 'note' | 'zzz' | 'tear'

export interface Reaction {
  emotion: Emotion
  overlay: Overlay
  label: string
  affectionDelta: number
  countsForGrowth: boolean
  durationMs: number
}

export const GESTURE_LABELS: Record<GestureId, string> = {
  Open_Palm: '张开手掌',
  Closed_Fist: '握拳',
  ILoveYou: '比心',
  Victory: '比耶',
  Thumb_Up: '点赞',
  Thumb_Down: '点踩',
  Pointing_Up: '指向',
}

export const REACTIONS: Record<GestureId, Reaction> = {
  Open_Palm: { emotion: 'happy', overlay: 'none', label: '看到你啦', affectionDelta: 2, countsForGrowth: true, durationMs: 2500 },
  Closed_Fist: { emotion: 'scared', overlay: 'sweat', label: '吓我一跳', affectionDelta: -3, countsForGrowth: true, durationMs: 3000 },
  ILoveYou: { emotion: 'love', overlay: 'hearts', label: '也喜欢你', affectionDelta: 5, countsForGrowth: true, durationMs: 3500 },
  Victory: { emotion: 'play', overlay: 'sparkle', label: '想玩吗', affectionDelta: 3, countsForGrowth: true, durationMs: 3000 },
  Thumb_Up: { emotion: 'happy', overlay: 'sparkle', label: '被夸了', affectionDelta: 4, countsForGrowth: true, durationMs: 3000 },
  Thumb_Down: { emotion: 'sad', overlay: 'tear', label: '好委屈', affectionDelta: -4, countsForGrowth: true, durationMs: 3000 },
  Pointing_Up: { emotion: 'curious', overlay: 'note', label: '在看什么', affectionDelta: 1, countsForGrowth: true, durationMs: 2500 },
}

export interface FeatureToggles {
  emotion: boolean
  memory: boolean
  growth: boolean
}

export interface PetSettings {
  port: number
  features: FeatureToggles
  gesture: {
    minConfidence: number
    stableFrames: number
    cooldownMs: number
  }
  pet: {
    name: string
    affection: number
    energy: number
    exp: number
  }
}

export interface PetEvent {
  type: 'gesture'
  gesture: GestureId
  reaction: string
  confidence: number
  affectionDelta: number
  countsForGrowth: boolean
}

export interface PetStats {
  name: string
  affection: number
  energy: number
  exp: number
}

export interface Bridge {
  getSettings(): Promise<PetSettings>
  setSettings(patch: Partial<PetSettings>): Promise<PetSettings>
  getApiInfo(): Promise<{ port: number | null; tokenFile: string }>
  quit(): Promise<void>
  setClickThrough(value: boolean): Promise<boolean>
  onClickThroughChange(listener: (value: boolean) => void): () => void
  sendEvent(event: PetEvent): Promise<{ pet: PetStats }>
}

declare global {
  interface Window {
    petApi?: Bridge
  }
}
