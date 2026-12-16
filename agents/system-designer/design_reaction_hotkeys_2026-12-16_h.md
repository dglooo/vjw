# Design — reaction hotkeys, part h: Variant A — roadmap, risks, effort

Part of `design_reaction_hotkeys_2026-12-16.md`.

## Roadmap: what stays open
Nothing is built for these items. Each one needs only what is named.
- **Set-list cues** (backlog 9): a cue can call `toggle`, `reset` and `pick`, the same three functions as the keys.
- **A fifth reaction** (hats): one table row and one key.
- **Hold-to-mute pads:** note-off in `midi.ts parse`. `want` is already a level, not an event.
- **The natives' band levels:** one function at the `fs` seam (§C1, D4).
- **Butterchurn:** a band filter in front of its analyser, later.
- **Electron:** the design uses `keydown` and Web MIDI only. Both are in use today.
- **Per-scene reaction presets** (a non-goal now): `ReactState` is one small object, so a scene could store its four `want` flags later.

## Risks
1. **Limit L1** (§B3). Five SYN names answer another key in ours mode. Pinned by T-RK6c.
2. **Sum across features.** The overlay key C and the points lane have their own gates. Pads on C and on Digit1 together can start 4 ramps per 1 s. This design does not bound that sum (D11).
3. **Clamp.** With `amount` > 1 the bound value ramps faster than `g`. It is still one run.
4. **Shaped level bindings.** A `shape` on a level source sweeps its shape during a ramp, as it does on every decay of that level today. ⚠️ Not counted in the built-ins.
5. **Low frame rate.** At 20 fps a ramp is 4 frames. I-OV1 has the same property.
6. **Merge contention.** `app.ts` and the runner file are also in the tracking lane.
7. **Invisible state** without D7: a muted reaction shows nowhere on screen.
8. **Rise starvation.** Rises wait while someone hammers the analyser keys (rule 3). It ends when the hammering ends. A fall never waits longer than 0.5 s.
9. **Thin lead on ours built-ins.** The lead key reaches three literal bindings there (`mid` twice, `tonal` once). It is strong on vs3 and SYN scenes. The user may read the key as dead on an ours scene.
10. **Inverted bindings.** A fall of one reaction can brighten while another darkens (§I1 Limit). The row `react-4pad` reports it.

## Effort
**M.**
- `reactions.ts`: about 80 lines, plus its tests (T-RK1 … T-RK10).
- `app.ts`: about 25 lines at four places.
- `midi.ts`: 8 `KEYS` entries and the comment.
- Five runner rows: the larger half of the work.
- D6 adds one statement and one test. D7 adds three small UI edits.
