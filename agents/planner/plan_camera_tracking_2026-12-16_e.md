# Plan: camera point tracking · part e: steps S0.0, S0.1 (CP0)

## Steps

### S0.0 [x] The S-R1 rerun (the LEAD runs it; no coder, no code)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** rule S-R1 gets a verdict on an idle machine.
- **Files:** none. Nothing is ported into `dev` first (PP1).
- **Before:** no other agent, no second browser. `mediaanalysisd` is quiet (it voided 10 of 11 rows in the spike).
- **Command** (≈ 10 min):
```
cd /Users/shaixee/Codered/Veejay-Wizard/.claude/worktrees/agent-a32031db71243e1a4/web && node scripts/overlay-runner.mjs pts-rate --port 5191 --rows both1,both2,hands,handsGPU
```
  The spike's run 2 added `--pin 0.75` (the governor's scale held, so the stage cost stops moving between arms). Add it if a run comes out void.
- **Output:** the JSON line on stdout and `<that worktree>/scratchpad/tracking-spike/pts-rate/`. Read `rules.<row>.SR0` and `.SR1`. The row's exit code does not carry S-R1. Copy the JSON to `scratchpad/tracking-spike/` of the main tree.
- **Verdict** (row `both1` = hands + face, one worker, CPU: the design's case):

| `rules.both1` | S-R1 | next |
|---|---|---|
| `SR0 ok`, `SR1 HOLDS` | PASS | build as designed |
| `SR0 VOID` | UNKNOWN | run again. After two void runs S-R1 stays UNKNOWN and the build goes on: S0.1–S3.3 do not depend on it. CP3's `points-rate` is the hard gate |
| `SR0 ok`, `SR1 FAILS` | FAIL | the ladder: the same command with `--rows lad1,lad2,lad3`. The first rung with `SR1 HOLDS` goes into STATE. S2.5 takes it as the start table of `runBits`; if S2.5 is merged already, step S3.5 adds it. No rung holds: BLOCKED, the lead decides (points on Full only, or lever L6 back to the designer) |

- Rows `both2`, `hands`, `handsGPU` are data for levers L5 and D4. No rule of this plan reads them.
- **Depends:** nothing.
- **Done 2026-12-16 (lead):** run 1 (no pin) all four rows SR0 VOID (both1 dMask +0.375, governor scale drifted .726 vs .75). Run 2 `--pin 0.75`: both1 VOID (dMask −1.09), both2 VOID (−2.51), **hands SR0 ok / SR1 HOLDS** (−0.28), handsGPU VOID (−0.16); off arms 16.7 / 27.4 / 29.2 / 30.0 / 20.0 fps (the first and last off arms sag). Two void runs → **S-R1 UNKNOWN**, the build goes on; CP3 `points-rate` is the hard gate. Evidence `scratchpad/tracking-spike/pts-rate/` (`pts-rate.json`, `pts-rate.pin.json`, `s00-run1.log`, `s00-run2-pin.log`).

### S0.1 [x] Runner row `lane-pin` + `--control`, on the unmoved `camera.ts`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a browser row pins today's mask-lane life before the move (rev 2 `_response_d`).
- **Files:** `web/scripts/overlay-runner.mjs` only. No product file.
- **Behaviour:** a new function + one `ROWS` entry `{ browser: true, control: true, capture: true }`. Fixture `person.mjpeg`; `SCENE` held. Guard: `__cam.users()` = 0 → BLOCKED. Handles: `__run.camera.camStat`, `.camMask`, `.camHost`, `.cam`; `__cam.hosts()`. fps = the count of timestamps in the window ÷ its length. Checks, in this order:

| check | action | PASS |
|---|---|---|
| `steady` | 20 s | picture fps (`camStat.at`) within 1 of mask fps (`camMask.ts`); `__cam.hosts()` does not rise |
| `throw30` | `camHost.fault = 'throw@30'`; cut to `builtin:tunnel` and back (the fault goes to the next spawn) | `cam.error` is set; one more host within 1 s; no gap > 0.2 s in `camStat.at`; `cam.error` is null after the next mask |
| `cutAway` | fault cleared; cut to `builtin:tunnel`, then back | `camMask.model` is null within 1 s and `camMask.frames` stops; after the cut back the masks flow |
| `recycle` | `camHost.recycleMs = 3000`, 10 s; then the old value | `camMask.recycleCount` rises by ≥ 2; no gap > 0.2 s in `camMask.ts` |
| `dead` (last) | `camHost.fault = 'dead'`, 12 s | 2 or 3 more hosts, never more |
| `nearBase` | plain run only | `steady`'s mask fps and picture fps lie within 1 fps of `lane-pin.base.json` |

  - `--capture`: the five checks, then it writes `lane-pin.base.json` (`maskFps`, `picFps`, `sha`). No `nearBase`.
  - Plain run with no base file: BLOCKED ("run lane-pin --capture").
  - `--control`: `mutant(page, '/src/camera/host.ts', …)` turns `RETRY_MS` 5000 into 100, then check `dead` alone. It exits 0 only when `dead` fails (more than 3 hosts). The `from` string is the served text: `mutant()` goes BLOCKED when it does not match.
- **Tests:** no Vitest test (a Node script). The row's can-fail proof is `--control`.
- **Done:** GATES. RUN `selftest`, `smoke`, `lane-pin --capture`, `lane-pin`, `lane-pin --control`: each exit 0. The report names the mask fps, the picture fps and the machine load.
- **Depends:** the overlay step S2.4 is merged (it edits the same file).
- **npm deps:** none. **Donor:** none.
- **Changed during implementation:** `throw30`'s gap window is the raw path, from the error to the respawned host's ready (`camMask.readyAt`). The first capture used error → clear and read 200.1 ms: ALIGN holds the image through the cold host's first inference. That hold is now reported as `firstMaskGapMs` (200–234 ms), with no check.
- **Changed during implementation:** `dead` cuts to `builtin:tunnel` and back, as `throw30` does, because a fault reaches the next spawn only. "More hosts" counts the hosts after the cut back's own host (its respawns): 3 in every plain run, 75 under `--control`.
- **Changed during implementation:** `--capture` writes `lane-pin.base.json` only when the five checks pass (as `pin --capture`). A software renderer, no fake camera or no mask in 20 s → BLOCKED.
- **Changed during implementation:** (lead, GAP-2) `pin --control` now exits 0 when its mutant is caught and 1 when it is not. A crash under any `--control` row → BLOCKED (exit 2), at the runner's verdict map. Before, a crash exited 1 in every `--control` row, not only in `pin`.
- **Changed during implementation:** (lead, 2026-12-16) `nearBase`: steady's mask fps and picture fps each lie within ±15 % of the base value (was ±1 fps). Reason: one tree read 22.95–26.25 mask fps run to run on the M4 (load 3–5). A mask on every 2nd frame (about 12 fps) still fails it. One `--capture`, no median. The lead recaptures the base right before the after-move compare.
