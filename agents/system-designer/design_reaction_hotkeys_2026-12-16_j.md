# Design — reaction hotkeys, part j: Variant C — a gate per bound input (`boundStep`)

Part of `design_reaction_hotkeys_2026-12-16.md`.

## Summary
Each bound input learns its reaction once, at bind time, from its ours source (`b.source`). `boundStep` fades the mixed value (ours and donor) toward the input's muted value by `g`, just before the flash gate. The donor chain and vs3 `hear()` inherit the input's reaction. The table needs no donor ids, and limit L1 is gone. The ramp is exact on the input's value, whatever `amount`, clamp or attack.

## Component diagram
```mermaid
flowchart LR
  KEY["key or pad"] --> SW["app.ts key switch"] --> RX[("reactions.ts state")]
  SRC["src, untouched"] --> EV["evaluate: ours + donor chain, mix w"]
  EV --> RG["boundStep: min + (y − min) × g<br/>g by the input's reaction"]
  RX --> RG
  RG --> FG["flashGate"] --> SCN["scenes"]
  SRC --> SIDE["clock bindings, syn_LevelTrail"] -.->|"not reached"| SCN
  CORE["vs3 levels"] --> SIG["vs3/host.ts signal(): level × g"] --> SCN
  RX --> SIG
```

## Files
| file | change |
|---|---|
| `reactions.ts` (new, + test) | the state, rule I-RK1, the ours column of table §B1 |
| `gl/post.ts` (+ test) | `boundStep` takes `g`; an `if (g < 1)` keeps the rest path bit-exact, as T7c does for `w` |
| `gl/live.ts` | tags each bound input with its reaction (`bindInto`); passes `g` at `:852` |
| `vs3/host.ts` | `signal()` scales `sub`, `mids`, `highs`, `air` (`:54-57`, `:62-65`) |
| `app.ts`, `midi.ts` (+ test) | as A, without the two funnels |
| the runner | the rows of A |

**Count:** 6 product files in 3 modules (root, `gl/`, `vs3/`).

## Contracts
```ts
// gl/post.ts — `react`: the input's reaction, set at bind time. `g`: that reaction's gain this frame.
export function boundStep(x: Chain & { donor?: Chain; flash?: FlashState; rest?: number; react?: Reaction },
  s: Sources, w: number, onsets: number[], dt: number, t: number, off?: boolean, g?: number): number
// reactions.ts
export function reactionOf(source: string): Reaction | undefined   // by the ours source
export function gainOf(s: ReactState, r: Reaction | undefined): number   // 1 for undefined
```

## R1–R7
| ID | contract item | tests |
|---|---|---|
| R1 | the tag + `boundStep`; `signal()` for the vs3 levels | T-RK1 on `boundStep`, T-RK1e, row `react-reach` |
| R2 | I-RK1; the ramp on the shaped value | T-RK2 … T-RK2d, row `react-8hz` |
| R3, R4, R5 | as A | T-RK3, T-RK4, T-RK5 |
| R6 | the ours column of the table | T-RK6 (T-RK6b and T-RK6c drop out) |
| R7 | `g` 1 skips the branch | T-RK7 on `boundStep`, row `pin` |

## What it does not reach
- Clock bindings: a clock's output is a position (`bind.ts:174-179`). Only its source can slow it, so the fade must skip a clock.
- `syn_LevelTrail`: `pushTrail` evaluates its own bindings on `s` (`fx/syn.ts:137-143`). It never passes `boundStep`.
- The SYN clocks read the node's uniforms (`synClock`, `gl/live.ts:735`). ⚠️ Not verified: whether every term of a clock is a bound input of that node.

To reach these C needs funnel 1 of A as well. C then equals A plus three more files.

## Roadmap, reuse, risks, effort
- **Roadmap:** as A.
- **Reuse:** the ramp pattern as A. No dependency, no donor code.
- **Risks:** the change sits on the path of every bound input, next to the flash gate (PIN, T7c). A muted value is `min`, which differs from today's mute for a shaped binding. The reach is smaller than A's (above).
- **Effort: L.**
