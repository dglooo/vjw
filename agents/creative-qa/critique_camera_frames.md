## TL;DR

The isolated clip demonstrates the intended editor and three visibly different compositions at 1152 × 648. The free cutout is usable for a creative decision, but the matched D details show residual background/seat spill and rough hand/sleeve edges. These are segmentation-quality follow-ups, not evidence that the fail-closed behavior is absent.

## Freshness

2026-12-20 · CF-S3-QA · source commit `bac635b`. Reviewed `thoughts/spec_camera_frames.md` §§1–3, `agents/creative-director/creative_camera_frames.md` §§3,6–8, `agents/system-designer/design_camera_frames.md` §§5–7, and `agents/test-architect/tests_camera_frames.md` §3. Evidence is limited to the listed isolated FILE captures at 1152 × 648; no device, recording, persistence, source-swap, or missing-mask state was tested.

## §1 Findings

- **CF-QA-01 · MEDIUM ·** `scratchpad/camera-frames/camera-full/A-editor.png` (clip media ≈2.43 s). The right inspector is legible and the rounded petrol portrait reads cleanly over the ring; the stage and selected controls remain visible. This supports R1/R2 and C1/C2, although it is a single applied state rather than proof of opening/closing lifecycle. No defect in the still.
- **CF-QA-02 · LOW ·** `scratchpad/camera-frames/camera-full/ABC-contact.png` (B target ≈107 s). The narrow Camera strip is clearly distinct from A and C and hands are placed into the scene. This supports C3/R3. The contact sheet is downscaled, so it cannot certify hand detail or absence of room pixels at 1:1.
- **CF-QA-03 · MEDIUM ·** `scratchpad/camera-frames/camera-full/C-scene-cutout.png` (clip media ≈2.43 s). The performer is isolated against the running scene with the real clip direction preserved (left side, facing right), as approved for this S3 adaptation. The silhouette is visually convincing at overview scale, but the subject is not the creative-director's original right-side/face-left arrangement; this is an intentional fixture-direction adaptation, not a product defect. C3 is demonstrated only for this orientation.
- **CF-QA-04 · MEDIUM ·** `scratchpad/camera-frames/camera-full/D-details.png` (rest ≈76.77 s, reach ≈71.70 s; legacy left / Custom right). At 1:1, both matched pairs show dark chair/room remnants around the left shoulder/back and a small dark triangular remnant near the upper-left silhouette. This breaks the desired clean free silhouette in `agents/creative-director/creative_camera_frames.md` §6 and is a C4 residual spill finding. It is present in both legacy and Custom members, so it should be treated as matched segmentation residual, not as proof of missing-mask or raw-picture fallback.
- **CF-QA-05 · MEDIUM ·** `scratchpad/camera-frames/camera-full/D-details.png` (reach-fingers ≈71.70 s; rest-fingers ≈76.77 s). Finger and sleeve boundaries are visibly stair-stepped/noisy against the bright ring, especially at the extended hand. This weakens C4's retained-finger-detail target and should be judged again at motion speed; the still does not establish temporal jitter.
- **CF-QA-06 · LOW ·** `scratchpad/camera-frames/camera-full/D-contact.png` (rest ≈76.77 s, reach ≈71.70 s). Legacy and Custom are compositionally matched at overview scale, making the comparison useful, but the montage does not expose the edge defects that appear in D-details. Keep the detail crop with any user gate; do not use the contact sheet alone to certify C4.

## §2 Stress moments

The second capture should repeat D at the rest (≈76.77 s) and reach (≈71.70 s) moments with the same subject scale, plus one intermediate hand travel. Inspect the left shoulder/chair remnant, hair/nose contour, fingertips and sleeve at 1:1. A separate S5–S6 pass must cover mask unavailable/expiry and recording; those states are outside this S3 evidence, per `agents/test-architect/tests_camera_frames.md` §3.

## §3 Verdict

**READY FOR USER** — S3 visual decision only. Counts: HIGH 0, MEDIUM 4, LOW 2. No HIGH item. The editor, color portrait, camera band, and scene cutout are sufficiently distinct to ask for creative approval. The user should explicitly judge whether the matched D spill and hand-edge roughness are acceptable before build; this review does not certify lifecycle, privacy fallback, recording, or absent-mask behavior.

STATE entry: CF-S3-QA reviewed A–D at 1152 × 648; editor and distinct compositions are ready for user review.
Residual matched chair/room spill and jagged hand edges remain MEDIUM creative findings; no HIGH findings.
