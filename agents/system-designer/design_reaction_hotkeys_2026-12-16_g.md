# Design — reaction hotkeys, part g: Variant A — R1–R7 → contract → tests

Part of `design_reaction_hotkeys_2026-12-16.md`. The test IDs are proposals for the test-architect's matrix. "Row" = a row of `web/scripts/overlay-runner.mjs`. Rule (a) = ≤ 3 luma steps in any closed 1 s window (`steps()`, `overlay-runner.mjs:42-62`).

| ID | contract item | proposed tests |
|---|---|---|
| R1 | `REACT` + `apply` + `vs3` at the two funnels | **T-RK1** unit, per reaction: at `g` 0 the row's ids and fields read 0; every other id is bit-equal. **T-RK1e** unit on real code: `boundStep` + `donorChain` at w 0, .5 and 1; `hear()`; the host's `signal()`. Row **`react-reach`**: an ours scene, a SYN scene in vs2, a vs3 scene in vs3; after Digit1 the probe input falls to its min |
| R2 | I-RK1 rules 1–4 | **T-RK2** unit: Digit1 every 125 ms for 10 s: opposite starts ≥ GAP apart, ≤ 2 starts per 1 s, each ramp whole and monotone. **T-RK2b** unit: seeded random presses on all 8 keys: one kind per opening, falls first. **T-RK2c** unit: two keys 80 ms apart start within one frame of their presses. **T-RK2d** unit on the real `flashGate`, held source: ≤ 3 counted onsets per 1 s. Row **`react-8hz`**: rule (a) on the stage sum; the "reached" check (≥ 1 ramp per 1 s); `--control` (RAMP and GAP near 0) must be caught. Row **`react-4pad`**: four keys together, reported |
| R3 | `reset` | **T-RK3** unit: four muted → four whole rises from one opening; `reset` never starts a fall |
| R4 | `pick` → gate → `settings.patch` | **T-RK4** unit: the last pick wins; ≤ 2 commits per 1 s; the analyser in force spends no opening. PA2 (`donor.test.ts:457-475`) stays green: the 2 s crossfade is untouched. Row **`analyser-8hz`**: Digit8 and Digit0 alternating on a vs3 scene, rule (a). Row **`react-keys`**: each of the 8 keys sets its state |
| R5 | 8 `KEYS` entries | **T-RK5** unit, as T-OV7 (`midi.test.ts:165`): each code is in `KEYS`, `mappingsOf` keeps it, a mapped pad calls `key(code)`. **M-RK1** manual: a real pad learns and toggles the kick reaction |
| R6 | the `REACT` literal | **T-RK6** unit: the table equals §B1; every id is in `SOURCE_IDS`; no id sits in two rows; `pitch`, `hats`, `energy`, `onset` sit in none. **T-RK6b**: lead holds the SYN feeds of the MidHigh and High levels. **T-RK6c**: list L1 is exact |
| R7 | the rest path | **T-RK7** unit: with no press `apply` writes nothing and `vs3` returns `v` itself. Row **`pin`** equals its base |
| §C3 | the two mutes multiply | **T-RK8** unit: M on + reaction on → 0; either one alone → 0; both off → the value; `reset` leaves `settings.mute` alone |
| I-RK1 rule 5 | Off scales nothing | **T-RK9** unit |
| I-RK1 rule 6, keys | editing | **T-RK10** unit: `editing` raises every muted reaction and it falls back after. Row `react-keys`: Digit1 on G changes no state |
| F-OFF (D6) | Off resets the gate memory | **T-OFF1** unit in `gl/post.test.ts`, RED first: after Off a held ⚡ source returns only through a counted onset |
| D7 | the chip suffix | **T-RK11** unit in `ui/bar.test.ts` |

Notes:
- The `--control` of `react-8hz` follows the runner's rule: a control exits 0 when it catches its mutant.
- `react-8hz` needs a scene where a muted source drives luma as a held level. ⚠️ Assumption, needs confirmation: the Calibration scene's tiles serve (`scenes/calib.ts:242`); gap RG5.
- ⚠️ T-RK1e needs `signal()` (`vs3/host.ts:49`) to import in Vitest. If it does not, the row `react-reach` carries the vs3 levels alone.
