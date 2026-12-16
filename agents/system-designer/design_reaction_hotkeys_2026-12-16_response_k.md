# Design response — reaction hotkeys, part k: §R7 the answers to C7–C10

Part of `design_reaction_hotkeys_2026-12-16_response.md`.

## C7: GAP stays 0.5 s at the build (rejected; the lever is kept)
- The skeptic's arithmetic is right. A one-beat mute at 174 BPM (0.345 s) returns 0.155 s late at GAP 0.5, and 0.055 s late at 0.4.
- The reason to stay is the hard gates. Four runs need a span of 1.16 s. GAP 0.5 gives 1.5 s: a margin of 0.34 s. GAP 0.4 gives 1.2 s: a margin of 0.04 s, under 3 frames. The runner's frames reached 117 ms at p95 under load (STATE HEAD, overlay S0.1). A hard gate that flickers costs more than 0.1 s of lag.
- The lever: `reactions.ts` keeps its own `GAP`. I-LG1 rule 5 allows 0.4 there beside the camera modules' 0.5. B1 then reads 0.4 s. One line, after M-RK1.
- Tests: **M-RK1** gains one check on the real pad: a one-beat mute at 174 BPM, by ear. **T-LG1** pins the floor 0.39.

## C8: MilkDrop is in through milk-sync (accepted)
Replaces `_c`:14. In the `_e` diagram, MilkDrop's levels leave the "out of scope" edge.
- A preset's levels are ours at the `sync` share, default 0.75 (`milkdrop/native.ts:97, 116`).
  - `val[0]` ← `kick` + max(`sub`, `reese`): the kick key and the bass key.
  - `val[1]` ← `snare`: the snare key.
  - `val[2]` ← `hats`: no key (`milkdrop/levels.ts:31-33`).
- The lead key reaches no preset. Butterchurn's own analysis of the waveform stays out: the `1 − sync` share, and all of it at `sync` 0.
- Test: **T-RK1m** (unit on the real `createMix()`): after `apply` at kick g 0, `val[0]` falls by HIT × the kick level. Bass and snare likewise. Lead changes no `val`.
- No runner probe: no page hook reads Butterchurn's levels. The unit test guards the failure that the skeptic names (a later edit of `levels.ts`).

## C9: limit L1 has 6 names (accepted)
Adds one row to `_b`:32-38 and replaces `_b`:42.

| SYN name | ours feed | key in ours mode | key in vs2 mode |
|---|---|---|---|
| `syn_BassExpoCurve` | `subBody`² | bass | none |

- Evidence: `fx/syn.ts:91` (the raw) and `:118-122` (`synValue` slides to the donor macro).
- **T-RK6c rev 2** derives the list. For each name of `SYN` it compares two rows of `REACT`: the row of the name's ours feed, and the row of the name itself. The names where the two differ must equal L1.
- A raw is a function. The test finds its feed by calling it with a `Sources` object that records its reads.

## C10: key A toggles against the pending pick (accepted)
Replaces `_f`:39.
- `cur = rx.pick ?? st.analyser`.
- Key A calls `pick(rx, toggleAnalysis({ ...st, analyser: cur, resume: st.analyser === 'off' ? st.resume : st.analyser }).analyser)`. `toggleAnalysis` is today's function (`audio/settings.ts:127`).
- Two A presses inside a closed gate cancel. The second pick equals the analyser in force, and `pick` clears it (`_f`:38).
- Test: **T-RK4b** (unit). The gate is closed in all three cases:
  - ours in force, A at 0 and at 0.1 s: no commit, ours stays;
  - ours in force, A once: Off commits at the opening;
  - Off in force with `resume` vs2, A at 0 and at 0.1 s: no commit, Off stays.
