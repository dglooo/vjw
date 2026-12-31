// The heat post pass's numbers (design C6): heat brightens the frame plus a gentle beat strobe, a drop flashes it
// toward white; the gate that caps the bound flashes (`flashGate`) and a bound input's read point (`boundStep`). Pure,
// so the photosensitivity caps are tested without a browser.
import { pulse, type Sync, ZERO_SYNC } from '../audio/sync'
import { evaluate, type Binding, type BindState, type Sources } from '../bind'
import type { Post } from './engine'

// Knobs ⚠️ (design C6, research gap 6): conservative caps for photosensitivity.
const HEAT_GAIN = 0.25 // brightness at full heat: +25%
const STROBE = 0.15 // the strobe's peak (full heat, full confidence), on top: gain ≤ 1.4
const EIGHTHS = 0.5 // heat from which the strobe pulses on 1/8 notes instead of 1/4
const SURE = 0.3 // sync confidence below this: no strobe (sync's LOCK)
const FLASH = 0.8 // the drop flash's peak white mix
const TAU = 0.1 // s, its decay: ≤ .25 at +200 ms, ≤ .10 at +250 ms (RL fix 1, F3; design_rave_lasers.md L207's app-wide knob)
const STEP = 1 / 255 // one 8-bit step: less is 0, so a cold frame is the identity and the engine skips the pass
const WCAG = 3 // WCAG 2.3.1: flashes never above this many/s
// knob: the onset budget of a donor-fed flash (w > 0; S6.fix H2). Donor Hits fire ≈ 3x ours, so the budget sat at its
// cap, one luma step per onset, and any other step (motion, a fall, the drop flash) made I-FL1's 4th. Ours keeps WCAG.
const DONOR_WCAG = 2

const unit = (x: number) => (x > 0 ? Math.min(1, x) : 0) // NaN → 0
const visible = (x: number) => (x >= STEP ? x : 0) // NaN → 0
const white = (age: number) => visible(age >= 0 ? FLASH * Math.exp(-age / TAU) : 0)

/** `heat` 0..1 (arrange.ts); `drop` = seconds since the drop fired (Infinity: none yet); `beat` = `sync.beat` (its fract
 *  is the phase); `bpm` = `sync.bpm` (0 = unknown); `conf` = `sync.confidence`. The strobe is capped at 3 flashes/s
 *  (WCAG 2.3.1): 1/8 notes only while `bpm`/30 stays under the cap, else 1/4 (≤ 3/s while `bpm` ≤ 3·`WCAG`). No heat
 *  and no drop = `{ gain: 1, flash: 0 }`, the frame as it is. */
export function postFor(heat: number, drop: number, beat: number, bpm: number, conf: number): Post {
  const h = unit(heat)
  const c = unit(conf)
  // 1/8 notes pulse at `bpm`/30 per s; allow the switch only while that stays ≤ WCAG 3/s (bpm ≤ 90). Else 1/4 notes
  // (`bpm`/60, ≤ 3/s to bpm 180). ponytail: past 180 even 1/4 exceeds the cap — a knob change, not a guess, if it bites.
  const eighths = h >= EIGHTHS && bpm > 0 && bpm / 30 <= WCAG
  const strobe = c >= SURE ? STROBE * h * pulse({ ...ZERO_SYNC, beat: eighths ? 2 * beat : beat, confidence: c }) : 0
  return { gain: 1 + visible(HEAT_GAIN * h + strobe), flash: white(drop) }
}

const ON = 0.5 // a bool/event binding's on-level (bind.ts level); a float flash rises through the same line

/** One flash-class binding's gate memory: `prev` = its last output; `blocked` = an onset was refused, until the raw
 *  falls below ON. */
export interface FlashState { prev: number; blocked: boolean }

/** Slots of the budget kept free while a camera take waits (plan_multicam P3): 2 from the press to 0.1 s after the cut,
 *  one for the take's own onset and one for the drop. Any other flash gets ≤ 1 per closed 1 s, a donor-fed one
 *  (DONOR_WCAG) none. Else 0.
 *  ponytail: one count for every budget, so the library tiles' own flashes thin too: stricter, harmless. */
export const held = { n: 0 }

/** A single onset, including an automated change of stage geometry. `own`: the onset a held slot is kept for, the drop's or
 *  the take's. The slots can only refuse more: `cap` stands whatever they hold. */
export function admitOnset(onsets: number[], t: number, cap = WCAG, own = false) {
  while (onsets.length && onsets[0] < t - 1) onsets.shift()
  if (onsets.length >= cap) return false
  if (!own && onsets.length >= cap - held.n) return false
  onsets.push(t)
  return true
}

/** A latched white pulse on the stage clock. Black mask transitions consume beats silently. */
export function createStrobe() {
  let active = false
  let first = false
  let previous = NaN
  let beat = NaN // no grid
  let next = 0 // fallback clock
  let at = -Infinity

  function stop() {
    active = first = false
    previous = beat = NaN
    at = -Infinity
  }

  return {
    get active() { return active },
    toggle() {
      if (active) stop()
      else active = first = true
    },
    stop,
    frame(t: number, sync: Sync, onsets: number[], inhibited: boolean, muted = false): number {
      if (!active) return 0
      if (inhibited) {
        stop()
        return 0
      }
      if (!Number.isFinite(t) || t < 0 || t < previous) {
        first = false
        previous = NaN
        at = -Infinity
        return 0
      }

      const locked = sync.bpm > 0 && Number.isFinite(sync.bpm) && sync.confidence >= SURE &&
        Number.isFinite(sync.confidence) && Number.isFinite(sync.beat)
      const n = locked ? Math.floor(sync.beat) : NaN
      let due = first
      if (!Number.isFinite(previous) || t - previous > 0.5 || locked !== Number.isFinite(beat)) {
        beat = n
        next = t + 0.5
      } else if (locked) {
        due = n === beat + 1 && t > previous
        // Keep a crossed boundary through small backwards phase corrections.
        if (n > beat || sync.beat < beat - 0.5) beat = n
      } else if (t >= next) {
        due = true
        next = t + 0.5
      }
      previous = t
      first = false
      // Consume refused edges too. Coalesce rapid re-arms and coincident stage flashes.
      if (muted) at = -Infinity
      else if (due && t - (onsets.at(-1) ?? -Infinity) >= TAU && admitOnset(onsets, t)) at = t
      return white(t - at)
    },
  }
}

export const strobe = createStrobe()

/** Manual stage looks. One frame buys at most one edge, even when a snapshot sets both.
 *  The caller reads the requests again after frame(): refused rises are consumed there.
 *  Use the unscaled stage clock and shared flash history even when audio is off. */
export function createLiveFx() {
  const off = { glitch: false, invert: false }
  let requested = off, admitted = off
  let glitch = 0, invert = 0, previous = -Infinity
  let manual = false, next = 0, selected = 0, mode = 0

  function stop() {
    requested = admitted = off
    manual = false
    mode = selected
    glitch = invert = 0
    previous = -Infinity
  }

  return {
    get glitch() { return requested.glitch },
    get invert() { return requested.invert },
    toggle(key: keyof typeof off) {
      requested = { ...requested, [key]: !requested[key] }
      if (key === 'glitch') manual = requested.glitch
    },
    set({ glitch, invert }: typeof off) {
      requested = { glitch, invert }
      manual = false // Boolean snapshots reuse the last selection.
    },
    stop,
    frame(t: number, onsets: number[]) {
      if (!Number.isFinite(t) || t < 0 || t < previous) {
        stop()
        return { glitch, invert, mode }
      }
      const rise = (requested.glitch && !admitted.glitch) || (requested.invert && !admitted.invert)
      if (rise && !admitOnset(onsets, t)) {
        // Releases always go through, including a simultaneous swap.
        requested = { glitch: requested.glitch && admitted.glitch, invert: requested.invert && admitted.invert }
      } else if (manual && !admitted.glitch) {
        selected = next
        next = (next + 1) % 4
      }
      manual = false
      admitted = requested
      const step = toyStep(t - previous)
      previous = t
      // A quick re-arm finishes the old tail before changing the sampled image.
      if (!glitch) mode = selected
      glitch = unit(glitch + (admitted.glitch && mode === selected ? step : -step))
      invert = unit(invert + (admitted.invert ? step : -step))
      return { glitch, invert, mode }
    },
  }
}

export const liveFx = createLiveFx()

/** The take's onset. It leaves one slot, so where only one more fits the drop has it and the take waits (P4): the take
 *  steps first in a frame (app.ts lightFrame), the drop's flashes after it. */
export const admitTake = (onsets: number[], t: number) => admitOnset(onsets, t, WCAG - 1, true)

/** WCAG 2.3.1 for the bound flashes (polish §3): an onset (`y` rising to ON) is allowed while fewer than `cap` of
 *  `onsets` (the allowed onsets' times, oldest first; one array = one shared budget) lie in the closed window
 *  [`t` − 1, `t`] (s). A refused one holds the last output; between allowed onsets the output never rises, so a
 *  refused flash never leaks later. NaN reads 0. `own`: the drop's flash (admitOnset).
 *  ponytail: a sub-0.5 swell on a user-bound float is held, then steps at 0.5 (a counted onset); trough-relative
 *  hysteresis if that bites. */
export function flashGate(y: number, s: FlashState, onsets: number[], t: number, cap = WCAG, prepaid = false, own = false): number {
  if (!(y >= 0)) y = 0
  if (y < ON) s.blocked = false
  else if (s.prev < ON && !s.blocked) {
    if (prepaid || admitOnset(onsets, t, cap, own)) return (s.prev = y)
    s.blocked = true
  }
  return (s.prev = Math.min(y, s.prev))
}

/** A binding and its smoothing state (kept across a rebind, live.ts bindInto). */
export interface Chain { b: Binding; state: BindState }

/** One bound input this frame (design rev 2, C1): ours = `evaluate(x.b)`. A SYN input's `donor` (fx/syn.ts donorChain,
 *  its own state) is evaluated on every call, so it is warm at the switch; the two shaped values crossfade by `w`
 *  (0 ours, 1 the donor's). The flash gate runs last, on the mix, at DONOR_WCAG while a donor value is in it. At `w` 0
 *  the value is ours, bit for bit. `off` (bind.ts analysis): the binding is bypassed: `rest`, the input's stored value,
 *  and 0 for a ⚡ one; its states hold for the turn back on, a ⚡ one's `prev` apart: Off clears it (F-OFF), so the return
 *  needs a counted onset. */
export function boundStep(x: Chain & { donor?: Chain; flash?: FlashState; rest?: number }, s: Sources, w: number, onsets: number[], dt: number, t: number, off = false, ceiling = Infinity): number {
  if (off) return x.flash ? (x.flash.prev = 0) : (x.rest ?? 0)
  let y = evaluate(x.b, s, x.state, dt)
  if (x.donor) {
    const yd = evaluate(x.donor.b, s, x.donor.state, dt)
    if (w > 0) y += (yd - y) * w
  }
  // A spent live drop can keep decaying but cannot buy another flash or start.
  if (ceiling !== Infinity) y = Math.min(ceiling, y)
  const donor = x.donor && w > 0
  // The drop's own flash, for a waiting take: not a clock's turn on it (live.ts `direct`), nor a donor hit in its place.
  const own = x.b.source === 'drop' && !x.b.clock && !donor
  return x.flash ? flashGate(y, x.flash, onsets, t, donor ? DONOR_WCAG : WCAG, false, own) : y
}

// knob: the toy limiter's (live.ts) largest frame-mean luma step per frame: under H2's .10 even through the post pass's
// gain 1.4 (postFor: heat + strobe), .06 × 1.4 = .084, with room for the mip mean's error
export const TOY_STEP = 0.06
const TOY_RATE = TOY_STEP * 60 // per s: at 120 fps a frame takes half, so a fast strobe keeps the same swing per second
/** The toy limiter's step this frame, `dt` s of real time (not the layer's clock, which MUSIC_TIME speeds up). */
export const toyStep = (dt: number) => Math.min(TOY_STEP, TOY_RATE * dt)
/** The toy / shader-editor flash limiter (hardening 2026-11-19; live.ts runs it on the GPU, the same three lines in
 *  LIMIT): a toy's own light follows its frame-mean luma `cur` by at most `step` per frame from the last output's `prev`.
 *  `k`: the mix from the last output toward the new frame (1: the toy as drawn), so `mean` is the output's luma exactly.
 *  The first frame is the toy's. ponytail: it caps the per-frame step (H2), not the swing: an 8 Hz full-frame strobe
 *  still pulses ≈ .2 at 60 fps; count WCAG flash pairs on the GPU if a softer pulse must go too. */
export function toyLimit(prev: number, cur: number, step: number, first: boolean) {
  const d = cur - prev
  const k = first || Math.abs(d) <= step ? 1 : step / Math.abs(d)
  return { mean: prev + k * d, k }
}

const LIMIT_FADE = 0.5 // knob: s, a vs3 look's limiter fades out over this once the look is back at its stock light
/** S3d, a vs3 look's switch (live.ts; vs3/chain.ts hotLook): the share of the frame as drawn over the limited frame, per
 *  frame. 1 = off: no limiter pass. Hot: 0 at once (from off, live.ts restarts the limiter from the frame as drawn, so
 *  nothing jumps). Not hot: toward 1 by dt / LIMIT_FADE, dt at most 1/60, so it turns off after ≥ 30 frames and ≥ 0.5 s of
 *  fade, never on a frame still held down by the limiter.
 *  ponytail: a bound heat or react crossing its line on each kick switches on each kick (after a full fade, a kick's first
 *  frame passes as drawn); hold after the last hot frame if that shows. */
export const limitFade = (fade: number, hot: boolean, dt: number) => (hot ? 0 : Math.min(1, fade + Math.min(dt, 1 / 60) / LIMIT_FADE))

// knob: s, a native's ⚡ hit's rise time constant as drawn: a frame takes 1 - e^(-dt/HOT_RISE) of the step (34 % at
// 60 fps), so an allowed hit's full light step (particles: ≈ +.11 frame-mean luma at 65 536 points) never makes a luma
// step > .10 in one frame (I-FL1)
const HOT_RISE = 0.04
/** A native's ⚡ `hit` as drawn this frame (particles, tunnel, spectrum): rises toward the gated `hit` with HOT_RISE,
 *  falls with it at once (its binding's release smooths the fall). Pure. */
export const heatStep = (hot: number, hit: number, dt: number) => (hit > hot ? hot + (hit - hot) * (1 - Math.exp(-dt / HOT_RISE)) : hit)
