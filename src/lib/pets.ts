import type { Emotion } from './types'

export interface BuiltinPet {
  id: string
  name: string
  latin: string
  engine: 'sprite' | 'video'
}

export const BUILTIN_PETS: BuiltinPet[] = [
  { id: 'mochi', name: '麻薯', latin: 'Mochi · British Shorthair', engine: 'video' },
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

/** Which clips each built-in pet ships. Missing emotions fall back to idle. */
export const PET_CLIPS: Record<string, Partial<Record<Emotion, string>>> = {
  mochi: {
    idle: 'idle',
    curious: 'curious',
    greet: 'greet',
    sleepy: 'sleepy',
    eat: 'eat',
  },
  tangerine: {
    idle: 'idle',
  },
}

export function getBuiltinPet(id?: string | null): BuiltinPet {
  return BUILTIN_PETS.find((pet) => pet.id === id) ?? BUILTIN_PETS[0]
}

export function isVideoPet(id?: string | null): boolean {
  return getBuiltinPet(id).engine === 'video'
}

export function clipsOf(id?: string | null): Emotion[] {
  const map = PET_CLIPS[getBuiltinPet(id).id] ?? {}
  return Object.keys(map) as Emotion[]
}

/** Nearest available clip when a pet has no exact match for an emotion. */
const CLIP_FALLBACK: Partial<Record<Emotion, Emotion>> = {
  happy: 'greet',
  play: 'greet',
  love: 'curious',
  scared: 'idle',
  sad: 'idle',
  hide: 'idle',
}

export function clipFor(id: string | null | undefined, mood: Emotion): string {
  const map = PET_CLIPS[getBuiltinPet(id).id] ?? {}
  return map[mood] ?? (CLIP_FALLBACK[mood] ? map[CLIP_FALLBACK[mood] as Emotion] : undefined) ?? map.idle ?? 'idle'
}

export function petImage(id: string | null | undefined, mood: Emotion): string {
  const pet = getBuiltinPet(id).id
  if (pet === 'tangerine') return `${BASE}pets/tangerine/poster.jpg`
  return `${BASE}pets/mochi/${clipFor(id, mood)}.jpg`
}

export function petVideo(id: string | null | undefined, mood: Emotion = 'idle'): string {
  const pet = getBuiltinPet(id).id
  if (pet === 'tangerine') return `${BASE}pets/tangerine/loop.mp4`
  return `${BASE}pets/mochi/${clipFor(id, mood)}.mp4`
}

export function petPoster(id?: string | null, mood: Emotion = 'idle'): string {
  return petImage(id, mood)
}

export function artSources(id?: string | null): string[] {
  if (isVideoPet(id)) return clipsOf(id).map((mood) => petImage(id, mood))
  return EMOTIONS.map((mood) => petImage(id, mood))
}
