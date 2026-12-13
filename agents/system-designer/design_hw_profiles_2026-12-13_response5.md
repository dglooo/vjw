# Skeptic response, part 5: gaps, recommendation (rev 2), STATE entry

Replaces in rev 1: "Recommendation", "Decision needed" and "Research gaps". Part 1: `design_hw_profiles_2026-12-13_response.md`.

## Research gaps (rev 2)
- Closed: G1 (both PC strings are in the corpus: `_response4.md` §2 rows 1-2). G4 (H2 runs 60A at 1728×1117, DPR 2: skeptic C5).
- Open: G2, G3 (no PC run; no idle M4 run on a 1920×1080 canvas). G5 (a scene's total buffer memory; the M4's headroom: C10).
- G6 new: does Chrome on the PC (ANGLE D3D11) deliver timer results, and what does a GPU-bound scene bill there? With no bill the PC runs today's rule, misfire included.
- G7 new: the length of a fade (`_response3.md` §1 assumes under 10 s).
- G8 new: no verbatim `RTX A` renderer string was found (table row 11 is composed).

## Variants (rev 2)
- A, scale range only: revised by parts 2-4. Recommended.
- B, A plus run-time thinning: rev 1 text unchanged. It waits for its trigger (C6).
- C, per-profile document fields: rev 1 text unchanged.

## Recommendation (rev 2)
Variant A stands, with three changes. First, the governor steps down only on GPU evidence: a late frame counts when the frame's bill is at least .6 of the refresh period, and without a bill the governor works as today. That closes the path that took the scale to the floor at a 6 ms bill, so a profile's range is reached by GPU load only. Second, Light is .6-.75 and Full is .6-1: the profile caps the ceiling, and no floor goes below today's before a measured run asks for it. Third, detection runs at every start from four substrings, and the stored key is a hand pick only. A still does not thin points. That is a recorded deviation from R13's "fewer points" on Mac Light, and Variant B's stride waits for its trigger. Effort stays S: about 4 plan steps, the governor change first and alone, plus the runs.

## Decision needed
1. The skeptic rechecks C1: the rule (`_response2.md`) and the run (`_response3.md` §2). Then the planner.
2. The lead's calls inside rev 2: `gpuShare` = .6 as the start value; `cut()` at the incoming-scene change; the governor change as its own first step.
3. The lead tells the user: A does not thin points on Mac Light (C6).
4. The user's part, unchanged: the PC run of C14, now with the show arm under Full (G2, G6).
5. No user gate: nothing changes in a look except resolution.

## STATE entry
HW PROFILES skeptic response → `agents/system-designer/design_hw_profiles_2026-12-13_response.md` (+ `_response2.md` … `_response5.md`), rev 2: C1-C11 all accepted. Governor: a late frame counts only when GPU-late (frame bill ≥ .6 × refreshMs, bill summed over the scenes drawn; no bill = today's rule); `cut()` resets the probe wait at a scene change, floor → ceiling ≤ 30 s Light / 60 s Full. Light .6-.75, Full .6-1.
Detection at every start, key = hand pick only, 4 substrings → Full, 23-string table, badge click only. H2 / PIN pin `full`. Governor change = its own first step + A/B show arm (time at the floor). C6: no point thinning on Light → tell the user; B behind its trigger.
Next: skeptic recheck of C1 → planner. New gaps: G6 (PC timer and its bill on D3D11), G7 (fade length), G8 (`RTX A` string).
