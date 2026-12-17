# Plan: reaction hotkeys · part s: lead edits after S4 coverage

## TL;DR
- The S4 coverage verdict is GAPS (9): 4 MEDIUM and 5 LOW (`agents/test-architect/coverage_reaction_hotkeys_2026-12-16.md` §4).
- The lead closes them with the edits K1–K9 below. The edits bind every step.
- The matrix amendments A–H of that coverage file (§5) also bind every step. They are not copied into the matrix itself. Where a matrix line and §5 disagree, §5 wins.

## Freshness
2026-12-16, lead, after the S4 coverage. Plan commit c93dad3.

## Lead edits (binding on every step)
- **K1 = M-A, the `react-keys` step.**
  - Add a `--control` mutant for `editorKey`: remove the editing term from the key handler's editor rule at `app.ts:263`. The from-text is the served text, found by the coder.
  - Add a `--control` mutant for `editorBack`: drop the editing return.
  - Each control exits 0 only when its check fails.
  - Built in S4.2b (66c110d): editorKey = `app.ts` `if ((editor || shader) && e.code !== "KeyL"` → `if (false && e.code !== "KeyL"`, `react-keys --control --mutant editorKey` exit 0; editorBack = `reactions.ts` `o.want || i.editing ? 1 : 0` → `(s.edited ||= i.editing) || o.want ? 1 : 0`, `--mutant editorBack` exit 0; the old control (`--control`, editorOn) exit 0 (`react-keys` itself exit 0).
  - **Changed during implementation:** (1) CLI: `--mutant <name>` beside the boolean `--control` (default `editorOn`; a bad name, `--mutant` without `--control`, or a row with no `mutants` exits 2); a named run writes `react-keys.control.<name>.json`. (2) editorBack is a latch, not a deleted term: tick reads the same inputs before the editor and after it, so any constant or term edit that stops the return also stops the first fall (`falls` fails too); only a memory of the editor tells the two apart. (3) Each caught flag also needs the step before it to hold (editorKey: the editor open; editorBack: the editor closed; chip: kick's `want` false), so a vacuous failure is not a catch.
- **K2 = M-B, the `react-keys` step.**
  - Add a check `chip`: after Digit1, the audio chip text holds `−kick`; after Backquote, it does not.
  - Its control strips the suffix in the chip wiring (S3.4's line). The control must be caught.
  - Built in S4.2b (66c110d): `Overlay.tsx` `s.sceneGenre, s.reactOff)` → `s.sceneGenre)`, `react-keys --control --mutant chip` exit 0; `react-keys` exit 0 with `chip` true (the chip reads `ours · auto · mid · −kick` after Digit1, `ours · auto · mid` after Backquote; the chip is in the DOM: `.group.audio > button .name`).
- **K3 = M-C, step S5.2 (conditional).**
  - The test ID is **T-LG1b**: reaction starts are ≥ 0.39 s apart, other features ≥ 0.5 s, and no 4 starts fall within 1.16 s.
  - Done reruns `react-8hz`, `react-8hz-sum` and `analyser-8hz` three times each, plus each control once.
- **K4 = M-D, R7 `pin`.**
  - `scratchpad/overlay-runner/pin.base.json` exists. It was captured at overlay CP0 (669fe9f), and every run since compares against it.
  - The lead checks that the file is there before S1.1. If it is missing, the lead runs `pin --capture` on the CP0 SHA of this plan and records it in the CP0 record.
- **K5 = L-A.** Accepted as written: rows catch a split-call regression.
- **K6 = L-B.**
  - If T-RK12e cannot import tunnel's uniform builder in Vitest, the `react-reach` step adds one probe for the fallback.
  - The probe reads tunnel's bass uniform through `?debug` with the bass key on and off.
- **K7 = L-C.** The lead writes T-LG2c's expected value into the CP0 record, after picking the CP0 lever branch (part `_f2`).
- **K8 = L-D.** At CP3, the lead tells the user that the points stay OFF and that `points-sum` waits for tracking CP5.
- **K9 = L-E.**
  - The plan commit was c93dad3 and the matrix commit was 7eaf099.
  - Every step brief names the dev SHA it starts from. The coder runs `git merge dev` first.
- **G7, confirmed:** frame time is reported, never gated (user rule).
- **K10 (lead 2026-12-17, closes the CP0 open item of part `_f2`): `analyser-8hz` on mandala.** The row stays on the CP0 vs3 scene `builtin:vs3-mandala` (largest switch swing, nMax 3). Its own light already reads 4 steps per closed 1 s with no switch (CP0 M-RG1), so `ruleA` as "≤ 3" would fail on the scene alone. The row first runs a no-press phase (10 s, same track position) and reads `own` = `maxSteps`. Pattern A's `ruleA` becomes `maxSteps ≤ max(3, own)`: the commits add no step beyond the scene's own light. Both numbers go in the JSON. `g1`, `reached` (HOLD: ≥ 1 commit per 2 s) and pattern B's `g3` stay as written. The control is judged on `gCaught` as written.
