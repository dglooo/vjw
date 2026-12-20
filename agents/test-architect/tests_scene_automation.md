## TL;DR

Variant A (one independent list per visual target) is the matrix subject, as picked in `agents/STATE.md` HEAD. Twelve focused checks cover the mapping delta: bounded data, per-target resolution, signal epochs, rendering safety, UI, persistence, and runtime evidence. Existing Scene Builder checks remain the regression baseline for unchanged Studio, copy, launch, camera, and recording behavior.

## Freshness

2026-12-20 · AP-T · source commit `9715362`. Derived from `thoughts/spec_scene_automation.md` §§1–2, `agents/system-designer/design_scene_automation.md` §§2,4–7, `agents/architecture-skeptic/challenge_scene_automation.md` §§1–3, and `thoughts/_archive/creative-engineering-sdlc-v1.2.md` §§3,9,11. Variant A is selected in `agents/STATE.md` HEAD. No tests were executed; hardware remains unknown.

## §1 Strategy

Use pure unit/contract checks for the data contract and resolver, isolated browser probes for real Studio wiring and persistence, and one bounded visual/performance spike for final movement and stage weights. Fixtures are deterministic isolated hats/kick/silence streams plus `two.wav`; no physical devices are required. Every probe runs at 1280px and 390px where UI is involved, with a fresh Vite port and evidence directory. The user's stills/recording review remains manual; it is not a substitute for source/value traces.

The technical spike is distinct from integration: `ap-spike.mjs` measures the rendered movement, stage weights, luminance and frame cost; `ap-data.mjs`, `ap-runtime.mjs`, `ap-ui.mjs`, and `ap-capture.mjs` prove integrated behavior. Existing SB checks in `scratchpad/studio/sb-render-2` and `scratchpad/studio/sb-builder-full3` are referenced for unchanged rendering, save/copy, launch, camera, and recording scope rather than duplicated.

## §2 Matrix

```yaml
- req: A4
  test: AP-T1
  layer: unit
  fixture: deterministic Fragment.maps samples
  bad_input: unknown target/source, NaN amount, out-of-range ms/tick, duplicate or unsorted point
  expected: scoreError rejects atomically with indexed reason; valid A example accepts
  command: cd web && npm test -- src/composition.test.ts src/setlist.test.ts -t AP-T1
  threshold: 0 invalid commits; 100% valid/invalid cases classified
  owner: frontend-coder
- req: A2,A3
  test: AP-T2
  layer: unit
  fixture: hats/kick/fixed/off levels at positions before, on, and after points
  bad_input: point for one target changed while another target is active
  expected: each target resolves its own greatest-at point; holds thereafter; sibling mapping is unchanged
  command: cd web && npm test -- src/programFrame.test.ts -t AP-T2
  threshold: 0 cross-target edits or interpolation; exact boundary winner
  owner: frontend-coder
- req: A2,A5
  test: AP-T3
  layer: unit
  fixture: pause/seek/repeat with queued stale kick, then fresh hat and kick
  bad_input: pre-resume hit timestamp newer than heard delivery but older than transport epoch
  expected: stale hit contributes zero; first fresh matching hit contributes; repeat starts local time at zero
  command: cd web && npm test -- src/programFrame.test.ts src/director.test.ts -t AP-T3
  threshold: 0 stale admissions; 0 nonzero values before fresh matching hit
  owner: frontend-coder
- req: A2,A5
  test: AP-T4
  layer: contract
  fixture: silence, missing/disabled input, fixed and off tracks
  bad_input: absent or nonfinite source level
  expected: absent input resolves zero, silence decays, fixed remains independent, off is zero; no stale tail
  command: cd web && npm test -- src/programFrame.test.ts -t AP-T4
  threshold: 0 NaN/Infinity/stale nonzero outputs
  owner: frontend-coder
- req: A3
  test: AP-T5
  layer: integration
  fixture: colored SLIT II + Phaser and one compatible stage-FX mapping
  bad_input: incompatible target or simultaneous eye/stage edit outside allowlist
  expected: only allowed target changes; unmapped effects and ordinary scene remain byte/behavior compatible
  command: ROOT="$PWD" PORT=5191 OUT="$PWD/scratchpad/studio/ap-data" node scratchpad/studio-check/ap-data.mjs
  threshold: 0 invalid target applications; unchanged SB baseline checks remain green
  owner: lead
- req: A4,A5
  test: AP-T6
  layer: integration
  fixture: valid A JSON imported into a collision-safe Set, copied fragment, legacy documents
  bad_input: malformed maps and mutation of one copied point
  expected: import rejects without mutation; save/reopen/export preserves points; copy is deep-independent; legacy JSON is unchanged
  command: ROOT="$PWD" PORT=5192 OUT="$PWD/scratchpad/studio/ap-runtime" node scratchpad/studio-check/ap-runtime.mjs
  threshold: 0 data-loss or shared-point mutations; 100% round-trip fields equal
  owner: lead
- req: A2,A5
  test: AP-T7
  layer: browser
  fixture: 32-bar colored SLIT II, isolated hats then kick at 4 s, fixed/off, seek and final hold
  bad_input: source selector changed without a fresh matching hit; seconds point beyond fragment end
  expected: UI distinguishes edit/held/actual states; hats-to-kick switch is visible without scene cut; end warning is shown and final hold is stable
  command: ROOT="$PWD" PORT=5193 OUT="$PWD/scratchpad/studio/ap-ui" node scratchpad/studio-check/ap-ui.mjs
  threshold: 0 silent scene switches or misleading state labels; 2 viewport runs complete
  owner: lead
- req: A2,A4
  test: AP-T8
  layer: browser
  fixture: selected fragment at 1280px and 390px with tick and seconds rulers
  bad_input: colliding point, keyboard/numeric invalid position, remove-last-point
  expected: add/select/edit/drag/delete works; collision preserves prior point; fixed unit is respected; empty key is removed
  command: ROOT="$PWD" PORT=5194 OUT="$PWD/scratchpad/studio/ap-ui" node scratchpad/studio-check/ap-ui.mjs --edit
  threshold: 0 invalid commits or clipped essential controls at either viewport
  owner: lead
- req: A3,C2
  test: AP-T9
  layer: technical-spike
  fixture: flat bright scene, saturated flash budget, scanlines↔vignette mixed release, fixed/off Phaser steps
  bad_input: both FX weights released together at dt=0.05; dense 33 ms Phaser alternation
  expected: axis/ramp limits hold, luminance change is attributable, no extra flash admission
  command: ROOT="$PWD" PORT=5195 OUT="$PWD/scratchpad/studio/ap-spike" node scratchpad/studio-check/ap-spike.mjs
  threshold: per-axis delta <= min(dt,0.05)*1.02; flash <=3/s; record changed-area/luminance trace
  owner: lead
- req: A2,A3,C4
  test: AP-T10
  layer: performance
  fixture: mapped and unmapped 60 s replay at 1.00x, same deterministic audio
  bad_input: cold entry, fade, same-source repeat, and invalidation during playback
  expected: phase is deterministic and bounded; outgoing values freeze only through fade; cleanup clears local state
  command: ROOT="$PWD" PORT=5196 OUT="$PWD/scratchpad/studio/ap-runtime" node scratchpad/studio-check/ap-runtime.mjs --perf
  threshold: billed p95 <=5 ms; 0 late frames in 60 s; 0 leaked mappings after Stop/Return
  owner: lead
- req: A1,A5
  test: AP-T11
  layer: visual
  fixture: uninterrupted colored SLIT II recording with audio, imported valid Set
  bad_input: black/white default, photo insertion, missing plate, or camera/light bypass
  expected: colored eyes remain visible from entry through hold; source trace and final motion/FX agree; old modes remain selectable
  command: manual Chrome review plus `node scratchpad/studio-check/ap-capture.mjs`
  threshold: 0 unintended photo/black frames; flash <=3/s; recording decodes with audio
  owner: user
- req: A1-A5
  test: AP-T12
  layer: integration
  fixture: integrated app with existing Studio fixtures and `two.wav`
  bad_input: mapping feature changes legacy workflow, camera, recording, or saved Set behavior
  expected: SB checks remain green and mapping probes add no regression; evidence names commit, command, viewport and exit code
  command: run existing `sb-render-2` and `sb-builder-full3` probes, then AP-T5–AP-T8
  threshold: existing SB pass counts unchanged; 0 new failures
  owner: lead
```

## §3 Coverage

| Requirement / finding | Coverage | IDs |
|---|---|---|
| A1 colored SLIT II and legacy preservation | covered/manual | AP-T11, AP-T12 |
| A2 authoring, sources, timing, audition, actual playback | covered | AP-T2–T4, AP-T7–T8 |
| A3 reuse of effects and stage safety | covered | AP-T5, AP-T9 |
| A4 bounded contract, persistence, import/copy independence | covered | AP-T1, AP-T6 |
| A5 entry, seek, silence, stale hits, repeat, evidence | covered | AP-T3–T4, AP-T7, AP-T10–T12 |
| C1 worklet/transport epoch | covered | AP-T3 |
| C2 mixed FX release | covered | AP-T9 |
| C3 luminance under dense Phaser steps | covered | AP-T9, AP-T11 |
| C4 fade/repeat phase convention | covered | AP-T10–T11 |
| SB unchanged scope | covered by reference | AP-T12 + `sb-render-2`, `sb-builder-full3` |

All proposed spike/integration probes are named but not yet implemented. Hardware behavior and subjective visual approval remain manual/unknown. Verdict: **COVERED (technical checks specified; not executed)**.

STATE entry: AP-T matrix written for picked A: 12 focused IDs, including C1–C4 and separate spike/integration probes.
STATE entry: No tests executed; lead should review AP-T1–T12, then dispatch S3 spike with `ap-spike.mjs`.

## §4 Coverage (S4)

Compared with `agents/planner/plan_scene_automation.md` §§1–6, `AP-T1–T12` covers every planned step and acceptance mapping:

| Plan step | Required evidence / checks | Matrix coverage | Verdict |
|---|---|---|---|
| AP1.1 Data and copies | bounds, allowlists, atomic rejects, deep copies, parser compatibility | AP-T1, AP-T5–6; implementation path `web/src/automation.ts`, `composition.ts`, `setlist.ts` | COVERED |
| AP1.2 Native and stage controls | native defaults, C2 release, C3 luminance, flash budget | AP-T9; technical path `web/src/frame.ts`, `scenes/slitVision.ts`, `scenes/slitGaze.frag`, `scenes/stageMask.ts`, probe `ap-render.mjs` | COVERED |
| AP1.3 Real playback | C1 epoch, held/missing input, C4 phase, cleanup, traces, perf | AP-T2–4, AP-T6, AP-T10; path `director.ts`, `programFrame.ts`, `app.ts`, `gl/live.ts`, probe `ap-runtime.mjs` | COVERED |
| AP2.1 Studio and starters | editable points, rulers, labels, starter, audition, narrow UI | AP-T7–8, AP-T12; path `ui/SceneBuilder.tsx`, `ui/studio.css`, `composition.ts`, `setlist.ts`, `ui/SetList.tsx`, probe `ap-ui.mjs` | COVERED |
| AP2.2 Delivery and regression | recording, export/import, old SB behavior, Russian handoff | AP-T11–12; probes `ap-capture.mjs`, `regress/sb-render.mjs`, `regress/sb-builder.mjs` | COVERED |
| Lead checks | lint, typecheck, Vitest, build, exact ports/evidence, final reruns | AP-T12 and plan §6; all AP-T IDs remain unexecuted | COVERED (pending execution) |

Acceptance mapping check: A1 → AP-T11–12; A2 → AP-T2–4,7–8,10; A3 → AP-T5,9; A4 → AP-T1,6,8,12; A5 → AP-T3–4,7,9–12; C1 → AP-T3; C2 → AP-T9; C3 → AP-T9,11; C4 → AP-T10,11. No missing acceptance was found. The plan supersedes the illustrative commands in §2: use its named paths, especially `ap-render.mjs` and `regress/*`.

Verdict: **COVERED (no execution evidence yet; UNKNOWN until lead runs S4/S6 checks).**

STATE entry: AP-T S4 coverage reviewed against AP-L §§1–6; all steps and A1–A5/C1–C4 map to existing IDs.
STATE entry: No missing acceptance found; plan probe paths supersede illustrative matrix commands.
