// Bindings (design E3): the per-frame source numbers in an open registry, and the source → shape → amount →
// attack/release → range chain that drives one parameter. Pure, so Vitest runs it in Node.
import { DONOR_GROUPS } from './audio/donor' // one-way: donor.ts imports types only from here
import { BAND_COUNT } from './audio/energy'
import type { AudioSettings } from './audio/settings'
import { FACE, HANDS } from './camera/users'
import { clockRate, clockStep, type Rate } from './clock'
import type { FrameInput } from './frame'

export type Shape = 'sine' | 'tri' | 'saw' | 'square' | 'random'
/** `clock` (audio clocks, user 2026-11-17): the value runs at base + k · source ranges per s instead of following the
 *  source; `wrap` wraps it past max back to min (a hue, an angle), else it holds at min / max (a level that charges). */
export interface Binding { source: string; amount: number; attack: number; release: number; min: number; max: number; shape?: Shape; rate?: number; clock?: Clocked }
export interface Clocked { base: number; k: number; wrap: boolean }
/** Open ids (lead's note): one object, refilled every frame. Later epics add keys; bindings never enumerate it. */
export type Sources = Record<string, number>
/** `y`: the smoothed 0..1 value; `held`: a bound bool's or event's last level (`level`), kept across a rebind with it. */
export interface BindState { y: number; held?: boolean }
export const BIND_DEFAULTS = { amount: 1, attack: 0, release: 0.15 }

// Knobs: the band dB window and tilt (spectrum's mapping), the onset strength range (the detector's threshold and cap)
// and its decay (the pilot scenes' mapping).
const DB_LO = -75
const DB_HI = -15
const TILT = 1 // dB per band: highs are quieter
const ONSET_LO = 1.5
const ONSET_SPAN = 2.5
const ONSET_TAU = 0.12 // s
const GATED = ['beat', 'bar'] // phase sources × confidence (pilot S8); lfo is not
/** Counts, not levels: the grid's beat and bar, lfo the time. Shapes take their fract; a clock never reads one. */
export const PHASES: readonly string[] = ['beat', 'bar', 'lfo']

const BANDS = Array.from({ length: BAND_COUNT }, (_, i) => `band${i}`)
/** The camera points (tracking P6): camera/points.ts fill() writes them; never in an Auto-style map, as presence. */
const HAND_IDS = ['hands', 'handLX', 'handLY', 'handRX', 'handRY', 'pinchL', 'pinchR', 'gripL', 'gripR', 'spread']
const FACE_IDS = ['face', 'headX', 'headY', 'headSize', 'mouthOpen']
/** The keys `sources()` and features.ts's `fill()` fill, for the panel's list. */
export const SOURCE_IDS: readonly string[] = ['bass', 'mid', 'treb', ...BANDS, 'onset', 'kick', 'snare', 'hats', 'kickAccent', 'sub', 'reese', 'wobble', 'wobbleDepth', 'reeseLevel', 'subBody', 'reeseBody', 'beat', 'bar', 'lfo', 'confidence', 'build', 'drop', 'energy', 'tonal', 'pitch', 'voice', 'presence', ...HAND_IDS, ...FACE_IDS, ...DONOR_GROUPS.flatMap((g) => g.ids)] // kickAccent: the donor core writes it (P4, every mode), bound by no built-in; build/drop/energy: the arrangement (S5.3, P2); tonal/pitch/voice: the melodic layer (audio/melody.ts, app.ts); presence: the camera (S1.1), then its points (tracking P6) — S6.3 lists them in a group; the donor core's 31 (app.ts, every mode)

export interface SourceGroup { label: string; ids: readonly string[] }
/** The Scene tab's source-select optgroups (S6.3), mirroring the Sources tab's meter groups: the fixed ones, the
 * custom bands (only when there are any), then `band` last. Covers every `SOURCE_IDS` entry exactly once; `points`
 * false (tracking L11: the points switch is off) leaves the `hands` and `face` groups out. */
export const sourceGroups = (custom: readonly { id: string; name: string }[] = [], points = true): readonly SourceGroup[] => {
  const g: SourceGroup[] = [
    { label: 'levels', ids: ['bass', 'mid', 'treb'] },
    { label: 'drums', ids: ['kick', 'snare', 'hats', 'kickAccent'] }, // kickAccent last: the calibration row's hues stay
    { label: 'bass', ids: ['sub', 'reese', 'wobble', 'wobbleDepth', 'reeseLevel', 'subBody', 'reeseBody'] },
    { label: 'arrangement', ids: ['build', 'drop', 'energy'] },
    { label: 'melody', ids: ['tonal', 'pitch', 'voice'] }, // dsp_genre_melodic §6: never in an Auto-style map
    { label: 'timing', ids: ['onset', 'beat', 'bar', 'lfo', 'confidence'] },
    { label: 'camera', ids: ['presence'] }, // S1.1: the camera's presence (never in an Auto-style map, D3)
    ...(points ? [{ label: 'hands', ids: HAND_IDS }, { label: 'face', ids: FACE_IDS }] : []), // tracking P6: the camera points
    ...DONOR_GROUPS, // the donor-mode analyser's sources (plan_audio_donor_mode S1.5)
  ]
  if (custom.length) g.push({ label: 'custom', ids: custom.map((c) => c.id) })
  g.push({ label: 'band', ids: [...BANDS] })
  return g
}

const clamp = (x: number) => Math.min(1, Math.max(0, x))

/** Off's idle spectrum (user 2026-11-21), dB at `hz`: −45 dB at 30 Hz falling TILT dB per band (≈ 3.5 dB per octave, a
 *  gentle pink), the slope the bands read flat at .5. app.ts's audio textures and milkdrop's waveform carry it. */
export const idleDb = (hz: number) => (DB_LO + DB_HI) / 2 - (TILT * BAND_COUNT * Math.log(Math.max(hz, 30) / 30)) / Math.log(16000 / 30)
/** Off's idle signal: a steady track at its average, no hit, no grid. A level reads its middle .5 (bass / mid / treb as
 *  `att` 1, the bands as idleDb's, the bodies' 60 s mean, tonal, the donor levels and presence, the camera points'
 *  X / Y), anything else 0 but `pitch`, which holds (gain()): a key colour has no middle. */
export const IDLE: Readonly<Sources> = Object.fromEntries(
  ['bass', 'mid', 'treb', ...BANDS, 'sub', 'reese', 'subBody', 'reeseBody', 'energy', 'tonal', 'handLX', 'handLY', 'handRX', 'handRY', 'headX', 'headY', ...DONOR_GROUPS.filter((g) => /levels|presence/.test(g.label)).flatMap((g) => g.ids)].map((id) => [id, 0.5]),
)
/** A binding's settled value on the idle signal: a SYN level input's with the analysis off (live.ts), whose stored
 *  value is a placeholder 0, so its clocks run at their idle rate (syn_Time .5 / s). */
export const idle = (b: Binding) => evaluate(b, IDLE, { y: 0 }, Infinity)

/** Whether a binding may drive input `x` (GPU3D RG-2): any but one declared `bindable: false` (native/model's `samples`:
 *  a render-target rebuild per change). live.ts refuses such a binding; the panel draws no bind dot for it. */
export const bindable = (x: { bindable?: boolean }) => x.bindable !== false

/** Fills `out` with this frame's sources, no allocation. Silence (log 0 = −∞) clamps to 0. */
export function sources(f: FrameInput, out: Sources): Sources {
  const { att, bands } = f.energy
  out.bass = clamp(att.bass / 2) // 1 ≈ average → 0.5 (MilkDrop convention)
  out.mid = clamp(att.mid / 2)
  out.treb = clamp(att.treb / 2)
  for (let i = 0; i < BAND_COUNT; i++) out[BANDS[i]] = clamp((20 * Math.log10(bands[i]) + TILT * i - DB_LO) / (DB_HI - DB_LO))
  const o = f.lastOnset // age clamped at 0: a line-in onset arrives ahead of audioNow
  out.onset = o ? clamp((o.strength - ONSET_LO) / ONSET_SPAN) * Math.exp(-Math.max(0, f.audioNow - o.t) / ONSET_TAU) : 0
  out.beat = f.sync.beat // counts: shapes take the fract
  out.bar = f.sync.bar
  out.confidence = f.sync.confidence
  out.lfo = f.time
  return out
}

/** The user's gain and mute per source (the Sources tab), in place: app.ts runs it once per frame after every source is
 *  filled, before Auto-style, a binding, a clock or a scene reads one. × `sens` (missing = 1): a level stays ≤ 1, a
 *  count speeds up. A muted source reads 0, so a binding on it falls to `min` and a clock on it runs at its base. The
 *  analyser 'off' (user 2026-11-21): every source reads its IDLE value (`analysis` bypasses the bindings); `pitch` keeps
 *  the last value app.ts wrote (it writes none while off). */
export function gain(out: Sources, { sens, mute, analyser }: Pick<AudioSettings, 'sens' | 'mute'> & Partial<Pick<AudioSettings, 'analyser'>>): Sources {
  if (analyser === 'off') {
    for (const id in out) if (id !== 'pitch') out[id] = 0
    return Object.assign(out, IDLE)
  }
  for (const id in sens) if (Object.hasOwn(out, id)) out[id] = PHASES.includes(id) ? sens[id] * out[id] : Math.min(1, sens[id] * out[id])
  for (const id of mute) out[id] = 0
  return out
}

/** The analysis switch (settings.analyser 'off', user 2026-11-21), app.ts's every frame: while off, every bound input
 *  reads its stored value (a SYN level its `idle` one), a ⚡ one 0 (live.ts, post.ts boundStep), and milkdrop hears the
 *  idle waveform. */
export const analysis = { off: false }

/** Auto-style's overlay (design C5): `out` (≠ `s`) is a copy of `s`, then each key of either map crossfades from the
 *  source `from` names to the one `to` names, a missing name being the key itself. `w` 0 → 1 is the fade; Auto off is
 *  a fade to `{}`. A source not in `s` reads 0, as in evaluate(). */
export function restyle(s: Sources, from: Readonly<Record<string, string>>, to: Readonly<Record<string, string>>, w: number, out: Sources): Sources {
  Object.assign(out, s)
  for (const m of [from, to]) for (const k in m) out[k] = (1 - w) * (s[from[k] ?? k] ?? 0) + w * (s[to[k] ?? k] ?? 0)
  return out
}

/** The Auto-style 2 s crossfade (design C5, plan S4.3): holds `from`/`to` and `w`; a changed target restarts the ramp
 *  0→1 at 1/2 per s (`w` is 1 at start, so the first target is already in place). App.ts calls this, then `restyle`. */
export function createRemap() {
  let from: Record<string, string> = {}
  let to: Record<string, string> = {}
  let w = 1
  return {
    /** Returns [from, to, w] for the frame. */
    frame(target: Readonly<Record<string, string>>, dt: number): readonly [Record<string, string>, Record<string, string>, number] {
      if (JSON.stringify(target) !== JSON.stringify(to)) {
        from = to
        to = target
        w = 0
      }
      w = Math.min(1, w + dt / 2)
      return [from, to, w]
    },
  }
}

/** The sources a scene reads (design C5): a built-in reads the styled overlay when there is one, any other scene `src`.
 *  The calibration view reads `src` too: it shows what the analyser hears, never Auto-style's remap of it. */
export const sourcesFor = (id: string, src: Sources, styled: Sources | null) => (styled && id.startsWith('builtin:') && id !== 'builtin:calibration' ? styled : src)

/** One cycle of `shape` at t (its fract is the phase): 0..1. Random is a hash of the cycle index, so it holds. */
function shape(s: Shape, t: number): number {
  const p = t - Math.floor(t)
  switch (s) {
    case 'sine':
      return 0.5 - 0.5 * Math.cos(2 * Math.PI * p)
    case 'tri':
      return 1 - Math.abs(2 * p - 1)
    case 'saw':
      return 1 - p // 1 on the beat, falling
    case 'square':
      return p < 0.5 ? 1 : 0
    case 'random': {
      const h = Math.sin(Math.floor(t) * 12.9898) * 43758.5453
      return h - Math.floor(h)
    }
  }
}

const rates = new WeakMap<Binding, Rate>() // a clock binding's rate, built on its first frame: an edit makes a new binding

/** The bound value this frame. An unknown source reads 0; the one-pole is fps-independent; min > max inverts. A clock
 *  keeps its position in `state.y` (0..1 of the range: switching modes never jumps) and steps it by clock.ts with the
 *  source as it is: no amount, shape or smoothing. */
export function evaluate(b: Binding, s: Sources, state: BindState, dt: number): number {
  if (b.clock) {
    let r = rates.get(b)
    if (!r) rates.set(b, (r = clockRate({ source: b.source, ...b.clock })))
    const y = clockStep(state.y, r, s, dt)
    state.y = (b.clock.wrap ? y - Math.floor(y) : clamp(y)) || 0 // || 0: a NaN (a garbage source name) restarts it
    return b.min + (b.max - b.min) * state.y
  }
  let x = Object.hasOwn(s, b.source) ? s[b.source] : 0
  if (b.shape) {
    x = shape(b.shape, x * (b.rate ?? 1))
    if (GATED.includes(b.source)) x *= s.confidence ?? 0
  }
  const y = clamp(b.amount * x)
  const tau = y > state.y ? b.attack : b.release
  state.y += (y - state.y) * (tau > 0 ? 1 - Math.exp(-dt / tau) : 1)
  return b.min + (b.max - b.min) * state.y
}

/** The points family a binding on `source` needs (tracking P6): HANDS for a `hands` id, FACE for a `face` one, else 0. */
export const pointBits = (source: string) => (HAND_IDS.includes(source) ? HANDS : FACE_IDS.includes(source) ? FACE : 0)

/** A bound bool's or event's value for its evaluated `y`, and the new `held` (on at .5). A bool follows the level; an
 *  event is true on the rising edge only (the draw clears it), so one hit fires it once, not on every held frame. `h`
 *  (tracking C6): on at ≥ .5 + h, off below .5 − h; the caller passes .1 for a points source, 0 (today's rule) else. */
export function level(type: 'bool' | 'event', y: number, held = false, h = 0): [value: boolean, held: boolean] {
  const on = y >= (held ? 0.5 - h : 0.5 + h)
  return [on && (type === 'bool' || !held), on]
}
