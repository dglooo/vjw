## TL;DR
Variant A is tested as two unmerged studies on one World: stage 3 atmosphere first, then stage 5 seeded places.
Each row has a falsifiable observation, fixture, threshold, negative, and evidence output; UNKNOWN remains unproven.
Use the existing Playwright scripts where possible; do not test editor, portable storage, or final S7 in S3.

## Freshness
2026-12-18. Matrix derived from `thoughts/spec_world_environment.md` §1–4, `agents/creative-director/creative_world_environment.md` §7–8,
`agents/system-designer/design_world_environment.md` §1–3, §5–7, `agents/architecture-skeptic/challenge_world_environment.md` §1–3,
and `thoughts/_archive/creative-engineering-sdlc-v1.2.md` §1/3/15. Evidence hooks: `web/scripts/world-direction.mjs`,
`web/scripts/world-direction-perf.mjs`, and `agents/research/research_donor_world_environment.md` §4.

## §1 Stage 3 atmosphere — isolated Variant A, first

| ID | Fixture / action | Pass / falsification; negative | Evidence / command |
|---|---|---|---|
| T3-R1/C1 | Wolf.glb, slot rig, floor/block, fixed pose/exposure; off vs air-only; density/tint sweep | Pass: far structure attenuates before near; eye/nose remain distinct; shaft occupies space and stops at bar/upright. Fail if screen-fixed, eye washed, or air crosses opaque. | `WORLD_URL=... WORLD_OUT=... node scripts/world-direction.mjs looks`; save matched PNGs + hit/depth samples. |
| T3-R2/C2-C3 | Same pose; shadows-only; reverse key; planted/lifted paw, block receiver, hide/replace Wolf | Pass: cast reverses with key, leg separation survives floor→block, hidden caster clears. Fail on fixed shadow, floating feet, merged legs, stale cast. | Study harness with tagged light-depth samples and receiver masks; record both eyes, key directions, caster states. |
| T3-R3/C4 | Air+shadow, Wet then Reduced; camera travel and silence; lower contrasting layer/plain World | Pass: light continuous, Wet follows lifted paw, Reduced keeps contact/seam, lower layer remains visible. Fail on pulse/new camera owner, stale reflection, or transparent plain World loss. | `node scripts/world-direction.mjs replay`-style fixed 60 Hz run; frame IDs, alpha/RGB checker captures, flash count (must remain ≤3/s). |
| T3-S1/C2 | Light map 1024², main/Wet 12/6 steps; repeat with 512², 6/3 only as cheaper trial | Record light-map attachment format/completeness, projected gaps, softness and direct-light isolation. Fail if caster parity, attachment, or receiver proof fails; cheaper path fails if it fakes cast/thin edges. | Proposed isolated perf mode based on `world-direction-perf.mjs`; report first use, tagged draws, GPU p50/p95, late intervals, GL errors. |
| T3-S2/C5-C6 | Known points in both eyes through travel, grazing/no-floor and Wet floor crossing; injected allocation/shader/throw/loss | Pass: reprojection within 1 px, valid depth/alpha, no retained growth and no GL after abort. Fail on clip, reflected hit, stale pixels, retry loop, or private-stack corruption. | Proposed probe output: frame/eye/point, reconstructed distance, resources before/after, failure type. Existing `world-direction.mjs recovery` is only harness precedent. |
| T3-R7 | 1280×720, scale 1, Chrome/M4, unchanged/off, air, shadow, both, cheaper path; 90 warm + 3600 measured | Pass: 60-fps target and zero unexplained late intervals; report billed GPU p50/p95 separately from 5 ms overrun. 5 ms is not silently waived (existing baseline already exceeds it). | `WORLD_BASELINE=... WORLD_OUT=... node scripts/world-direction-perf.mjs compare`; include renderer, first compile/upload, draws, resources. |

## §2 Stage 5 seeded places — only after stage 3 review, same World

| ID | Fixture / action | Pass / falsification; negative | Evidence / command |
|---|---|---|---|
| T5-R4/C5-C6 | Atmosphere-approved take; place off, city, mountain, planet; seed 0 twice, then 4294967295; wide/crossing/close | Pass: each place is recognizable without labels/colour, lane and wolf stay clear; same seed gives identical landmark coordinates/digest, alternate changes silhouette. Fail on unbounded work, seed drift, or actor obstruction. | Proposed `world-places-study.mjs` using same fixed 60 Hz take; JSON layout digest + 360px sheets. No editor/storage claims. |
| T5-R5/C5 | Same translation-only move; near/middle/far at ~1/3/8 lane widths; both eyes, perimeter, horizon, Wet | Pass: nearest displacement > middle > far after rotation removal; no seams, clipping, horizon wobble, or eye intrusion. Fail if sky masks ordering or travel reveals perimeter. | Study JSON: lane widths, depths, projected displacement, triangle/batch counts, clip margins; paired wide/close captures. |
| T5-S3/C6 | Repeat layout after in-memory remove/rebuild; fixed extent and worst seed | Pass: ≤8 material batches and ≤16k triangles/view; bounded rebuild and no seed-dependent retries. Fail on exceeded cap or changed repeated digest. | Same proposed places harness; resource snapshot and build timing per seed. |
| T5-R7 | Places off/on with approved air/shadow fixed; unchanged, each place, combined, cheaper path; 90+3600 frames | Pass: report 60-fps/late and tagged place/air/light cost; keep billed p50/p95 distinct from 5 ms overrun. Fail on unexplained regression or unbounded draw/resource growth. | Extend `world-direction-perf.mjs` with explicit place tags; no subtraction-based attribution. |

## §3 Later integration-only checks (not S3 evidence)

| ID | Check | Required evidence |
|---|---|---|
| T-I1/R6 | G/L optional settings, validation, history, undo/redo, switch/resize/replacement/context loss, legacy docs and remote restrictions | `node scripts/world-direction.mjs editor recovery` plus dedicated portable/reimport run; S3 cannot pass this. |
| T-I2/R4/R6 | Actual export/import and reload reproduce place layout; failed edit leaves current scene usable; resources release exactly once | Browser integration harness with saved document, resource snapshots, failure injection; UNKNOWN until run. |
| T-I3/R7 | Final combined cost and creative sheets at S7, including phone-size recognition and uncropped 360px sheets | Lead runner evidence + user creative review; isolated study captures do not substitute. |
