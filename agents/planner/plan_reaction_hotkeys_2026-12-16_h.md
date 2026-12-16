# Plan — reaction hotkeys, part h: step S2.1 (`reactions.ts`: the table, the state, the ramps)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S2.1 [x] `reactions.ts`: the table, the state, the ramps
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the pure core of rule I-RK1 rev 2 on the shared record: R2, R3, R6 (design `_b` §B1, `_d`:6-8, `_f`:5-33, `_response_g`:5-11).
- **Files:** `web/src/reactions.ts` (new), `web/src/reactions.test.ts` (new).
- **Behaviour:**
  - The names and types of the CP2 contract (part `_c`). The module is pure: type imports only (`bind.ts`, `audio/vs3.ts`, `audio/settings.ts`, `frame.ts`, `lightGate.ts`). No `settings`, no `store`, no DOM.
  - `REACT` = the table of design `_b` §B1, row for row. `src` = the ours ids followed by the donor-core ids. `vs3` = the `Vs3Out` fields.
  - `export const RAMP = 0.2, GAP = 0.5`: one line, this order (the runner's control replaces the served text `RAMP = .2, GAP = .5`).
  - `create()`: every reaction `{ g: 1, want: true, dir: 0, at: -Infinity }`; `pick: null`; `rest: true`.
  - `toggle(s, r)` flips `want`. `reset(s)` sets every `want` true. `off(s)` lists the reactions whose `want` is false, in key order. A key changes `want` only.
  - `tick(s, now, i, gate)`, with `now` in real seconds:
    1. Each running ramp moves: `f = min(1, (now − at) / RAMP)`; `g` = `f` (a rise) or `1 − f` (a fall). At `f` = 1 the ramp ends. A running ramp is never stopped and never turned (rule 1).
    2. `want` is read only while `g` rests at 0 or 1 (rule 2).
    3. Two kinds can wait in this step: the falls (`g` 1, `want` off) and the rises (`g` 0, `want` on). The falls come first: no rise starts while a fall waits (rule 3).
    4. The first waiting kind starts only when `now − gate.last ≥ GAP`. Then every waiting ramp of that kind starts in this frame (`at = now`), and `gate.last = now`. A key pressed later waits for the next opening. There is no chord rule and no `kind` memory (rule 4 rev 2).
    5. `s.rest` = every `g` is 1.
    - In this step `tick` returns null and does not read `i`. S2.2 adds the pick, editing and Off.
- **Tests** (`reactions.test.ts`; fake clock at 60 fps; each test owns its `LightGate`; inputs and thresholds as matrix §2 states them):
  - **T-RK6:** `REACT` equals §B1 exactly; every `src` id is in `SOURCE_IDS`; no id sits in two rows; `pitch`, `hats`, `energy` and `onset` sit in no row.
  - **T-RK6b:** the lead row holds the feeds of the mid-high and high levels (`band22`, `band27`, `syn_MidHighLevel`, `syn_HighLevel`, and the rest of §B1's lead row): exact list equality.
  - **T-RK2:** `toggle(kick)` every 125 ms for 10 s: starts of opposite sense ≥ GAP apart (floor 0.39 s); ≤ 2 starts in any closed 1 s; each ramp whole and monotone.
  - **T-RK2c:** (a) two toggles in one frame start in that frame; (b) a toggle one frame after a start waits ≥ 0.5 s; (c) the skeptic's case (`_response_g`:14) in both frame orders: ≤ 3 swings on y = 0.5 + 0.3·g_kick − 0.3·g_lead. Mutant: the chord rule restored reads 4.
  - **T-RK3:** four muted reactions and one `reset`: four whole rises start in one frame; `reset` never starts a fall.
- **Done:** GATES. Mutants named in the report: the chord rule; a fresh gate per press; RAMP 0; a rise that starts before a waiting fall; one id moved to another row.
- **Depends:** CP0 PASS (D15: the measurements come before reactions code), S1.1 (`LightGate`). **LOCK:** none.
- **npm deps:** none. **Donor:** none.

Notes:
- For the swing count of T-RK2c (c), reuse the counter that the overlay or points tests already use. Do not import the runner script into Vitest.
- `pitch` stays out of the table: 0 would jump the hue, and `gain()` spares it too (design `_b`:24).

**Changed during implementation:**
1. T-RK2c (b) also presses a rise (bass back on) in the frame of the waiting fall. It asserts that the fall starts at the opening and the rise at the next one. No other test of this step reaches a frame where both kinds wait, so the Done line's mutant "a rise that starts before a waiting fall" needs it. T-RK2b (S2.2) keeps the seeded sweep.
2. T-RK2c (b) measures the 0.5 s from the last start (the gate's own measure). The press one frame after that start waits 29 frames.
3. T-RK2c (c): Digit1 at 0 is the clock's origin and is pressed before frame 0 in both orders. The frame order decides whether Digit4 at 0.5 lands before or after the tick of the gate's opening frame. This gives the two branches of `_response_g`:16 (the press takes the fall back; or the fall runs alone and both rises start at 1.0). Both read 2 swings; the chord mutant reads 4.
4. The swing counter is a copy of `camera/points.test.ts`'s `runsOf` + `maxRuns`. CP2's command 2 keeps that file unedited, and an import of a test file runs its tests again.
5. `tick`'s third parameter is named `_i` until S2.2 reads it (tsconfig `noUnusedParameters`). The type is the contract's.
