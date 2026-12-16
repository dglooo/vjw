# Plan: camera point tracking · part g: steps S2.1–S2.3 (CP2, the pure core 1 of 2)

### S2.1 [x] `users.ts`: the points claim and the switch gate
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** rule P1 + §R5 item 2, pure.
- **Files:** `web/src/camera/users.ts`, `web/src/camera/users.test.ts`.
- **Behaviour:** the CP2 contract. `usePoints(bits)` counts each family; its release is idempotent, as `use()`. `need()` = 0 while the switch is off, else the OR of the live claims. Claims are counted while it is off. `use()` and `count()` do not change.
- **Tests:** T-PT-SW (off + a live claim → 0; on → the claim's bits; off again → 0). P-US1: two claims OR; a second release counts nothing; `usePoints(0)` claims nothing.
- **Done:** GATES. **Depends:** nothing. **npm deps:** none. **Donor:** none.

### S2.2 [x] `points.ts`: `want` + the `on` envelope (rule I-PT1 rev 2 + N1)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the flash-safe envelope, before anything can draw it.
- **Files:** `web/src/camera/points.ts` (new), `web/src/camera/points.test.ts` (new).
- **Behaviour** (rev 2 `_response_f` rules 1–7; seconds):
  - `PointsMsg`, `PointsState`, `create`, `step`, `stop`, `tick` of the CP2 contract. Slots `handL`, `handR`, `face`.
  - `step`: an absent field = the family did not run: nothing changes. Length 0 = it ran and found nothing. Here a hand goes to the slot of its label (`handed` 0 = left); S2.3 replaces that rule. A seen slot stores its points. A lost slot keeps its last points.
  - `want` turns true at the slot's 2nd seen run in a row (`SEEN`). It turns false when the family ran ≥ 2 times in a row without the slot and ≥ `GRACE` of frame time (`t`) passed since the slot's last seen frame. `stop()` turns every `want` false at once.
  - `tick` (render clock): `on` moves only in whole linear ramps of `RAMP`. A running ramp is never stopped or turned. `want` is read only at `on` = 0 and `on` = 1.
  - One gate for the three slots: a ramp starts only when ≥ `GAP` passed since the last ramp start of any slot.
  - N1 (lead pick) + PP3: at a gate opening, if any slot waits to fall, only the falling slots start, together. Else the rising slots start, together.
  - The constants are written `RAMP = .2, GAP = .5` (S5.3's mutant matches the served text). No runtime clamp on `GAP`.
- **Tests** (Vitest; rev 2 `_response_g` "Tests" holds the full text):
  - T-PT1: its patterns, phases and clocks as written there. Asserts 1, 2 and 4 as written. Assert 3 without its "≤ 6 for L × R" clause: ≤ 3 runs per closed 1 s window for each `on`, for min(1, L + R), for L + R + face and for L − R + face.
  - P-N1 (replaces that clause): antiphase patterns (one slot seen while another is lost). Every closed 1 s window holds ≤ 3 runs for L × R, min(L, R), max(L, R). No opening starts a rise and a fall together.
  - T-PT1c, the control: the same run counter on rev 1's envelope, pattern 100/200: > 3 runs in a closed second.
  - T-PT5: face runs 133 ms apart. One empty run keeps `want` true and `on` at 1. Two empty runs turn `want` false.
  - P-GAP: `GAP` ≥ .39.
- **Done:** GATES. The report lists the mutants that T-PT1 and P-N1 kill (a ramp that turns, `GAP` 0, both directions at one opening).
- **Depends:** nothing. **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) `step(s, m, t)` without `w, h` and `tick(s, now)` without `dt`: tsc `noUnusedParameters` and eslint `no-unused-vars` reject an unused trailing parameter. S2.3 adds `w, h` with its filter (the tests call `step` in `play()` and at 3 more call sites). `dt` has no reader in rev 2: a ramp advances from `now` − its start, as I-OV1's `stepSwitch`. CP2 contract line: `tick(s, now): boolean`. (2) `stop()` also restarts the seen row, so the one frame in flight after a stop cannot re-light a slot (tested). (3) T-PT1's "the input moves" guard runs only where a slot shows on ≥ 2 frames in a row; the other listed patterns stay dark by `SEEN`, as designed. P-N1's antiphase rates (duty .5, 0.5–8 Hz) keep only those cases (30 Hz: ≤ 7 Hz, 15 Hz: ≤ 3 Hz). (4) One more test without an ID, "S2.2 step()": label → slot, an absent family, `GRACE` time, points held, `stop()`.

### S2.3 [x] `points.ts`: slots, One Euro, hold
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** rule P4 with the spike's numbers.
- **Files:** `web/src/camera/points.ts`, `points.test.ts`, `euro.ts` + `euro.test.ts` (spike port, as they are).
- **Behaviour:**
  - Hand → slot: the slot whose last wrist is nearest, while that slot's `on` > 0 or it was seen in the previous run. A new hand takes the slot of its label. Two hands with one label: the higher `score` takes the labelled slot, the other the free slot. No L/R swap (spike M7).
  - One Euro on each hand coordinate (2 × 21 × 3), in frame pixels (uv × `w`, `h`; `z` × `w`): `fcmin` 1 Hz, β 0.1, `dcutoff` 1 Hz (spike M6). Δt = the time between two runs of the slot, from `t`. The output is camera frame uv again. The face has no page filter.
  - Seen again while `on` > 0: the filter goes on (the point glides). Seen at `on` = 0: the filter restarts at the new place.
- **Tests:** P-SL1: a flickering label keeps the slot; two hands with one label; two people with one hand each. P-EU1: `euro.test.ts` as ported; a restart at `on` = 0; a glide at `on` > 0; Δt 33 and 66 ms mixed. T-PT1, P-N1, T-PT5 stay green.
- **Done:** GATES. **Depends:** S2.2. **npm deps:** none. **Donor:** none.
- **Spike port:** `git show 18d7e99:web/src/camera/euro.ts` and `euro.test.ts`. Keep the header (Casiez, Roussel, Vogel, CHI 2012). It is written from the paper's formula: no third-party code is copied.
- **Changed during implementation:** (1) The slot rule as built: "live" = `on` > 0 or seen in the previous run. Live slots take the hands nearest their last wrists, the nearest pair first. A dark slot's stale wrist is ignored. There is no distance gate, so a lone hand always stays in a live slot (the designed glide). The filter restarts exactly when a hand lands in a slot that is not live (a new hand). It does not restart on the 2nd `SEEN` run while `on` is still 0. (2) Because of (1), some T-PT1 / P-N1 per-slot patterns cannot happen through `step()`: a lone hand that changes sides while the other slot is live stays in the live slot. So `ran(o, seen, t)` is exported, and the tests' `play()` drives each slot's envelope through it. The patterns, phases, clocks and asserts did not change. The `msg()` helper is gone. `step()`'s wiring is covered by "S2.2 step()", T-PT5, P-SL1 and P-EU1. (3) Wrist distance is in frame px (true aspect). The uv-distance mutant survives because no test geometry tells the two apart, and the plan names no unit. (4) Only the first 2 hands of a message are used (`numHands` 2). (5) `world` is not routed yet. S2.4 can reuse `step()`'s slot → hand index (`at`). (6) For S5.x `points-sweep`: synthetic per-slot patterns sent through `step()` will show rule (1). Its ≤ 3 bound is unaffected.
