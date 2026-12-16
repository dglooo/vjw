# Plan — reaction hotkeys, part e2: step S0.2 (M-RG5, M-RG6, the scene picks)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S0.2 [x] Runner: rows `m-rg5` and `m-rg6`, the scene picks
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** M-RG5 (design `_response_j`:13-15, `_response_i`:36-40) and M-RG6 (N4) on today's code. Also the scene ids that the later rows need (matrix G4; gaps RG7, RG9).
- **Files:** `web/scripts/overlay-runner.mjs`.
- **Behaviour:**
  - `BASS_ROW`: the bass row of design `_b` §B1 (8 ours ids + 2 donor-core ids), as a runner constant. `reactions.ts` does not exist yet.
  - `binders(page, ids)`: the built-ins with ≥ 1 binding whose `source` is in `ids`.
  - Row `m-rg5`, track `WAV`, analyser `ours`. Per built-in of `binders(BASS_ROW)`:
    - `held`: `mute` alternates `[]` / `BASS_ROW` every 1 s for 6 s. `held` = |mean luma of the muted seconds − mean luma of the other seconds|. Each second is read without its first 0.3 s.
    - `fast`: the same alternation every 0.125 s for 10 s. `fast` = `maxSteps`. Today's mute steps, so this is the control's condition (RAMP = GAP = 0).
    - The first row is the built-in at `scenes/builtin.ts:123` (`own/flythrough`, the designer's first candidate). The row reports its id (RG7).
  - `m-rg5` JSON: `{ scenes: [{ id, held, fast }], pick, picks }`.
    - `pick` = the id with the largest `held` among the scenes with `held ≥ 0.15` and `fast > 3`; else null.
    - `picks` = `{ ours, syn }`. `ours` = a built-in that binds `kick`. `syn` = a Synesthesia port whose code reads `syn_BassHits` or `syn_OnBeat`. For each the row checks that the signal swings by > 0.1 on the track: `__src.kick` in `ours` mode, `__src.syn_BassHits` in `donor` mode.
  - Row `m-rg6` (N4), track `WAV`. Per vs2-capable built-in (a Synesthesia port, or a built-in with a binding that `donorChain()` changes):
    - pass A in `ours`; pass B in `donor`, started when `__src.donorMix` reads 1;
    - both passes play the same 10 s of the track (the player seeks back to the same position);
    - `gap` = the largest |yA − yB| over samples paired by track time; `meanGap` = |mean yA − mean yB|.
  - `m-rg6` JSON: `{ scenes: [{ id, gap, meanGap }], max, lever }`. `lever` = `max < 0.67` (design `_response_d`:53).
  - Both rows: exit 0 / 3 as `m-rg1`; `--limit` applies. Each scene ends with `mute: []` and analyser `ours`.
- **Tests:** no Vitest test. The lead runs both rows at CP0 (matrix entries `M-RG5`, `M-RG6`).
- **Done:** GATES. RUN `m-rg5 --limit 3` and RUN `m-rg6 --limit 2`: exit 0. The report gives the two scene counts, the seconds per scene and one frame-time number.
- **Depends:** S0.1. **LOCK:** tracking S3.4 and S5.3.
- **npm deps:** none. **Donor:** none.

Notes for the coder (not facts from the research; find them with graphify):
- How the library lists its built-in docs in the page, and which field marks a vs3 host, a Synesthesia port and a binding's `source`.
- A noisy `gap` (two passes never share the scene's own motion phase) only makes the lever harder to take. That is the safe side.

**Changed during implementation:**
1. Lead fix (seek): every measured phase first seeks the player to `DROP_S` = 34.2 s and waits `SEEK_S` = 0.5 s (helper `seek()`). The drop of `WAV` and `WAV2` runs 34.10–45.14 s (synth.ts `arrangement`: 1 s + 24 bars of 240/174 s; checked with an ffmpeg low-band RMS profile), so one 10 s phase fits. Applied to `m-rg5` `held` and `fast`, to the picks' check, to both `m-rg6` passes, and to the three `m-rg1` phases.
2. `binders(page, ids)` reads one in-page summary per built-in (`builtins(page)`): the bindings of the layers, their nodes and the finish as [input, source], the `GROUPS` flags, and `donor` (a binding that `donorChain()` changes). `m-rg6` takes `vs2 || donor`: 85 ids.
3. `picks.syn` checks the doc's binding of `syn_BassHits` or `syn_OnBeat` on a vs2 port, not the code text. `live.ts` `bindInto` binds only an input the code declares, and `parseSyn` declares only a name the code reads. So the binding proves the read, and it also makes the scene react to the key. `picks.ours` = the first `GROUPS.ours` built-in with no camera node that binds `kick`.
4. `picks` JSON = `{ ours, syn, check: [{ id, key, swing, s, load }] }`. A pick whose swing is ≤ 0.1 is `null`: the rows exit 0 / 3 only, never 1. Each check is one `eachScene` hold, 4 s (`RG5_PICK`).
5. `sample()` gains `a` (the track time, `player.currentTime`) and, with a `key`, `v` (`__src[key]`). `m-rg6` pairs by `a` within `PAIR_S` = 0.02 s and reports `pairs`.
6. `eachScene` resets `{ mute: [], analyser: 'ours' }` after a scene that throws, so the next scene starts clean.
7. Shared setup `looping()` (open, GPU check, first compile, the track looping); `m-rg1` uses it too. `phase()` = the analyser patch, `__src.donorMix` at 1 (donor) or 0 (else), `seek()`, `sample()`.
8. Extra JSON fields: `ids` (every candidate, also with `--limit`); per scene `frameMs`, `s`, `load`; `m-rg6` `pairs`.
9. Finding for the lead: in a steady section `sub` and `reese` read ≈ 0, because each is its rise above its own 4 s average, and a steady bed reads 0 (`audio/features.ts:78-80`). Probe on the drop (`sub` measured, `reese` by the same formula): `sub` 0.0126 unmuted, 0 muted. So flythrough (`glow` ← `sub`) gives `held` 0.0027 and `fast` 0, and the assumption of design `_i`:40 (luma follows `glow` by ≥ 0.10) fails for flythrough on this fixture.
