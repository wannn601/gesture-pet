import type { GestureId, PetState } from './types'

export const ALL_GESTURES: GestureId[] = [
  'Open_Palm',
  'Closed_Fist',
  'ILoveYou',
  'Victory',
  'Thumb_Up',
  'Thumb_Down',
  'Pointing_Up',
  'Pinch',
  'OK',
  'One',
  'Two',
  'Three',
  'Rock',
  'Gun',
  'Six',
  'Four',
  'Pointing_Down',
  'Swipe_Left',
  'Swipe_Right',
  'Push',
  'Wave',
]

export interface GestureTemplate {
  id: string
  name: string
  hint: string
  mapping: Record<GestureId, PetState>
}

const fill = (partial: Partial<Record<GestureId, PetState>>): Record<GestureId, PetState> => {
  const out = {} as Record<GestureId, PetState>
  for (const gesture of ALL_GESTURES) out[gesture] = partial[gesture] ?? 'idle'
  return out
}

export const TEMPLATES: GestureTemplate[] = [
  {
    id: 'default',
    name: '默认',
    hint: '打招呼、比心有反馈，其他动作安静待机',
    mapping: fill({
      Open_Palm: 'happy',
      ILoveYou: 'pet',
      Victory: 'happy',
      Thumb_Up: 'happy',
      OK: 'happy',
      Pinch: 'pet',
      Wave: 'happy',
      Six: 'happy',
    }),
  },
  {
    id: 'clingy',
    name: '粘人',
    hint: '大多数手势都会让它凑过来',
    mapping: fill({
      Open_Palm: 'pet',
      ILoveYou: 'pet',
      Victory: 'pet',
      Thumb_Up: 'pet',
      OK: 'pet',
      Pinch: 'pet',
      One: 'pet',
      Two: 'pet',
      Three: 'pet',
      Rock: 'pet',
      Gun: 'pet',
      Six: 'pet',
      Four: 'pet',
      Pointing_Up: 'pet',
      Pointing_Down: 'pet',
      Swipe_Left: 'pet',
      Swipe_Right: 'pet',
      Wave: 'pet',
      Closed_Fist: 'idle',
      Thumb_Down: 'idle',
      Push: 'idle',
    }),
  },
  {
    id: 'aloof',
    name: '高冷',
    hint: '很少回应，只有比心会看你一眼',
    mapping: fill({
      ILoveYou: 'pet',
      Thumb_Up: 'happy',
      Open_Palm: 'idle',
    }),
  },
  {
    id: 'lively',
    name: '活泼',
    hint: '一点动静就很开心',
    mapping: fill({
      Open_Palm: 'happy',
      ILoveYou: 'happy',
      Victory: 'happy',
      Thumb_Up: 'happy',
      OK: 'happy',
      Pinch: 'happy',
      One: 'happy',
      Two: 'happy',
      Three: 'happy',
      Rock: 'happy',
      Gun: 'happy',
      Six: 'happy',
      Four: 'happy',
      Pointing_Up: 'happy',
      Pointing_Down: 'happy',
      Swipe_Left: 'happy',
      Swipe_Right: 'happy',
      Wave: 'happy',
      Thumb_Down: 'pet',
      Push: 'idle',
      Closed_Fist: 'idle',
    }),
  },
]

export function templateById(id: string): GestureTemplate {
  return TEMPLATES.find((template) => template.id === id) ?? TEMPLATES[0]
}
