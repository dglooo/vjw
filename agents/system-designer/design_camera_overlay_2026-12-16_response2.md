# Design response 2: camera overlay · R1, one ramp read as two luma steps (rev 3)

## TL;DR
- R1 accepted. Cause: `k` scales several stacked layers and the scene placement, so the stage luma is a polynomial in `k`.
- Fix: `k` is the weight of ONE mix of two pictures that do not read `k`. The stage luma is then affine in `k`: one ramp = one luma run.
- The coder's idea is right but not enough: the scene placement must stop reading `k` too (counter-example in Proof).
- Unchanged: `OverlayLook`, `LOOKS`, `RAMP`, `GAP`, `stepSwitch`, the engine slot, the picture at `k = 1`.

## Freshness
2026-12-16 on 7757e97. Inputs: plan `_g` :49-56; `_response_c` §R1, "The bound"; `_response_d` "H2 row"; `web/src/`: `camera/overlay.ts:111-173`, `scenes/frame.ts:59-62`, `gl/engine.ts:269-285` (post order); `web/scripts/overlay-runner.mjs:36-58`, `:164-177` (meter), `:335-348` (row).

## §R1 rule 1 (rev 3; replaces `_response_c` §R1 rule 1)
`stage = (1 − k) · T + k · L`, per pixel and channel.
- `T`: the stage with the slot null (the scene at the identity placement).
- `L`: the look at full strength (the scene at the row's placement, then the backdrop, the picture, the line, the glow, the popout person).
- `T` and `L` do not read `k`.
- Look change: during a ramp the scene cross-fades between its two placements; it no longer zooms. ⚠️ Assumption, needs confirmation: fine by eye for `window` and `half` (0.2 s).

## Contract (rev 3; `plateUniforms` + the plate FS, signatures unchanged)
| Uniform | Before | After |
|---|---|---|
| `uK` | none | `k`: the only value that reads `k` |
| `uView` | slewed by `k` | the row's `scene` placement at every `k` |
| `uBack.a` | `a · k` | `a` |
| `uColor.a` | `k` or 0 | 1 or 0 |
| `uPic` | `k` or 0 | 1 or 0 |
- FS: today's chain builds `L`. The last statement mixes `T` (a second `uScene` tap at `gl_FragCoord.xy / uRes`) and `L` by `uK`. `uK` appears nowhere else. The shared chunks stay byte-identical (P-FS1).
- N1 holds (no picture flag). Cost: one more tap, reported.

## Proof
- **Old.** Plate pixel `(1−k)²·S + k(1−k)·B + k·P`. S .2, B 1, P .3: .20 → .45 → .30, two runs.
- **P1 pixel.** `(1−k)·T + k·L` is affine in `k`.
- **P2 stage, still content.** The meter is a fixed positive-weight mean, so `Y(k) = (1−k)·Y_T + k·Y_L`. `k` is monotone in a ramp (rule 2), so one ramp = one luma run.
- **P3 stage sum.** Per frame `Y = (1−k)·A + k·F`: `A` = the scene's stage alone, `F` = the full look alone. In a closed 1 s window where `A` alone and `F` alone give 0 steps (range < .10): `Y = M + e`, `M = (1−k)·A₀ + k·F₀` (mid-ranges), `|e| < .05`. A counted turning point needs a reversal ≥ .10 of `Y`, so a strict reversal of `M`, so another ramp. Steps ≤ ramps touching the window ≤ 3 (starts ≥ 0.5 s apart, 0.2 s long: a fourth needs 1.5 s > 1.2 s).
- **Why the placement too.** One mix over the slewed scene, `window`, S = P = .6: black shows around the shrinking scene, stage .60 → .49 → .60, two runs.
- **Scope.** Exact with the heat post at rest or on `flash` (affine). `post.gain` > 1 clips at 1 (`engine.ts:274-280`): pixels stay monotone in `k`, P2 is not exact. A scene that is not quiet adds its own steps (`_response_c` :24). The row measures both.

## Test T-OV9 (proposed ID; `overlay.test.ts`)
Vitest has no GL, so the sweep checks the proof's two premises, not a copy of the shader.
1. k-sweep: every `LOOKS` row × `k` = 0, .1 … 1: `uK === k`, and every other field equals its value at `k = 1`. Fails on today's code.
2. The FS text given to `program` (the mock records it) holds the token `uK` twice: the declaration and the last statement's weight.
3. Mutants to kill: `a · k` in `uBack`; `uPic = k`; `uView` slewed; a second `uK` factor in a layer.
- Re-base in the same step: `overlay.test.ts:179`, `:190`, `:255` (they pin `k` inside `uView`, `uBack`, `uPic`).

## Rerun rule (lead; the rule stays ≤ 3)
1. `overlay-8hz` as committed, 3 runs: each exit 0, `ramped` true. Expected max ≤ 2 (a ramp starts every 0.625 s here).
2. `overlay-8hz --control` exit 0 (its ramps last one frame; the formula does not change it).
3. The `full` picture now hides the white backdrop at every `k`, so the row no longer drives a bright plate. The patch gains `person: 'off'` (white on 64 % of the stage at `k = 1`: the worst case of `:335`). Row and control exit 0 again; this patch stays in git.
4. `overlay-survive`, its control and `pin` exit 0; GATES.

## Research gaps
`F` alone (plate on, no presses) and the row's `post.gain` peak are unmeasured: P3 predicts, the row decides.

## Decision needed (lead)
Rerun rule 3 as a hard gate (recommended) or reported; the dissolve for `window` / `half`. Effort: S (one coder step).
