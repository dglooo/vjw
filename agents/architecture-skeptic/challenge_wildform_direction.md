## TL;DR
Variant B is bounded enough for an isolated S3. Keep all camera choices local.
The approved movie exercises only early drops. Add a separate late and queued cue trace.
Check the eye above water throughout each move and compare unmodified stock captures.

## Freshness
2026-12-17 · a8462a0 · static review only. thoughts/spec_veejay_wizard.md TL;DR, thoughts/spec_wildform_direction.md §1–2.
Under agents/ — system-designer/design_wildform_direction.md §1–5 (D), creative-director/creative_wildform_direction.md §2–8 (C), creative-director/score_wildform_direction.md §1–3 (S), audio-dsp/audio_wildform_direction.md §1–4, research/research_donor_wildform_direction.md §1–3.
Code paths relative to web/src. Existing evidence in scratchpad/wildform2/final-locked/file.json and scratchpad/wfdir/baseline/metrics.json. No spike measurements yet.

## §1 Findings
| ID | Severity | Claim | Evidence | Failure scenario | Falsification | Recommended change |
|---|---|---|---|---|---|---|
| C1 | MEDIUM | The movie cannot prove phase order. | D §3, scratchpad/wildform2/run.mjs:37–41, scenes/wildform2.ts:23–35, audio/sync.ts:44,164–168 | Drops every two bars always rebase early. Reading a reused Sync object after correction or overwriting a pending edge loses late phase. | At .40 land wolf on early P and late A. Queue late at relative 7.9 before wrap, accept after wrap, then repeat with backward correction. Expect one choice using outgoing phase and acceptance energy. | Copy scalar cue time, phase and corrected bar on first latched edge. Invalidate stale grid data on loss without cancelling flight. |
| C2 | MEDIUM | A low orbit can break reflections. | D §4, gl/view.ts:13–22, scenes/wildform2.ts:100,127–145,211–218 | At fit 1 and pitch −.22 rad the eye falls below the −.515 floor. A reflected ray can miss water or divide by zero. | Log minimum eye height throughout passes, builds and toggles at both aspects. Require eye.y > −.515 with margin and finite projection. | Bound pitch against current fit, including intermediate poses. Keep view, glints and water on one eye. |
| C3 | MEDIUM | Origin aim couples landmark size and position. | C §2,7–8, D §4, scenes/wildformData.ts:14–19,55–59 | Increasing fit to enlarge wolf can crop the muzzle. A panther yaw change alone can miss the eye displacement. | At both aspects check deformed wolf ear–breast ≥1.4× matched stock, panther eye shift ≥10% W, pursuit vs mirror ≥20°, inset ≥4%, water on five poses. Include peak build. | Record misses before changing aim. Compare the same landmark and pose time across views. |
| C4 | MEDIUM | Weak grid and analysis Off overlap. | D §3, app.ts:434,765–766, audio/sync.ts:151–157 | Off has nonquiet bands and ZERO_SYNC. Using quiet alone can leave direction active. Re-entry during a flight can replay its opening. | Toggle twice inside .45 s during travel. Compare Off, audible zero grid, weak positive tempo and silence. Verify continuous pose, one widening, identical flight sequence and unchanged Space lock. | Specify stock for unavailable zero grid, Mirror for audible weak positive grid. Compare never-enabled output with all 24 stock PNGs from the unchanged fixture. |
| C5 | MEDIUM | The scheduled portrait can be interrupted. | D §4–5, scenes/wildform2.ts:21–32, app.ts:750, wildformData.ts:194 | At 174 BPM two bars give 2.76 s. After 1.22 s travel only 1.54 s remain at unit heat multiplier. Filtering scatter twice also delays the push. | Inspect the 44 s locked file around the observed drop. Require continuous takeoff from the displayed pose and one wolf arrival. Log scene dt separately from file time. | Treat 1.8 s as interruptible. Use bound scatter before windup once. |
| C6 | LOW | A short cadence sample can miss the closest shots. | D §5, scratchpad/wildform2/run.mjs:75–88, baseline metrics above | The 270 measured intervals stop before pursuit. Exit zero does not assert lateness. | Compare stock and directed over the same full cast after warmup at 720p on M4. Baseline 16.8 ms p95, zero >21 ms. Report both distributions and flag any late frames or sustained p95 increase. | Measure without captures. Keep browser cadence separate from GPU billing. |

## §2 Checked and holding
- S §2 uses only MMPA, MPAA, MPPA, MMAA, MMMA and MAAA. All are contiguous by class. B gives MMMA means .38/.86 and MAAA means .14/.62. The .62 and .38 midpoint ties resolve to M. Require 96/96 replay, adjacent integer ticks, exact label mapping A → move and malformed-score fallback per D §1–2,5. Replay establishes fidelity only.
- D §3 explicitly classifies outgoing phase before rebasing. The native owns the acceptance clock per instance (scenes/wildform2.ts:185–192). Global confirmation already respects Hold (app.ts:751–755).

## §3 Verdict
PASS with findings for S3 only. Five MEDIUM, one LOW. No BLOCKER or HIGH. Lead to judge measured evidence before integration.
