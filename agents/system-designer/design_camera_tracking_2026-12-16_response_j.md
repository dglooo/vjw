# Design response: camera point tracking · part j: the D2 spike (rev 2 of `_k`)

## Setup
- Own branch, no merge. Variant B's wiring only: the points worker, one clone of each shown frame, counters, a log of the raw points. No sources and no contract textures. A debug 2D canvas draws the points over the stage for M6.
- Place: the main app, not the probe page (rev 1). Rule S-R1 needs the stage and ALIGN.
- Machine: the M4, profile Light, idle: no second agent and no second browser.
- Stage: `builtin:emerald-gate` held. It is a camera scene, so the mask host serves and ALIGN applies.
- Camera: the runner's fake camera, 1280×720, playing one clip with these segments: no hand; 1 hand; 2 hands; face only; face + 2 hands; an open hand turned 0 → 70°; a fast hand. Gap G8: the clip is the lead's call (private, git-ignored).
- Each landmark task has its own `OffscreenCanvas` (§R1). Delegate: CPU first, then GPU.

## Measurements
| # | what | how |
|---|---|---|
| M1 | L = worker ms per run, p50 / p95 | rows: hands with 0, 1 and 2 hands in view; face; hands + face in one worker; hands + face in two workers; the holistic graph. Plus false hands per minute on the no-hand segment |
| M2 | mask fps, picture fps, points fps, late stage frames | per M1 row. Arms off → on → off in one page load, 60 s each after a 10 s warm-up. Mask fps from `camMask.ts`, picture fps from `camStat.at`: timestamps in the arm ÷ 60 |
| M3 | init time; worker memory | claim → first points message; memory with 1 task and with 2 tasks (Chrome task manager) |
| M4 | one lost context | `loseContext()` on the hand task's canvas at run N. Record: does the next detect call throw; are its results empty; does the poll (`isContextLost()`) read true; the time from the loss to the first good message after the respawn |
| M5 | clock | per run: arrival Δ and send-time Δ; the ratio of their standard deviations |
| M6 | filter, in this order | jitter of a still hand and a still face, raw and filtered; then β raised by research §4 until the fast-hand lag goes; only then the by-eye look for lever L1 |
| M7 | L / R label | on our unmirrored frame (gap G4) |
| M8 | turned hand | `pinch` from image points and from world points on the turn segment: crossings of .6 |
| M9 | contexts | both lanes recycled at once (`recycleMs` lowered): any lost context on the page or in a worker (gap G14) |

## Rules on the numbers
| rule | condition | consequence |
|---|---|---|
| S-R0 | the two off arms differ by > 1 fps (mask or picture) | the row is void: UNKNOWN, run again. Never PASS |
| S-R1 (C1) | mask fps (on) ≥ mask fps (off) − 1, and the same for picture fps; off = the mean of the two off arms | holds for hands + face in one worker on the CPU: B as designed. Fails: the ladder below, measured again at each rung |
| S-R1 ladder | 1. the face on every 2nd lane frame · 2. `numHands 1` · 3. every family on every 2nd shown frame | no rung holds on the M4: BLOCKED. The lead decides: points on Full only, or lever L6 |
| S-R2 (C4) | L hands + L face > 33 ms (p95, the slowest hand row), each ≤ 33 ms, and S-R1 holds with two workers | a lane per family (L5) first; thinning the face or `numHands 1` only after it |
| S-R3 (C8) | the slowest of the 0 / 1 / 2-hand rows | D4 is decided on that row. GPU stays only if it is faster there and S-R1 holds |
| S-R4 (C1) | M4: the poll reads true after the loss | the design holds. It reads false: BLOCKED, the design comes back for a liveness rule |
| kept | 28 ms + L ≤ 33 ms | Variant A is sound after all (not expected) |
| kept | the holistic time ≤ L hands + L face | Variant C gets a second look |
| kept | init time > 1 s | a linger knob (D5), or load by family (lever L2) |

- "mask fps" and "picture fps" are the two rates that Variant B is picked to protect. S-R1 is the failure test of that pick.
- Every number is reported with the commit, the command and the machine load. Frame time is reported, never a gate.

## New lever (named, not built)
L6: a half-size frame for the landmark tasks. It cuts the per-run upload, and it costs one resize per frame. Unmeasured.

## Not in the spike
The envelope (§R3), the lane module (§R2) and the switch (§R5). Node tests and runner rows cover them in the build.
