# Coverage — plan_multicam against tests_multicam (S4 coverage)

## TL;DR
- Verdict: **GAPS (4 high, 5 medium, 6 low).** Every R, C and N ID has a step that builds and runs its test, except the gaps below. Two of the high gaps are rulings the plan's defaults do not enforce (Q4, Q5).
- Step S1.1 is clean on closing and on the 0° / 180° sizing. Three things to fix before it merges (§1).
- Matrix errors on my side: T03 pins 23 keys today, not 28 (`midi.test.ts:214`; the plan is right). And my matrix had no test that saved sets load unchanged (gap G3).

## Freshness
2026-12-24 · test-architect (Haiku 5.5) · plan at master 91d925c8 (`plan_multicam*.md`, CP1–CP6 and rules read in full) · matrix `tests_multicam.md` · spike `agents/research/_adhoc/multicam_spike_2026-12-24.md` §§1–4 · `web/src/midi.test.ts:214`, `web/src/scenes/stageMask.ts:155–182` checked by Read. No test run, no product edit, no camera.

## §1 S1.1 first (being built now)
- **F1 (before merge).** D1 is red only by absence (`grabInit` does not exist yet). Add the wrong-implementation control to D1: a `grabInit` that returns display = coded must fail the 1920 × 1080 case.
- **F2.** Add an unscaled-track assertion to D2: at 0° with display = visible, `grabInit` returns the size that today's grab produces. This is the one-camera R8 proof for the new grab.
- **F3.** 90° and 270° return `null`, so a scaled rotated track keeps the defect. No row measures that live (G5).
- Closing is covered: D2 asserts `open() = 0` after the callback, including when the second constructor throws. Make it an exact close count on base, crop and clones (spike rule 4).

## §2 Coverage table
Status: C = covered by a step that builds and runs the test; P = partial (named gap); G = no test.

| ID | Matrix tests | Built and run by | Status |
|---|---|---|---|
| R1 | T01 T19 T20 T28 | S4.1, S5.1, S6.1, S3.1 · A1 (S6.3) | C |
| R2 | T02 T03 | S4.2, S5.3 | C |
| R3 | T26 T13–T17 T33 | S3.3, S2.2–S2.5, S5.5 | C |
| R4 | T02 T03 T34 | S4.2, S5.3, S5.4 | C (G12) |
| R5 | T27 T29 | S3.2, S2.6 | C |
| R6 | T32 | S6.4 (previews S6.2) | C |
| R7 | T25 T04 T05 T28 T33 | S3.2, S4.1, S4.4, S5.5 | P (G1) |
| R8 | T06 T30 T10 T11 T12 T34 T35 T36 | S2.1, S2.4, S2.5, S4.3, S5.4, S6.4 · parity S5.1 | P (G3, G7) |
| C1 | T13 T37 | S2.4, S6.5 | C |
| C2 | T14 T15 T38 | S2.2, S2.3, S6.5 | C |
| C3 | T07 T08 T09 T10 T11 | S4.2, S4.3, S2.1 | C (G10) |
| C6 | T26 T40 | S3.3, S6.6 | C |
| C7 | T16 | S2.3 | C |
| C8 | T17 | S2.5 | C |
| C9 | T18 T39 | S3.2, S5.5 | C |
| C10 | T19 | S5.1, S4.1 | C |
| C11 | T20 T42 | S6.1, S1.1 | P (G5, G14) |
| C12 | T21 T22 | S2.6, S3.3 | C |
| N1 | T25 T33 | S3.2, S4.4, S5.5 | P (G1) |
| N2 | T10 T11 | S2.1, S4.3 | P (G2) |
| N3 | T09 | S4.3 | C (G10) |
| N4 | T23 | S3.1 | P (G8) |
| N5 | T31 | lead (grep) | C |
| N6 | T12 | S4.3 | C |
| N7 | T24 | S3.3 | C (G13) |
| N8 | T05 T28 | S4.4 | C |
| S1 | T41 | S1.1, S1.2, S6.1 | P (G6) |
| S2 | T43 | S6.6 reports fps and gap only | G (G4) |
| S3 | T46 | user, after S5.5 | C (manual) |
| gates | T30 every step · T44 T45 | lead; T44 gate dropped by O1 | C |

Plan steps without a test ID: S5.2 (manual check only; its behaviour runs through S5.4 `keys`). S6.6 reports only, by O1. Nothing else.

## §3 Gaps, ranked (absorbing step · smallest addition)
**High**
- **G1 · R7 / N1: a device that stalls without `mute` never fails over.** Q5 sets `LOST_STARVE.device = Infinity`. A frozen camera stays on air with main warm. → S4.4. Set `LOST_STARVE.device = 1` and add a Vitest arm: device stub, `starve` 1.0, main warm → forced take to main. T46 answer b confirms on hardware.
- **G2 · N2 / P3: a scene's drop can be refused while a take waits.** Q4 keeps `scenes/stageMask.ts` admissions as normal. Its `flashGate(…, paid)` call (:176) admits on a drop without `own`. Contradicts the ruling "a scene's drop flash is never refused". → S2.1. Add a T10 arm: a drop through the stageMask path with a take pending, 100 % admitted; pass `own` for drop-sourced admissions there, or get a new ruling on Q4.
- **G3 · R8: saved scenes and sets load unchanged, no test.** My gap. → S5.1 (the store fields change). Add a unit test: a set JSON captured at the base commit parses and round-trips; no camera key; the new store fields default.
- **G4 · S2 / spec §5: two-source on-air mask rate has no gate and no report.** The spike shows −0.1 %, −0.2 % and one −14.1 % run, judged disturbed and repeated. The first real try (CP5) runs two warm sources. → S5.4 (before CP5). Add a `standby2` row: mask rate with one vs two warm sources, 60 s, mutant `noKeepAlive`, threshold ≤ 10 % as provisional (O6). It is a mask-rate check, not frame time, so O1 does not cover it.

**Medium**
- **G5 · P1 / C11: rotated live sources are not proven.** The spike §4 lists "phone rotation on a live track" as not proven, so "the spike measured Chrome" (delta 3) overstates. → S6.1. Add runner arm `rotate`: ffmpeg mp4 files with rotate metadata 90 and 180, as a file source; the crop must show the upright region.
- **G6 · S1 / T41: colour and edge arms and mutant `noVisibleRect` are dropped (delta 2).** The spike measured zoom 2 only, and the product path is our code. → S6.1 `zoom2` arm. Add mean error ≤ 3/255 against a 2D-canvas crop, and mutant `noVisibleRect`. Landmarks alone catch only part of it.
- **G7 · T35: mutant `cutNoOnset` is dropped.** Delta 5 renamed it `noGate`, which is a different bug (budget bypass). A cut without an admitted onset passes the rest of the row. → S5.4. Add `--mutant cutNoOnset` (the take cuts without calling `admit`), and it must be caught.
- **G8 · N4: the cold-grab stub is too lenient.** S3.1's T23 throws at `readyState < 2`. Spike rule 5: a grab fails before the first `requestVideoFrameCallback`. → S3.1. The stub throws until the first rVFC callback.
- **G9 · T03: the note-on half is not in S5.3's test.** Delta 6 moves it there, but S5.3 lists only the five codes and the pin. Also: the pin is 23 today, so the matrix's "28 pinned unchanged" is wrong. → S5.3. Add: a learned pad note-on dispatches its key once on `window`; and pin 23 → 28 as the declared Q2 edit.

**Low**
- **G10 · RED and controls.** S2.1's RED is absence (today's `admitOnset` has no take); make the one-held-slot control arm the RED. Keep the T09 wrong-order control arm permanently (S4.3), not only as RED.
- **G11 · T29 bounds.** Cut look falls ≤ 0.7 s; full look back ≥ 0.7 s after the take. Not asserted. → S2.6, one more expect.
- **G12 · T34 keys.** The runner presses U, I and K only; O and J are not pressed in the browser. → S5.4, add O and J.
- **G13 · T24 control.** An upload error must return false in the same test. Not stated for S3.3. → S3.3, one more arm.
- **G14 · T20 `sizeOnly`.** The unit stub must model 180° with the same display size as 0° and a rotation-dependent `visibleRect`; otherwise a size-only mapping passes. → S6.1, note in T20.
- **G15 · Q3 donor mode.** With `DONOR_WCAG` = 2, a donor flash gets 0 while a take waits. Only recorded (S2.1), not asserted. → S2.1, assert the count equals the literal N2 rule and report it.

## §4 Verdict
**GAPS (4 high, 5 medium, 6 low).** The high gaps G1–G4 should be absorbed before CP5, the first real try. G1 and G2 also need a lead decision on Q5 and Q4, because the defaults contradict R7 and the drop ruling. Everything else is in the steps named above.

STATE entry: 2026-12-24 · test-architect · coverage_multicam.md: GAPS (4 high, 5 medium, 6 low) against plan_multicam at 91d925c8. High: device stall never fails over (Q5, S4.4); stageMask drops refused (Q4, S2.1); saved sets untested (S5.1); two-source mask rate ungated (S5.4). No test run.
