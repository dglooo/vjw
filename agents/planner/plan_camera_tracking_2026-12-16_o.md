# Plan: camera point tracking · part o: gate record, order, assumptions

## Gate record
The lead fills this table. S2 and the S-R4 row are prefilled from recorded evidence, as the brief asks; the lead confirms them. UNKNOWN is never PASS.

| stage | status | reviewer | evidence | waiver |
|---|---|---|---|---|
| S2 skeptic | PASS (with findings) | `architecture-skeptic` | `agents/architecture-skeptic/skeptic_camera_tracking_2026-12-16_recheck.md` + `_recheck_b.md`: C1–C12 closed, no open BLOCKER / HIGH. N1 (MED): lead arbitration in STATE HEAD :13, test P-N1 | none |
| S3 spike, rule S-R4 | PASS | spike coder, lead | `agents/research/_adhoc/tracking_spike_2026-12-16.md` (M4, "Rules"); branch `worktree-agent-a32031db71243e1a4` 18d7e99, row `pts-loss` exit 0 | none |
| S3 spike, rule S-R1 | PASS | lead | S0.0 voided twice; CP3 `points-rate` on df42161 (S3.4b rule: off/on/off/on/off, one clip loop per arm, each on arm vs its neighbours' mean − max(1 fps, 5 %)): exit 0, on arms +1.38 / +1.58 fps over their neighbours, spreads .01 / .09; `scratchpad/overlay-runner/cp3-points/final_*` | rule changed by the lead after two void runs (upward drift within a page load); recorded in STATE and plan `_j` S3.4b |
| S4 coverage | PASS (GAPS 10 → lead edits L1–L10 below) | `test-architect` | `agents/test-architect/coverage_camera_tracking_2026-12-16.md` §5 | |
| S6 gates + runner rows | PASS | lead | 63a8da5 (code = 08e544f + docs only; GATES 0/0/0 1352/1352 on 08e544f): selftest 0, smoke 0, pin 0, lane-pin --control 0, points-off 0, --control 0, points-sweep 0 (maxSteps 2), --control 0, lane-pin 0 (base recaptured on 38dc1c8 = 22.8 fps back to back; steady 25.1), points-rate 0 (arms 20.60 / 20.98 / 19.71 / 21.72 / 23.38; sr0, sr1 true) — `scratchpad/overlay-runner/tracking-cp45/`; tags `points-cp4`, `points-cp5` | first lane-pin run FAIL only on nearBase in the fast direction (29.05 vs the old base 24.65 captured under heavier load) and first points-rate void (warm-up arm 16.98) → reruns per the recapture procedure |
| S6 AV QA | PASS (re-verdict: 33 PASS / 0 FAIL / 1 UNKNOWN = S7) | `tester` | `agents/tester/avqa_camera_tracking_2026-12-16.md` (first run UNKNOWN: L1 control missing → fix S6.1 2ce4981 → lead reruns `scratchpad/overlay-runner/tracking-s61-lead/` all exit 0 → re-verdict) | |
| S7 user | UNKNOWN | the user | his own check: the switch on + `web/scripts/points-toy.json` (CP5 demo). The build can close S6 without it | |

There is no S3 user gate: this epic ships no scene (rev 2 `_response_k`).

## Dispatch order
```
S0.0 (lead, alone) → S0.1 → CP0 → S1.1 → S1.2 → CP1
                      S2.1 → S2.2 → S2.3 → S2.4 → S2.5 ; S2.6      (second lane, any time) → CP2
S3.1 → S3.2 → S3.3 → S3.4 → CP3 [→ S3.5 if sr1 fails]
S4.1 → S4.2 → S4.3 → S4.4 → CP4
S5.1 → S5.2 → S5.3 → CP5 [→ S5.4 on the lead's word] → S6 tester → S7 the user
```
- CP3 starts after CP1 and CP2 both passed.
- The spike branch and its worktree stay until S3.4 merges (S2.3, S3.1 and S3.4 copy from 18d7e99).

## Assumptions, need confirmation
1. ⚠️ PP2: the model files are downloaded at postinstall and stay out of git.
2. ⚠️ PP3: falls start before rises at a shared gate opening.
3. ⚠️ PP4: the `lane-pin` control mutates `RETRY_MS`.
4. ⚠️ PP14: lever L1 is in this epic only on the lead's word.
5. ⚠️ `RAMP`, `GAP`, `GRACE`, `SEEN`, the hysteresis .1, the pinch / grip map and `LEAD_MAX` are start values, judged by eye on the user's check (rev 2 D8).
6. ⚠️ S3.1: the synthetic script runs on the frame's `timestamp`.
7. ⚠️ S2.5: `@mediapipe/tasks-vision` imports in node for T-PT12's real lists. If it does not, that half of T-PT12 checks the counts 2556 and 21 from the worker's `ready` in S3.3's browser check.
8. ⚠️ `points-rate` runs on profile Light with the governor's scale pinned at .75 (the spike's run 2).
9. ⚠️ Every rate rule is relative and needs an idle M4 (rev 2 `_response_d` "Open").
10. ⚠️ RG5: the toy's GLSL entry syntax and the standalone JSON shape are the app's; S4.3 and S5.2 take them from the app, not from this plan.
11. ⚠️ Names inside `camera.ts` that the contracts do not freeze (the two `Lane` records, the fresh mark) are the coder's.

## Open, no step (named so nobody builds them by accident)
- Levers L2 (load by family), L5 (a lane per family), L6 (a half-size frame); the GPU delegate; `GestureRecognizer`; `headTurn` / `headTilt` (gap G5); a linger knob (the spike's init is 0.2–0.4 s, under the 1 s rule).
- The overlay's follow (P9) and its `usePoints(FACE)` claim: a later change of the overlay epic.
- D13: a toy's `camera` / `mask` channels in `needsCamera`: a hardening line, the lead's.
- Gap G9: whether a landmark worker needs RECYCLE. It gets the same 30 min rule through the shared code.

## Lead edits after S4 coverage (2026-12-16, binding on every step)
Source: `agents/test-architect/coverage_camera_tracking_2026-12-16.md` §5 (G1–G10). Each coder applies the edits that name its step; the edit text there is the rule.
- **L1 = G1 HIGH (S3.4):** `points-rate --control` (a mutant that must make `sr1` / `lossAlone` fail); the control exits 0 when it catches (the runner's rule, as in the overlay epic).
- **L2 = G2 HIGH:** row `points-off` (+ control) moves to S4.1, the step that adds the switch; S5.3 keeps only its extension.
- **L3–L10 = G3–G10:** accepted as written (model-fetch count in `points-off`, PP3 pinned by a test, the 15 sources pinned by name, caller-side hysteresis + claim OR, claim release on dispose, points-rate JSON keys, manual pick case in T-PT10, `overlay-ctx` with the switch on at CP4).
- **PP3 confirmed** by the lead (falls start before rises at a shared gate opening).
- **S-R1:** UNKNOWN does not block S0.1–S3.3; the CP3 and CP4 tags stay open until S0.0 gives PASS (or a ladder rung holds). S-R4 FAIL route (G8 note) = back to `system-designer`.
- **Not added:** a 60 s autopilot late-frame run (frame time is reported, never gated).


## Lead edits after S2.6 (2026-12-16)
- **L11 (S4.1):** while `vjw.camPoints` is off, the `hands` and `face` groups are hidden in the Scene tab source picker (`Panel.tsx`) and the Sources tab (`SourcesTab.tsx`). A binding that already names one of the ids still loads and reads idle. Why: points ship OFF (user 2026-12-16); 15 dead meters are clutter. The calibration scene leaves both groups out always (S2.6 follow-up).
- **L12 (S4.4):** on switch-off the 13 non-`on` ids hold their last value today (`stop()` keeps the points; S2.6 contract wording). S4.4 resets the slots to idle on switch-off (X/Y .5, the rest 0) so the contract rows can read "idle while the points switch is off"; T-PT9 gains the switch-off case.
- **L14 (S5.3, lead 2026-12-16, from the S5.2 pre-flight):** the `points-sweep` guard is raised from 0.15 to **≥ 0.36** mean-luma apart (every `a` = 1 vs every `a` = 0; ≈ 0.12 per slot). Reason: each gate opening moves one slot and the meter steps at 0.1, so a slot's share must be ≥ 0.1 for the meter to see its ramp; at a 0.15 total the `GAP = 0` control read 0–1 (not caught). The shipped toy measures 0.455 (camera hidden); pre-flight as shipped: row 2 steps/s, control 4. If the camera picture's own motion moves the meter, the row may hide it the way the S5.2 harness did (`scratchpad/tracking-s52/check.mjs`).
- **L15 (after hotkeys S3.1, 759db88; design `_response_l`:24 of the hotkeys epic):** `camera.ts` calls the points only as `P.tick(pts, now / 1000, gate)` with the app's one light-gate record. A later tracking step on `camera.ts` or `points.ts` keeps the `gate` argument and points.ts's `YIELD` line.

## CP0 runner evidence
- **CP0 PASS** (lead, 38dc1c8, tag `lane-base`, M4 ANGLE Metal, load 4.6–7.6 with an outside VM): S0.0 see part `_e`; GATES lint 0 / typecheck 0 / vitest 0 (1325/1325); RUN selftest 0; smoke 0; lane-pin --capture 0 (base mask = picture 29.19 fps); lane-pin 0 (29.50 fps, nearBase Δ +1.1 %); lane-pin --control 0 (caught). Evidence `scratchpad/overlay-runner/s6/`, base `scratchpad/overlay-runner/lane-pin.base.json`.
- **CP1 PASS** (lead, 94d463a, tag `lane-cp1`, M4 ANGLE Metal, load 1.9–2.6): GATES lint 0 / typecheck 0 / vitest 0 (1331/1331); `git diff --stat lane-base HEAD -- web/src` = camera.ts, lane.ts, lane.test.ts only; RUN lane-pin --capture --root <lane-base worktree> 0 (base 38dc1c8: mask = picture 24.65 fps); lane-pin 0 (moved code 24.25 / 24.30 fps, nearBase −1.6 %); lane-pin --control 0 (caught); pin 0; smoke 0. Evidence `scratchpad/overlay-runner/cp1-lane/`. Contract `_c` updated with the S1.2 seams `spawn(now, incoming)` and `onSwap(now)`.
- **CP4 + CP5 PASS** (lead, 63a8da5, tags `points-cp4` + `points-cp5`, M4 ANGLE Metal, load 2.0–4.6, no coder running): see the gate record row "S6 gates + runner rows". `lane-pin.base.json` recaptured on 38dc1c8 (22.8 fps; the old base 24.65 kept as `tracking-cp45/lane-pin.base.38dc1c8-old.json`).
- **CP3 PASS** (lead, df42161, tag `points-cp3`, M4 ANGLE Metal, load 2.3–3.4): GATES lint 0 / typecheck 0 / vitest 0 (1340/1340); RUN selftest 0; smoke 0; lane-pin 0 (vs the lane-base base); lane-pin --control 0 (caught); points-rate 0 (arms 20.59 / 22.04 / 20.74 / 23.28 / 22.66 fps; sr0, sr1, lossAlone, idleAfterStop true). Earlier void runs on 48db18f with the S-R0 rule: `scratchpad/overlay-runner/cp3-points/runs.txt`.
