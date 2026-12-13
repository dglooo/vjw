# Skeptic response, part 3: recovery, the proving run, values (rev 2)

Replaces in rev 1: the "50 s" in "Leaves open", rule 2's table, the Light column of the canvas table, and risks 3, 5 and 6. Adds C14 arm 3. Part 1: `design_hw_profiles_2026-12-13_response.md`.

## §1 Recovery (C2)
- Steps up from the floor: Light .6 → .66 → .726 → .75 (3). Full .6 → 1 (6).
- New member `cut()`: the probe wait returns to 10 s, a pending probe is dropped, the 2 s window empties. The scale and the calm wait stay, so cuts that come faster than 10 s do not block the recovery. `app.ts` calls it when the incoming scene changes (`app.ts:653`, the branch at L656).
- Why at a cut and not after a passed probe: at a scene's limit the probe after a failed one lands below the failed scale (×.85, then ×1.1) and tends to pass. A reset on success would hold the wait at 10-20 s and bring the stutter back. The wait is knowledge about one scene, so it ends with the scene.
- Bound, timed: the ceiling returns within 3 × 10 = 30 s (Light) or 6 × 10 = 60 s (Full), counted from the later of the last GPU-late frame and the first scene change after the last failed probe. Other late frames do not delay it.
- With no scene change the scene keeps the wait it earned: 10 × 2^k s per step after k failed probes, at most 160 s. Worst case, four failed probes in one scene: 480 s (Light), 960 s (Full).
- ⚠️ Assumption, needs confirmation: a fade is shorter than 10 s (G7). A probe that fails in a longer fade doubles the wait once: 60 s, 120 s.
- Not timed: any late frame restarts the wait, as today.
- Vitest: `{ min: .6, max: .75 }`, timed; GPU-late frames to the floor; two failed probes; `cut()`; calm frames mixed with low-bill late frames. Scale .75 within 30 000 ms. With `max: 1`: 1 within 60 000 ms.

## §2 The run that proves C1 (C14 arm 3, the show arm)
- Harness: `report.mjs` plus a per-frame log (time, scale, bill, `refreshMs`, JS ms, late, GPU-late) and the `PerformanceObserver('longtask')` entries.
- Conditions: the M4 with no other browser at work; 60A on a 1920×1080 canvas (before the canvas rule: a 1920×1080 viewport at DPR 2); audio playing; autopilot cuts over the starred built-ins; the fake camera (`person.mjpeg`) on, with a scene that uses it in the rotation; 10 min. JS p95 is recorded and never voids this arm.
- A/B: the commit before the governor change against the commit with it, both at range .6-1, two runs each, alternating. Later: one run under `vjw.profile = light`, and the PC's run under Full (the user's C14 run).
- Each run reports: (1) the share of time at the floor, and the bill there (p50, p95, as shares of `refreshMs`); (2) each step-down with its bill ÷ `refreshMs`, at the frame and as the 2 s median (the skeptic's form); (3) late frames: all, GPU-late, other; long tasks; (4) the longest time from the last GPU-late frame to the ceiling.
- The claim holds when every rev 2 step-down has bill ≥ .6 × `refreshMs` at its frame, rev 2 spends less time at the floor than today's rule (or both none), and rev 2 adds no late frames beyond the spread between two runs of one build.
- C1 reopens when the stage is at the floor for more than 25 % of a rev 2 run with the bill there under .6 × `refreshMs` at p95 (the skeptic's line), or when rev 2 adds late frames. Then `gpuShare` or the bill's cover (C7) changes.
- A report (rev 3): it gates no stage. Its numbers set `gpuShare` and Light's floor.

## §3 Values and risks
| Value | Mac Light | PC Full |
|---|---|---|
| Scale range | .6-.75 | .6-1 |
| Draw size, Full HD output | 1152×648 … 1440×810 | 1152×648 … 1920×1080 |
| Draw size, M4 panel (canvas 1790×1158) | 1074×695 … 1343×869 | 1074×695 … 1790×1158 |

- Risk 3 (reworded): Light's floor on a Full HD output is 1152×648; today's lowest is 576×324. A GPU weaker than the M4 has less room down. The floor moves only after a run shows a starred scene GPU-late at .6 (the skeptic's condition: bill p50 ≥ `refreshMs`).
- Risk 5 (replaced): the line .6 is unmeasured. Where unbilled GPU work is large (C7, the camera), rev 2 can leave late frames uncut. §2 measures it.
- Risk 6: deleted. Nothing is cached.
- Risk 7 (new): on a timed machine the governor change moves the scale path of every 60A run, and H2 (b) compares with bases taken under today's rule. So the governor change lands first and alone, with its own H2 run and the §2 A/B, before the canvas rule and the profile.
