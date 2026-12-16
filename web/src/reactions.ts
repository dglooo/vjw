// Reaction hotkeys (plan_reaction_hotkeys S2.1; design _b §B1, _f, _response_g): Digit1–Digit4 mute and restore what a
// scene hears from the kick, the bass, the snare and the lead. Each reaction has a gain g (1 reacts, 0 muted) that moves
// only in whole ramps, and its runs share the light gate with the camera overlay and points (rule I-LG1, lightGate.ts).
// Pure: type imports only, real seconds (not the music clock).
import type { AudioSettings } from './audio/settings'
import type { Vs3Out } from './audio/vs3'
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

/** The reactions whose `want` is off, in key order (the chip, D7). */
export const off = (s: ReactState): readonly Reaction[] => KEYS.filter((k) => !s.r[k].want)

/** One rendered frame, rule I-RK1 rev 2; `now` = real seconds, `gate` = the shared record (I-LG1). Returns the analyser
 *  to commit now: none yet. S2.2 adds the pick, editing and Off, and reads `i` (`_i` until then: noUnusedParameters). */
export function tick(s: ReactState, now: number, _i: { editing: boolean; analyser: Analyser }, gate: LightGate): Analyser | null {
  const all = Object.values(s.r)
  for (const o of all)
    if (o.dir) { // 1. a running ramp is never stopped and never turned
      const f = Math.min(1, (now - o.at) / RAMP)
      o.g = o.dir > 0 ? f : 1 - f
      if (f === 1) o.dir = 0
    }
  const waits = all.filter((o) => !o.dir && o.g !== (o.want ? 1 : 0)) // 2. `want` is read while g rests at 0 or 1
  const fall = waits.some((o) => o.g === 1) // 3. the falls first: no rise starts while a fall waits
  if (waits.length && now - gate.last >= GAP) { // 4. at an opening, every waiting ramp of that kind starts in this frame
    for (const o of waits)
      if (o.g === (fall ? 1 : 0)) {
        o.dir = fall ? -1 : 1
        o.at = now
      }
    gate.last = now
  }
  s.rest = all.every((o) => o.g === 1) // 5.
  return null
}
