# Plan — reaction hotkeys, part h2: steps S2.2, S2.2b (the pick; T-LG1)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S2.2 [x] `reactions.ts`: the analyser pick, editing, Off, key A
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** R4, rules 5 and 6 of I-RK1, and C10 (design `_d`:9-12, `_f`:25-27 and :38, `_response_g`:8-9, `_response_k`:32-40).
- **Files:** `web/src/reactions.ts`, `web/src/reactions.test.ts`.
- **Behaviour:**
  - `pick(s, a)` stores `a`; the last press wins. A pick equal to the analyser in force (`i.analyser`) is cleared and spends no opening.
  - `tick`: three kinds can wait, in this order: the falls, the pick, the rises. Only the first kind with something waiting may start (rule 3). The pick starts as a ramp does: at an open gate, `gate.last = now`, `s.pick = null`, and `tick` returns that analyser. The caller commits it.
  - Rule 6: with `i.editing` every reaction reads `want` on, through the same rule (a gated rise; a gated fall after). `want` itself does not change.
  - Rule 5: while `i.analyser === 'off'` the ramps run on and `s.rest` reads true, so the funnels scale nothing.
  - `keyA(s, st)` (C10): `pick(s, toggleAnalysis({ ...st, analyser: s.pick ?? st.analyser, resume: st.analyser === 'off' ? st.resume : st.analyser }).analyser)`. `toggleAnalysis` (`audio/settings.ts:127`) is the module's one value import.
  - Only if the CP0 record says HOLD: `export const HOLD = 0.8`, and a commit that turns vs3 on or off writes `gate.last = now + HOLD` (`_response_j`:21).
- **Tests** (`reactions.test.ts`; matrix §2):
  - **T-RK2b:** seeds 1–20, 60 s each, random presses on all 8 actions: one kind per opening; the falls first; no two kinds start in one frame.
  - **T-RK4:** the last pick wins; ≤ 2 commits per closed 1 s; a pick of the analyser in force spends no opening.
  - **T-RK4b:** `keyA` with the real `toggleAnalysis`, the gate closed. (1) ours in force, A at 0 and 0.1 s: 0 commits. (2) ours in force, A once: Off commits at the opening. (3) Off in force with `resume` `donor`, A at 0 and 0.1 s: 0 commits.
  - **T-RK10:** while `editing` every muted reaction returns to `g` 1. After editing ends, with the gate open, each is back at `g` 0 within RAMP (plus one frame).
  - **T-RK4h** (the plan's ID, only with HOLD): after a commit to or from vs3 the next start comes ≥ 1.3 s later.
- **Done:** GATES. Mutants named in the report: a pick that ignores the gate; the first pick wins; key A against the stored analyser; the editing term removed; a pick that starts beside a fall.
- **Depends:** S2.1. **LOCK:** none. **npm deps:** none. **Donor:** none.

### S2.2b [x] T-LG1: the three real modules on one record
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the falsifier of bound B1 on real code (design `_response_c`:22-32, `_response_f`:8). It closes the skeptic's HIGH C1 in node.
- **Files:** `web/src/lightGate.test.ts` (test only).
- **Behaviour (the test):** 60 s at 60 fps, with random frames up to 0.5 s long (N2). Fixed seeds, written in the test. One `LightGate`. Each frame calls `lightFrame(gate, t, 0, 0, RAMP, points, [reactStep, overlayStep])`:
  - `points` = the real `points.tick(s, t, gate)`, its slots driven by seeded wants (as `points.test.ts` drives them);
  - `reactStep` = the real `reactions.tick`, with seeded `toggle`, `reset` and `pick` calls;
  - `overlayStep` = the real `stepSwitch`, with a seeded `on`.
  - A start = a new `Switch.started`, a new slot `at`, a new `Ramp.at`, or a returned analyser.
  - Asserts: no two starts < 0.5 s apart; no 4 starts within 1.16 s; no two features start in one frame; each module's `GAP` ≥ 0.39.
- **Tests:** T-LG1 (matrix R2; its random long frames also cover N2).
- **Done:** GATES. Mutants, each must fail the test and each is named in the report: one module called without the record; one module that does not write `gate.last`.
- **Depends:** S1.2, S2.2. **LOCK:** none (a test file only). **npm deps:** none. **Donor:** none.

Notes:
- Rule 5 inside `tick` is a plan choice (part `_r`, choice 3). The design puts "unless Off" at the `app.ts` call site (`_e`:52). Both give the same values; this place lets T-RK9 pin product code.
- If the import of `audio/settings.ts` pulls the DOM into Vitest, `keyA` takes `toggleAnalysis` as its third argument. The coder reports it.
