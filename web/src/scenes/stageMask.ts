import type { Cue } from '../setlist'
import { admitOnset, flashGate } from '../gl/post'
import { smooth } from './flight'
import { musicTail, visibleReturn, weakHold, type MusicFrame } from './musicTail'

const modes = {
  chevron: 'Chevron On', bars: 'Vertical', fine: 'Fine slits', grid: 'Grid', fineChevron: 'Fine chevrons',
} as const
export const maskModes = ['Scene', 'Chevron Auto', ...Object.values(modes), 'Off'] as const
type Mode = typeof maskModes[number]

// Pitch in stage heights and gap as a fraction of pitch. Zero pitch selects chevrons,
// with the second component switching between the original (0) and fine (1) folds.
export const slitPatterns = { bars: [.218, .40], fine: [.048, .65], chevron: [0, 0], grid: [.1, .055], fineChevron: [0, 1] }
const stageShape = (mode: Mode): Shape =>
  mode === 'Vertical' ? 'bars' : mode === 'Fine slits' ? 'fine' : mode === 'Grid' ? 'grid'
    : mode === 'Fine chevrons' ? 'fineChevron' : 'chevron'

// Consume just one admitted edge per groove. Programmed clocks omit music.
export function maskTail() {
  let tail: ReturnType<typeof musicTail> | undefined
  return (music: MusicFrame | undefined, bpm: number, edge: boolean) => {
    if (music?.manualDrop) music.manualDrop.reversible = true
    const trigger = edge && !tail
    if (trigger && music) tail = musicTail()
    if (tail && (!music || !tail({ ...music, bpm, drop: +trigger, hold: weakHold.default }))) tail = undefined
    return { trigger, held: !!tail }
  }
}

// A quiet phrase opens the wall once, after VECTOR's bare rails. A gated drop
// takes over immediately, with a short dissolve in and two beats to close.
export function chevronMotion() {
  const sustain = maskTail(), returning = visibleReturn()
  let beat = 0, age = 16, high = false, wall = 0
  return (dt: number, bpm: number, drop: number, duration = 1, music?: MusicFrame) => {
    const delta = Math.min(.08, Math.max(0, dt)) * (bpm || 170) / 60 / duration
    beat = (beat + delta) % 16
    age += delta
    const { trigger, held } = sustain(music, bpm, drop >= .5 && !high)
    if (trigger) age = beat = 0
    if (held) age = 14
    high = drop >= .5
    const rush = 1 - smooth((age - 14) / 2)
    returning(music?.manualDrop, rush > 0)
    // Keep the colour score running. Resume the quiet wall cycle only after closing.
    const at = music ? age % 16 : beat
    const reveal = smooth((at - 10) / 1.5) * smooth((15.5 - at) / 1.5)
    wall = Math.min(wall + 2 * delta, age < 16 ? rush : reveal)
    return { beat, rush, wall }
  }
}

export type Shape = keyof typeof slitPatterns
type MaskSnapshot = { mode: Mode; saved: typeof modes[Shape]; duration: number; seconds: number }
export interface MaskFrame {
  kind: 'stage'
  shape: Shape
  gap: number
  opacity: number
}

const shapes = Object.entries(modes)
const open = (mode: Mode) => mode === 'Off' || mode === 'Scene'
function geometry(mode: Mode): MaskFrame {
  return { kind: 'stage', shape: stageShape(mode), gap: 1, opacity: open(mode) ? 0 : 1 }
}

let manual: Mode = 'Scene', program: Mode = 'Scene', admitted: Mode = 'Scene'
let saved: MaskSnapshot['saved'] = 'Chevron On'
let shown = geometry(admitted), pinned = false
let fade = 0, returning = false
let auto: ReturnType<typeof chevronMotion> | undefined, opening = false
const gate = { prev: 0, blocked: false }

function remember(mode: Mode) {
  if (!open(mode)) saved = modes[stageShape(mode)]
}

function commit(mode: Mode) {
  admitted = mode
  shown = geometry(mode)
  auto = mode === 'Chevron Auto' ? chevronMotion() : undefined
  opening = gate.blocked = false
  gate.prev = 0
}

export const masks = {
  duration: 1,
  seconds: 0,
  shapes,
  get frame() { return shown },
  get hold() { return pinned ? shown : manual === 'Scene' ? null : geometry(manual) },
  get pinned() { return pinned },
  // A pinned Auto can be frozen fully open. Otherwise follow even a still-pending request.
  get enabled() { return pinned ? shown.opacity > 0 : !open(stageMask.requested) },
  snapshot(): MaskSnapshot {
    // Off keeps the hidden shape. Scene follows the cue at recall, while a pin becomes a fixed choice.
    const mode = pinned ? (this.enabled ? modes[shown.shape] : 'Off') : manual
    return { mode, saved, duration: this.duration, seconds: this.seconds }
  },
  validSnapshot(m: MaskSnapshot) {
    return !!m && Object.keys(m).length === 4 && maskModes.includes(m.mode) &&
      Object.values(modes).includes(m.saved) && (open(m.mode) || modes[stageShape(m.mode)] === m.saved) &&
      [.5, 1, 2, 4, 8].includes(m.duration) && [0, .2, .6, 1.2].includes(m.seconds)
  },
  restore(m: MaskSnapshot) {
    saved = m.saved
    this.duration = m.duration
    this.seconds = m.seconds
    stageMask.mode = m.mode
  },
  toggleVisibility() { stageMask.mode = this.enabled ? 'Off' : saved },
  next(direction: 1 | -1 = 1) {
    const i = shapes.findIndex(([, mode]) => mode === saved)
    saved = shapes[(i + direction + shapes.length) % shapes.length][1]
    stageMask.mode = this.enabled ? saved : 'Off'
  },
  toggle() {
    if (pinned) this.release()
    else {
      pinned = true
      if (shown.opacity) saved = modes[shown.shape]
      opening = false
    }
  },
  release() { stageMask.mode = 'Scene' },
  select(shape?: Shape) { stageMask.mode = shape ? modes[shape] : 'Off' },
}

export const stageMask = {
  get manual() { return manual },
  get requested() { return pinned ? admitted : manual === 'Scene' ? program : manual },
  get pending() { return this.requested !== admitted || fade > 0 },
  get mode() { return admitted },
  set mode(mode: Mode) {
    pinned = false
    manual = mode
    remember(this.requested)
  },
  weights: [0, 0],
  get opacity() { return shown.opacity },
  get pattern() { return slitPatterns[shown.shape] },
  get black() { return smooth(fade) },
  get status() {
    return { requested: this.requested, admitted, frame: shown, pinned, saved,
      held: pinned || manual !== 'Scene', pending: this.pending, black: this.black }
  },
  step(dt: number, bpm: number, drop: number, time: number, onsets: number[], cue?: Pick<Cue, 'mask' | 'stageFx'>, strength = 1) {
    program = cue?.mask ?? 'Scene'
    if (!pinned && manual === 'Scene') remember(program)
    // A common fraction preserves the mix and limits both slopes through a retarget.
    const [scan, vignette] = this.weights
    const target = strength > 0 ? Math.min(1, strength) : 0
    const ds = (cue?.stageFx === 'scanlines' ? target : 0) - scan
    const dv = (cue?.stageFx === 'vignette' ? target : 0) - vignette
    const distance = Math.max(Math.abs(ds), Math.abs(dv))
    if (distance) {
      const k = Math.min(1, Math.min(.05, Math.max(0, dt)) / distance)
      this.weights[0] += ds * k
      this.weights[1] += dv * k
    }

    const next = this.requested
    if (open(admitted) && open(next)) admitted = next
    if (next !== admitted) opening = false
    const delta = masks.seconds ? Math.max(0, dt) / masks.seconds : 1
    if (next !== admitted && masks.seconds && fade < 1) {
      returning = false
      fade = Math.min(1, fade + delta)
      if (fade === 1) commit(next)
      return // always present a fully black draw before the first visible return
    }

    // A change while held at black replaces the invisible target immediately.
    if (fade === 1 && next !== admitted) commit(next)
    let paid = false
    if (fade > 0) {
      if (!delta) return
      if (!returning || next !== admitted) {
        if (!admitOnset(onsets, time)) return
        paid = true
      }
      fade = Math.max(0, fade - delta)
      returning = fade > 0
    }
    if (next !== admitted) {
      // Only a manual close from open can darken the whole frame without revealing anything.
      if (!paid && (manual === 'Scene' || !open(admitted))) {
        if (!admitOnset(onsets, time)) return
        paid = true
      }
      commit(next)
    }

    if (!auto || pinned) return
    const before = gate.prev
    // The one onset here that the drop causes, so it keeps the full budget beside a waiting camera take. The others, a
    // changed mode, the return from black and the quiet opening, are ordinary, also when a drop falls on their frame.
    const hit = flashGate(Math.min(1, 2 * drop), gate, onsets, time, undefined, paid, true)
    const opacity = 1 - auto(dt, bpm, hit, masks.duration).wall
    const reveal = opacity < shown.opacity
    // The quiet rhythmic opening needs its own onset unless this draw already paid.
    if (reveal && !opening && !paid && !(before < .5 && hit >= .5) && !admitOnset(onsets, time)) return
    opening = reveal
    shown = { ...shown, opacity }
  },
}
