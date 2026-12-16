// Reaction hotkeys (plan_reaction_hotkeys S2.1–S2.4; design _b §B1, _f, _response_g, _h, _k C10): Digit1–Digit4
// mute and restore what a scene hears from the kick, the bass, the snare and the lead; Digit8/9/0 and key A pick the
// analyser. Each reaction has a gain g (1 reacts, 0 muted) that moves only in whole ramps, and its runs and the analyser
// commits share the light gate with the camera overlay and points (rule I-LG1, lightGate.ts). Three funnels, apply() on
// the sources, vs3() on the vs3 core's signal and frame() on the natives' band levels, multiply what a scene reads by g.
// Pure, real seconds (not the music clock). The one value import is toggleAnalysis, a pure function (plan _r choice 4).
import type { Levels } from './audio/energy'
import { toggleAnalysis, type AudioSettings } from './audio/settings'
import type { Vs3Out } from './audio/vs3'
import type { Sources } from './bind'
import type { FrameInput } from './frame'
import type { LightGate } from './lightGate'

export type Reaction = 'kick' | 'bass' | 'snare' | 'lead' // key order Digit1–Digit4
/** The Vs3Out fields a scene reads (Pick: a name that is not a field fails the build). */
type Field = keyof Pick<Vs3Out, 'kick' | 'onMid' | 'sub' | 'mids' | 'highs' | 'air'>
type Analyser = AudioSettings['analyser']

/** R6: design _b §B1 row for row, in key order. `src`: Sources ids, the ours ids then the donor core's; `vs3`: Vs3Out
 *  fields. In no row (§B2): pitch (a key colour, 0 would jump the hue), hats, onset, energy, the whole-mix levels. */
export const REACT: Readonly<Record<Reaction, { src: readonly string[]; vs3: readonly Field[] }>> = {
  kick: { src: ['kick', 'kickAccent', 'syn_BassHits', 'syn_OnBeat'], vs3: ['kick'] },
  bass: { src: ['bass', 'sub', 'reese', 'wobble', 'wobbleDepth', 'reeseLevel', 'subBody', 'reeseBody', 'syn_BassLevel', 'syn_BassPresence'], vs3: ['sub'] },
  snare: { src: ['snare', 'syn_MidHits', 'syn_Hits'], vs3: ['onMid'] },
  lead: { src: ['mid', 'treb', 'tonal', 'voice', 'band22', 'band27', 'syn_MidLevel', 'syn_MidHighLevel', 'syn_HighLevel', 'syn_MidPresence', 'syn_MidHighPresence', 'syn_HighPresence'], vs3: ['mids', 'highs', 'air'] },
}
/** I-RK1's two knobs, s of real time (D9): every ramp lasts RAMP; runs lie ≥ GAP apart (floor 0.39 s). */
export const RAMP = 0.2, GAP = 0.5
/** CP0 verdict HOLD (plan _f2; design _response_j:21): a commit that turns vs3 on or off holds the gate HOLD s more, so
 *  the next start comes ≥ GAP + HOLD = 1.3 s later and a closed 1 s holds one vs3 switch. */
export const HOLD = 0.8

const KEYS = Object.keys(REACT) as Reaction[]

/** `g`: 1 reacts, 0 muted. `dir`: the running ramp, 0 = none. `at`: its start, s. */
type Ramp = { g: number; want: boolean; dir: -1 | 0 | 1; at: number }
/** `pick`: the analyser a key asked for (S2.2). `rest`: every g is 1. */
export type ReactState = { r: Record<Reaction, Ramp>; pick: Analyser | null; rest: boolean }

export const create = (): ReactState => ({
  r: Object.fromEntries(KEYS.map((k) => [k, { g: 1, want: true, dir: 0, at: -Infinity }])) as Record<Reaction, Ramp>,
  pick: null,
  rest: true,
})

/** A key changes `want` only (R1, R2); tick() moves g. */
export function toggle(s: ReactState, r: Reaction) {
  s.r[r].want = !s.r[r].want
}

/** The default key (R3): every reaction wants on, so only rises can follow. */
export function reset(s: ReactState) {
  for (const k of KEYS) s.r[k].want = true
}

/** An analyser key (R4) stores its pick, so the last press wins. tick() commits it, or clears a pick of the analyser in
 *  force. */
export function pick(s: ReactState, a: Analyser) {
  s.pick = a
}

/** Key A (C10): Off, or back on, toggled against the pending pick, so two presses inside a closed gate cancel. */
export function keyA(s: ReactState, st: AudioSettings) {
  pick(s, toggleAnalysis({ ...st, analyser: s.pick ?? st.analyser, resume: st.analyser === 'off' ? st.resume : st.analyser }).analyser)
}

/** The reactions whose `want` is off, in key order (the chip, D7). */
export const off = (s: ReactState): readonly Reaction[] => KEYS.filter((k) => !s.r[k].want)

/** One rendered frame, rule I-RK1 rev 2; `now` = real seconds, `i` = the editor screen and the analyser in force, `gate` =
 *  the shared record (I-LG1). Returns the analyser to commit now, else null: the caller commits it. */
export function tick(s: ReactState, now: number, i: { editing: boolean; analyser: Analyser }, gate: LightGate): Analyser | null {
  const all = Object.values(s.r)
  for (const o of all)
    if (o.dir) { // 1. a running ramp is never stopped and never turned
      const f = Math.min(1, (now - o.at) / RAMP)
      o.g = o.dir > 0 ? f : 1 - f
      if (f === 1) o.dir = 0
    }
  if (s.pick === i.analyser) s.pick = null // R4: a pick of the analyser in force spends no opening
  // 2. `want` is read while g rests at 0 or 1. Rule 6: on the editor screens every reaction reads it on (`want` keeps).
  const waits = all.filter((o) => !o.dir && o.g !== (o.want || i.editing ? 1 : 0))
  const fall = waits.some((o) => o.g === 1) // 3. the falls, then the pick, then the rises: only the first kind that waits
  let out: Analyser | null = null
  if (now - gate.last >= GAP) { // 4. at an opening that kind starts, all of it in this frame; the start writes gate.last
    if (!fall && s.pick) {
      out = s.pick
      s.pick = null
      gate.last = now + (out === 'vs3' || i.analyser === 'vs3' ? HOLD : 0) // the commit turns vs3 on or off: HOLD
    } else if (waits.length) {
      for (const o of waits)
        if (o.g === (fall ? 1 : 0)) {
          o.dir = fall ? -1 : 1
          o.at = now
        }
      gate.last = now
    }
  }
  s.rest = i.analyser === 'off' || all.every((o) => o.g === 1) // 5. Off: the ramps run on and the funnels scale nothing
  return out
}

/** Funnel 1 (S2.3; R1, R7): each muted reaction's source ids × its g, in place, once per frame after every source is filled
 *  and `gain()` ran, so the Sources-tab mute (a 0) and this one multiply: either alone silences. At `rest` it writes
 *  nothing (R7), and it never creates a key: an id the frame did not fill stays absent. A reaction never writes
 *  `settings.mute` or `sens`; this module has no access to them. */
export function apply(s: ReactState, out: Sources): Sources {
  if (!s.rest)
    for (const k of KEYS) {
      const { g } = s.r[k]
      if (g !== 1) for (const id of REACT[k].src) if (Object.hasOwn(out, id)) out[id] *= g
    }
  return out
}

/** Funnel 2 (S2.3; R1, R7), the vs3 core's `v`: at `rest` `v` itself, else `out` = `v` with each row's fields × its g
 *  (`bands` and `specHi` stay shared by reference, a raw spectrum: design _c C1). hear() and the host's signal() then
 *  read the muted levels. */
export function vs3(s: ReactState, v: Vs3Out, out: Vs3Out): Vs3Out {
  if (s.rest) return v
  Object.assign(out, v)
  for (const k of KEYS) for (const f of REACT[k].vs3) out[f] *= s.r[k].g
  return out
}

/** `to` = `from` with bass × `b`, mid and treb × `m`. */
const scale = (to: Levels, from: Levels, b: number, m: number) => {
  to.bass = from.bass * b
  to.mid = from.mid * m
  to.treb = from.treb * m
}

/** Funnel 3 (S2.4; D4, R1, R7), the frame the scenes read: the natives' own band levels. At `rest` `f` itself, else `out`
 *  = `f`'s fields with `out`'s own `energy`, `level` and `att` (the caller's, so nothing is allocated per frame): bass ×
 *  g(bass), mid and treb × g(lead). `bands`, `onsets`, `lastOnset` and `sync` stay shared. The onset reads stay out:
 *  `Onset` has no kick or snare label, and a muted onset would vanish, a step and not a ramp (design _response_h). */
export function frame(s: ReactState, f: FrameInput, out: FrameInput): FrameInput {
  if (s.rest) return f
  const e = out.energy
  Object.assign(out, f)
  out.energy = e
  e.bands = f.energy.bands
  scale(e.level, f.energy.level, s.r.bass.g, s.r.lead.g)
  scale(e.att, f.energy.att, s.r.bass.g, s.r.lead.g)
  return out
}
