# Plan — reaction hotkeys, part c: checkpoints CP2, CP3

Part of `plan_reaction_hotkeys_2026-12-16.md`.

## CP2 — the reactions core, F-OFF and the chip text; all pure (S2.1–S2.6)
**Lead's commands:**
1. GATES
2. `git diff --stat <CP1 commit> -- web/src/audio/donor.test.ts web/src/camera/overlay.test.ts web/src/camera/points.test.ts` (PA2 and the overlay and points tests are unedited)

**PASS:** 1 exits 0; 2 prints nothing. The S2.5 report holds T-OFF1's RED output (exit 1 before the fix).

**Frozen contract** (`web/src/reactions.ts`; design `_f`:9-33, `_response_d`:31-32, `_response_h`:9-12):
```ts
export type Reaction = 'kick' | 'bass' | 'snare' | 'lead'      // key order Digit1–Digit4
export const REACT: Readonly<Record<Reaction, { src: readonly string[]; vs3: readonly Field[] }>>
export const RAMP = 0.2, GAP = 0.5                             // one line, this order (mutant anchor)
type Ramp = { g: number; want: boolean; dir: -1 | 0 | 1; at: number }
export type ReactState = { r: Record<Reaction, Ramp>; pick: Analyser | null; rest: boolean }
export function create(): ReactState
export function toggle(s: ReactState, r: Reaction): void
export function reset(s: ReactState): void
export function pick(s: ReactState, a: Analyser): void
export function keyA(s: ReactState, st: AudioSettings): void    // C10
export function tick(s: ReactState, now: number, i: { editing: boolean; analyser: Analyser }, gate: LightGate): Analyser | null
export function apply(s: ReactState, out: Sources): Sources     // funnel 1
export function vs3(s: ReactState, v: Vs3Out, out: Vs3Out): Vs3Out   // funnel 2
export function frame(s: ReactState, f: FrameInput, out: FrameInput): FrameInput   // D4
export function off(s: ReactState): readonly Reaction[]
```
- `ui/bar.ts`: `audioSummary(s, detected, scene?, off: readonly Reaction[] = [])`.
- `gl/post.ts`: no signature change.

**Demo:** none. Nothing is wired.

## CP3 — wired: the thinnest end-to-end slice (S3.1–S3.4)
**Lead's commands:**
1. GATES
2. `git diff --stat <CP2 commit> -- web/src/audio/donor.test.ts` (PA2); the test `T-OV7` in `web/src/midi.test.ts` is unedited (T-MIDI-REG)
3. RUN `smoke`; RUN `pin`; RUN `pin --control` (R7)
4. The N5 rows again, because the record is live from S3.1: RUN `overlay-8hz`, `overlay-8hz --control`, `overlay-8hz-off`, `overlay-8hz-off --control`, `overlay-survive`, `overlay-survive --control`

**PASS:** 1, 3 and 4 exit 0; 2 shows no edit.

**Frozen contract:**
- `?debug` hooks in `app.ts`: `__reactions` (the `ReactState`), `__lightGate` (the record).
- `store.ts`: `reactOff: readonly Reaction[]` (memory only, no storage key).
- `midi.ts` `KEYS`: 19 entries. The 8 new codes and labels: part `_k`, S3.2.
- Frame order in `app.ts`: `lightFrame(…)` (rule 3 → the camera tick → the keys) → … → `gain()` → `apply()` → `restyle`; `vs3()` at the `vs3Live.s` line; `frame()` at the `fs` line.
- `camera.ts`: `tick(now: number, gate?: { last: number })`. From S3.1 the only call form in it is `P.tick(pts, now / 1000, gate)` (a lead edit for the tracking plan, design `_response_l`:24).

**Demo** (`npm run dev`, a track with a kick; keys on the stage, no field focused):
1. `1`: the kick-driven motion fades out in about 0.2 s. `1` again: it fades in. The return never flashes.
2. `2`, `3`, `4`: the same for bass, snare and lead. The audio chip reads, for example, `ours · auto dnb · mid · −kick −lead`.
3. `` ` ``: all four come back together.
4. `8`, `9`, `0`: the chip reads ours, vs2, vs3. vs2 still crossfades in 2 s. `A` twice in a row: no change.
5. A vs3 scene in vs3 mode and a tunnel scene both answer `1` and `2`.
6. The MIDI panel's learn list shows 19 buttons. A pad learned on "kick reaction on/off" acts as `1`.
7. With the editor open (`L`) the eight keys do nothing, and a muted reaction reads on until the editor closes.

Known limits to tell the user (design `_response_m`:11): L1 (6 SYN names answer another key in ours mode), L2 (lead = mids + highs, a band split), the onset reads of particles and glitch answer no key, a press can wait ≤ 1.0 s behind another feature and ≈ 2.3 s after a vs2 switch (D13).
