# Design response: camera point tracking · part f: §R3 rule I-PT1 rev 2 (C3), 1 of 2

## §R3 The `on` envelope is rate-bounded (rev 2)
Replaces P5's diagram and its first bullet, P10.2 and P10.4. The pattern is the overlay's I-OV1 (`design_camera_overlay_2026-12-16_response_c.md` §R1).

1. Each slot (`handL`, `handR`, `face`) has a boolean `want`.
   - It turns true at the slot's 2nd seen run in a row (`SEEN` = 2 runs).
   - It turns false when the family ran ≥ 2 times in a row without the slot, and ≥ `GRACE` = 0.1 s of frame time (§R4) passed since the slot's last seen frame.
   - Camera off, lane down, `need()` = 0 or the points switch off: `want` is false at once.
2. `on` changes only in whole linear ramps, 0 → 1 or 1 → 0. One ramp takes `RAMP` = 0.2 s. A running ramp is never stopped and never turned.
3. One gate for all three slots: a ramp starts only when ≥ `GAP` = 0.5 s have passed since the last ramp start of any slot. The slots whose `want` differs from their `on` at that tick start together.
4. No caller writes `on`. A message changes `want` only.
5. The ramps run on the render clock in real seconds (`tick`), as I-OV1 rule 5. `want` runs on frame time.
6. `RAMP` and `GAP` are module constants, not scene data. `GAP` has a floor of 0.39 s, as in I-OV1.
7. The `hands` source is min(1, `on` L + `on` R). Rev 1 took the larger one. Both agree at rest. Inside a shared ramp the sum is monotone, while the larger one dips to .5 when one hand rises as the other falls.

The skeptic's missing edge ("a loss in `Rising`"): rule 2 answers it. The ramp ends at 1. The fall then waits for the gate.

## State (replaces P5's diagram)
```mermaid
stateDiagram-v2
  [*] --> Off
  Off --> Rising: want and gate open
  Rising --> On: RAMP passed
  On --> Falling: not want and gate open
  Falling --> Off: RAMP passed
```
- gate open: ≥ `GAP` since the last ramp start of any slot.
- `want` is read only in `Off` and `On`.
- Positions keep rev 1's rules: a lost slot holds its last points; a slot seen again while `on` > 0 glides; a slot seen at `on` = 0 restarts its filter at the new place.
- P4's nearest-wrist rule also holds for a slot seen in the previous run, so the two runs of `SEEN` meet in one slot when the label flickers.

## The bound
- Every `on` is constant outside the ramps. Ramp starts lie ≥ 0.5 s apart, so a closed 1 s window holds ≤ 3 ramps with a swing ≥ 0.1 inside it. A fourth needs four starts within 1.16 s; rule 3 puts them ≥ 1.5 s apart. This is I-OV1's proof.
- All ramps of one start run together. So any light that is linear in the `a` values, with any weights, makes one run per ramp: ≤ 3 runs per closed second = ≤ 1.5 flash pairs. The `hands` and `face` sources are in this class.
- A product, a min or a max of two `a` values turns at most once inside a ramp: ≤ 6 runs = ≤ 3 pairs. That is the app's cap (`WCAG = 3`, `post.ts:16`), not above it.
- Any other function of `a`, and light from raw positions (P10.3), is the scene's own light. It goes through a flash-class input (I-FL1).
- A partial swing does not exist: every run of an `on` is 0 → 1 or 1 → 0. So the bound holds at every amplitude, for every seen / lost pattern and every run rate.
- The skeptic's patterns (100/200, 70/130, 50/100 ms) give ≤ 2 ramp starts per second.
- P10.1 does not change: a point source that drives a flash-class input still passes `flashGate`.

## Knobs (`[R0]` start values)
| knob | value | note |
|---|---|---|
| `RAMP` | 0.2 s | as rev 1 |
| `GAP` | 0.5 s | floor 0.39 s; a mutant below it fails `points-sweep` |
| `GRACE` | 0.1 s and ≥ 2 runs | the run count covers a 133 ms face period (C5) |
| `SEEN` | 2 runs | one false hand in one run then lights nothing. The spike counts false hands per minute |

⚠️ Assumption, needs confirmation: all four are judged by eye in the spike and on the user's check.
