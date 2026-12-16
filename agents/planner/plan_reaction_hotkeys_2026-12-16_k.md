# Plan — reaction hotkeys, part k: step S3.1 (the one record in the app)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S3.1 [x] `app.ts` + `camera.ts`: the one record and the frame order
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** I-LG1 is live. The overlay and the points run on one record, and the vs2 mix holds it (design `_response_c`:8-19, `_response_d`:12-14 and :34-35; N2, N3).
- **Files:** `web/src/app.ts`, `web/src/camera/camera.ts`.
- **Behaviour:**
  - `app.ts`, module level:
    - `const lightGate: LightGate = { last: -Infinity }`;
    - `const keys: Step[] = [camOverlayFrame]` (N3: one array for the app's life; no array literal per frame).
  - The frame:
    - the line `const donorOn = …` (:653) moves above the camera tick; its expression does not change;
    - the lines `camTick(now)` (:648) and `camOverlayFrame(now / 1000)` (:649) become one call: `lightFrame(lightGate, now / 1000, donorMix, donorOn, RAMP, <the camera tick>, keys)`;
    - the camera tick is `camTick(now, lightGate)`. A module-level function is preferred to a closure per frame; the coder reports which it used;
    - `RAMP` is `reactions.ts`'s. `donorMix` at that line is the last frame's value. `mixStep` stays where it is (:673).
  - If the CP0 record says "lever" (part `_f2`): the call passes `donorOn` for both `mix` and `target`. Nothing else changes.
  - `camera.ts` `tick` (:435) becomes `tick(now: number, gate?: { last: number })`. Its `P.tick` call (:436) becomes `P.tick(pts, now / 1000, gate)`. Any use of the returned boolean that tracking S4.3 added stays.
  - The `?debug` hook (:411) gains `__lightGate: lightGate`.
- **Tests:** none new in node. T-LG1 and T-LG2b pin the order inside `lightFrame`; this step only calls it.
- **Done:** GATES. In the coder's worktree: RUN `smoke`, `overlay-8hz`, `overlay-8hz --control`, `pin`: each exit 0. One browser check on `/?debug` with the fake camera:
  1. `C`: the overlay shows, and `__lightGate.last` equals `(await import('/src/camera/overlay.ts')).camOverlaySwitch().started`.
  2. The analyser set to vs2 with the mouse, then `C` at once: the overlay starts only ≥ 0.3 s after `__src.donorMix` rests (about 2.3 s after the switch).
  - The report gives both times and one frame-time number.
- **Depends:** CP1, S2.1 (`RAMP`).
- **LOCK:** all merged before the dispatch: tracking S4.1 and S4.3 (`camera/camera.ts`), S4.4 (`app.ts`), and S3.5 rung 2 if it was dispatched.
- **npm deps:** none. **Donor:** none.

**Done (coder, 2026-12-17, Sonnet 5.5):** the camera tick is a module-level function, `camPoints = () => camTick(camNow, lightGate)`, with `camNow` (the frame's rAF ms) set once per frame in `frame()`: no closure per frame. Gates green (109 files, 1388 tests). RUN `smoke`, `overlay-8hz`, `overlay-8hz --control`, `pin`: each exit 0. Browser check on `/?debug`, fake camera: (1) `C` → the overlay drawn at k = 1, `__lightGate.last` = `camOverlaySwitch().started` = 5.1712. (2) analyser → vs2 + `C` in one task at T0: the mix rests at T0 + 2.006 s, the overlay starts at T0 + 2.306 s = 0.300 s after the mix rests; no start on any frame where the mix was off 1. Frame time (overlay up, 5 s): governor.jsMs median 0.70 ms, rAF interval p50 16.7 / p95 16.8 ms. Evidence: the coder's `scratchpad/hotkeys-s3.1/check.json`.

Notes:
- A lead edit for the tracking plan follows this merge (design `_response_l`:24): the only call form is `P.tick(pts, now / 1000, gate)`. A later tracking step on `camera.ts` or `points.ts` keeps it.
- From this merge the shipped overlay waits behind a vs2 mix move (D13; skeptic N4). CP3 reruns the overlay's hard rows for that reason.
- R7: with no press and no mix move, `lightFrame` adds nothing to the frame but the calls that ran before. `pin` proves it.
- The mouse paths (the analyser selector, the M buttons) and the set-list cue's analysis toggle (:630) do not read the gate. Rule 3 still closes it for a mix move that they cause (design `_response_c`:37).
