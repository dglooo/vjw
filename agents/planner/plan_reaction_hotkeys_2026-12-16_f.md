# Plan — reaction hotkeys, part f: step S0.3 (meter G, N1, the row skeleton)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S0.3 [x] Meter G, the overlay's exact start time, the row skeleton
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a meter that reads exact start times (N1; design `_response_i`:15-26), proven on today's overlay. The seven new rows exist and read BLOCKED.
- **Files:** `web/scripts/overlay-runner.mjs`, `web/src/camera/overlay.ts` (one line).
- **Behaviour:**
  - `overlay.ts`: `export const camOverlaySwitch = () => sw`, beside `camOverlayDrawn` (:225). The runner reads `started` and `dir` through `__run.overlay` on its `/?debug` page (N1, gap RG10). No `window` hook here: `app.ts` is locked by the tracking lane.
  - Pure `gateMeter(starts, mix = [])`, in the selftest section. `starts` = `[{ t, who }]` sorted by `t`. `mix` = `[{ t, v }]`, samples of `donorMix`. It returns:
    - `g1`: every gap between two starts is ≥ 0.499 s (float slack only; exact times need no frame tolerance). Also `minGap`.
    - `g2`: no 4 starts lie within 1.16 s.
    - `g3`: no start while `v` moves, and none within 0.3 s after `v` rests. An analyser commit that begins a move is that run's own start.
    - `perS`: starts per 1 s, in total and per `who`.
  - `sample()` (:188) also stores per frame: the overlay's `started`; and, when the page has them, each `__reactions.r[k].at`, `__lightGate.last`, `__settings.get().analyser`, `__src.donorMix`. All these times are on rAF's clock, as `t` is.
  - `startsOf(xs)`: the distinct finite `started` and `at` values, as `starts`. A commit's time = `__lightGate.last` on the first sample that shows the new analyser.
  - Selftest (T-MG1). The true series: an overlay rise at 0 and a reaction start at 0.5. `g1Exact`: `gateMeter` on the exact times gives `g1` true. `g1Flips`: the same series read from slot flips, with one 80 ms frame after the rise and a 1/60 s tolerance, gives `g1` false. Both go into `checks` as true.
  - `base8hz` (:379), overlay branch: the JSON gains `g` (`starts`, `minGap`, `g1`, `g2`) and `overlaySource: 'started'`. `g1` and `g2` join `ruleA` in `checks`. Under `--control`, `gCaught: !g.g1` joins `meterSees8Hz`.
  - `presses(page, [{ key, ms, offset }], seconds)`: `press()` (:311) for several keys on one clock.
  - Skeleton: `ROWS` (:1521) gains the seven names of CP0's contract. Each calls `reactRow(o, name)`, which throws `blocked('<row>: not built (plan S4.1–S4.3)')`. The row's own S4.x step replaces the throw. So until then the lead's command reads BLOCKED (exit 2), never "no row" and never PASS.
  - The header comment (:1-12) names the new rows and this plan.
- **Tests:** T-MG1 (selftest; matrix N1). No Vitest test: the overlay tests stay unedited.
- **Done:** GATES. RUN `selftest`: exit 0. RUN `overlay-8hz`: exit 0 with `g.g1` true. RUN `overlay-8hz --control`: exit 0 with `gCaught` true. RUN `react-8hz`: exit 2. The report gives `g.minGap` of both overlay runs and one frame-time number.
- **Depends:** S0.2. **LOCK:** tracking S3.4 and S5.3. S1.1 edits `overlay.ts` too: never open together with it.
- **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) `press()` folded into `presses()`: its one caller (`base8hz`) passes one key; `presses` returns the press count, so `keys` in the JSON stays 80. (2) `startsOf`: "distinct" = one start per `who` and time (two sources starting in one frame stay two starts, so `g1` sees the 0 gap); each analyser change is its own commit. (3) `perS` counts the starts inside the mix's span (a row's frames), per 1 s of that span; with no mix, the starts' own span. (4) Selftest gains a `g3` check (a commit that begins a move passes; a start inside the move or ≤ 0.3 s after it fails). (5) The seven rows carry no `browser` flag: they throw at once, with no Chrome; their S4.x step adds `browser`/`control`. `--control` on them reads BLOCKED "has no --control".

Why the control is caught on meter G: with `RAMP` and `GAP` at 0.001 (`OV_MUTANT`) each `KeyC` press starts a ramp, so the starts lie 0.125 s apart.
