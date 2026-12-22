## TL;DR
Keep missing media instructions in operator controls. A failed video contributes nothing to the show or recording.
Warn beside every affected Studio row. Preserve optional media, all cue positions and current launch behavior.
Two serial steps. The lead runs tests and judges the result.

## Freshness
2026-12-22, master `3602874d`. Reproduction at `5cf7d3ed` in `scratchpad/audit-dec22/clip/{missing.json,output.png,rec-3.png}`.

## Chosen variant
Artist item 1, lead scope 2026-12-22. See `agents/research/comparison_product_2026-12-22.md` §§2,3,5 A1/B5, `thoughts/spec_studio.md` §§1–4 and `thoughts/spec_veejay_wizard.md` §§2–4,7.

## Checkpoints
**CP1** freezes the existing native hidden flag and file-specific failure signal. Run `npm run dev` in web. Save the audit fixture, close G and press F. Expect black alone or the lower scene intact. R records that same result.

**CP2** freezes advisory row warnings with unchanged Set JSON. In Студия select a flagged row, restore the named file via folder access and watch the flag clear in place.

## Steps
### [x] S1.1 · CP1 · Contain video output
Invoke the `ponytail` skill (full) before writing code.

No dependency. Paths under web/src. RED V1 first in `scenes/video.test.ts:1–14,72`. Spy on the existing mocked output with fake media and textures. Fail on any live hint raster or stale texture. Exercise empty, absent, good → same-name replacement loading → error → good and removal. Assert recovery and cleanup.

* `scenes/video.ts:67–83,92–182` restrict hints to non-playing size tiles or remove them. Use NONE when no current picture. Reset dimensions and freshness on every File change. Retain URL cleanup, idle resume, rate, jump, alpha and limiter. Report actual media errors once for the current File via `clips.ts:28–78`, keyed by identity with revision notification. Ignore stale events and clear on recovery. NaN duration also means pending. Never infer failure from that alone.
* `gl/live.ts:397–405,986–1014` transparent black still masks or multiplies lower layers. For video only defer the existing native.hidden() check until just after generator draw so lookup, decode and relink can run. Skip remaining FX and composite for that layer when it lacks a picture. Leave l.out null and retain layer-zero black clear. No new frame allocations or recorder changes (`recorder.ts:38`).
* Browser B1 in isolated Chrome. Repeat audit G save → R F Esc R. Compare clean output and decoded MP4 at 3 s and across loss/recovery. Include corrupt, unassigned and removed clips, a contrasting lower layer under normal, multiply, mask and an opaque FX. No text, frame border or stale video. Verify playable replacement.

### [x] S1.2 · CP2 · Show and repair missing media
Invoke the `ponytail` skill (full) before writing code.

Depends on CP1. RED V2 in `clips.test.ts` first. Check multiple layers, repeated rows, no clip selected, non-video values, missing scene, denied folder, corrupt file, same-name drop shadowing folder then removal and successful replacement.

* `clips.ts:60–114` add a pure lookup for distinct nonempty native/video generator clip names absent or known failed. Use clips.get precedence. `ui/Clips.tsx:15–78` show the reason and remedy in ClipRow with existing selector, folder and permission actions. Avoid automatic drops for repair since lines 92–102 assign the first layer.
* `ui/Studio.tsx:173–217,404–448` subscribe to clips.rev in Workspace as in Clips.tsx:11. Check every draft cue on operator updates using docs.get before library.get (`gl/live.ts:1217`). Text is excluded by `presets.ts:51–54` and `presetNode.ts:43–54,77–106`. Fragments reuse that scene. For explicit named presets honor a real clip override only on the matching generator via panel.presetNode(doc) as in `app.ts:970–978`. No renderer creation. Add visible «⚠ Видео» beside the scene and accessible names and repair text in the inspector. Preserve status, playability and guards (`program.ts:81–132`).
* Browser B2 at 1280×720. Reopen a Set with repeated affected rows, a composition and healthy neighbors. Deny then restore access. Confirm correct flags and clearing, unchanged order, manual take and pads.

Both steps require lead evidence for RED then GREEN and `npm run lint && npm run typecheck && npm test` from web. No dependencies or donor copies.

## Acceptance mapping
Pilot §2.7, §7.4 → CP1 V1/B1. Studio R1–4 → CP2 V2/B2. Pilot §7.6 → both gates.
