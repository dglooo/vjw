## TL;DR
The isolated eye-control spike renders a clearly visible, continuously colored SLIT II eye image at 480×270. Hat and kick frames show small but real pupil/iris pose changes; the effect is readable, not a scene cut. Phaser changes are subtler and mostly appear as engraving/ripple texture movement. The mixed FX release reaches the stated conservative bound at the measured endpoint. C1 is not reproduced as visual output in this run; C4 remains unmeasured.

## Freshness
2026-12-20 · AP-PQA · evidence at commit `00a4b71616a350263e6ab40a4c92a9d9e863c0e6`.
Inputs: `thoughts/spec_scene_automation.md` §§1–2, `thoughts/spec_veejay_wizard.md` TL;DR, `agents/system-designer/design_scene_automation.md` §§5–6, `agents/architecture-skeptic/challenge_scene_automation.md` §§1–3, `agents/test-architect/tests_scene_automation.md` §2 AP-T9. Evidence: `scratchpad/studio/ap-spike-2/report.json`, `native.png`, `hats.png`, `kick.png`, `engraving.png`, `release.png`, `run.exit`, `sha`.

## §1 Evidence review

The harness exited 0 with no reported errors at both 30 Hz and 60 Hz. The viewport was 480×270. `native.png`, `hats.png`, and `kick.png` retain the same saturated green eye artwork and composition. The hats and kick stills show shifted pupil/iris poses relative to native: movement is visible at the eye centers and iris highlights, while the face remains continuous. There is no visible cut to another scene.

Color is stable and attributable: the three eye stills remain green/cyan with no obvious tint or exposure jump. This supports the design constraint that eyeOrbit and phaserDepth do not own tint. The release still is a grayscale scanline field, so it is useful for the stage-release readout but is not evidence of colored eye-scene appearance.

The Phaser evidence is weaker but present. `engraving.png` shows dense horizontal engraving/ripple structure; report values show `peakWarp` ≈0.034 and `warpArea` ≈0.109 at both rates. The stepped/combined traces have larger changed area than native (30 Hz: 0.183/0.191 vs 0.128; 60 Hz: 0.145/0.153 vs 0.060), with combined mean frame deltas up to ≈0.0076. Treat this as visible texture motion, not a strong luminance flash.

## §2 Findings

### C1 — LOW / not reproduced in visual evidence

The report drains a kick at 9.95 before the epoch 10.0, followed by hats at 10.01 and kick at 10.1. Its recorded flags show the pre-epoch kick does not contribute (`hats:false`, `kick:false`). This run therefore gives no observed stale-hit visual failure. Keep the architecture-skeptic regression: this is a trace from one modeled sequence, not proof across transport timing.

### C2 — MEDIUM / release is at the limit

At `dt=0.05`, both weights are 0.45 and axis movement is 0.05. `maxAlphaChange` is 0.050999999999999934 and corner change is 0.0509804. This is effectively the 1.02× bound, with no changed-area spike reported (`area:0`) and mean luminance 0.601. The result is acceptable as a bounded endpoint, but leave no rounding slack: preserve the conservative bound and inspect a frame-by-frame saturated release in integrated evidence.

### C3 — MEDIUM / motion visible, luminance attribution still limited

Dense 33 ms Phaser alternation changes engraving area and texture statistics, but the reported mean deltas are small (≤0.0078) and no flash admissions exceed 3. The stills do not establish a strong luminance change in the bright ridge. Keep Phaser optional and require the integrated luminance trace before treating it as a visually dominant control.

### C4 — LOW / unmeasured

The still set does not show entrance fade, same-source restart, or final-hold phase continuity. No claim is made about deterministic pose across those transitions. Add a paired first-incoming-frame comparison later.

## §3 Verdict

**PASS with findings for the bounded visual spike.** Visible movement, stable green color, and bounded texture response are demonstrated on existing artwork. No claim is made about full integration, real footage, hardware, transport coverage, or final luminance acceptance. Recommended next action: retain the A mapping, keep C2/C3 in integrated evidence, and add explicit C4 transition captures.

STATE entry: AP-PQA reviewed `ap-spike-2`: eye movement/color visible; C2 at 1.02× bound, C3 subtle texture response; C1 not reproduced and C4 unmeasured.
