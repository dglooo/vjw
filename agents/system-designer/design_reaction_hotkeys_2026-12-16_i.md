# Design — reaction hotkeys, part i: Variant B — one mute (the keys drive `settings.mute`)

Part of `design_reaction_hotkeys_2026-12-16.md`.

## Summary
A reaction is a named set of ids in `settings.mute`. A key adds or removes its set with `settings.patch({ mute })`. `gain()` gets one ramp per muted id under rule I-RK1, so every mute ramps, the M button's too. The vs3 fields follow one id of the row through the published copy, as in A. The Sources tab shows the state for free: the M buttons light up.

## Component diagram
```mermaid
flowchart LR
  KEY["key or pad"] --> SW["app.ts key switch"]
  SW -->|"toggleReaction / resetReactions"| SET["settings.patch({ mute })"]
  MBTN["Sources tab: M button"] --> SET
  SET --> LS[("localStorage vjw.audio")]
  SET --> GAIN["gain(out, st, ramps, now)<br/>a muted id × g"]
  SRC["detectors + donor core → src"] --> GAIN
  GAIN --> BIND["restyle, bindings, clocks, SYN chains"] --> FG["flashGate"] --> SCN["scenes"]
  GAIN -->|"g of kick, snare, sub, mid"| V3["vs3 copy × g"] --> HOST["hear() + vs3 host"] --> SCN
```

## Files
| file | change |
|---|---|
| `audio/settings.ts` (+ test) | the table §B1; `toggleReaction`, `resetReactions`: pure helpers beside `toggleAnalysis` (`:127`) |
| `bind.ts` (+ test) | `gain()` takes the ramp state and `now`; a muted id reads value × g. The `gain` tests (`bind.test.ts:392-412`) are rewritten |
| `app.ts` | 8 key cases; the `gain()` call (`:687`); the vs3 copy (`:667`); the analyser gate |
| `midi.ts` (+ test) | 8 `KEYS` entries |
| the runner | the rows of A |

**Count:** 4 product files in 2 modules (root, `audio/`). No UI file: the M buttons read `mute` today (`ui/SourcesTab.tsx:215, 230`).

## Contracts
```ts
// audio/settings.ts
/** The whole set in when any id of it is out, else the whole set out. */
export const toggleReaction: (s: AudioSettings, r: Reaction) => Pick<AudioSettings, 'mute'>
/** Removes the four sets from `mute`. */
export const resetReactions: (s: AudioSettings) => Pick<AudioSettings, 'mute'>
// bind.ts
export type MuteRamps = { g: Map<string, { g: number; dir: -1 | 0 | 1; at: number }>; last: number }
export function gain(out: Sources, st: Pick<AudioSettings, 'sens' | 'mute'> & Partial<Pick<AudioSettings, 'analyser'>>,
  ramps?: MuteRamps, now?: number): Sources
```

## R1–R7
| ID | contract item | tests |
|---|---|---|
| R1 | the set's ids enter `mute`; the vs3 copy as in A | T-RK1, T-RK1e, row `react-reach` |
| R2 | the ramp inside `gain()` | T-RK2 … T-RK2d on `gain()`, row `react-8hz` |
| R3 | `resetReactions` | T-RK3 |
| R4, R5, R6 | as A | T-RK4, T-RK5, T-RK6 |
| R7 | an empty `mute` = today's path | T-RK7, row `pin`. ⚠️ It holds on clean storage only |

## Conflicts with the spec
1. "The Sources tab mute and gain stay as they are." The M button becomes a ramp. The default key removes a hand-made mute of any id in the four sets: the two cannot be told apart.
2. The state is saved in `vjw.audio` (`settings.ts:23`). A mute set on stage survives a reload. The next session starts muted with no key pressed.
3. A hand-unmuted id leaves its set half on. The key's state is then mixed.

A pick of B needs the user's word on item 1: it changes a spec constraint.

## Roadmap, reuse, risks, effort
- **Roadmap:** as A. A hold-to-mute pad would write `localStorage` twice per hit.
- **Reuse:** the `mute` list, its storage and its UI. The ramp pattern as A. No dependency, no donor code.
- **Risks:** `gain()` loses its purity and its signature (callers and tests); limit L1 as A; the three conflicts above; a rewritten `gain()` sits on every frame's path (R7).
- **Effort: M.**
