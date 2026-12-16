# Skeptic — reaction hotkeys, part e: §2 (end), §3 Verdict, answers to the brief

Part of `skeptic_reaction_hotkeys_2026-12-16.md` (TL;DR, Freshness, notation there).

## §2 Checked and holding (continued)
- **R7:** the rest path writes nothing and returns `v` itself. A ramp ends at exactly g = 1 (`min(1, …)`, as `camera/overlay.ts`:82-84), so the rest path returns bit-exact after a mute and an unmute.
- **F-OFF is real:** while Off, `gl/post.ts`:73 returns before `flashGate`, so `FlashState.prev` holds. On return, :53 counts an onset only when `prev < .5`; else :61 returns `min(y, prev)`. A ⚡ input on `KICK_HIT` (release .2, `scenes/builtin.ts`:24) turned Off within ≈ .14 s of a kick returns lit and uncounted.
- **D6 is safe:** with `prev = 0`, a lit return is a counted onset, or 0 when the budget refuses or `blocked` holds; a `blocked` left as is only darkens. Scope: Off only. The same stale `prev` exists for a built-but-unrendered scene cut back in (`gl/live.ts`:621 keeps `was?.flash`); the cut masks it; not this epic.
- **I-RK1 alone, same-sense light:** ≤ 3 swings per closed 1 s holds. All running ramps share one direction (a change waits GAP .5 > RAMP .2), and `steps()` counts a plateau inside one direction as one swing (`overlay-runner.mjs`:44-58). 8 presses/s on one key start ≤ 2 ramps per 1 s (rules 2 and 4).
- **RG4:** Chrome binds no bare digit and no bare backquote; its digit shortcuts need Ctrl / ⌘, which `app.ts`:259 already ignores. Mac ISO: Chromium swaps the codes back to the spec, so the key left of 1 is `Backquote` (codereview 1943553002). Safari still swaps (WebKit 244202); Firefox has a regression report (Mozilla 1755096): not our browsers. Keep the one build check on the user's own keyboard.
- **Editor block:** `app.ts`:263 also blocks pads (a pad dispatches a synthetic keydown, research §3), so D8 is needed; the same gate bounds it.
- **Cost:** about 40 multiplies and one 11-field copy per frame, no GL object, no allocation with module scratch, no context-loss or worklet surface. The frame budget is unaffected.
- **A over B and C:** B breaks the spec line "the Sources tab mute stays" (`_i`:55-57) and persists mutes in `vjw.audio`. C misses clock bindings and the trail (`_j`:52-55) and edits the flash-gate path. Correction to `_k`:12: C's "SYN clocks ⚠️ not verified" is "yes" (`synClock` reads `n.u`, which `boundStep` writes: `gl/live.ts`:735, :853-856). A still wins on reach, file count and R7 risk.
- **Auto-style:** the remaps stay inside a row or move a binding into the row it now hears: `onset` → `kick` / `snare`, `reese` → `wobble`, `treb` → `hats` (`audio/presets.ts`:45, :56, :65).

## §3 Verdict
**BLOCKED** — open HIGH C1. Counts: BLOCKER 0 · HIGH 1 (C1) · MEDIUM 5 (C2–C6) · LOW 5 (C7–C11).

## Answers to the brief
1. **I-RK1 with I-OV1 and the vs2 crossfade:** no. I-RK1 bounds the reactions alone (§2). The stage sum has no bound (C1). A vs2 pick's 2 s crossfade outlives the one start I-RK1 counts (C1). The chord rule with opposite-sense reactions exceeds 3 even alone (C2).
2. **F-OFF:** real; the one-statement fix is safe; its scope is Off only (§2).
3. **Funnels:** they reach every claimed reader (§2) plus milk-sync (C8). They miss the natives' `f.energy` / `f.onsets` reads (C3).
4. **"lead":** it reads as "mids + highs", which overlaps the reese and the snare in DnB (C4). L1 is acceptable once complete (C9) and named (C4).
5. **RG4:** holds in Chrome (§2).
6. **Merge contention:** textual; serialise the lanes (C11).
7. **A over B and C:** holds (§2).
8. **Spike:** no S3 spike needed. C5 and C6 are measurements on today's code, before S4.

## Recheck criteria (evidence, not prose)
- **C1:** a shared gate in the design response (contract and rule text for I-RK1 and I-OV1), and `react-8hz-sum` as an R2 hard gate with its `--control`; or the user's waiver.
- **C2:** points' rule, or `react-4pad` as a hard gate on an opposite-sense scene.
- **C3:** D4 in the plan, or a lead decision that names the dead keys in the chip.
- **C4:** measured r values in `_b` B2, and the label.
- **C5:** the R2 scene id, with a measured swing ≥ .10 under its control.
- **C6:** the S0 measurement in the plan, before reactions code.
