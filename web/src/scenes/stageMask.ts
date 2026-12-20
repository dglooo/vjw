import type { Cue } from '../setlist'
import { admitOnset, flashGate } from '../gl/post'
import { smooth } from './flight'

export const maskModes = ['Scene', 'Chevron Auto', 'Chevron On', 'Vertical', 'Fine slits', 'Off'] as const
type Mode = typeof maskModes[number]

// Pitch in stage heights and gap as a fraction of pitch. Zero pitch selects the chevron.
export const slitPatterns = { bars: [.218, .40], fine: [.048, .65], chevron: [0, 0] }

// A quiet phrase opens the wall once, after VECTOR's bare rails. A gated drop
// takes over immediately, with a short dissolve in and two beats to close.
export function chevronMotion() {
  let beat = 0, age = 16, high = false, wall = 0
  return (dt: number, bpm: number, drop: number) => {
    const delta = Math.min(.08, Math.max(0, dt)) * (bpm || 170) / 60
    beat = (beat + delta) % 16
    age += delta
    if (drop >= .5 && !high) age = beat = 0
    high = drop >= .5
    const rush = 1 - smooth((age - 14) / 2)
    const reveal = smooth((beat - 10) / 1.5) * smooth((15.5 - beat) / 1.5)
    wall = Math.min(wall + 2 * delta, age < 16 ? rush : reveal)
    return { beat, rush, wall }
  }
}

// Hold the admitted geometry through a blocked release. The menu remains independent.
let admitted: Mode = 'Scene'
let scoped = false
let auto: ReturnType<typeof chevronMotion> | undefined
const gate = { prev: 0, blocked: false }
export const stageMask = {
  manual: 'Scene' as Mode,
  get mode() { return admitted },
  set mode(mode: Mode) {
    this.manual = mode
    if (!scoped) admitted = mode
  },
  weights: [0, 0],
  opacity: 0,
  get pattern() {
    return this.mode === 'Vertical' ? slitPatterns.bars : this.mode === 'Fine slits' ? slitPatterns.fine : slitPatterns.chevron
  },
  step(dt: number, bpm: number, drop: number, time: number, onsets: number[], cue?: Pick<Cue, 'mask' | 'stageFx'>) {
    const target = cue?.mask ?? this.manual
    const changed = target !== admitted && admitOnset(onsets, time)
    if (changed) admitted = target
    scoped = cue?.mask !== undefined || admitted !== this.manual

    // A common fraction preserves the mix and limits both slopes through a retarget.
    const [scan, vignette] = this.weights
    const ds = Number(cue?.stageFx === 'scanlines') - scan
    const dv = Number(cue?.stageFx === 'vignette') - vignette
    const distance = Math.max(Math.abs(ds), Math.abs(dv))
    if (distance) {
      const k = Math.min(1, Math.min(.05, Math.max(0, dt)) / distance)
      this.weights[0] += ds * k
      this.weights[1] += dv * k
    }

    if (this.mode !== 'Chevron Auto') {
      auto = undefined
      gate.prev = 0
      gate.blocked = false
      this.opacity = this.mode === 'Scene' || this.mode === 'Off' ? 0 : 1
      return
    }
    auto ??= chevronMotion()
    const hit = flashGate(Math.min(1, 2 * drop), gate, onsets, time, undefined, changed)
    this.opacity = 1 - auto(dt, bpm, hit).wall
  },
}
