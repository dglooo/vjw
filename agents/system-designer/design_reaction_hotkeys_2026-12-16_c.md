# Design — reaction hotkeys, part c: scope, keys, the two mutes (all variants)

Part of `design_reaction_hotkeys_2026-12-16.md`.

## C1 Scope: in and out
**In = everything that reads a named signal:**
- every binding in every scene. A clock binding's rate ramps; its position never jumps (`bind.ts:171-179`).
- Auto-style: `restyle` runs after `gain()` (`app.ts:688`).
- vs2: the donor chains at any mix, the SYN clocks, `syn_LevelTrail` (`gl/live.ts:735-738`, `fx/syn.ts:137-143`).
- vs3: `hear()`'s kick and onMid, and the host's levels in all three modes.

**Out = everything that reads raw audio.** Raw audio carries no instrument label. Today's Sources-tab mute does not reach it either (research §2 c–e).
- The four pilot natives' own reads of `f.energy` and `f.onsets`: glitch, spectrum, tunnel, particles (37 uses in `scenes/builtin.ts`). `Onset` is `{ t, strength }` (`audio/onset.ts:4`): it has no kick or snare label. The bound inputs of these natives are in, for example glitch's ⚡ `hit`.
- Butterchurn. It analyses the waveform itself (`milkdrop/native.ts:114-115`). A mute per instrument needs a band filter in front of its analyser. That is new DSP in the audio graph (non-goal: no new analyser).
- The audio textures (`setAudio`, `syn_Spectrum`) and the vs3 `bands` and `specHi`: a raw spectrum.

Lever, not built (D4): the natives' band levels through a scaled frame at the `fs` seam (`app.ts:690`, Off's precedent `IDLE_FRAME`, `app.ts:384`). `att.bass` → bass; `att.mid`, `att.treb`, `level.treb` → lead. Kick and snare stay out even then.

## C2 Keys (research §3: all eight are free)
| key (`e.code`) | action | `KEYS` label |
|---|---|---|
| `Digit1` | kick reaction on / off | `kick reaction on/off` |
| `Digit2` | bass reaction on / off | `bass reaction on/off` |
| `Digit3` | snare reaction on / off | `snare reaction on/off` |
| `Digit4` | lead reaction on / off | `lead reaction on/off` |
| `Backquote` | all four back on | `reactions default` |
| `Digit8` | analyser ours | `analyser ours` |
| `Digit9` | analyser vs2 (`'donor'`) | `analyser vs2` |
| `Digit0` | analyser vs3 | `analyser vs3` |

- 1–4 follow the user's order. Backquote sits left of 1. Keys 5–7 stay free between the two groups.
- `e.code`: the keys work in any layout. Chords stay the browser's (`app.ts:259`). A focused field keeps its keys (`:260`). The editor screens block all eight (`:263`).
- A pad presses the same switch through `app.key(code)` (`ui/Midi.tsx:31`). R5 needs only the eight `KEYS` entries (`midi.ts:24-27`). The learn list shows them by itself (`ui/Midi.tsx:97-103`).
- A pad is a toggle. A note-off parses to null (`midi.ts:29-37`), so there is no hold-to-mute.
- ⚠️ Assumption, needs confirmation: Chrome binds no bare digit and no bare backquote. One browser check at build, as G9 was for KeyC.

## C3 Reaction mute and Sources-tab mute
`value = gain()'s value × g`. `g` is the reaction's gain: 1 = the scene reacts, 0 = muted. Either mute silences the source. The two never write each other:
- A reaction key never changes `settings.mute` or `sens`.
- The default key resets the four reactions only.
- The M button never changes a reaction.

Reaction state lives in memory only. A reload starts with all four on. Nothing is added to `vjw.audio`.

One asymmetry stays. On a vs3 scene in vs3 mode the M button on `kick` does nothing today: `hear()` runs after `gain()` (research §2 a). The reaction key works there.
