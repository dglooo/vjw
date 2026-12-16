# Ad-hoc: D2 spike, face + hand points, Variant B (points lane)

## TL;DR
- S-R4 HOLDS (the poll sees a lost context on CPU and GPU). M9 is clean. D4 = CPU (GPU is not faster on the slowest hand row). Variant B stands as designed.
- S-R1 is **UNKNOWN**. S-R0 voided 10 of 11 rows: the off arms alone swung 18–28.5 fps. The machine was not idle (macOS `mediaanalysisd` at 100–140 % CPU all run, load 2.5–4.6). Rerun `pts-rate` on an idle M4. The ladder did not run (S-R1 never failed).
- Hands cost ≈ 33 ms p50 and 48–54 ms p95 with 1 hand, so points run at ≈ 17–23 fps on Light. Fast hands: the lines sit off the fingers (point delay, not the filter). Lever L1 is needed.

## Freshness
2026-12-16 · branch `worktree-agent-a32031db71243e1a4` (dev 093f924 + this prototype) · Apple M4, ANGLE Metal, headless Chrome 159, profile Light · `builtin:emerald-gate` held · fake camera `scratchpad/cam/tracking.mjpeg` (8 segments, 41.7 s, CC0, frame number drawn in the corner) · `node scripts/overlay-runner.mjs pts-rate|pts-loss|pts-recycle|pts-look|pts-filter --port 5191`, every row exit 0 · run 1 unpinned, run 2 `--pin 0.75`. Evidence: `scratchpad/tracking-spike/`.

## Measurements (ms are worker ms p50/p95; [run 2])
| # | result |
|---|---|
| M1 hands CPU | 0 hands 19.3/44.9 · 1 hand 33.5/47.7 [34.8/53.7] · 2 hands 30.8/47.7 [32.8/54.5]. Slowest row: 1 hand. False hands: 0 per minute on the empty wall, every row (90–293 runs on it per row) |
| M1 face CPU | 9.2/15.4 · as its own lane 8.3/16.5 [11.6/15.4] |
| M1 both, 1 worker CPU | 41.8/62.4 [36.5/62.3], points 14.5 [17.4] fps |
| M1 both, 2 workers CPU | hands 33.3/51.4 [33.0/49.2] + face 8.3/16.5; points 17.2 + 22.1 fps |
| M1 holistic CPU | 49.6/53.9 (1 hand 50.0/54.2), 15.0 fps |
| M1 hands GPU | 0: 25.6/44.5 · 1: 33.1/58.2 [30.9/56.1] · 2: 34.9/61.4. Both families on GPU 39.3/59.2 |
| M2 | mask fps = picture fps (ALIGN). Off arms 18.6–28.5 [18.0–27.5]. On − mean(off): hands +4.0 [−0.8], face −2.0, both/1w +1.8 [+2.1], both/2w +0.1 [−3.9], holistic +1.6, hands GPU −3.6 [−0.8, the only valid row] |
| M3 | claim → first points: CPU 0.2–0.4 s, GPU 0.5–0.7 s (models in the HTTP cache). Wasm heap: hands 65 MB, face 38 MB, both 103 MB, holistic 163 MB. Headless Chrome has no task manager |
| M4 | The library's context is on our canvas (it was resized to 1280×720, `antialias` false). After `loseContext()`: CPU, the poll reads true, the next detect does not throw and still returns hands; the first good points after the respawn come 418 ms after the loss. GPU: the poll reads true, the next detect returns empty; first good points after 704 ms |
| M5 | sd(arrival Δ) ÷ sd(send Δ) = 0.91–1.08 in every row |
| M6 | Raw RMS step (px at 1280×720): still palm 0.87, still fingertip 1.11, frozen nose 0.19, real still face 1.81. One Euro at fcmin 1 Hz: β 0 → still 0.29, fast-tip lag 30.4 · β 0.01 → 0.31 / 12.2 · **β 0.1 → 0.38 / 4.6** · β 1 → 0.56 / 1.0. β is per px/s (×1280 if filtered in uv). Face: no filter needed. By eye at β 0.1: the lines hold the fingers on the turn and sit up to ≈ 150 px off fast hands |
| M7 | The label names the subject's hand on our unmirrored frame. The right hand (image left) read `Right` in 156 of 165 runs. No flip |
| M8 | Turn segment (open palm to sideways; angle not measured), 82 runs. Crossings of .6: image points 0 (range 0–.29), world points 0 (range 0–.39) |
| M9 | Mask lane + points lane recycled at once, 3 rounds: 0 lost contexts on the page or in a worker, no mask fallback, no context warning |

## Rules
| rule | verdict |
|---|---|
| S-R0 | VOID: 10 of 11 rows. Valid: hands GPU, run 2 |
| S-R1 | **UNKNOWN** (both / 1 worker / CPU voided twice). Directional only: its on arm sat above both off arms (+1.8, +2.1). Ladder not used |
| S-R2 | Not triggered. The hands alone are over 33 ms at p95 (47.7), so "each ≤ 33" fails. Two-worker S-R1 is UNKNOWN |
| S-R3 | Slowest row = 1 hand. GPU is not faster at p95 (58.2 vs 47.7 [56.1 vs 53.7]), and its init is slower. D4 = CPU |
| S-R4 | HOLDS on both delegates. Without the poll, a CPU loss would go unseen: the results keep coming |
| kept | A: no (L ≫ 5 ms). C: mixed (holistic p95 54 ≤ 63 = hands + face, but p50 50 > 42 for one worker). Init > 1 s: no |

## Drift (spike only)
Main app, as rev 2 says. Arms are chained (off, on, off, on …), so the off arm between two rows serves both. On arms start after the first points + 3 s. Late frames = governor drops. Run 2 pins the governor scale at .75. The fixture adds a held-frame segment and a frame code. M3 memory = the wasm heap. The `.task` models stay git-ignored (25 MB).
