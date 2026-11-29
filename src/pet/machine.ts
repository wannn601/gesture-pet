import { GESTURE_LABELS, REACTIONS, type Emotion, type GestureId, type Overlay, type PetSettings } from '../lib/types'

export interface MachineView {
  emotion: Emotion
  overlay: Overlay
  label: string
  gesture: GestureId | null
}

const IDLE: MachineView = { emotion: 'idle', overlay: 'none', label: '', gesture: null }

export function levelFromExp(exp: number): { level: number; into: number; need: number } {
  let level = 1
  let need = 40
  let rest = Math.max(0, Math.floor(exp))
  while (rest >= need) {
    rest -= need
    level += 1
    need = Math.round(need * 1.4)
  }
  return { level, into: rest, need }
}

/**
 * Turns debounced gesture events into a timed reaction.
 * - one reaction at a time
 * - per-gesture cooldown so holding a hand does not spam
 * - cooldown/duration come from settings so the UI can tune them live
 */
export class PetMachine {
  private settings: PetSettings
  private view: MachineView = IDLE
  private until = 0
  private cooldowns = new Map<GestureId, number>()

  constructor(settings: PetSettings) {
    this.settings = settings
  }

  updateSettings(settings: PetSettings) {
    this.settings = settings
  }

  current(): MachineView {
    return this.view
  }

  tick(now: number): MachineView {
    if (this.view.gesture && now >= this.until) {
      this.view = IDLE
    }
    return this.view
  }

  /** Returns the applied reaction, or null when it was ignored (cooldown). */
  react(gesture: GestureId, now: number): { view: MachineView; label: string } | null {
    const cooldown = this.settings.gesture.cooldownMs
    const last = this.cooldowns.get(gesture) ?? 0
    if (now - last < cooldown) return null

    const reaction = REACTIONS[gesture]
    this.cooldowns.set(gesture, now)
    this.until = now + reaction.durationMs
    this.view = {
      emotion: reaction.emotion,
      overlay: reaction.overlay,
      label: reaction.label,
      gesture,
    }
    return { view: this.view, label: GESTURE_LABELS[gesture] }
  }
}
