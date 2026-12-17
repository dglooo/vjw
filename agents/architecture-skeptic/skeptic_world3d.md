## TL;DR
Resolve C1 before selecting a persistence design. A remains plausible at a measured cap.
Both variants can use the same isolated S3 renderer. S3 cannot validate R5.
Exercise exception recovery and mapped materials in the spike before reducing the GL restore list.

## Freshness
2026-12-17, 127645f. Static review of thoughts/spec_veejay_wizard.md §5, thoughts/spec_world3d.md §1–2, agents/system-designer/design_world3d.md §Variant A through §Decision needed and agents/research/research_donor_world3d.md §1–3. Paths below start in web/src. No runtime measurements.

## §1 Findings
| ID | Severity | Claim | Evidence | Failure scenario | Falsification | Minimum change |
|---|---|---|---|---|---|---|
| C1 | HIGH | R6 assumes restoration in a page that reloads. A risks losing the quarantine record. | Design §Shared contract R6, §Variant A. app.ts:72–88,106–115,123–128 | A dirty 8 MiB GLB contributes 11,184,812 base64 characters. If the combined write exceeds available localStorage, reload still occurs. Startup loses both suspect IDs and draft and may replay the failing scene. | Force a loss with a dirty world and room for IDs only. Verify reload excludes both stage IDs and flight, keeps AI paused and offers explicit draft recovery. | Specify reload and quarantine for A and B. Persist a bounded marker independently of bytes. Recover draft transforms by digest with relink for absent bytes. Never auto-render a suspect on reload. |
| C2 | MEDIUM | Host reuse needs a world-specific guard test. | Design §Shared contract R1, R4. three/host.ts:27–31,129–146,156–160 | A throw after binding the candidate target bypasses restore. Model's short list also misses extra sampler bindings on success. The next flat draw can inherit World state. | S3 inject a throw after target bind. Diff GL before and after that call and after a multi-map skinned draw. Require zero differences and unchanged subsequent flat output. | Enforce the design's restore-on-error rule in the guarded path. Start with full keys. Narrow only with measured coverage. |
| C3 | MEDIUM | Per-document limits leave cumulative load cost open. | Design §Variant A. library.ts:392–413,445–455. edit.ts:31 | Ten capped scenes carry over 106 MiB of base64 at startup via getAll. A single backup import reads all text before document checks. | Before S4 compare one and ten capped scenes on reload, edit, save and round-trip during playback. Report memory, longest stall and late frames. | Define an aggregate import bound before reading. Choose B or reduce A's cap if active playback misses budget. |
| C4 | MEDIUM | Asset omission must apply before remote reply construction. | Design §Variant A. editor/Shader.tsx:317–322,455. shaderfile.ts:180–187 | A small embedded model fits the remote response and leaves the page. A large one is stringified before rejection. | Before S4 test scene.get and scene.open with a sentinel in a tiny payload and a capped one. Require zero payload bytes in replies. | Refuse unsupported World operations explicitly or project metadata only and protect local bytes on writes. |

## §2 Checked and holding
- three/host.ts:73–83,121–124,156–160 already exposes renderer, guard, target fit and texture handoff. The Model material override at lines 88–97 is separable.
- library.ts:234–242,445–455 awaits the database transaction before updating the saved entry. Test the separate dirty flag on failed saves.
- S3 should record warmed frame intervals and late frames separately from first upload and replacement spikes. GPU cost remains unknown without GPU timing. A software renderer cannot establish M4 performance.

## §3 Verdict
BLOCKED on C1 for S2. A design amendment can close the contradiction. Exercise its failure case during integration. C2 is an S3 measurement and C3–C4 constrain S4. No storage implementation belongs in the visual spike.

## §4 Recheck
2026-12-17 at 127645f, design_world3d.md §Skeptic response rev 2. **PASS with findings for S3.**

- C1 closed at design level. The revised marker survives a failed draft write by design. Reload, suspect exclusion and explicit recovery now align with app.ts:72–88,106–115,158–172 and restore.ts:15–23. Integration must extend app.ts:125 beyond stage IDs and keep the asset-free recovery record separate from a normal SceneDoc. Forced loss and storage failures remain untested.
- C2 open for S3 measurement. Rev 2 requires nested restoration, the throw case, mapped skinned draw and a flat control. Keep full keys until evidence supports narrowing.
- C3 and C4 open as pre-S4 checks. Aggregate limits and pre-serialization refusal are testable. A remains provisional until playback and round-trip evidence. No GPU result inferred.
