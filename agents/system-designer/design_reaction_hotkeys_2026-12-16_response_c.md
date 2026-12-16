# Design response — reaction hotkeys, part c: §R1 the shared light gate (C1)

Part of `design_reaction_hotkeys_2026-12-16_response.md`.

## §R1 Rule I-LG1 (rev 2)
Replaces `_d`:14 (the bound), `_e`:44 (the own gate), `_h`:17 (risk 2) and `_k`:39 (D11).

**The record.** `LightGate = { last: number }`. `app.ts` creates the one instance: `{ last: -Infinity }`. `last` is the start of the last run, in real seconds. Every light-moving switch of the three features reads it and writes it.

**Terms.**
- A *run* = every ramp that one feature starts in one frame, or one analyser commit with the vs2 mix move that it causes.
- A *key feature* = the reactions or the overlay. The points are automatic.

**Rules.**
1. A feature starts a run only while the gate is open: `now − gate.last ≥ GAP`. The start writes `gate.last = now`. So one feature starts per opening.
2. Inside a run the feature's own rule holds: one `k` (I-OV1); one direction, falls first (I-PT1); one kind (I-RK1 rev 2, part `_g`). Every ramp is whole, linear and RAMP = 0.2 s long.
3. On every frame where the vs2 mix moved or is off its target, `app.ts` writes `gate.last = max(gate.last, now − RAMP)`. So the gate opens 0.3 s after the mix rests, as after a ramp. Every cause counts: a key, a pad, the mouse.
4. Order at an opening (D14, part `_d`): of the two key features, the one that started less recently steps first. The points wait GAP + YIELD (0.05 s), so a waiting key goes first.
5. Each module keeps its own `RAMP` and `GAP`. Every `GAP` is ≥ 0.39 s. Today all three are 0.5 s.

## The bound (falsifiable)
Under any press pattern on any keys and pads, and under any camera or tracker input:
- **B1.** Two run starts are ≥ 0.5 s apart, counted over the overlay, the points and the reactions together.
- **B2.** A run moves its gains for 0.2 s (ramps), or until the vs2 mix rests. The next start comes ≥ 0.3 s after the run's end.
- **B3.** Any closed 1 s window holds ≤ 3 runs with a swing ≥ 0.1.
  - Ramps only: four such runs need the first and the fourth start within 1.16 s (overlay response `_c`:15). B1 puts them ≥ 1.5 s apart.
  - With a mix move: the move is slower than a ramp (≤ 0.5 of its range per 1 s, so it needs 0.2 s inside the window for a swing of 0.1), and B2 holds after it. With the move as any one of four runs, the last of the four reaches a swing of 0.1 no sooner than 1.02 s after the window opens.
- **B4 (light).** In one run every moving gain is the same linear function of time. A stage whose luma is monotone in that one value makes ≤ 1 swing per run. So the gate gives ≤ 3 swings per closed 1 s.

**What falsifies it** (part `_f`):
- T-LG1: two starts < 0.5 s apart, or 4 starts within 1.16 s, on the three real modules.
- Row `react-8hz-sum`: `maxSteps` ≥ 4 on the stage, or a failed check of meter G.

## Limits, stated
- B4 needs a monotone stage. A scene that multiplies an input by its own inverse can read 2 swings in one run. The overlay removed its own case (`uK`, T-OV9). The rows measure the stage.
- A scene's own light (its ⚡ budget, the heat post) is a separate budget, as for I-OV1 (overlay response `_c`:24). The rows run on a stage at its own limit (part `_i`).
- The mouse paths (the analyser selector, the M buttons) do not read the gate, as today. Rule 3 still closes it for a mix move that they cause.
- Scene cuts and fades stay the director's.

## Why this shape
- One number is enough. A direction memory (`kind`) is not needed once the chord rule is gone (part `_g`).
- The record is an argument, not a module global. So each unit test owns its gate, and the existing tests keep theirs (part `_d`).
- No constant is folded. The three `RAMP` / `GAP` pairs stay where the runner's controls find them. Folding them stays the hardening line of `_e`:44.
