# Design — reaction hotkeys, part e: Variant A — a reaction layer beside `gain()` (recommended)

Part of `design_reaction_hotkeys_2026-12-16.md`.

## Summary
One new pure module holds the table (§B1), the four ramps and the gate (§I1). `app.ts` calls it at two funnels. Funnel 1 is `src` right after `gain()`: the ours ids and the donor-core ids. Funnel 2 is the vs3 signal as `app.ts` publishes it. `bind.ts`, `gl/`, `fx/`, `audio/` and `vs3/` do not change. At rest the layer writes nothing and copies nothing. This is the simplest variant that meets R1–R7.

## Component diagram
```mermaid
flowchart LR
  KEY["key or pad<br/>app.key(code)"] --> SW["app.ts key switch"]
  SW -->|"toggle / reset / pick"| RX[("reactions.ts state")]
  TICK["frame: tick(now)"] --> RX
  RX -->|"analyser to commit"| SET["settings.patch({ analyser })"]
  SRC["detectors + donor core → src"] --> GAIN["gain(): sens, mute, Off"]
  GAIN --> APPLY["apply: id × g"]
  RX --> APPLY
  APPLY --> STY["restyle"] --> BIND["bindings, clocks,<br/>SYN chains, trail"]
  BIND --> FG["flashGate"] --> SCN["scenes"]
  CORE["vs3.out"] --> V3["vs3: copy × g"]
  RX --> V3
  V3 --> LIVE["vs3Live.s"] --> HOST["hear() + vs3 host"] --> SCN
  RAW["raw audio: f.energy, f.onsets,<br/>waveform, audio textures"] -.->|"out of scope"| SCN
```

## Files
| file | change |
|---|---|
| `web/src/reactions.ts` (new) | table §B1, rule I-RK1, `tick`, `apply`, `vs3` |
| `web/src/reactions.test.ts` (new) | T-RK1 … T-RK10 |
| `web/src/app.ts` | 8 key cases; `tick` per frame; `apply` after `gain()` (`:687`); `vs3` at `:667`; `__reactions` under `?debug` (beside `__src`, `:411`) |
| `web/src/midi.ts` | 8 `KEYS` entries; the comment (these are no strobe pads: I-RK1) |
| `web/src/midi.test.ts` | T-RK5 |
| `web/scripts/overlay-runner.mjs` | rows `react-reach`, `react-8hz`, `react-4pad`, `analyser-8hz`, `react-keys` |
| D7: `store.ts`, `ui/bar.ts`, `ui/Overlay.tsx` | a suffix on the audio chip (`audioSummary`, `ui/bar.ts:12`), e.g. `ours · auto dnb · mid · −kick −lead` |
| D6: `gl/post.ts`, `gl/post.test.ts` | the F-OFF root fix |

**Count:** 3 product files (1 new, 2 edited) in 1 module (root). With D7: 6 files in 2 modules (root, `ui/`). With D6 too: 7 files in 3 modules.

The name is `reactions.ts`, not `react.ts`: the app imports the `react` package.

## Reuse
- The pattern of `camera/points.ts tick()` (shared gate, one direction, falls first) and of `camera/overlay.ts stepSwitch` (whole ramps). Own code: no licence record.
- `reactions.ts` carries its own gate, about 20 lines, as `points.ts` declares its own RAMP and GAP today. ponytail: this is the third copy of the ramp. Fold the three into one `ramp.ts` when one of them next changes (a hardening line). An extraction now would touch `points.ts` while the tracking lane is open.
- Both funnels exist: `gain()`'s place (`app.ts:687`) and the `vs3Live` publication (`:667`).
- The harness exists: `steps()`, `press()`, `base8hz` and the `--control` rule in the runner.
- No new dependency. No donor code.

## Frame order (contract)
1. `tick(now / 1000)` runs once per rendered frame, before `:667`, beside `camOverlayFrame` (`:649`). A returned analyser goes to `settings.patch({ analyser })`. It is in force by the next frame.
2. `:667`: `vs3Live.s = analyser === 'vs3' ? vs3(rx, vs3.out, scratch) : null`.
3. `:687`: `gain(src, st)`, then `apply(rx, src)` unless Off, then `restyle` (`:688`).

The key cases call `toggle`, `reset` or `pick` and nothing else. With D7 they also patch the store with `off(rx)`.
