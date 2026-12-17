## TL;DR
Add one optional World layer to G. One Three.js scene owns its objects, lights, camera and depth.
Keep existing documents unchanged. Compare bounded embedded GLBs with a separate asset store.
Recommend A for v1 if the library can round-trip bounded documents without blocking playback.

## Freshness
2026-12-17, 127645f. Inputs are thoughts/spec_veejay_wizard.md §5, thoughts/spec_world3d.md §1–2, agents/research/research_donor_world3d.md §1–3 and agents/creative-director/creative_world3d.md §1–8. Proposed paths below are relative to web/src.

## Constraints
R1–R6 apply to both variants. Chrome, localhost, WebGL2. Preserve Model, VS3, flat layers and the final flash limiter. No sidecars, remote resources, new DSP or conversion of existing layers to meshes. No new library. Reuse Three.js 0.187.0 MIT and Wolf.glb by Quaternius CC0. Treat the private VS3 parser as reference only. Its material rewriting conflicts with R3.

## Variant A
A self-contained world. Add an optional versioned WorldSpec on a dedicated world layer, at most one per scene document. Its assets map SHA-256 keys to base64 GLB strings. Serialize once per unique asset per document. Proposed initial total cap 8 MiB decoded. Precheck encoded length before decoding. Confirm bounds against actual import and save limits before freezing. Replacements prune unreferenced payloads from the new revision. Existing saved revisions own their copies.
```mermaid
flowchart LR
  G[editor/World.tsx] --> D[doc.ts WorldSpec]
  D <--> L[library.ts JSON and IndexedDB]
  D --> W[scenes/world.ts]
  M[Existing audio signals] --> W
  W --> T[three/world.ts shared scene and depth]
  T --> P[Flat compositor and flash gate] --> O[Canvas and recorder]
```
R5 uses library.ts parseLibrary and checkScene extended for strict world validation. Reject invalid documents before mutation. Existing JSON export carries the bytes. Disclose embedded assets on export. Keep payloads out of frame comparisons, control updates, diagnostics and remote messages. Edit only small records by structural sharing. Keep last saved revision and dirty flag on quota error. Risk includes history and serialization stalls. Effort M–L.

## Variant B
Same layer and renderer. Store WorldSpec asset keys alone. Add library-level IndexedDB assets keyed by digest, with Blob values. Atomically save document and new blobs in one transaction. Prune by reachability across saved revisions with live draft leases. Retain backed-up JSON export as a dedicated bundle with embedded payloads, validated before import. R5 missing entries permit relinking.
```mermaid
flowchart LR
  G[G editor] --> D[doc.ts WorldSpec]
  D <--> L[library.ts]
  L <--> B[worldAssets.ts IndexedDB]
  B --> W[scenes/world.ts]
  D --> W
  M[Music] --> W --> T[three/world.ts] --> P[Composite and flash gate] --> O[Canvas and recorder]
```
Risk includes schema upgrades, stale tabs, undo and collection races. Effort L. Prefer if A fails the document size or latency budget.

## Shared contract
- R1 WorldSpec v1 contains ordered instances, assets, two shots, trigger mode and lights. Instance fields are stable id, asset digest, translation, XYZ rotation in degrees, positive uniform scale, visibility and optional clip index. Validate finite ranges, unique ids and references. Start with two instances maximum. A parent transform owns centering and grounding outside animated nodes.
- editor/World.tsx handles selection, add, duplicate, replace, hide, remove, transforms, frame, orbit, lens, save shot, travel and lights. scenes/world.ts owns one runtime per active layer, including concurrent outgoing scenes. Apply scalar edits in place. Never reparse on camera movement.
- three/world.ts reuses three/host.ts renderer, target and GL guards. Extract only needed renderer access. Own a distinct scene and one depth target per runtime. Clear colour and depth once, draw all objects together, then composite colour and alpha like scenes/model.ts. Restore state even on error. Resize at the current render scale. No separate canvas or readback.
- R2 Shot holds target, yaw, pitch, radius and vertical field of view. Fit both near and far bounds with aspect-aware padding. Interpolate shortest yaw, pitch, target, positive radius and lens with eased monotone progress. Start at A. Alternate on manual press or a new confident 8-bar boundary. Ignore duplicate or busy cues. Latch four bars at trigger tempo, six seconds on manual without lock. On confidence loss finish, then wait. Never replay missed boundaries.
- R3 Store fill and directional key colours, intensities and key direction. Use a soft contact patch under each object and a fixed cool rim. Preserve authored PBR materials. Disable imported lights, cameras and material animation. Keep illumination static to music. Route any future rhythmic light through the gated flash input. Keep global post gating on every output.
- R4 three/worldAsset.ts accepts picker and scoped drop through one path. Validate GLB v2 header, chunks, indices, lengths and bounds before Three parsing, including sparse or expanded accessors, triangle, animation and decoded image budgets. Accept embedded bufferView PNG/JPEG and core geometry, skin and transform clips only. Reject source URIs, unsupported extensions, external decoders and invalid graphs before loading. Restrict the per-load manager to internally generated image blobs. Apply identical checks to restored bytes.
- Stage independent parses per instance to simplify skeleton, mixer and disposal lifetime. Keep a single pending replacement per world. Invalidate stale completions by runtime generation and instance id. Keep prior object visible until candidate bounds, materials and first render succeed. Frame on first add, offer explicit reframe thereafter. On error identify file, reason and remedy. Missing restored bytes show a relink action and leave other objects playing.
```mermaid
sequenceDiagram
  Editor->>Loader: Candidate plus generation
  Loader->>Loader: Validate, parse, fit and prepare
  alt Current and ready
    Loader->>World: Commit at frame boundary
    World->>World: Retire old instance
  else Invalid or obsolete
    Loader->>Loader: Release candidate
  end
```
- R6 On replace, remove, failed load or exit release owned resources once by identity, including mixer actions, skeletons, geometry, materials, textures, bitmaps, object URLs and unused glTF scenes. Dispose layer targets on exit. Leave host resources alive. On context loss invalidate generations, rebuild from saved or draft bytes after restoration. Check rapid switches, resize, stale decodes, old presets, quota errors, repeated reload and cleanup.

## S3 proof
Branch-only Night Shift uses the host path and final limiter, two independent Wolf parses from local bytes, real clip, editable key and fill, fixed stage and deterministic runner. A narrow file picker proves import. No production storage or complete editor. Exercise manual silent replay and a controlled musical cue. Follow creative §3–8 including held crossing camera, timing and C1–C4. Capture A–D and continuous travel evidence. Check embedded textures separately if Wolf lacks maps.
Record SHA, command, exit, renderer, hardware, tier, viewport, scale and warmed frame interval p50/p95 over at least 30 seconds in Chrome. Report dropped frames and available GPU timing separately. Target 60 fps on M4. Document software fallback or unresolved timing. Never equate CPU submission with GPU time.

## Research gaps
Before S4 freeze verify host access and restoration seams, editor validation paths, history and remote serialization, size limits, parser budgets and save-time latency under playback. S3 does not prove R5. Neither option changes the future clip mixer or requires new camera capture.

## Comparison
| Choice | Playback exposure | Portability | Cost |
|---|---|---|---|
| A | Large edits and saves | Self-contained JSON | M–L |
| B | Asset lookup on open | Explicit bundle | L |

## Recommendation
Choose A with a bounded payload and measured serialization. Revisit B if the editor clones large records on frequent edits or library limits preclude useful GLBs.

## Decision needed
Lead selects A or B after independent challenge. The user reviews the S3 stills before full implementation.

## Skeptic response
Rev 2 supersedes the corresponding paragraphs above for both variants. Findings refer to agents/architecture-skeptic/skeptic_world3d.md §1–3 and thoughts/spec_world3d.md §1 R1–R6.

**C1 HIGH · accept · Shared contract R5–R6 rev 2.** Follow app.ts:72–115 and restore.ts. Context loss ends this runtime. Invalidate all generations, abort pending work and reload. Never wait for storage promises or attempt in-page restoration. Attribute candidate upload, compile and first draw to the owning scene in flight, including offstage previews. Serialize these GPU entries so a second owner cannot overwrite the suspect before the first returns. Retain the owner on loss.

- Write the quarantine marker first, independently of draft and loss counter. Keep at most the two stage IDs, one flight ID and a recovery token in a 4 KiB marker. Preserve the legacy reader. Fall back from localStorage to tab sessionStorage on write failure. Oversized IDs select a compact safe-start flag. If neither store works, carry only that flag across reload in the URL. Safe start disables automatic scene selection and warm-up until manual recovery. Catch storage access failures on read and cleanup too.
- Separately park an asset-free dirty snapshot keyed by token in sessionStorage. Project before serialization. Preserve instance IDs, digests, transforms, visibility, clips, shots, lights and other layer edits. A failed draft write must leave the marker intact. On boot consume only the matching draft. Report any missing draft explicitly. Retain legacy non-world draft recovery.
- Exclude stage and flight from startup, playlist, previews and warm-up. Apply rework marks when the library loads. Keep AI paused until acknowledgement. Offer the parked draft only through explicit recovery. Resolve validated saved bytes by digest and request relink for any unsaved asset. Never auto-render a suspect. Missing bytes are allowed in the recovery record only. Require validated assets before normal save or export.
- Integration proof for both variants requires forced loss during replacement with a dirty capped world, two stage IDs and offstage flight, localStorage room for IDs only, then a failed draft write in a separate run. Verify quarantine, AI pause, explicit recovery, matching transforms and relink or a truthful missing-draft notice. Also exercise marker fallback.

**C2 MEDIUM · accept · S3 proof rev 2.** Reuse the exposed host access. Start with full gl/glstate.ts KEYS for all World GPU entries. Ensure post-reset and restoration run in nested finally blocks even if a draw or reset throws on a live context. Keep asynchronous waits outside guards. Inject a throw immediately after candidate target bind. Separately draw a skinned model with multiple texture maps. Require a nonempty full snapshot and zero before/after differences for each case, including sampler units, plus identical subsequent deterministic flat output against a clean control. Cover all units used beyond the instrumented range or reject the material. Record evidence before narrowing any restore list. Keep first upload and replacement spikes separate from warmed timing.

**C3 MEDIUM · accept · Variant A rev 2.** Before reading library import text, reject files above a provisional 128 MiB aggregate limit with a split-library remedy. Apply the same limit to portable B bundles. Check cumulative decoded World bytes across incoming and retained saved documents before mutation, counting distinct copies in different documents. Provisional A ceiling is 80 MiB across the library. Keep existing documents readable. Before S4 measure one and ten capped scenes on cold reopen, edits, save and export/import during playback. Record memory, longest main-thread stall, late frames and interval distribution against baseline. Reduce limits and retest or select B if playback cannot sustain the R6 budget. Recheck export size for round-trip compatibility.

**C4 MEDIUM · accept · Shared contract R5 rev 2.** Refuse remote scene.get, scene.open and document writes targeting or introducing a World before constructing replies or serializing documents. Return a fixed unsupported-operation error. Preserve local bytes and dirty state. Before S4 verify tiny and capped sentinel payloads produce zero payload bytes in remote replies and no mutation. Explicit local portable export remains available.
