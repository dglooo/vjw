# Plan — reaction hotkeys, part m2: steps S4.2, S4.3 (reach, keys, analyser)

Part of `plan_reaction_hotkeys_2026-12-16.md`. The rules at the top of part `_m` apply.

### S4.2 [x] Rows `react-reach`, `react-keys`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** R1 on the three scene classes; R3 and the keys' state (design `_g`:7, `_d`:12; matrix entries `react-reach`, `react-keys`).
- **Files:** `web/scripts/overlay-runner.mjs`.
- **Behaviour:**
  - **`react-reach`** (hard), track `WAV2`. Three classes: the ours scene in `ours`; the SYN scene in `donor` (after `__src.donorMix` reads 1); the vs3 scene in `vs3`. Per class:
    1. the probe swings by > 0.1 over 2 s, else BLOCKED (a dead probe proves nothing);
    2. `Digit1`; 1 s later the probe's maximum over 1 s is ≤ its minimum + 0.02;
    3. `Backquote`, and a wait for the rise.
    - Probes: ours `__src.kick`; vs2 `__src.syn_BassHits`; vs3 `vs3Live.s.kick` (`/src/audio/vs3.ts`). If the panel has a read path for a bound input's live value, one input bound to `kick` is a second probe on the ours scene (matrix: "the probe input").
    - If S2.3 or S2.4 reported a test that could not import (`signal()`, `hear()`, the tunnel builder), this row carries that check (matrix G3).
    - `--control`: the factor removed from the vs3 funnel in the served `/src/reactions.ts`. The vs3 probe check must fail.
  - **`react-keys`** (hard), scene `SCENE`, track `WAV`. State is read from `__reactions` and `__settings`.
    1. Each of `Digit1`–`Digit4` once: its `want` reads false, and its `g` reads 0 after 0.8 s.
    2. `Backquote`: four `want` true; four `g` 1 after 0.8 s (R3).
    3. `Digit9`, `Digit0`, `Digit8`, each after the gate reopens: the analyser reads `donor`, `vs3`, `ours`.
    4. `Digit1`, then `KeyL`: with the editor open kick's `g` reads 1 (`editorOn`); a `Digit1` there changes no `want` (`editorKey`); `KeyL` again: `g` returns to 0 (`editorBack`); `Backquote`.
    - `--control`: the editing term removed from `tick` in the served `reactions.ts`. `editorOn` must fail.
- **Tests:** no Vitest test; each row has its control.
- **Done:** GATES. RUN both rows and both controls: exit 0. The report gives the three probe ranges before and after the press and one frame-time number.
- **Depends:** S4.1. **LOCK:** tracking S5.3. **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) `sample()` (shared) carries one more field, `p: window.__probe?.()`; `react-reach` installs the hook per class (`probeHook`), no other row sets it. (2) `react-reach`: the ours class has two probes, `__src.kick` and the tunnel's `hit` input (bound to kick; the panel's read path is `live(id).read(path, key)`, gl/live.ts:79). "Its minimum" = the least value of the probe over the before and after windows: `quiet` = after-max ≤ that + 0.02. Each class also checks `back` (every probe swings > 0.1 again after the Backquote rise: "comes back"). `--control` runs the vs3 class alone (the mutant `out[f] *= s.r[k].g` → `out[f] *= 1` touches funnel 2 only). (3) `react-keys` step 4 waits 0.8 s after `Digit1` (kick's g 0) before `KeyL`, so the editing term must raise a *muted* reaction (a Digit1 straight before KeyL would pass `editorOn` with no fall to undo). Added `editorOpen` (store `editor` true, kick's g 0 before); `editorCaught` needs `editor.open` too, so the control cannot pass on a KeyL that opened nothing. Mutant from-text: `o.want || i.editing ? 1 : 0` → `o.want ? 1 : 0`. (4) Both rows' JSON hold `keys`, `frameMs`, `maxStepsPerS`, `g`. In `react-keys` `g` counts the reaction starts only: a vs3 commit's time reads HOLD late in `__lightGate.last` (S4.3's correction).

### S4.3 [x] Row `analyser-8hz`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** R4 as a row that can fail (design `_response_j`:36; matrix entry `analyser-8hz`).
- **Files:** `web/scripts/overlay-runner.mjs`.
- **Behaviour:** the CP0 record's vs3 scene (the largest `sw`), track `WAV2`.
  - Pattern A: `Digit8` and `Digit0` in turn every 125 ms for 10 s. Checks: `ruleA`; `g1` on the commits (exact times: `__lightGate.last`, S0.3); `reached` (≥ 1 commit per 1 s).
  - Pattern B: `Digit8` and `Digit9` in turn every 125 ms for 12 s. Check: `g3` (no start while the mix moves, none within 0.3 s after it rests).
  - `--control`: the commit gate bypassed in the served `reactions.ts` (the pick returns with no gate test). Check on pattern A: `gCaught`.
  - Only with HOLD in the CP0 record: a vs3 commit's time is `__lightGate.last − HOLD`; `reached` becomes ≥ 1 commit per 2 s.
- **Tests:** no Vitest test; the row has its control.
- **Done:** GATES. RUN `analyser-8hz` and its control: exit 0. The report gives `maxStepsPerS`, the commits per 1 s, `g.minGap` and one frame-time number.
- **Depends:** S4.2. **LOCK:** tracking S5.3. **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) K10 (plan `_s`): the row first runs the no-press phases. `own` is the larger of two (analyser ours, then vs3 = M-RG1's own, because pattern A runs both; mandala reads ours 4, vs3 1, so `own` 4 as in the CP0 record), each 10 s from `seek()`; `ruleA` = `maxSteps` ≤ max(3, `own`); `own`, `ownBy` and `maxStepsPerS` are in the JSON. (2) `startsOf(xs, one, hold)`: a commit that turns vs3 on or off reads `__lightGate.last − hold` (either side vs3); the row reads `HOLD` from the served `reactions.ts` (BLOCKED when it exports none). Selftest check `holdCommit`. `reached` = commits per 1 s ≥ 0.5. (3) Before each phase `rest()`: the last key's pick has committed or cleared (`__reactions.pick` null), the analyser is set directly, SETTLE_S, `seek()`. (4) Pattern B is BLOCKED when `__src.donorMix` never moves (g3 over a still mix proves nothing); its 12 s from `seek()` cross the track's loop point (34.7 s + 12 s > 45.6 s), g3 reads the mix and the commits only. (5) `--control` runs pattern A alone. Mutant from-text: `now - gate.last >= GAP` → `s.pick || now - gate.last >= GAP` (tick's one gate test as Vite serves it; a pending pick then commits at once, the reaction ramps stay gated); judged on `gCaught` = !g1, meter L reported. (6) JSON: `own`, `ownBy`, `maxStepsPerS`, `over`, `g` (A), `gB` (B), `keys` {A, B}, `frameMs` (A); beside it `samples.json` (A's luma), `samples.b.json` (B's mix and analyser). (7) `MANDALA` is one runner constant for `react-reach` and this row; the S0.3 `reactRow` stub is gone.

Notes:
- ⚠️ Matrix note 1 (part `_r2`): the matrix pairs `react-keys`' control (the editing term) with the check "a `Digit1` on the editor changes no state". That check belongs to the key handler (`app.ts:263`), so the control cannot fail it. The plan adds `editorOn`, which the control fails. `editorKey` has no control.
- vs2 keeps its 2 s crossfade (R4): PA2 pins `mixStep` unedited, and pattern B reads the mix through `__src.donorMix`.
