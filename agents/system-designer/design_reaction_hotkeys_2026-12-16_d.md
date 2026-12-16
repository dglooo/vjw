# Design — reaction hotkeys, part d: rule I-RK1, the flash argument, finding F-OFF (all variants)

Part of `design_reaction_hotkeys_2026-12-16.md`.

## I1 Rule I-RK1
Each reaction has a gain `g` (1 = reacts, 0 = muted) and a flag `want`. A key changes `want` only. Time is real seconds, not the music clock.
1. `g` moves only in whole linear ramps of RAMP = 0.2 s. A running ramp is never stopped and never turned.
2. `want` is read only while `g` rests at 0 or 1.
3. Three kinds can wait: the falls (reactions that wait to mute), the analyser pick, the rises. Only the first kind in that order that has something waiting may start. A lower kind never starts while a higher kind waits.
4. That kind starts when the gate is open: ≥ GAP = 0.5 s since the last start. Chord rule (D12): a fall starts at once when the last start was a fall, and a rise at once when the last start was a rise. Two keys pressed 80 ms apart land together. A change of direction and an analyser switch always wait for the gate.
5. Off: while the analyser is Off the layer scales nothing, because Off's idle levels are .5 (`bind.ts:66-70`). The ramps still run.
6. Editing (D8): on the editor screens each reaction reads `want` on, through the same rule. The keys are blocked there (`app.ts:263`), so a muted reaction could not be turned back.

**Bound.** Starts of opposite direction are ≥ 0.5 s apart. An opposite ramp begins ≥ 0.3 s after the last one ended. Any closed 1 s window holds ≤ 3 runs of the gains. 8 presses per 1 s on one key start ≤ 2 ramps per 1 s. This is I-OV1's bound (`camera/overlay.ts:68-70`; overlay response §R1) with the shared gate of `camera/points.ts:120-143` (one direction per opening, falls first). GAP's floor is 0.39 s.

**Why one kind.** A fall beside a rise can read as two runs. So can an instant analyser switch beside a ramp start.

**Limit.** The rule bounds the gains. It bounds the luma runs when a reaction's sources move the light in one sense. A scene where one reaction darkens and another brightens can read more runs. The rows `react-8hz` and `react-4pad` measure the stage.

## I2 Why the return cannot flash
- The gain sits before the bindings, so before the flash gate (`gl/post.ts:72-79`). Each rise of a ⚡ input through .5 is a counted onset in the shared budget of 3 per 1 s (`post.ts:50-61`). A returning reaction lights a ⚡ input only through that count.
- A non-⚡ input gets a continuous source. `g` is 0 on the press frame and rises from there, so the press itself adds no step. An attack-0 kick binding then steps on each kick as it does today, scaled by `g`.
- The mute direction ramps too. A step-out would let 8 presses per 1 s cut the light 4 times per 1 s.

## I3 Finding F-OFF (the brief's unknown: resolved by reading, not measured)
The return from analyser Off is a step.
1. **Non-⚡ input.** While Off, `boundStep` returns `rest` before `evaluate` runs (`post.ts:73`), so `state.y` holds. The first frame back reads about the pre-Off value (`bind.ts:186-189`). The input goes from `rest` to live in one frame. The turn to Off is the mirror step.
2. **⚡ input.** While Off it reads 0, but `FlashState.prev` holds. With `prev` ≥ .5 at the turn, the return passes `min(y, prev)` and counts **no onset** (`post.ts:53, 61`). Off pressed inside a flash replays that flash uncounted on the return.
3. Key A is in `KEYS` today (`midi.ts:26`). A pad reaches this path now. It lies outside R1–R7.

What the design does:
- The three analyser keys go through rule I-RK1: ≤ 2 switches per 1 s. Key A joins it (D5). A then waits ≤ 0.5 s, and only after a recent start.
- Root fix, one statement (D6): Off sets `flash.prev = 0` in `boundStep`, so a return needs a counted onset. RED test T-OFF1 first (SDLC §6).
- The luma size of the step is unmeasured (gap RG1). The row `analyser-8hz` measures it.
