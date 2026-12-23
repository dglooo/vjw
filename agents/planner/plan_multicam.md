# Plan — Camera Mixer release 1, variant A (`plan_multicam`)

## TL;DR
- 26 atomic steps in 6 checkpoints build Camera Mixer release 1, variant A. Master is shippable after every step. A one-camera user sees no new control until S5.2 mounts the angle list.
- S1.1 is today's defect alone, test first: grabs without a display size (`web/src/camera/camera.ts:713`). S1.2 pins it in headless Chrome and seeds `web/scripts/multicam-runner.mjs`.
- First real try for the user: CP5, after S5.2 (buttons) and S5.3 (keys U / I / O / J, K, MIDI Learn). Device and file angles, timing now / beat / bar, failover to main. Crop angles, previews and the per-angle mask come in CP6.
- Two lanes fit the two-agent limit (`plan_multicam_rules.md` §6). The critical path to the first real try is 12 steps.
- Higher authority changed matrix rows T20, T42, T43, T44 and the held-slot rule (two slots, N2). Seven open questions carry a default each (rules §4). No test has run: every gate after S3 is UNKNOWN.

## Freshness
2026-12-24 · planner (Fable 5.2) · master at 91d925c8 (after 8833c4c9) · no product file changed, no test run, no camera opened.
Inputs, in order of authority: `agents/STATE.md` HEAD (rulings of 2026-12-24) · `agents/research/_adhoc/multicam_spike_2026-12-24.md` · `agents/architecture-skeptic/challenge_multicam.md` § Recheck · `agents/system-designer/design_multicam_response.md` · `agents/system-designer/design_multicam.md` MC1–MC9, Variant A · `agents/test-architect/tests_multicam.md` §1–§4 · `thoughts/spec_multicam.md` §2.
Every line anchor in a step was confirmed today by Read or Grep. Anchors drift when the scenes team merges; rules §1 says how to find them again.
Files of this plan, all in `agents/planner/`: `plan_multicam.md` (this overview) · `plan_multicam_rules.md` (step rules, rulings, matrix deltas, open questions, shared files, lanes) · `plan_multicam_cp1.md` … `plan_multicam_cp6.md` (the steps, each with status `[ ]`, the frozen contract and the demo).

## Chosen variant
A: one pipeline + warm sources. `agents/system-designer/design_multicam.md` § Variant A, as overridden by `design_multicam_response.md` §2 (M1–M6) and §7. Picked by the lead on 2026-12-24 (`agents/STATE.md` HEAD).

## Checkpoints and steps
Each line: step, then the tests it carries. Full text, frozen contract and user demo are in the CP file.
- **CP1 — today's defect, fixed and pinned** (`_cp1`). S1.1 grab with a display size (D1, D2) · S1.2 runner seed, row `cropcolor` arm `scaled` (T41).
- **CP2 — dark foundations** (`_cp2`). S2.1 two held flash slots (T10, T11) · S2.2 `Ring.cut` and ring natives (T14) · S2.3 Infernal Echo, Cosmic Portal (T15, T16) · S2.4 Face Cuts (T13, T06) · S2.5 Echo Skin, Alter Ego (T17, T06) · S2.6 points `cut()`, overlay accept rule (T29, T21 half).
- **CP3 — camera core** (`_cp3`). S3.1 sources map (T23, T28a) · S3.2 source clock, events, `holdAir()` (T18, T25, T27, H1) · S3.3 `air()` in two phases (T21, T22, T24, T26).
- **CP4 — take logic, no UI** (`_cp4`). S4.1 angle list model (T01, T04, T19 half) · S4.2 `press`, `stepTake` (T02, T08) · S4.3 `takeStep` on the light record (T07, T09, T12, T11 release arm) · S4.4 forced take to main (T05, T28b).
- **CP5 — angles in the app: the first real try** (`_cp5`). S5.1 store, list state, Start, picker (T19, T28c) · S5.2 `ui/Angles.tsx` rows (manual) · S5.3 keys and MIDI Learn (T03) · S5.4 runner boot, row `keys` (T34, T35) · S5.5 runner rows `failover`, `busy` (T33, T39).
- **CP6 — crop angles, previews, per-angle mask, remaining evidence** (`_cp6`). S6.1 crop mapping and cropped grab (T20, T41 rest) · S6.2 crop controls, mirror, previews (A2) · S6.3 per-angle mask (A1) · S6.4 runner rows `preview`, `rec` (T32, T36) · S6.5 runner rows `faceCuts`, `ghost` (T37, T38) · S6.6 runner row `frametime` (T40, T44, T45).

## Matrix IDs outside the steps
- **Lead:** T30 after every step (the done-check plus the diff of existing tests) · T31 (the ruling record names `native/vs3-limitless`) · every runner command · reading T44 and T45 from the row `frametime`.
- **User:** T46, the two-camera script of matrix §4, after S5.5.
- **Answered by the spike, not run again:** T42 (its logic is T20) and T43 (two of its numbers are reported in `frametime`). T41 is the one regression row that stays in the runner, as `cropcolor`.
- Plan tests without a matrix row: D1, D2, H1, A1, A2 (rules §3.12).

## Acceptance mapping
| ID | Proof |
|---|---|
| R1 | S4.1 T01 · S3.1 T28a · S5.1 T19 · S6.1 T20 · S6.3 A1 · S5.2 rows |
| R2 | S4.2 T02 · S5.3 T03 (key K) |
| R3 | S3.3 T26 · S2.2–S2.5 T13–T17 · S5.5 T33 · T46 answer e |
| R4 | S4.2 T02 · S5.3 T03 · S5.4 T34 |
| R5 | S3.2 T27 · S2.6 T29 |
| R6 | S6.2 · S6.4 T32 |
| R7 | S3.2 T25 · S4.1 T04 · S4.4 T05, T28b · S5.5 T33 · T46 answers b, c, d, h |
| R8 | T30 after every step · S2.1 T10, T11 · S4.3 T12 · S2.4, S2.5 T06 · S5.4 T34, T35 · S6.4 T36 · the one-camera demos of CP2–CP4 |
| Recheck conditions | 1 → S3.2, S4.4 · 2 → S4.3 · 3 → S2.1 · 4 → S3.1, S3.3 · 5 → S4.3 · 6 → S2.3, S3.3, S4.4, S6.1, T31 · 7 → S6.1, Q5, Q6 |
| Spec §5 numbers | S5.5 (switch-to-frame, unplug) · S6.6 (switch-to-valid-mask, late frames, frame time) · S6.4 (REC) · T46 (two real cameras) |
| Look gate (response §4) | the user, at the CP5 demo: one take with a cutout look, one with Face Cuts |

## Gate record
| Stage | Status | Reviewer | Evidence | Waiver |
|---|---|---|---|---|
| S0 intake | PASS | lead; the user approved the build on 2026-12-23 | `thoughts/spec_multicam.md`, R1–R8 | — |
| S1 research | PASS | lead | `agents/research/_adhoc/multicam_inputs_2026-12-23.md`; `audio-dsp` not run, no detector changes | — |
| S2 design | PASS | system-designer | `design_multicam.md`, `design_multicam_response.md` (10 findings accepted) | — |
| S2 skeptic | PASS with conditions | architecture-skeptic, recheck at 3e89b659 | `challenge_multicam.md` § Recheck. N1 (HIGH) is closed only while S3.2 and S4.4 carry condition 1 | none |
| S2 variant pick | A | lead, 2026-12-24 | `agents/STATE.md` HEAD | — |
| S2 matrix | PASS (delivered, nothing run) | test-architect | `tests_multicam.md`, 46 rows; rulings O1–O6 in STATE | — |
| S3 spike S1 + S2, fake devices and clips | PASS | frontend-coder spike; lead | `multicam_spike_2026-12-24.md`: Chrome 159; crop error ≤ 1/255, landmarks ≤ 1.1 %; standby ≥ 28.18 fps; mask rate −0.1 % and −0.2 % (one disturbed run −14.1 %, repeated) | — |
| S3 two real cameras | UNKNOWN | the user | T46, runnable after S5.5 | |
| S4 plan | UNKNOWN | lead | this plan | |
| S4 coverage | UNKNOWN | test-architect | rules §3, 12 deltas | |
| S5 build | UNKNOWN | | | |
| S6 gates + harnesses | UNKNOWN | | | |
| S6 AV QA | UNKNOWN | | | |
| S7 user | UNKNOWN | | | |

PASS in S0–S2 means that the document exists and carries the named verdict. No Vitest row and no runner row of this epic has run. UNKNOWN is never PASS.
