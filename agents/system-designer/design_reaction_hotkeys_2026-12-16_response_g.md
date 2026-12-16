# Design response — reaction hotkeys, part g: §R2 rule I-RK1 rev 2, no chord rule (C2)

Part of `design_reaction_hotkeys_2026-12-16_response.md`. Replaces `_d`:9-10 (rules 3 and 4), `_d`:14, `_d`:18 and `_k`:40 (D12).

## Rule I-RK1 rev 2
Rules 1, 2, 5 and 6 stay as written (`_d`:7-8, :11-12).

3. Three kinds can wait: the falls, the analyser pick, the rises. Only the first kind in that order that has something waiting may start.
4. That kind starts only at an opening of the shared gate (I-LG1 rule 1). Every waiting ramp of that kind starts in that one frame, and the start writes `gate.last`. A key pressed after that frame waits for the next opening. There is no chord rule and no `kind` memory.

**Bound.** A reaction run is one kind in one frame. By I-LG1, two runs of any feature are ≥ 0.5 s apart. 8 presses per 1 s on one key start ≤ 2 ramps per 1 s, as before.

## The arithmetic (the skeptic's case, `_b` C2)
Stage: y = 0.5 + 0.3·g_kick − 0.3·g_lead. Presses: Digit1 at 0, Digit4 at 0.08, Digit4 at 0.5, Digit1 at 0.66.
- **Rev 1 (chord rule):** two falls 0.08 s apart, then two rises 0.08 s apart. y swings down, up, down, up by 0.12 each inside [0, 1.0]: 4 swings.
- **Rev 2:** the kick fall starts at 0. The lead fall waits for the opening at 0.5. Either the press at 0.5 takes it back, or it runs alone from 0.5; then both rises start together at 1.0 and cancel. The kick rise otherwise starts at 0.66. In both frame orders y makes 2 swings of 0.3.
- **In general:** in one run every moving gain is the same g(t). So y = c + (Σ wᵢ)·g(t) for any weights wᵢ of any sign. That is monotone: ≤ 1 swing per run. Two opposite reactions in one run cancel; in two runs they make one swing each. With B3 of I-LG1: ≤ 3 swings per closed 1 s.

## The cost
- Two keys in one frame land together. So do two keys pressed while the gate is closed.
- A second key pressed ≥ 1 frame after an open gate's start waits ≤ GAP = 0.5 s. A two-finger chord that spans two frames splits by 0.5 s.
- The default key is not affected: one press, one frame, four rises (R3).

## Lever, not built: a join window J
A later ramp could join within J seconds of the opening's start. The first ramp then moves alone for J seconds: a swing of w·J / RAMP for a reaction of luma weight w.
- For every w ≤ 1 that stays under 0.1 only when J < 0.02 s: about one frame.
- An 80 ms window is safe only for w ≤ 0.25.

No scene guarantees a weight, so there is no window.

## Tests
- **T-RK2c rev 2** (unit, replaces the "80 ms apart" case of `_g`:8):
  - (a) two toggles in one frame start in that frame;
  - (b) a toggle one frame after a start waits ≥ GAP;
  - (c) the case above at 60 fps, in both frame orders: `maxSteps` ≤ 3 on y. Mutant: the chord rule restored makes (c) read 4.
- **T-RK2b** stays: one kind per opening, falls first.
- **T-RK3** stays: `reset` starts four whole rises from one opening.
- Row `react-4pad` stays reported: Digit1–4 together on the `exposure-8hz` stage.

This is the skeptic's first recheck option for C2: points' rule (`_e`:31).
