# Design response — reaction hotkeys, part h: §R3 D4 in (C3), §R4 the lead label (C4)

Part of `design_reaction_hotkeys_2026-12-16_response.md`.

## §R3 D4 is IN: the natives' band levels (rev 2)
Replaces `_c`:17 (the lever) and `_k`:32 (D4). Corrects `_c`:13.

```ts
/** The frame the scenes read (app.ts:690). At `s.rest`: returns `f` itself (R7). Else `out` = a shallow
 *  copy of `f` with its own `energy.level` and `energy.att`: `bass` × g(bass), `mid` and `treb` × g(lead).
 *  `bands`, `onsets`, `lastOnset` and `sync` are shared. */
export function frame(s: ReactState, f: FrameInput, out: FrameInput): FrameInput
```
- `app.ts:690`: `fs = off ? Object.assign(idle, f, IDLE_FRAME) : frame(rx, f, heard)`. `heard` is one module frame beside `idle` (`:385`). Off's path is untouched.
- **Reach gained:** the bass key reaches the 18 built-in layer uses that read `att.bass` themselves (tunnel 13, particles 3, glitch 2; skeptic `_b` C3). The lead key reaches their `att.mid` and `level.treb` reads.
- **Cost:** about 12 lines in `reactions.ts` and 2 in `app.ts`; 6 multiplies per frame while a reaction is not at rest; no allocation; no new file. Tests T-RK12 and T-RK12e.
- **R7:** at rest `frame()` returns `f` itself, so the PIN hashes cannot move.
- **Editor:** the library bake reads `fs` (`app.ts:691`) only on the editor screens. There every reaction reads on (rule 6).

**Still out: the onset reads.** Particles' burst reads `f.onsets`; glitch's `uHit` reads `lastOnset`. So 5 built-in layer uses do not answer the kick key. Two reasons:
- `Onset` is `{ t, strength }`: it has no kick or snare label.
- A native times its burst from `lastOnset.t`. A muted onset would have to vanish. That is a step, not a ramp.

The hotkey list and `_c` C1 state this gap. The chip does not change: it names what the user muted.

**New asymmetry** (adds to `_c`:45): the M button on `bass` does not reach a native's own `att.bass`. Digit2 does.

**Tests.**
- **T-RK12** (unit): at g(bass) 0, `level.bass` and `att.bass` read 0, and `mid` and `treb` are bit-equal. The same for lead. At rest the result is `f` itself. `bands` and `onsets` keep their reference.
- **T-RK12e** (unit on real code): tunnel's uniforms from the scaled frame give `uBass` 0 (`scenes/tunnel.ts:81-82`). ⚠️ Assumption, needs confirmation: that builder imports in Vitest. If it does not, the row `react-reach` gains one tunnel built-in.

## §R4 The label: `lead (mids + highs)` (rev 2)
Replaces `_c`:25 (the `KEYS` label) and adds limit L2 to `_b` B2. The row of §B1 (D2) stays.

- `KEYS` label: `lead (mids + highs) on/off`. The hotkey list uses the same words.
- The chip token stays `−lead`: it is the user's word, and the chip has no room for more.
- **Limit L2:** the key splits by band, not by instrument.
  - On a vs3 scene the reese's harmonics (`mids`, 240–960 Hz) follow Digit4. Its fundamental (`sub`) follows Digit2.
  - The `mid` and `treb` levels also carry the snare's and the hats' level. Their hits stay with Digit3 and with no key.
  - A SYN scene's mid level follows Digit2 in ours mode and Digit4 in vs2 mode (limit L1).
- No r measurement. The label now states the overlap that the measurement would confirm (lead guidance: measure or rename).
- Tests: T-RK5 pins the label. T-RK11 pins the chip token. T-RK6 pins the table as §B1 has it.
