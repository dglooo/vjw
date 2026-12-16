# Design response — reaction hotkeys, part i: §R5 meters and scenes (C5)

Part of `design_reaction_hotkeys_2026-12-16_response.md`. Replaces `_g`:22 (the Calibration assumption) and the R2 line of `_g`:8.

## Why no scene carries a luma control on Digit1
- The kick row holds hits only: `kick`, `kickAccent`, `syn_BassHits`, `syn_OnBeat`, vs3 `kick` (§B1). A hit is a pulse, not a held level.
- `g` multiplies a pulse train. A press adds no pulse. With RAMP and GAP at 0 it can only chop the tail of one kick pulse.
- So a luma `--control` on Digit1 is not reliable on any scene. Calibration is out too: one key moves ≤ 2 of 25 tiles (skeptic `_c` C5).

## Two meters
**Meter L: the stage luma (R2's own words).** `maxSteps(xs) ≤ 3` in 3 of 3 runs (`overlay-runner.mjs:44-64`).
- The stage is the `exposure-8hz` stage: scene `builtin:cosmic-portal-hdr`; the runner jumps its exposure between 0.25 and 4 every 125 ms; the two stage lumas lie ≥ 0.3 apart (`overlay-runner.mjs:335, 363-371`). It is the runner's proven stage at its own light limit.
- The reactions run on top of it (the stage sum), as `overlay-8hz` does (N2).

**Meter G: the run starts (new).** The runner reads each start from the page:
- reactions: each `Ramp.at`, through `__reactions` (`?debug`, `_e`:31);
- overlay: its slot flips, as `overlay-8hz` reads them (`overlay-runner.mjs:395`). A rise starts at the flip on. A fall starts RAMP before the flip off;
- commits: the frame where `__settings.get().analyser` changes. The mix: `__src.donorMix` (`app.ts:411, 673`).

Checks:
- **G1:** two starts are ≥ 0.5 s apart, less one sample period.
- **G2:** no 4 starts within 1.16 s.
- **G3:** no start while `donorMix` moves, and none before 0.3 s after it rests.
- **Reached:** ≥ 1 run per 1 s over the row, and each pressed feature starts ≥ 1 run per 2 s.

Meter G needs no property of the scene. So every `--control` of a reactions row is judged on meter G, and it is always caught.

## Rows
| row | presses | stage | gate |
|---|---|---|---|
| `react-8hz` | Digit1 every 125 ms | `exposure-8hz` | hard, R2: L + G. `--control`: RAMP and GAP near 0 in `reactions.ts`, caught on G |
| `react-8hz-sum` | KeyC + Digit1 (part `_f`) | `exposure-8hz`, look `window`, white | hard, R2: L + G. `--control`: private gates, caught on G |
| `react-8hz-level` | Digit2 every 125 ms | the scene that S0 picks | hard when S0 finds a scene: L, with its own luma `--control` |
| `react-4pad` | Digit1–4 together | `exposure-8hz` | reported |

## The level scene (the luma link)
B4 says: the gains are bounded, so the luma is bounded. Meter G proves the first half. A level row proves the link on a real stage: with RAMP and GAP near 0 the luma steps at the press rate, and with the gate it does not.
- The bass row holds levels. At least 81 bindings in `scenes/builtin.ts` read a bass-row id.
- First candidate: the `own/flythrough` built-in: `glow` ← `sub`, range 0.3–2, attack 0.02, release 0.25 (`scenes/builtin.ts:123`).
- ⚠️ Assumption, needs confirmation: its stage luma follows `glow` by ≥ 0.10. Measurement M-RG5 in step S0 decides (part `_j`).

## The skeptic's recheck criterion for C5 (`_e`:34)
"The R2 scene id, with a measured swing ≥ .10 under its control."
- The R2 scene id: `builtin:cosmic-portal-hdr` under the exposure jumps. Its own swing is measured: ≥ 0.3 (RG2 of the overlay plan).
- A swing ≥ 0.10 from a reaction: M-RG5 measures it in S0, before S4. No value is claimed here.
- Lead guidance allows a different meter: meter G carries the controls in both cases.
