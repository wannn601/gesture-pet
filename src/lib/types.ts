export type GestureId =
  | 'Open_Palm'
  | 'Closed_Fist'
  | 'ILoveYou'
  | 'Victory'
  | 'Thumb_Up'
  | 'Thumb_Down'
  | 'Pointing_Up'
  | 'Pinch'
  | 'OK'
  | 'One'
  | 'Two'
  | 'Three'
  | 'Rock'
  | 'Gun'
  | 'Six'
  | 'Four'
  | 'Pointing_Down'
  | 'Swipe_Left'
  | 'Swipe_Right'
  | 'Push'
  | 'Wave'

export type PetState = 'idle' | 'pet' | 'happy' | 'sleep'

export const PET_STATE_LABEL: Record<PetState, string> = {
  idle: '待机',
  pet: '被抚摸',
  happy: '开心',
  sleep: '睡觉',
}

export const STATE_TO_EMOTION: Record<PetState, Emotion> = {
  idle: 'idle',
  pet: 'curious',
  happy: 'greet',
  sleep: 'sleepy',
}

export const EMOTION_TO_STATE: Record<Emotion, PetState> = {
  idle: 'idle',
  greet: 'happy',
  happy: 'happy',
  love: 'pet',
  play: 'happy',
  curious: 'pet',
  eat: 'idle',
  hide: 'idle',
  sleepy: 'sleep',
  sad: 'idle',
  scared: 'idle',
}

export type Emotion =
  | 'idle'
  | 'happy'
  | 'scared'
  | 'love'
  | 'play'
  | 'curious'
  | 'sad'
  | 'sleepy'
  | 'greet'
  | 'eat'
  | 'hide'

export const MOOD_LABEL: Record<Emotion, string> = {
  idle: '安静待着',
  happy: '很开心',
  scared: '被吓到',
  love: '在撒娇',
  play: '想玩',
  curious: '好奇',
  sad: '有点委屈',
  sleepy: '想睡觉',
  greet: '在打招呼',
  eat: '在吃饭',
  hide: '躲起来了',
}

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
  Pinch: '捏合',
  OK: 'OK',
  One: '数字一',
  Two: '数字二',
  Three: '数字三',
  Rock: '摇滚',
  Gun: '手枪',
  Six: '六',
  Four: '数字四',
  Pointing_Down: '向下指',
  Swipe_Left: '向左挥',
  Swipe_Right: '向右挥',
  Push: '推掌',
  Wave: '挥手',
}

export const REACTIONS: Record<GestureId, Reaction> = {
  Open_Palm: { emotion: 'happy', overlay: 'none', label: '看到你啦', affectionDelta: 2, countsForGrowth: true, durationMs: 2500 },
  Closed_Fist: { emotion: 'scared', overlay: 'sweat', label: '吓我一跳', affectionDelta: -3, countsForGrowth: true, durationMs: 3000 },
  ILoveYou: { emotion: 'love', overlay: 'hearts', label: '也喜欢你', affectionDelta: 5, countsForGrowth: true, durationMs: 3500 },
  Victory: { emotion: 'play', overlay: 'sparkle', label: '想玩吗', affectionDelta: 3, countsForGrowth: true, durationMs: 3000 },
  Thumb_Up: { emotion: 'happy', overlay: 'sparkle', label: '被夸了', affectionDelta: 4, countsForGrowth: true, durationMs: 3000 },
  Thumb_Down: { emotion: 'sad', overlay: 'tear', label: '好委屈', affectionDelta: -4, countsForGrowth: true, durationMs: 3000 },
  Pointing_Up: { emotion: 'curious', overlay: 'note', label: '在看什么', affectionDelta: 1, countsForGrowth: true, durationMs: 2500 },
  Pinch: { emotion: 'curious', overlay: 'none', label: '凑近看看', affectionDelta: 2, countsForGrowth: true, durationMs: 2500 },
  OK: { emotion: 'happy', overlay: 'sparkle', label: '收到', affectionDelta: 3, countsForGrowth: true, durationMs: 2800 },
  One: { emotion: 'curious', overlay: 'none', label: '第一', affectionDelta: 1, countsForGrowth: true, durationMs: 2200 },
  Two: { emotion: 'play', overlay: 'note', label: '比个二', affectionDelta: 2, countsForGrowth: true, durationMs: 2600 },
  Three: { emotion: 'greet', overlay: 'sparkle', label: '三', affectionDelta: 2, countsForGrowth: true, durationMs: 2600 },
  Rock: { emotion: 'play', overlay: 'sparkle', label: '摇滚', affectionDelta: 3, countsForGrowth: true, durationMs: 2800 },
  Gun: { emotion: 'play', overlay: 'sparkle', label: 'biu', affectionDelta: 2, countsForGrowth: true, durationMs: 2600 },
  Six: { emotion: 'happy', overlay: 'note', label: '六', affectionDelta: 2, countsForGrowth: true, durationMs: 2600 },
  Four: { emotion: 'curious', overlay: 'none', label: '四', affectionDelta: 1, countsForGrowth: true, durationMs: 2400 },
  Pointing_Down: { emotion: 'curious', overlay: 'none', label: '看下面', affectionDelta: 1, countsForGrowth: true, durationMs: 2400 },
  Swipe_Left: { emotion: 'play', overlay: 'sparkle', label: '往左', affectionDelta: 2, countsForGrowth: true, durationMs: 2600 },
  Swipe_Right: { emotion: 'play', overlay: 'sparkle', label: '往右', affectionDelta: 2, countsForGrowth: true, durationMs: 2600 },
  Push: { emotion: 'scared', overlay: 'sweat', label: '别推我', affectionDelta: -2, countsForGrowth: true, durationMs: 2800 },
  Wave: { emotion: 'greet', overlay: 'none', label: '你好呀', affectionDelta: 3, countsForGrowth: true, durationMs: 3000 },
}

export interface FeatureToggles {
  emotion: boolean
  memory: boolean
  growth: boolean
}

export interface DesktopSettings {
  size: number
  sound: boolean
  vibration: boolean
  autoPlay: boolean
  autoPlayMs: number
}

export interface VoiceSettings {
  enabled: boolean
  volume: number
  packId: string
}

export interface VoicePack {
  id: string
  name: string
  builtin: boolean
  sounds: Record<string, string>
}

export interface CustomPet {
  name: string
  states: Record<PetState, string>
}

export interface GestureCalibration {
  straight: number
  pinch: number
  reach: number
}

export interface PetSettings {
  port: number
  activePet: string
  features: FeatureToggles
  gesture: {
    minConfidence: number
    stableFrames: number
    cooldownMs: number
    calibration?: GestureCalibration | null
  }
  desktop: DesktopSettings
  voice: VoiceSettings
  mapping: Partial<Record<GestureId, PetState>>
  customPet: CustomPet | null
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
  getAppInfo(): Promise<AppInfo>
  quit(): Promise<void>
  setClickThrough(value: boolean): Promise<boolean>
  onClickThroughChange(listener: (value: boolean) => void): () => void
  sendEvent(event: PetEvent): Promise<{ pet: PetStats }>

  listPets(): Promise<{ pets: PetSummary[] }>
  installPet(): Promise<{ canceled: boolean; installed?: { id: string; name: string }; pets?: PetSummary[] }>
  removePet(id: string): Promise<{ pets: PetSummary[] }>
  activatePet(id: string): Promise<PetSettings>
  onSettingsChange(listener: (settings: PetSettings) => void): () => void
  setPetSize(scale: number): Promise<void>
  pickImages(count: number): Promise<{ canceled: boolean; images?: string[] }>
  listVoicePacks(): Promise<{ packs: VoicePack[] }>
  importVoicePack(): Promise<{ canceled: boolean; packs?: VoicePack[]; error?: string }>
  startCalibration(): Promise<void>
  onCalibrationStart(listener: () => void): () => void

  minimize(): Promise<void>
  toggleMaximize(): Promise<boolean>
  close(): Promise<void>
  openMain(): Promise<void>
  openPet(): Promise<void>

  openPath(target: string): Promise<string>
  openExternal(url: string): Promise<void>
}

export interface PetSummary {
  id: string
  name: string
  version: string
  engine: string
  thumbnail: string | null
  dir: string
}

export interface AppInfo {
  version: string
  userData: string
  petsDir: string
  port: number | null
  repo: string
  platform: string
}

declare global {
  interface Window {
    petApi?: Bridge
  }
}
