# Plan: camera overlay · part j: acceptance mapping, matrix IDs, gate record

## Acceptance mapping
The brief names no spec section. The acceptance list is the design's Constraint 2 (from the lead's brief) and the decisions in STATE HEAD :12.

| criterion | step | proof |
|---|---|---|
| on over any scene; survives cuts, fades, `prepare()` | S1.1, S1.2, S1.6 | T-OV4b, T-SURV1 |
| flash: I-OV1, ≤ 3 per second | S1.1, S1.6, S2.3 | T-OV1, T-OV2, T-OV8, T-OV7b, T-OV-8HZ |
| REC records the overlay | S2.5 | T-REC1 |
| Light stays usable | S3.2 | T-COST1 (reported) |
| harnesses use the fake camera only | S0.1 | the runner's flags; `smoke` |
| the look is data | S1.1, S1.4, S3.1 | T-OV6, T-VIS2 |
| overlay off = today's frame | S0.3, S1.2 | T-PIN1, T-OFF1 |
| D2 under the heat post | S1.2 | P-ON1 |
| D3 key C (G9) | S1.5 | the step's browser check |
| D4 the five rows | S1.1 (rows), S3.1 (T-VIS2; M11) | T-VIS2; the values: user stills review |
| D5 the person twice | CP1 | the lead's note to the user |
| D6 not on E/G; the AI still | S1.1, S2.1, S2.4, S2.5 | T-OV5a, T-OV5c, T-OV5d, T-OV5b |
| D7 no linger | S1.1, S3.2 | T-G1 (reported) |
| D8 RAMP .2 s, GAP .5 s | S1.1 | T-OV1 |
| D9 the pad after I-OV1 | S2.3 | T-OV7, T-OV-KEYC |
| N1 hiding through `k` only | S1.4 | T-OV3b |
| N2 the stage sum | S1.6 | T-OV-8HZ |
| C3 no picture | S1.1 | T-OV3 |
| C4 one handle | S1.1 | T-OV4 |
| C7 failed link | S1.5, S2.4 | T-FAIL1, T-FAIL1b |
| C8, C9 | S1.4, S3.1 | T-OV6, T-VIS1 |
| persistence | S1.5 | T-PER1 |
| context loss | S2.4 | T-CTX1 |
| C12 debt line | lead | T-DOC1 |
| the look by eye | S7 | T-USER1: user stills review |

## Matrix IDs: 31, each mapped once
| layer | test → written in | run by |
|---|---|---|
| unit (16) | T-OV1, T-OV2, T-OV3, T-OV5a, T-OV8, T-OV4, T-OV4b → S1.1 · T-OFF1 → S1.2 · T-OV6, T-OV3b → S1.4 · T-PER1, T-FAIL1 → S1.5 · T-OV5c → S2.1 · T-OV7, T-OV7b → S2.3 · T-GATE1 → the lead | GATES, every step and CP |
| browser (8) | T-PIN1 → S0.3 (`pin`, with `base-8hz`) · T-OV-8HZ → S1.6 (`overlay-8hz`) · T-SURV1 → S1.6 (`overlay-survive`) · T-OV5d → S2.4 (`overlay-G`) · T-CTX1 → S2.4 (`overlay-ctx`) · T-FAIL1b → S2.4 (`overlay-fail`) · T-OV5b → S2.5 (`overlay-still-ai`) · T-REC1 → S2.5 (`overlay-rec`) | the lead, at the CP and at S6 |
| visual (2) | T-VIS1 → S3.1 (`overlay-still`) · T-VIS2 → S3.1 (`overlay-rows`) | the lead, CP3 and S6 |
| performance (2) | T-COST1 → S3.2 (`overlay-cost`) · T-G1 → S3.2 (`overlay-g1`) | the coder's report; the lead reads it |
| manual (3) | T-OV-KEYC → the lead at CP2 · T-DOC1 → the lead before S6 · T-USER1 → the user at S7 | lead, lead, user |

Plan-local checks, not in the matrix: P-ON1 (S1.2), P-FS1 (S1.3), `selftest` (S0.1), the row controls.

## Gate record
The lead fills this table. UNKNOWN is never PASS. The two S2 rows carry the lead's record from STATE HEAD :12.

| stage | status | reviewer | evidence | waiver |
|---|---|---|---|---|
| S2 skeptic | PASS | `architecture-skeptic` | `agents/architecture-skeptic/skeptic_camera_overlay_2026-12-16_recheck.md` + `_b` (0 BLOCKER/HIGH; open LOW: C12, N1, N2) | |
| S2 matrix | PASS (delivered) | `test-architect` | `agents/test-architect/matrix_camera_overlay_2026-12-16.md` (31 tests) | |
| S3 spike + user | UNKNOWN | lead · user | no spike was run: "planned directly" (STATE HEAD :12) | |
| S4 coverage | PASS (GAPS 6 + 13 → lead edits E1–E6, M1–M13 below) | `test-architect` | `agents/test-architect/coverage_camera_overlay_2026-12-16.md` §3 | |
| S6 gates + AV QA | PASS with waivers | lead (runner) · `tester` | 38dc1c8, `scratchpad/overlay-runner/s6/`; `agents/tester/avqa_camera_overlay_2026-12-16.md` (32 PASS, 0 FAIL, 2 UNKNOWN) | I-1 shipped glow / line → S7 eye + hardening (lead); I-2 C12 → hardening debt (skeptic LOW) |
| S7 user | UNKNOWN | user | T-USER1: the look by eye in the app | |

Per-CP runner evidence (the lead adds SHA, command, exit code):
- **CP0 PASS** (lead, 669fe9f, tag `overlay-base`, M4 ANGLE Metal): GATES lint 0 / typecheck 0 / vitest 0 (1205/1205); RUN selftest 0; smoke 0; base-8hz 0; base-8hz --control 0; pin --capture 0 (5 STABLE + 4 luma-only, base `scratchpad/overlay-runner/pin.base.json`); pin 0; pin --control 1 (mutant caught, as E2 requires; note: pin's control exits 1 on a caught mutant, base-8hz's control exits 0 — the runner's two conventions).
- **CP1 PASS** (lead, 05f67ad, tag `overlay-cp1`, M4): GATES lint 0 / typecheck 0 / vitest 0 (1230/1230); RUN overlay-8hz 0; --control 0; overlay-8hz-off 0; --control 0; overlay-survive 0; --control 0; pin 0 (CP0 base); smoke 0. R1 closed by design rev 3 (`_response2`, uK one mix); coder runs: overlay-8hz max 2 ×3, overlay-8hz-off max 3 ×3 (at the bound, I-OV1 allows it).
- **CP2 PASS** (lead, d962bd3, tag `overlay-cp2`, M4): GATES lint 0 / typecheck 0 / vitest 0 (1234/1234); RUN overlay-G 0; overlay-G --control 0 (caught); overlay-ctx 0; overlay-fail 0; overlay-still-ai 0; overlay-still-ai --control 0 (caught); overlay-rec 0; overlay-rec --control 0; overlay-8hz 0; overlay-survive 0; pin 0. Runner rule: every --control exits 0 when it catches its mutant (E1/E3 wording superseded). AI channel works with HMR off.
- **CP3 PASS** (lead, 1cc1216 code / 34abc57, tag `overlay-cp3`, M4 ANGLE Metal): GATES lint 0 / typecheck 0 / vitest 0 (1322/1322 on 1cc1216, 1325/1325 on 34abc57); RUN overlay-rows 0; --control 0 (caught); overlay-still 0; --control 0 (caught); overlay-g1 0 (reported, idle machine: cold 824 / after G 890 / after camera 737 ms); overlay-cost 0 (reported, idle machine, Light, card off → on, 60 s: vs3-citadel late 0 → 3, vs3-idol 0 → 18, vs3-pearl 1 → 26; camera GL p95 .55–.72 → 3.6–4.3 ms; plate p50 3.5–5.1 / p95 5.4–7.5 ms; scale .75 except pearl on → .6). Evidence `scratchpad/overlay-runner/cp3/`. **D7 (lead):** no linger stays; the ≈ .8 s from C to the picture is the worker cold start, told to the user at S7. **§R4 lever decision (lead):** late frames rise (≤ 26 / 60 s on the heaviest scenes), so the decision is opened and moved to the optimisation epic (frame time is reported, never gated): `agents/hardening.md` line 2026-12-16 overlay cost. The plate's 3.5–5 ms for one pass (S1.4 read ≈ .04 ms) is suspected to include a deferred camera / mask texture upload; that epic checks it first.
- **Post-CP3 coverage** (`agents/test-architect/coverage_camera_overlay_2026-12-16_post.md`: 31 IDs, 24 MAPPED, 7 DRIFTED, 0 MISSING, GAPS 6). Lead: GAP-1 the shipped glow / line outside the plate are not measured (rows patch them to 0) → the user's S7 eye + `agents/hardening.md`; re-measure when the screenshot tunes LOOKS. GAP-2 `pin --control` moves to exit 0 on a caught mutant (tracking S0.1 coder, same file). GAP-3/4/6 the test-architect amends the matrix. GAP-5 lead RUN on 5d6503f: T-OV-KEYC `git merge-base --is-ancestor ece8a0a 053448c` exit 0; T-DOC1 grep "6 Hz" / "one quarter" / "look half" in hardening.md exit 0.
- **S6 runner evidence PASS** (lead, 38dc1c8, M4 ANGLE Metal, load 3.7–7.6 with an outside VM): GATES lint 0 / typecheck 0 / vitest 0 (1325/1325); RUN, every exit 0: selftest, smoke, base-8hz (+control), pin (+control, now exit 0 on catch), overlay-8hz (+control), overlay-8hz-off (+control), overlay-survive (+control), overlay-G (+control), overlay-ctx, overlay-fail, overlay-still-ai (+control), overlay-rec (+control), overlay-rows (+control), overlay-still (+control), overlay-g1 (807 / 890 / 879 ms, reported), overlay-cost (late off → on 0→3 / 0→49 / 0→7, plate p50 3.5–4.8 ms, reported). Evidence `scratchpad/overlay-runner/s6/` (`runs.txt` + one log per row).

| CP | status | evidence |
|---|---|---|
| CP0 | UNKNOWN | |
| CP1 | UNKNOWN | |
| CP2 | UNKNOWN | |
| CP3 | PASS | lead runner, see the CP3 line above (tag `overlay-cp3`) |

## Lead edits after S4 coverage (2026-12-16, binding on every step)
Source: `agents/test-architect/coverage_camera_overlay_2026-12-16.md` §3. Each coder applies the edits that name its step; the edit text there is the rule.
- **E1 = G1** (S2.5, CP2): add `overlay-still-ai --control` (mutant removes the `drawn()` wait in `still()`), must exit 1.
- **E2 = G2** (S0.3, CP0): add `pin --control` (mutant changes one constant in one STABLE scene's FS), must exit 1. T-PIN1 pass rule = every STABLE hash = base, PIN list ≥ 8 ids (the old 33/33 is dead).
- **E3 = G3** (S2.4, CP2): add `overlay-G --control` (mutant forces `editing` false in `overlay.ts`), must exit 1; keep the no-press run as a meter check.
- **E4 = G4** (S1.1): T-OV1 asserts ramp-start spacing ≥ 0.5 s explicitly (the window count alone passes GAP .3).
- **E5 = G5** (S1.1): T-OV4b = the overlay's own handles = 1 at every sample; `users.count()` ≥ 1 while held.
- **E6 = G6** (S1.1, moved from S1.4): T-OV3b on `stepSwitch`: picture false at k = 1 → per 1/60 s step |Δk| ≤ 0.084; k never jumps to 0 in one step.
- **M1–M13** accepted as written (coverage §3 Minor); the step each names applies it. M10: audio fixture = `scratchpad/fx_audio/dnb174-arr.wav` (regenerate with `web/scripts/make-fx.mjs`); scene for T-OV-8HZ = `builtin:cosmic-portal-hdr` with the `post.exposure` jump.
- **R1 (lead decision):** `overlay-8hz` stays a hard CP1 gate (stage sum ≤ 3/s, WCAG). A FAIL is a design finding → `system-designer`; S2.3 (KeyC on pads) waits for it.
- **Fixture (RG1):** `person.mp4` source = https://upload.wikimedia.org/wikipedia/commons/8/8b/Tobefree-gdi-klavierspiel-2018-03-01-forestdance-korobeiniki-prophecy-wansti.webm (CC BY-SA 4.0, T. Frei); the runner converts it to 1280×720 30 fps mp4 + mjpeg in `scratchpad/cam/` when missing.

