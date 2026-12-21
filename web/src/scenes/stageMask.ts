import type { Cue } from '../setlist'
import { admitOnset, flashGate } from '../gl/post'
import { smooth } from './flight'
import { musicTail, weakHold, type MusicFrame } from './musicTail'

export const maskModes = ['Scene', 'Chevron Auto', 'Chevron On', 'Vertical', 'Fine slits', 'Grid', 'Off'] as const
type Mode = typeof maskModes[number]

// Pitch in stage heights and gap as a fraction of pitch. Zero pitch selects the chevron.
export const slitPatterns = { bars: [.218, .40], fine: [.048, .65], chevron: [0, 0], grid: [.1, .055] }
const stageShape = (mode: Mode): Shape =>
  mode === 'Vertical' ? 'bars' : mode === 'Fine slits' ? 'fine' : mode === 'Grid' ? 'grid' : 'chevron'

// Consume just one admitted edge per groove. Programmed clocks omit music.
export function maskTail() {
  let tail: ReturnType<typeof musicTail> | undefined
  return (music: MusicFrame | undefined, bpm: number, edge: boolean) => {
    const trigger = edge && !tail
    if (trigger && music) tail = musicTail()
    if (tail && (!music || !tail({ ...music, bpm, drop: +trigger, hold: weakHold.default }))) tail = undefined
    return { trigger, held: !!tail }
  }
}

// A quiet phrase opens the wall once, after VECTOR's bare rails. A gated drop
// takes over immediately, with a short dissolve in and two beats to close.
export function chevronMotion() {
  const sustain = maskTail()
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
    // Keep the colour score running. Resume the quiet wall cycle only after closing.
    const at = music ? age % 16 : beat
    const reveal = smooth((at - 10) / 1.5) * smooth((15.5 - at) / 1.5)
    wall = Math.min(wall + 2 * delta, age < 16 ? rush : reveal)
    return { beat, rush, wall }
  }
}

// Hold the admitted geometry through a blocked release. The menu remains independent.
let admitted: Mode = 'Scene', requested: Mode = 'Scene'
let scoped = false
let auto: ReturnType<typeof chevronMotion> | undefined
const gate = { prev: 0, blocked: false }
export const stageMask = {
  manual: 'Scene' as Mode,
  get requested() { return requested },
  get pending() { return requested !== admitted || masks.pending },
  get mode() { return admitted },
  set mode(mode: Mode) {
    this.manual = mode
    if (!scoped) requested = admitted = mode
  },
  weights: [0, 0],
  opacity: 0,
  get pattern() {
    return slitPatterns[stageShape(this.mode)]
  },
  step(dt: number, bpm: number, drop: number, time: number, onsets: number[], cue?: Pick<Cue, 'mask' | 'stageFx'>, strength = 1) {
    requested = cue?.mask ?? this.manual
    const changed = requested !== admitted && (!!masks.hold || admitOnset(onsets, time))
    if (changed) admitted = requested
    scoped = cue?.mask !== undefined || admitted !== this.manual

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

    if (this.mode !== 'Chevron Auto') {
      auto = undefined
      gate.prev = 0
      gate.blocked = false
      this.opacity = this.mode === 'Scene' || this.mode === 'Off' ? 0 : 1
      masks.step(dt, time, onsets, admitted, this.opacity, changed)
      return
    }
    auto ??= chevronMotion()
    const before = gate.prev
    const hit = flashGate(Math.min(1, 2 * drop), gate, onsets, time, undefined, changed || !!masks.hold)
    this.opacity = 1 - auto(dt, bpm, hit, masks.duration).wall
    masks.step(dt, time, onsets, admitted, this.opacity, changed || (before < .5 && hit >= .5))
  },
}

export type Shape = keyof typeof slitPatterns
export interface MaskFrame {
  kind: 'gaze' | 'vision' | 'wall' | 'stage'
  shape: Shape
  gap: number
  opacity: number
  slits?: number
}
export function wall(opacity: number): MaskFrame {
  return { kind: 'wall', shape: 'chevron', gap: 1, opacity }
}
const clear = wall(0)
const visible = (m: MaskFrame) => m.opacity > 0 && m.gap > 0
const same = (a: MaskFrame, b: MaskFrame) => a.kind === b.kind && a.shape === b.shape

// One track per presented shot, plus the final stage pass. Reversals start at
// the last rendered sample. A change of aperture family passes through clear.
function track(revision = 0) {
  let current = clear, start = clear, elapsed = 0, direction = 0
  let opening = false, first = true
  return {
    get frame() { return current },
    pending: false,
    move(target: MaskFrame, request: number, pin: boolean, dt: number, seconds: number, admit: () => boolean, paid = false) {
      const changed = request !== revision
      revision = request
      if (changed) {
        direction = 0
        opening = false
        this.pending = true
      }
      const initial = first
      first = false
      if (pin || (same(current, target) && current.opacity === target.opacity && current.gap === target.gap)) {
        direction = 0
        opening = false
        this.pending = false
        return current = target
      }
      const swap = !same(current, target) && visible(current) && visible(target)
      const to = swap ? clear : target
      const from = current
      const reveal = visible(from) && (!visible(to) || to.opacity < from.opacity || to.gap < from.gap)
      if (reveal && !opening && (changed || this.pending || !paid) && !admit()) {
        this.pending = true
        return current
      }
      opening = reveal
      if (!this.pending && (!seconds || initial)) return current = target
      if (!visible(from) && !visible(target)) {
        direction = 0
        this.pending = false
        return current = target
      }
      const next = reveal ? -1 : 1
      if (direction !== next || (next === 1 && !same(from, to))) {
        start = from
        elapsed = 0
        direction = next
      }
      elapsed += dt
      const k = smooth(elapsed / (seconds || .45))
      if (k === 1) {
        direction = 0
        this.pending = swap
        return current = to
      }
      const base = visible(start) ? start : { ...to, opacity: 0 }
      const end = visible(to) ? to : { ...base, opacity: 0 }
      const mix = (a: number, b: number) => a + k * (b - a)
      this.pending = true
      return current = { ...base, gap: mix(base.gap, end.gap), opacity: mix(base.opacity, end.opacity) }
    },
  }
}

export function liveMasks() {
  const stage = track()
  const shots = new Map<string, ReturnType<typeof track>>()
  let shot: ReturnType<typeof track> | undefined
  let shown = clear, hold: MaskFrame | null = null, pinned = false, revision = 0
  let dt = 0, time = 0, onsets: number[] = [], native = true
  const admit = () => admitOnset(onsets, time)
  function choose(frame: MaskFrame | null, freeze = false) {
    hold = frame
    pinned = freeze
    revision++
  }
  function resolve(frame: MaskFrame, paid = false) {
    const target = hold ? hold.kind === 'stage' ? clear : hold : native ? frame : clear
    const result = shot!.move(target, revision, pinned, dt, controls.seconds, admit, paid && !hold && native)
    if (!hold && stage.pending && !visible(result)) shot!.pending = true
    return result
  }
  const controls = {
    duration: 1,
    seconds: 0,
    get frame() { return shown },
    get hold() { return hold },
    get pinned() { return pinned },
    get stage() { return stage.frame },
    get pending() { return stage.pending || [...shots.values()].some(s => s.pending) },
    toggle() { choose(pinned ? null : shown, !pinned) },
    release() { choose(null) },
    select(shape?: Shape) {
      choose(shape ? { kind: 'stage', shape, gap: 1, opacity: 1 } : clear)
    },
    step(delta: number, now: number, budget: number[], mode: Mode, opacity: number, paid: boolean) {
      dt = Math.min(.08, Math.max(delta, 0))
      time = now
      onsets = budget
      const shape = stageShape(mode)
      const base: MaskFrame = { kind: 'stage', shape, opacity, gap: 1 }
      let target = hold ? hold.kind === 'stage' ? hold : clear : base
      // Finish opening every scene shutter before closing a stage shutter.
      const wait = !pinned && visible(target) && [...shots.values()].some(s => visible(s.frame))
      if (wait) target = clear
      const direct = !revision && mode !== 'Chevron Auto'
      const global = stage.move(target, revision, pinned, dt, controls.seconds, admit, direct || (paid && !hold))
      if (wait) stage.pending = true
      native = mode === 'Scene' && !visible(global)
    },
    begin(id: string) {
      shot = shots.get(id) ?? track(revision)
      shots.set(id, shot)
      this.replacement = undefined
      this.drawn = false
    },
    drawn: false,
    replacement: undefined as MaskFrame | undefined,
    draw(frame: MaskFrame, paid = false) {
      if (!shot) return frame
      if (this.drawn) return clear
      this.drawn = true
      const result = resolve(frame, paid)
      if (result.kind === frame.kind) return result
      if (visible(result)) this.replacement = result
      return clear
    },
    end() {
      if (!this.drawn) {
        const result = resolve(clear)
        if (visible(result)) this.replacement = result
      }
      shot = undefined
      return this.replacement
    },
    present(from: string, to: string | null, mix: number) {
      for (const id of shots.keys()) if (id !== from && id !== to) shots.delete(id)
      const a = shots.get(from)?.frame, b = to ? shots.get(to)?.frame : undefined
      shown = visible(stage.frame) ? stage.frame : (mix >= .5 ? b ?? a : a ?? b) ?? clear
    },
  }
  return controls
}
export const masks = liveMasks()
