## TL;DR
Build the approved Night Shift image first. Use real World code in an isolated browser demo.
Secure storage and reload before enabling authoring. G and L share one World panel.
Run the final proof in the actual editor. The lead owns all runs and the user judges A–D.

## Freshness
2026-12-17, feature/world3d d13c6b8. Scope from thoughts/spec_world3d.md §1–2 and thoughts/spec_veejay_wizard.md §5–6. Sources are agents/research/research_world3d_integration.md §1–5 (file seams), research_donor_world3d.md §1–3, agents/creative-director/creative_world3d.md §2–8 and agents/test-architect/matrix_world3d.md §2–3.

## Chosen variant
2026-12-17 lead pick B per STATE. Follow agents/system-designer/design_world3d.md §Variant B, §Shared contract and overriding §Skeptic response C1–C4. SHA-256 keys in documents, Blob values in vjw. Lead confirmed 128 MiB portable file limit. 80 MiB is the ten-scene B test load only. Use spike/world3d 86fe759 and preflight 63b3a56 as sources for selective adaptation only. Never merge either. Retain Three.js MIT and Quaternius Wolf.glb CC0. No new dependencies, donor copies, audio commits or DSP.

## Checkpoints
Run `npm run dev` in web. Use a fresh Chrome profile on localhost.
- CP1 freezes WorldSpec, validated asset, runtime and cue contracts. Run `node scripts/world.mjs demo` against Vite. Watch the actual runtime render two Wolf rigs crossing on one stage, synced to controlled bar and bass input. Replay manually in silence.
- CP2 freezes guarded document access, transactional asset lifetime, portable bundle and quarantine contracts. Use L to reopen a legacy scene, export and import it. Run `node scripts/world.mjs storage` to see a World round-trip and forced missing-asset recovery in a disposable profile.
- CP3 freezes live edits, G/L panel and full runner. Open G → World → Night Shift. Play a track, save a wide A and tight B, trigger travel, hide the runner in L, undo, save and reload. Replace with a local textured GLB. Repeat after portable import in a clean profile. G still opens the shader tools.

## Steps
One fresh frontend-coder worktree per unchecked step in listed order. Each depends on its predecessor. Paths relative to web/src unless prefixed web/. New filenames are proposals. Ask graphify first. Keep edits ≤5 KiB per write. Add named Vitest cases alongside logic. For each step the lead runs `npm run lint && npm run typecheck && npm test` from web plus its Chrome check before advancing. Record SHA, command, exit and path in scratchpad/world3d/s5/. Reuse the same runner between steps. Early checks can use Vite module fixtures until the UI lands.

### [x] S1.1 World data and travel
Invoke the `ponytail` skill (full) before writing code.
world/spec.ts, world/travel.ts, world/world.test.ts. Include persisted Night Shift role metadata for S1.5. Validate v1 stable unique IDs, digest references, ≤2 instances, finite transforms, positive scale, visibility, clip, two bounded shots and lights. Adapt spike travel to fit aspect and near/far, shortest yaw and eased monotone interpolation. Start A, alternate manually or once per confident new 8-bar boundary. Latch 4 bars, 6 s manual unlocked. Finish on lost lock. Ignore busy, duplicate and missed cues. T1/T2 reject invalid data before mutation and replay deterministic streams incl. wrapping and silence. Chrome check compares start/end lens and mid-travel continuity.

### [x] S1.2 Embedded asset boundary
Invoke the `ponytail` skill (full) before writing code.
three/worldAsset.ts, three/worldAsset.test.ts. Extend spike worldAsset checks before parse to all GLB v2 lengths, graphs, views, accessor/index ranges, expanded/animation budgets, PNG/JPEG dimensions and aggregate costs across instances. Use integration research §5 spike limits as starting ceilings. Reject sparse/unsupported data, extensions, URIs and external decoders. Permit only loader-created image blobs. Preserve mapped PBR, skin and transform clips. Ignore imported cameras/lights and forbid material animation. T4 corrupt and boundary fixtures, file/reason/remedy errors. Chrome check mapped clip loads, bad sidecar emits zero requests.

### [x] S1.3 One guarded stage
Invoke the `ponytail` skill (full) before writing code.
three/host.ts, three/world.ts, world/hall.ts. Port spike host and hall selectively. Per runtime use one camera and scaled depth target, one clear, one shared draw. Parent grounding outside rigs, contact patches, fixed cool rim, static fill/key controls. Restore full KEYS in nested finally even on reset failure. Guard upload/compile/draw synchronously and reject uncovered sampler units. T3/T6 use spike scripts/world.mjs L100–128 probes adapted in scratch for now. Chrome check mapped skinned draw and injected post-bind throw, nonempty snapshots, zero diffs and identical next flat output vs clean control.

### [x] S1.4 Instance lifetime
Invoke the `ponytail` skill (full) before writing code.
scenes/world.ts, three/world.ts, scenes/world.test.ts. Adapt spike night without global state. Independent parses/mixers. One pending candidate per runtime, generation and ID checks, old kept through validated fit and successful staged draw, swap at frame boundary. First add frames, replacements keep camera. Composite like scenes/model.ts. Dispose owned actions, skeletons, geometry, materials, textures, bitmaps, URLs, unused scenes and targets once by identity on rollback, stale completion, removal and exit. Preserve host. T1/T3/T4/T6 simulate reorder, failed draw and late decode. Chrome check replacing one leaves the other running.

### [x] S1.5 Night Shift demo
Invoke the `ponytail` skill (full) before writing code.
world/night.ts, web/scripts/world.mjs, world/world.test.ts. Seed editable Wolf pair from bundled bytes using S1.2. Reuse spike staging, runner motion and held side view only for Night Shift. Keep authored base transforms editable and clear role-specific motion on replacement. Preserve plain two-shot travel for custom worlds. Feed existing signals per creative §3–5. Never drive light from audio. Demo mode uses real runtime and post limiter via Vite, no shipped alternate app. Retain S1.3 probes. T1–T3 verify reversal, cue progress, static light and gated output ≤3 flashes/s. Chrome CP1 captures A–D and silent replay for comparison with spike T9–T11.

### [x] S2.1 Refuse AI access first
Invoke the `ponytail` skill (full) before writing code.
editor/Shader.tsx, shaderfile.ts, world/remote.test.ts. Adapt preflight C4 before constructing replies, serializing or mutating. Check addressed, current, incoming and version-restored World documents. Fixed refusal for get/open and all document writes including put/save/version/restore. T12 assert no mutation or dirty change, metadata-only list and ordinary shader control. Chrome check both transport handlers with tiny and capped sentinels, zero payload bytes.

### [x] S2.2 Asset transactions
Invoke the `ponytail` skill (full) before writing code.
library.ts, worldAssets.ts, library.world.test.ts. Adapt preflight storage to v1-preserving vjw upgrade, blocked message, close/reopen on version change. Keep scenes.getAll asset-free. Validate restored bytes and digest. Commit scenes and new blobs together, publish only after completion. Delete/prune only unreachable assets across saved revisions and live draft/history leases. Protect concurrent tabs, defer deletion on uncertain ownership. T5 test shared digest, undo-only lease, deletion, quota abort and unchanged revision. Chrome check upgrade and racing tabs against real IndexedDB.

### [x] S2.3 Document and portable boundary
Invoke the `ponytail` skill (full) before writing code.
doc.ts, library.ts, world/portable.ts. Parse exactly one optional World layer with S1.1. Validate before writes. Preserve legacy JSON. Adapt preflight off-thread portable codec, deduplicate embedded blobs, enforce 128 MiB before text read and on export with split remedy. Validate all scenes, decoded totals, hashes and bytes before one transaction. Refuse unresolved normal saves/exports. T1/T4/T5 cover missing keys, tampering, oversized file, last-row failure and clean round-trip in S2.4. Chrome check worker result and old file import.

### [x] S2.4 File actions and storage proof
Invoke the `ponytail` skill (full) before writing code.
editor/Editor.tsx, ui/Panel.tsx, library.world.test.ts. Wire explicit local scene/library bundle actions, useful failures and unchanged legacy actions. Add S2.3 Vitest coverage T1/T4/T5. Chrome check picker rejects oversized input before reading and retains the library.

### [x] S2.5 Loss record
Invoke the `ponytail` skill (full) before writing code.
restore.ts, app.ts, world/restore.test.ts. C1 synchronous abort, marker first then separate sessionStorage draft projected before serialization, counter independent, always reload. Cap marker at 4 KiB for two stage IDs, one flight and token. Fall back local → session → URL safe flag, oversized IDs use safe flag. Catch reads and cleanup. Preserve legacy draft, consume only matching snapshot and report absent draft. T6 test write/read failures, wrong token, no asset bytes, retained transforms, other edits and legacy. Chrome check blocked stores select safe boot.

### [x] S2.6 Quarantine and GPU ownership
Invoke the `ponytail` skill (full) before writing code.
app.ts, gl/live.ts, restore.ts. Serialize synchronous GPU entries under one owner including delayed upload/compile/first draw, tiles and previews. Retain suspect on loss and invalidate pending generations. Exclude stage/flight from startup, playlist, preview and warm-up independently of Rework marks. Safe boot disables auto-pick and warm-up. Pause AI until acknowledgement. Keep draft parked for S3.3. T6 Chrome check forced offstage loss alongside two stage IDs. Confirm no automatic suspect before recovery.

### [x] S2.7 Real storage checks
Invoke the `ponytail` skill (full) before writing code.
web/scripts/world.mjs, web/scripts/world3d-storage.mjs. Adapt preflight driver only, exercise actual library and worker through Vite. T5/T6/T8 CP2 Chrome storage mode tests v1, missing Blob, quota, lease release, concurrent tabs and C4. Measure control/1/10 capped scenes on cold reopen, edit, save and portable export/import during playback with memory and longest stall. Retain runner for S6.

### [x] S3.1 Install and edit World
Invoke the `ponytail` skill (full) before writing code.
gl/live.ts, edit.ts, fx/catalog.ts. Give World creation its layer spec and scene owner. Use S2.6 attribution, S2.2 leases for live, undo and redo references. Handle outgoing, tile, cache disposal and switch history reset. Mirror scalar edits in place via coalesced inverses. Keep dirty if revision advanced during Save or Save As. T1/T5/T6/T13 Chrome check transition, no reparse on lens edits, edit during save, undo after replace and missing-asset partial playback. Supply pending draft assets to library.bundle and normal saves, including undo-only assets as needed.

### [x] S3.2 Shared controls
Invoke the `ponytail` skill (full) before writing code.
editor/World.tsx, editor/Shader.tsx, editor/Stack.tsx. G adds or edits a World including Night Shift. L mounts the same controls. Preserve shader actions. Select, duplicate, hide, remove, transform, choose clip, frame, orbit, adjust lens, store A/B, trigger manual or musical travel, edit key/fill colours and intensities and key direction. T1–T3 Chrome check G → L same edits and undo, active clip uninterrupted.

### [x] S3.3 Local import and recovery
Invoke the `ponytail` skill (full) before writing code.
editor/World.tsx, ui/Overlay.tsx, gl/live.ts. Scoped picker and drop use one S1.2 path for add/replace/relink. Stop handled drops before audio, clip or shader handlers. Explicit recovery opens parked edits, resolves validated saved bytes and prompts for absent ones. Show precise failure/remedy. T4–T6 Chrome check bad replacement, missing digest, recovery and CP3 demo.

### [x] S3.4 Editor proof
Invoke the `ponytail` skill (full) before writing code.
web/scripts/world.mjs, web/scripts/world3d-storage.mjs, world/world.test.ts. Replace demo-only inputs for acceptance with real G/L controls. Add Vitest for S3.1 revision and history behavior. Expose editor and loss modes. T1–T13 Chrome check all rows below. Loss mode forces context loss during replacement with a dirty capped World, two stage IDs and offstage flight. Restrict local storage to IDs, repeat with failed draft write, then fallback markers. Assert AI pause, quarantine, explicit matching edits and relink or truthful missing notice. Repeat reload/disposal.

### [x] S3.5 Night Shift finish parity
Invoke the full ponytail skill before writing code. Fix the observed G vs CP1 highlight mismatch with a failing test first. Reuse the CP1 Night Shift finish when creating the demo. Preserve any existing user post and plain World defaults. Verify undo and recreation. Repeat S3.4 unmodified editor checks T3, T9, T10 and S7 capture.

## Acceptance mapping
Lead runs all modes from web with Vite using `node scripts/world.mjs <mode>`. This tracked script replaces the matrix scratchpad/ed/world3d.mjs placeholder. Archive raw evidence in scratchpad/world3d/s6/. Keep 86fe759 and 63b3a56 results as comparisons only.

| Spec | Steps | Proof |
|---|---|---|
| R1 | S1.1, S1.3–5, S2.3, S3.1–4 | T1/T9 editor. Same lens B/C, ≥25% rear torso hidden each, coat edge changes owner (C2). |
| R2 | S1.1, S1.5, S3.2–4 | T2/T11 editor. Continuous trace and silent replay, no snap, reversal or double start (C4). D holds ears and muzzle within 5% safe margin, head ≥⅓ width (C3). |
| R3 | S1.3–5, S3.2–4 | T3/T10 editor. A at 480 px shows complete silhouettes and grounded paws (C1). A/D same exposure, amber key, cool rim and authored materials. Check limiter. |
| R4 | S1.2–4, S2.3–4, S3.3–4 | T4 editor. Local mapped animation via both paths, refusal, rollback and relink. |
| R5 | S2.1–7, S3.1–4 | T5/T6/T12/T13 storage and loss. Reload, delete, round-trip and old documents. |
| R6 | S1.3–5, S2.5–7, S3.1–4 | T6 loss and GL probes, T7 editor, T8 storage, S6 gates and AV QA, S7 user. |

T7 on M4 Chrome 1280×720 1.00× requires zero late frames over 60 s. Exercise switches, resize, stale decode and flat, Model and VS3 controls. Report hardware, renderer, tier, actual dimensions and scale, warmed intervals p50/p95, late/dropped counts and separate first draw, replacement, CPU and GPU timing. T8 compare playback distributions with control, 60 fps goal, billed p95 ≤5 ms. Report billed and GPU separately. Missing measurement stays UNKNOWN. User receives editor A–D per creative §7 plus continuous and silent travel evidence.

## Research gaps
Production metrics remain open. Use the existing billed metric and late-frame definition, record both. Escalate absent instrumentation to the lead before judging T7/T8. The spike timing alone cannot close them.

## Gate record
| Stage | Status | Reviewer | Evidence | Waiver |
|---|---|---|---|---|
| S2 skeptic | PASS | independent skeptic | agents/architecture-skeptic/skeptic_world3d.md | — |
| S3 spike + user | PASS | lead, creative QA, user | scratchpad/world3d/spike/, lead-run.log, user decision in STATE | — |
| S4 coverage | PASS | lead after independent gaps | agents/test-architect/coverage_world3d.md plus matrix §4 T12 and T13. All coverage subcases bind their respective steps. | — |
| S6 gates + AV QA | PASS | lead, tester | 9cf5bab, scratchpad/world3d/gates/35.log, scratchpad/world3d/s6/ editor2.log, storage.log, loss.log, agents/tester/avqa_world3d.md | — |
| S7 user | UNKNOWN | user | sheet and travel sent from scratchpad/world3d/s6/editor, awaiting user | — |
