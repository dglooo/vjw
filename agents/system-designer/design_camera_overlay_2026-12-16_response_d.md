# Design response: camera overlay · part d: §R1 MIDI pads and tests; §R4 cost on Light

## §R1 MIDI pads under I-FL1 (rev 2; replaces the MIDI sentence in `_b` Control bullet 3)
- `midi.ts:21` keeps the pads free of any action whose press is a flash.
- A pad presses the `app.ts` hotkey through one code path (`midi.ts:12`, `:87`; `ui/Midi.tsx:31` dispatches a `keydown`). The hotkey flips the stored switch only. The light is `k` under I-OV1.
- Eight pad hits per second give ≤ 2 ramp starts per second. `KeyC` is therefore not a strobe pad, and it may join `KEYS`.
- Order for the planner: `KeyC` enters `KEYS` in the step that lands I-OV1 with T-OV1 green, or in a later step, never in an earlier one. The `KEYS` comment then names I-OV1 as the reason.
- On the editor screens the handler drops `KeyC` from a pad as it drops the key (`app.ts:262`).

## §R1 Tests (proposed IDs; the test-architect may renumber)
- **T-OV1** (Vitest, pure `stepSwitch`, fake clock, 60 steps per second). Start: switch off, look `window`, picture present. Flip the switch at t = 0, 0.125, …, 1.875 s (16 presses). Run to 3 s. Assert:
  1. every closed window [t, t + 1] holds ≤ 3 runs with a swing ≥ 0.1 inside the window;
  2. ramp starts are ≥ `GAP` apart;
  3. every run goes from 0 to 1 or from 1 to 0;
  4. `k` ends at the last press's value (16 presses: 0).
- **T-OV2**: the same four assertions with each other input flipped every 125 ms, one at a time: `editing`, `picture`, and `pick` between `card` and `window`.
- **T-OV7**: `mappingsOf` keeps `{ kind: 'key', code: 'KeyC' }` (`midi.ts:52`).
- **H2 row `overlay-8hz`** (lead, runner evidence; the `exposure-8hz` pattern): fake camera, look `window`, a bright scene, `KeyC` every 125 ms for 10 s. PASS: the stage's luma steps stay ≤ 3 per second.

## §R4 Cost on Light (C2; rev 2, adds to Constraint 4 and to `_c` Worker lifetime bullet 7)
- Accepted: the `'cut'` cost is real, it is unbilled, and the governor cannot cut it. The GPU timer wraps `drawScene` only (`engine.ts:209-220`), so billed ms cannot show the overlay.
- The coder's report for this epic carries three numbers. Setup: the M4 (Light), look `card` on vs off, the 3 heaviest non-camera scenes, 60 s each.
  1. Late frames per 60 s.
  2. `TIME_ELAPSED` around the camera GL in `camTick`.
  3. `TIME_ELAPSED` around the plate pass.
- These numbers are reported, not gated (Constraint 4). No Light rule is designed before them. If late frames rise, the lead opens the lever decision then.
- Rejected, now and as a later lever: `'cut'` → `'full'` on Light. It replaces the person with the whole room on every scene. `_c` failure row 3 already excludes the whole picture as a fallback.
- Rev 2 already removes a part of the cost. The mask user is released whenever the overlay is not drawn and not due (§R2 rule 4): switch off, an editor screen, a look without `'cut'`. The AI's `stats` on G are then taken without the overlay's worker.
