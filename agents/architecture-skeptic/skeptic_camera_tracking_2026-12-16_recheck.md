# Skeptic recheck: camera point tracking, rev 2

## TL;DR
- Verdict **PASS with findings**. Closed: 12 of 12 (C1–C3 HIGH on evidence). New: N1 MEDIUM. No open BLOCKER or HIGH.
- C1: own canvas per task, poll, lane-only failure, spike rules S-R0 / S-R1 / S-R4. The spike's heavy scene holds a mask user, so S-R1 is not vacuous.
- C2: the runner is in git; the guard order (`lane-pin` → pure `lane.ts` → points lane → `points-rate`) pins today's behaviour before the move.
- C3: whole ramps + one shared gate close the partial swing for light that is linear in `a`. N1: §R3 also exempts product / min / max at ≤ 6 runs/s, over the app's rule (a) of ≤ 3.
- Points ship OFF: `need()` = 0 → no worker, no model fetch. Holds.

## Freshness
2026-12-16 · source_commit 1411a4c (dev). `git diff --stat a42ade8 1411a4c -- web/`: only `web/scripts/overlay-runner.mjs` (+397).
- Read: response main + `_response_b`…`_k` (all); `overlay-runner.mjs` 1-70, 220-250, 300-345; overlay plan `_b`:16-18; overlay `_response_c` §R1; `scenes/builtin.ts` 2440-2480; `scenes/camera.ts:46`; `app.ts:412`; `camera.ts` (unchanged since the first pass).
- Web: Chromium WebGL context limits (Sources, part `_b`).

## §4 Recheck (1 of 2)

| ID | status | evidence (file:line) | note |
|---|---|---|---|
| C1 HIGH | **closed** | `_response_c` §R1 corrects `_b` P2, `_e`–`_j`. An own canvas works on the CPU delegate: the task factory passes `r.canvas` to the graph runner on any delegate (`vision_bundle.mjs` `Zu` → `qh(t, r.canvas ?? …)`). Poll before each run; a lost context → `error` → the lane's one failure path (`camera.ts:247-260` pattern). `_response_j`: S-R0 voids noisy runs; S-R1 (off → on → off, within 1 fps) + ladder; S-R4 BLOCKED if the poll is blind. The stage `builtin:emerald-gate` holds a `native/camera` cut layer (`builtin.ts:2478`), which claims a mask user (`scenes/camera.ts:46`) | the measured half stays in the spike: S-R1 or S-R4 failing sends the design back by its own rule |
| C2 HIGH | **closed** | Runner in git: `--root` (`overlay-runner.mjs:3`), `mutant()` (`:228-244`). `lane-pin`'s handles exist: `camStat` (`camera.ts:172`), `camMask` (`:179`), `camHost` (`:196`), `__cam.hosts()` (`app.ts:412`). Order and checks: `_response_d`; T-LANE1–9 and `route()` (mask host only): `_response_e` | `lane-pin` has no `--control`: its steady check cannot see ALIGN off while the mask host takes every frame. `host.test.ts` (`shows`) and T-LANE7 (`route`) carry ALIGN |
| C3 HIGH | **closed** for linear light | `_response_f` rules 1–7: whole 0.2 s ramps, one gate ≥ 0.5 s, the loss-in-`Rising` case. The bound is the I-OV1 proof (overlay `_response_c`:15-18). T-PT1 + control T-PT1c; `points-sweep` + `--control` on the swing meter `steps()` / `maxSteps()` (`overlay-runner.mjs:37-56`), PASS `ruleA: max <= 3` (`:341`); the selftest series checks the meter on slow ramps | residual: N1 |
| C4 MED | closed | `_response_b` (table rows A +2, B +2, C +1; lane per family = 2 runtimes + 1 thread); rule S-R2 | |
| C5 MED | closed | `h.sentAt` is set in `send()` (`camera.ts:351`) and cleared on the reply (`:333`); one frame in flight per host, so it belongs to the replied frame. `GRACE` ≥ 2 runs; T-PT5 | the send time keeps rVFC's vsync steps; M5 reports the ratio |
| C6 MED | closed | `level(…, h)`, `h` .1 for `hands` / `face` sources, default 0 = today (`_response_h`); T-PT6 + control | |
