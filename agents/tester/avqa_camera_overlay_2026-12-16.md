# AV QA: camera overlay (S6)

## TL;DR
- Verdict **UNKNOWN**: 32 PASS, 0 FAIL, 2 UNKNOWN.
  - T-VIS1: the shipped look is not measured.
  - T-USER1: the user's S7 check, not run yet.
- The flash rule holds on the logs. `overlay-8hz` shows at most 2 luma steps per closed 1 s. `overlay-8hz-off` shows at most 3, which is the bound. The tester recomputed both from `samples.json`.
- Every `--control` row exits 0, and its JSON fields show the mutant was caught.
- No product file was changed and no test was added.
- Lead decisions on the issues are at the end.

## Freshness
- 2026-12-16. Report HEAD 10e9569; code tree 38dc1c8 (`git diff --stat 38dc1c8 HEAD -- web/` is empty).
- The `tester` agent wrote the content. The lead saved it here, because the agent's harness does not allow report files.
- Evidence: `scratchpad/overlay-runner/s6/` (lead runs) and `scratchpad/overlay-runner/tester/` (tester runs).
- Tester runs:
  - vitest overlay 23/23, exit 0;
  - vitest overlay + engine + Shader + midi 42/42, exit 0;
  - lint 0; typecheck 0;
  - `npm test` 1325/1325, exit 0.

## §1 Matrix results (34 IDs)
- **PASS, unit:** T-OV1, T-OV2, T-OV7b, T-OV8, T-OV3, T-OV3b, T-OV4, T-OV4b, T-OV5a, T-OV5c, T-OFF1, T-PER1, T-OV7, T-FAIL1, T-OV6, D4, T-OV9, T-GATE1. Each one has a named test, checked by name and line.
- **PASS, browser:**
  - T-OV-8HZ: max 2 per 1 s; the control reads 9.
  - T-OV-8HZ-OFF: max 3 per 1 s; the control reads 9.
  - T-OV5d: 0 probe px in 61 reads after G; the control shows 57 probe reads.
  - T-OV5b: the still was asked at 301 ms; 0 probe px; the control shows 18 419 px.
  - T-PIN1: 5 STABLE hashes equal the base; luma-only max diff .0003; the control is `caught`.
  - T-FAIL1b: the scene moves; the slot stays unset.
  - T-REC1: 289/289 frames held; the control holds 0.
  - T-SURV1: 0 of 270 frames lost; the control loses 266.
  - T-CTX1: the plate is back 711 ms after the reload.
- **PASS, visual:** T-VIS2. The rows are patched to geometry only. Max edge error .92 px; the control is 64.6 px off.
- **PASS, reported:**
  - T-COST1: all numbers present.
  - T-G1: 807 / 890 / 879 ms.
- **PASS, manual:**
  - T-OV-KEYC: ece8a0a is an ancestor of 053448c.
  - T-DOC1: `hardening.md` has all 3 terms.
- **UNKNOWN:**
  - T-VIS1: `outside` 0 px with glow 0, the card centred and the line patched; the shipped glow and line are not measured.
  - T-USER1: the user's S7.

## §2 Issues
- **I-1 MEDIUM:** the shipped glow and line outside the plate are not measured (T-VIS1, C9). This is coverage GAP-1.
- **I-2 MEDIUM:** C12. A 6 Hz patch over one quarter of the stage, under the look `half`, is not seen by the flash limiter. No run covers it. Text only: `agents/hardening.md`.
- **I-3 LOW:** in the vs3-idol card-on cost arm, load is 19.89 and scale .6, so its `late` 49 is not like for like with the off arm. `billedMs` is lower with the card on in all three arms, so that metric is suspect.
- **I-4 LOW:** in `overlay-survive`, `users.prepare` reaches [1, 4]. The browser row cannot split the overlay's own handle from the scenes' handles. Only the unit tests T-OV4 and T-OV4b pin the overlay's one-handle rule.
- **I-5 INFO:** the T-REC1 control is a state (overlay off), not a mutant.
- **I-6 INFO:** the tunnel mutant also changes the show-frame hash.
- **Closed:** GAP-2. `pin --control` exits 0 when it catches its mutant.

## Lead decisions (2026-12-16)
- **I-1:** waived to S7. The look values are placeholders until the user's screenshot. The user's eye at S7 covers the glow and the line. A shipped-look row with a reach allowance is added when the final LOOKS are set (hardening line, GAP-1).
- **I-2:** does not block S7. The skeptic rated C12 LOW. It stays a hardening debt line and is checked in the hardening phase.
- **I-3:** goes to the optimisation epic, which re-measures cost and the billed metric first (hardening line §R4).
- **I-4:** a count of 4 is expected: the scenes hold their own handles during `prepare()`. The overlay's one-handle rule stays pinned by T-OV4 and T-OV4b.
- **S6 verdict after the decisions:** PASS with waivers (I-1 to S7, I-2 debt). S7 = T-USER1, the user's look by eye.
