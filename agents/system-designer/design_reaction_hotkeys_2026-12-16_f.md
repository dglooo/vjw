# Design — reaction hotkeys, part f: Variant A — contracts and timing

Part of `design_reaction_hotkeys_2026-12-16.md`.

## Contracts (`web/src/reactions.ts`)
The module is pure: no import of `settings`, `store` or the DOM. It imports types only (`bind.ts`, `audio/vs3.ts`, `audio/settings.ts`).

```ts
export type Reaction = 'kick' | 'bass' | 'snare' | 'lead'          // key order Digit1–Digit4
type Field = 'kick' | 'onMid' | 'sub' | 'mids' | 'highs' | 'air'   // the Vs3Out fields a scene reads
/** R6: the table of §B1. `src`: Sources ids (ours + donor core). */
export const REACT: Readonly<Record<Reaction, { src: readonly string[]; vs3: readonly Field[] }>>
export const RAMP = 0.2, GAP = 0.5                                 // s, real time; GAP ≥ 0.39

type Analyser = AudioSettings['analyser']                          // 'ours' | 'donor' | 'vs3' | 'off'
/** `g`: 1 reacts, 0 muted. `dir`: the running ramp, 0 = none. `at`: its start, s. */
type Ramp = { g: number; want: boolean; dir: -1 | 0 | 1; at: number }
/** `pick`: the analyser a key asked for. `last`: the last start, s. `kind`: what started then
 *  (-1 a fall, 1 a rise, 0 a pick or nothing yet). `rest`: every g is 1. */
export type ReactState = { r: Record<Reaction, Ramp>; pick: Analyser | null; last: number; kind: -1 | 0 | 1; rest: boolean }

export function create(): ReactState                               // all on: g 1, want true, rest true
export function toggle(s: ReactState, r: Reaction): void           // flips want (R1, R2)
export function reset(s: ReactState): void                         // every want = true (R3)
export function pick(s: ReactState, a: Analyser): void             // the last press wins (R4)
/** One rendered frame (rule I-RK1). Returns the analyser to commit now, else null. */
export function tick(s: ReactState, now: number, i: { editing: boolean; analyser: Analyser }): Analyser | null
/** Funnel 1: `out[id] *= g` for each row's ids. At `s.rest`: no write at all (R7). */
export function apply(s: ReactState, out: Sources): Sources
/** Funnel 2. At `s.rest`: returns `v` itself (R7). Else `out` = a shallow copy of `v`, the fields × g. */
export function vs3(s: ReactState, v: Vs3Out, out: Vs3Out): Vs3Out
/** The reactions whose `want` is off, in key order (the chip, D7). */
export function off(s: ReactState): readonly Reaction[]
```

Notes:
- R7 holds bit for bit: the rest path skips both loops.
- `pick(a)` with `a` = the analyser in force clears the pick. No start is spent.
- Key A (D5) calls `pick(toggleAnalysis(settings.get()).analyser)` (`settings.ts:127`).
- `apply` multiplies in place each frame, as `sens` does (`bind.ts:106`). ⚠️ Assumption, needs confirmation: every id of §B1 is rewritten each frame before `gain()`. Today's mute relies on the same.
- `vs3` shares `bands` and `specHi` by reference (out of scope, §C1).

## Sequence: one key hit 8 times per 1 s
```mermaid
sequenceDiagram
  participant P as key or pad
  participant A as app.ts
  participant R as reactions.ts
  participant F as frame loop
  P->>A: keydown Digit1 at t = 0
  A->>R: toggle(kick), want off
  F->>R: tick(0.00) gate open, the fall starts, last = 0
  loop 0.2 s
    F->>R: tick(now) moves g from 1 to 0
    F->>R: apply(src) and vs3(v)
  end
  P->>A: keydown Digit1 every 125 ms
  A->>R: toggle(kick) per press
  Note over R: want is read only at rest, and a change of direction waits for the gate
  F->>R: tick(0.50) gate open again, the next ramp follows want
  Note over R: at most 2 starts per 1 s
```

## State: one reaction
```mermaid
stateDiagram-v2
  [*] --> On
  On --> Falling: want off, and the gate is open or the last start was a fall
  Falling --> Muted: 0.2 s passed
  Muted --> Rising: want on, no fall and no pick waits, and the gate is open or the last start was a rise
  Rising --> On: 0.2 s passed
```
