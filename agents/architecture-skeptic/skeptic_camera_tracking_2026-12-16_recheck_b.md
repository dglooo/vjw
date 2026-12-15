# Skeptic recheck: camera point tracking, rev 2 · part b

## §4 Recheck (2 of 2)

| ID | status | evidence (file:line) | note |
|---|---|---|---|
| C7 MED | closed (lead call) | R-B4 and D6 withdrawn (`_response_b`). This matches overlay `_response_f` §R3: a camera scene's still goes to the relay on purpose | |
| C8 LOW | closed | rule S-R3: the slowest of the 0 / 1 / 2-hand rows | |
| C9 LOW | closed (documented) | the points follow the switch (`bind.ts:95-99`, `live.ts:852`); T-PT9 | |
| C10 LOW | closed | `needsPoints` beside `library.ts:210`; T-PT10; the old toy gap goes to hardening (D13) | |
| C11 LOW | closed | `PointsMsg.world`; T-PT11; spike M8 | |
| C12 LOW | closed | spike M6 order: jitter, β, then the L1 look | |
| N1 MED | **new, open** | `_response_f` "The bound": "A product, a min or a max of two `a` values … ≤ 6 runs = ≤ 3 pairs. That is the app's cap". `_response_g` T-PT1 assert 3: "≤ 6 for L × R". The app's measured rule (a) allows ≤ 3 steps per closed 1 s window (overlay plan `_b`:16-17; runner PASS `ruleA: max <= 3`, `overlay-runner.mjs:341`). P8 (design `_d`) draws the fingertip lines with "colour × both a" | see below |

### N1 in full
- **Claim:** §R3 exempts light that is a product, min or max of two `a` values at ≤ 6 runs/s. The app's rule (a) is ≤ 3, and no check holds these functions to it.
- **Failure scenario:** at a gate opening one hand ramps up while the other ramps down. This is allowed: "the slots whose want differs from their on at that tick start together". aL·aR then goes 0 → .25 → 0 inside the ramp; min(aL, aR) peaks at .5, max dips to .5. That is 2 runs per ramp and 6 per second at 3 gate openings. A glow × min(aL, aR) whose full light is ≥ .2 of the frame-mean luma swings ≥ .1 per run. Result: 6 steps/s, rule (a) FAILs, and WCAG sits at its limit.
- **Falsification:** T-PT1 with L × R, min and max under antiphase patterns (one slot seen while the other is lost), asserting ≤ 3 runs per closed second.
- **Recommended change, either:**
  1. At a gate opening, start ramps of one direction only; the others wait ≥ `GAP`. Then any light monotone in each `a` (weights ≥ 0, product, min, max) is monotone inside a ramp: ≤ 3 runs.
  2. Limit the exemption to light that is linear in `a`, and send product / min / max light through a ⚡ input.

## Notes (no finding)
- Points OFF (§R5): `need()` = 0 makes the lane unwanted, so no worker spawns, no `.task` file is fetched and no landmark context exists. T-PT-SW, T-PT-LIB and row `points-off` + control can fail. Holds. The `Lane` move still ships to every camera user, so C2's guard order matters with the switch off.
- G14: Chromium's preferences set 16 live WebGL contexts on the main thread and 4 on a worker (Sources). Per worker thread or shared across workers is not verified here. If shared, a points RECYCLE (+2) on top of mask 1 + points 2 passes 4, and the oldest context, the mask worker's, is lost. Its `fallback()` then runs the selfie on the CPU for the rest of the session. M9 must read `camMask.ready` for "fallback".
- The face texture is now 1024 × 4, so the `MAX_TEXTURE_SIZE` check of the first pass is no longer needed.

## §3 Verdict (recheck)
**PASS with findings.** C1–C12: 12 closed. N1 MEDIUM: new and open; the lead arbitrates. No open BLOCKER or HIGH. The D2 spike stays required before the plan. If S-R1 or S-R4 fails, the design comes back by its own rule.

## Sources
- Chromium `webgraphicscontext3d_provider_impl.cc` (older revision: `max_active_webgl_contexts` 16, `max_active_webgl_contexts_on_worker` 4): https://chromium.googlesource.com/chromium/src/+/ef290da170d481d1ef1c9ca4e11d156cfaf09afe/content/renderer/webgraphicscontext3d_provider_impl.cc
- graphics-dev thread on the context limit: https://groups.google.com/a/chromium.org/g/graphics-dev/c/fmNedEEAYpA
