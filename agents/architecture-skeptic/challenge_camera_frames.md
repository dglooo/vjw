## TL;DR
A keeps one stage pass and a single owner. B does not remove the three safety questions.
Define how edits enter the gate, how a privacy veto affects that gate and which frames may be paired.
S3 can demonstrate compositions with a fixed clip, live guides and gated commits.

## Freshness
2026-12-20 · 7f33a36 · static review only. Inputs in thoughts/ — spec_camera_frames.md §§1–3, spec_camera.md §§1–2, spec_veejay_wizard.md TL;DR.
Inputs in agents/ — system-designer/design_camera_frames.md §§1–8 (D), research/research_donor_camera_frames.md §§1–4 (R), creative-director/creative_camera_frames.md §§2,6–8. Source paths below relative to web/src/.

## §1 Findings
| ID | Severity | Claim | Evidence | Failure scenario | Falsification | Recommended change |
|---|---|---|---|---|---|---|
| C1 | HIGH | Small input deltas do not bound light changes | D §§4–5, camera/overlay.ts:165–176 | At softness .01 and mask .5, edge ±.09 shifts the threshold ±.018. Alternating at 8 Hz changes only .09 of range but flips alpha between 0 and 1. A fine striped picture can do likewise on pan. | Alternate those endpoints on a mid-confidence field over contrasting colors. Count output reversals and starts. Check pan on stripes. | Default to moving DOM guides and committing risky changes through the shared gate on release. Require measured bounds before enabling continuous high-contrast edits. |
| C2 | HIGH | Immediate zero can truncate a ramp and leave the next opening unprotected | D §5, lightGate.ts:5–10,23–31, camera/overlay.ts:81–95 | Raw starts rising at 0, Scene requested at .10 forces zero mid-rise. A stale mask at .49 allows a new run at .50 under the old start. | Exercise both traces with points or reactions queued. Inspect k, actual plate pixels, gate.last and next start. | Explicitly separate emergency suppression from ordinary switching. Hide unsafe output on that draw. Account for the veto once in shared gate timing before competing steps. Document any exception to whole ramps. Prevent stale applied raw from returning. |
| C3 | HIGH | Two valid ages alone do not establish mask alignment | D §5, camera/camera.ts:360–370,496–504,559–577 | If RGB advances while inference stalls, a 233 ms old mask and new RGB both pass. A moved arm leaves room pixels under the old arm. A worker reply alone also precedes GL publication. | Delay replies 7 clip frames and track the displayed pair at a reach. Repeat after reset with a delayed prior reply. Check an all-zero successful mask independently. | Bind generation and monotonic capture stamp to each send. Publish validity after the final mask pass. Specify allowed pair skew against observed routing, suppress out-of-bound pairs and reject superseded replies before EMA. |
| C4 | MEDIUM | Transformed guides can lag one layout | D §6, gl/engine.ts:22–34, R §2 | Measuring before fitStage's observer runs leaves stale bounds. A frozen REC aspect adds inner bars. | Resize during REC then drag each image corner. Expect ≤1 CSS px error and no hits in bars. | Synchronize guide measurement with transform writes. Release old fit before E/L/G takeover. |
| C5 | MEDIUM | Same-key changes can bypass snapshot isolation | D §§4–5, camera/overlay.ts:88–94,188–224 | A Custom color commit followed by a crop drag while the gate waits could copy the pending color to the drawn record. Existing switch compares names only. | Hold gate closed and combine edits. Inspect all applied fields until zero. Repeat from legacy window to cutout. | Freeze the full applied revision through pending edits. Resolve Custom outside legacy LOOKS and preserve old preset rows. |

## §2 Checked and holding
- A single overlay lease fits hold() at camera/overlay.ts:98–108. Acquire on demand before checking validity. Keep it while either snapshot needs it.
- The single final mix at camera/overlay.ts:176 supports a complete gated snapshot. DOM controls are outside the recorded canvas (R §3).
- Input guards already cover numeric inputs (app.ts:275–282). Button handling and E/L/G ownership still need integration.

## §3 Verdict
BLOCKED for A as specified pending designer response and recheck on C1–C3. No blocker unique to A warrants B.
S3 boundary for lead arbitration after clarification — use one local clip in a clean profile, no acquisition or persistence. Move DOM guides immediately. Commit settings through the existing switch at zero. Separate raw and masked examples via overlay off at zero. Suppress absent masks, show clean output and matched reach detail. Reserve source replacement, worker stress, recording and interactive motion safety evidence for S6.

## §4 Recheck
2026-12-20 · D §§4–7 rev 2 and Skeptic response, R §5. Static design review. **PASS** for A at S2. All five findings closed at contract level. Implementation and runner evidence remain pending.
- C1 closed. D §5 removes live uniform changes during drag. Even sub-threshold edits now wait for a gated revision swap at zero, consistent with camera/overlay.ts:81–93. Run contrasting 8 Hz samples in S6.
- C2 closed. D §5 latches unsafe transitions, charges one emergency veto before competitors and requires a new gated rise. At .49 the earliest next start becomes .99. S5 must order publication and veto ahead of points where failure can arise during tick. Today camera/camera.ts:477–486 steps points before GL and lightGate.ts:37–40 runs keys later. A check solely inside camOverlayFrame would be late.
- C3 closed. D §5 requires exact RGB and mask input identity, generation and epoch checks before EMA, expiry and atomic publication after refinement. camera/camera.ts:360–370,406–410,496–504,571–578 confirms IDs exist and the clone must be retained before transfer where RGB advances independently. S6 checks delayed replies, invalidation, companion cleanup and cadence.
- C4 closed. D §6 anchors measurement after gl/engine.ts:28 writes the transform. S6 checks the contained image rect after REC resize.
- C5 closed. D §§4–5 freezes the complete revision and resolves Custom separately. This addresses both the name comparison and late LOOKS lookup in camera/overlay.ts:88–94,211. S6 checks combined edits with the gate busy.
- S3 only — one explicitly loaded file, clean profile, restoration disabled, no device access. Confirm expiry and exact pairing even for held stills. Separate modes at dark and report motion cadence separately. S5/S6 retain full lifecycle and competing-gate obligations.
