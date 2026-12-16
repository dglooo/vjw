# Plan — reaction hotkeys, part e: step S0.1 (M-RG1)

Part of `plan_reaction_hotkeys_2026-12-16.md` (the words GATES, RUN, LOCK there).

## Steps
Status marks: `[ ]` open, `[x]` merged. One step = one coder dispatch (about 45 min) in its own worktree.

### S0.1 [x] Runner: the measurement helpers, row `m-rg1`, the stereo fixture
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** M-RG1 on today's code (design `_response_j`:8-11; D15). No product file changes.
- **Files:** `web/scripts/overlay-runner.mjs`; `web/scripts/make-fx.mjs` only if the stereo file is a smaller diff there.
- **Behaviour:**
  - Stereo fixture (matrix G2; the lead's answer): `scratchpad/ed/dnb174-arr-stereo.wav`, constant `WAV2`. It is remade when missing, from `WAV`: left = the mono signal, right = the same × 0.25 (the recipe in `agents/planner/plan_td_wave2.md:158`).
  - `eachScene(page, ids, fn)`: per id a cut to `NEUTRAL`, `hold(page, id)`, a 2 s settle, then `fn`. It returns one row per id. A scene that throws gives `{ id, error }`, and the loop goes on.
  - `alternate(page, patches, ms, seconds)`: in the page, `__settings.patch(patches[n++ % patches.length])` on a `setInterval`, as `jump()` does (:214). At the end it applies the first patch again.
  - `vs3Ids(page)`: the ids of the built-ins whose generator is the vs3 host (gap RG9). Read them from the library's built-in docs in the page.
  - Row `m-rg1` (a report, not a gate), track `WAV2`. Per vs3 built-in:
    - `own` = the larger `maxSteps` of two 10 s holds: analyser `ours`, then analyser `vs3`;
    - `sw` = `maxSteps` over 10 s while the analyser alternates `ours` / `vs3` every `--every` seconds (default 0.5: the fastest rhythm that the gate allows);
    - `n` and `nMax` = the median and the largest `steps()` over the 0.4 s after each switch.
  - JSON: `{ every, scenes: [{ id, own, sw, n, nMax, luma, frameMs }], worst, verdict }`.
    - `worst` = the id with the largest `sw`.
    - `verdict` = `'none'` when every `sw` ≤ 3, else `'hold'`.
  - Exit 0 when every scene has its numbers. Exit 3 when one is missing.
  - `parseArgs` gains `every` and `limit`. `--limit n` runs the first n scenes (the coder's own check).
- **Tests:** no Vitest test: this is runner code, and `selftest` already covers `steps()`. M-RG1 itself is the lead's run at CP0 (matrix entry `M-RG1`).
- **Done:** GATES. RUN `selftest` and RUN `smoke`: exit 0. RUN `m-rg1 --limit 2`: exit 0 with two filled rows. The report gives the list of vs3 ids, the seconds per scene and one frame-time number.
- **Depends:** none. **LOCK:** tracking S3.4 and S5.3 (the runner file).
- **npm deps:** none. **Donor:** none.

**Changed during implementation:**
1. `vs3Ids` uses `GROUPS.vs3` (`library.ts`): a `native/vs3-` node as the generator or as a filter. `gl/engine.ts` uses the same test to pick the scenes that hear the vs3 core. The list therefore holds `builtin:vs3-limitless` (generator `native/tunnel`, filter `native/vs3-limitless`): 38 ids.
2. Each `own` hold starts with the analyser patch and then a 2 s settle (`SETTLE_S`), so no hold holds a switch (design: `own` = `maxSteps` with no switch). One scene takes 36 s.
3. The track loops (`player.loop = true`, as `overlay-cost`): `WAV2` is 45.6 s long. Open point for the lead: the three 10 s phases of a scene, and the scenes among themselves, hear different parts of the arrangement (groove, breakdown, drop), so `sw` across scenes is not compared on the same music.
4. The row's JSON `verdict` (`none` / `hold`) replaces the runner's PASS / UNKNOWN in the JSON line, because the runner spreads the row's fields after its own. The exit code keeps the runner verdict.
5. Extra JSON fields: `ids` (every vs3 id, also with `--limit`), and per scene `s` (wall seconds) and `load`.
6. The stereo file is made in `audio()` (every browser row, only when missing) with ffmpeg (`pan=stereo|c0=c0|c1=0.25*c0`), not in `make-fx.mjs`. Checked: left = `WAV` bit for bit, right = `WAV` × 0.25 within 0.5 LSB.
7. (S0.2, lead fix for drift 3) Each `m-rg1` phase now starts with `seek()`: the player jumps to `DROP_S` = 34.2 s (the drop, 34.10–45.14 s), then waits 0.5 s. All three phases of every scene hear the same 10 s of the drop. The settle and the cut to `NEUTRAL` still hear whatever plays. Run at S0.2: `m-rg1 --limit 2` exit 0, 37.8 s a scene.
