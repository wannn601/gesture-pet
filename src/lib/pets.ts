import type { Emotion } from './types'

export interface BuiltinPet {
  id: string
  name: string
  latin: string
  engine: 'sprite' | 'video'
}

export const BUILTIN_PETS: BuiltinPet[] = [
  { id: 'mochi', name: '麻薯', latin: 'Mochi · British Shorthair', engine: 'sprite' },
  { id: 'tangerine', name: '橘子', latin: 'Tangerine · Kitten', engine: 'video' },
]

const BASE = import.meta.env.BASE_URL

export const EMOTIONS: Emotion[] = [
  'idle',
  'greet',
  'happy',
  'love',
  'play',
  'curious',
  'eat',
  'hide',
  'sleepy',
  'sad',
  'scared',
]

export function getBuiltinPet(id?: string | null): BuiltinPet {
  return BUILTIN_PETS.find((pet) => pet.id === id) ?? BUILTIN_PETS[0]
}

export function isVideoPet(id?: string | null): boolean {
  return getBuiltinPet(id).engine === 'video'
}

export function petImage(id: string | null | undefined, mood: Emotion): string {
  if (isVideoPet(id)) return `${BASE}pets/tangerine/poster.jpg`
  return `${BASE}pets/mochi/${mood}.jpg`
}

export function petVideo(id?: string | null): string {
  return `${BASE}pets/${getBuiltinPet(id).id === 'tangerine' ? 'tangerine' : 'mochi'}/loop.mp4`
}

export function petPoster(id?: string | null): string {
  return `${BASE}pets/${getBuiltinPet(id).id === 'tangerine' ? 'tangerine' : 'mochi'}/poster.jpg`
}

export function artSources(id?: string | null): string[] {
  if (isVideoPet(id)) return [petPoster(id)]
  return EMOTIONS.map((mood) => petImage(id, mood))
}
