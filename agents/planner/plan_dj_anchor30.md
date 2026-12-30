## TL;DR
Make the first global camera show a full-room picture centered in the lower two thirds.
Give all eleven stage openings one picture rectangle, including the bypassed state.
Keep the operator’s saved compositions, camera privacy and live control timing.
Prove registration with projected markers in the composited Chrome output.

## Freshness
2026-12-30. Windows base `01a6a57d`. The camera and stage paths are identical in local `00d17858`. Scope follows `thoughts/spec_veejay_wizard.md` §§1, 2.1, 5 and `agents/STATE.md` HEAD, Fixed live DJ placement. Reuse `agents/planner/plan_smc_response30.md` §§S3.2–S3.5, S5.3 and `scratchpad/smc-instant30/RUN.md` §§9–11. Prior pixel counts prove removal of the fill. They do not measure where the person landed.

## Chosen variant
Lead pick 2026-12-30, Tier 2. Use a common aspect-preserving transform for global live DJ video. Height means the source image plane. The source framing determines the physical headroom. Do not track or recenter a moving silhouette. Explicit authored looks, Custom edits and manual corner placement remain intentional overrides. Native scene cameras retain their own framing.

### §1 Trace at the Windows base
Paths below are under `web/src/`.
- `app.ts` 505–506, 542–564, 703 sends pad 4 to the layer switch, 5 to cutout, 6 to the camera frame and 8 to separate stage mask visibility. K1/K2/K4 select opening, treatment and background. `camera/overlay.ts` 643–699 commits the admitted revision and installs the plate. `gl/engine.ts` 339–343, 376–390 draws it over the mixed scene, using either intermediate plate dimensions before FX or final stage dimensions.
- `camera/overlay.ts` 42–72, 311–330, 647–652 defaults to Corner, a small lower-right circle with zoom 1.4. The untouched preset goes directly through drawPlate and a clipped cover fit at 168–185. Changing only the stage apertures misses this first draw.
- `toggleStageFrame` 396–407 switches a live opening to index 0. `visibleLive` 332–336 parks decorative fill. `layout` 95–124 reads `camera/stageWindow.ts` 6–15, where visor is centered at (.53,.425), height .85, panY .7, and bare is (.5,.5), height 1, panY 0. `drawFramed` 291–308 uses this same box for the aperture and for `camera/frameSettings.ts` 51–57, 91–97 cover, pan and mirror. Thus a button changes the source mapping.
- In the plate fragment shader at 224–271, RGB and matte share camera coordinates from uXf. Opening, fill and bevel use separate window coordinates. The existing shader already supports the required separation. Changing only uXf while leaving the opening oversized exposes rectangular video edges inside a frame.

## Checkpoints
**CP1** freezes existing controller and snapshot contracts, a stable global picture rectangle and the existing single-pass compositor. Demo with `cd web && npm run dev`, a connected video source and an ordinary scene. Press 4 on a clean profile, select K1 and K4, switch 5, 6, 8 and restore. The DJ stays centered low at the same size. On 6 the selected frame and fill disappear together and return together. Check a saved Custom composition in the camera editor.

## Steps
### [x] S1.1 · CP1 · Anchor the live picture
Invoke the `ponytail` skill (full) before writing code.

**Changed during implementation:** The DJ picker addition also required updating the expected list of options in `web/scripts/camera-frames-runner.mjs`. The precision check runs separately in the isolated synthetic browser replay at `scratchpad/dj-anchor30/probe.mjs`.

One frontend-coder worktree from `01a6a57d`. Files `web/src/camera/{stageWindow.ts,overlay.ts,overlay.test.ts}`. No prior step, dependency, donor copy, new shader pass, schema or MIDI change. Run graphify first. Keep scratch evidence outside the patch.

**A1 RED.** Capture the installed pass with the existing test setup at overlay.test.ts 1855–1890. On the baseline show a fresh pad 4 and a cutout visor → 6 → 6 violating the expected landmark positions. Check the actual uXf and uFrame sent to draw. A comparison of effective settings alone misses both graphics paths.

**A2 Placement.** Replace the per-ID boxes in stageWindow.ts with one rectangle for IDs 0–10. For stage aspect A and camera aspect S, set x=.5, y=1/3 (up), height=2/3, width=min(1, height × S / A), zoom=1 and zero pan. Use existing transform and mirror. Wide sources center-crop horizontally on narrow stages. The complete room covers the same rectangle as the window. Keep all ten openings, seams, photo coordinates and bevel calculations. Only the mask can hide features. Use actual pass resolution. Get S from the same source geometry for both modes, with a finite fallback before readiness. Keep the approved rectangle during a delayed matte. Match frameStatus.effective to the effective geometry and recompute on resize without accumulation.

**A3 Entry and recall.** Use a bare, full-room DJ default via LOOKS for missing/unknown settings. Both ui/Overlay.tsx 364–369 and ui/CameraFrame.tsx 201–207 enumerate keys, so a key such as `DJ` labels itself. Route this and bare Cutout through the common layout at the first draw, before K1 or 6. Keep Cutout masked. Account for both preset shortcuts at 298 and 651. Treat DJ as bare at 396–407 so the first tap selects 1. Keep explicit Corner, Card, Window, Half and deliberately placed Custom as authored. For exactly bare full-stage Custom, keep its existing rectangle and crop when adding/removing the aperture so the first 6 agrees with the editor. Reuse the bare predicate. Honor explicit positioning and return to the normal DJ anchor when cleared. Leave saved fields, handles and storage intact.

Exercise snapshot save/recall at 540–575. Preserve the visible mode and adaptive layout of the bare DJ pair through pad 5, e.g. save its equivalent DJ or Cutout look instead of baking current aspect into Custom. Retain legacy snapshots, parked treatment, missing-image fallback and K1 zero with an intentional fill. On explicit bypass hide aperture, rim and fill together, restore together, and keep K4 edits parked per existing rules. Change on the first permitted frame at k=1. Retain gate spacing, mask leases, safe texture bindings, source and native vetoes. No raw room during a cutout, additional device prompt or extra segmentation on full-room startup.

**A4 GREEN.** Vitest covers A1–A3 for first draw, 0–10, mirrored/unmirrored, 16:9 and 4:3 sources, landscape, portrait and ultra-wide stages. Project independent known source coordinates back to stage pixels, check horizontal center, vertical bounds, scale and no drift across 5/6, K1/K2/K4, recall and late matte. Replace superseded fallback and large-frame expectations (82–84, 809–828, 1517–1562, 1609–1610). Preserve deliberate preset, privacy, editor, corner, image and timing tests. Explicitly seed Corner when a fixture needs it.

**A5 Chrome.** Adapt the isolated simulated input, same-frame scene comparison and readPixels in `scratchpad/smc-instant30/cutbg/probe.mjs` 35–88, 120–205. Use a stationary marked subject, a distinct room marker outside its matte, a contrasting fill and at least two identifiable interior landmarks. Measure the same visible features away from seams, allowing 1 pixel per axis for rasterization. Compare their separation and positions to the expected projection. Avoid whole-silhouette centroids when an opening clips the silhouette. At 1280×720 with a 16:9 source, expect the bare picture from x≈213 to 1067 and y=0 to 480, center (640,240) in GL coordinates. Repeat with a 4:3 camera and a non-16:9 stage.

Replay fresh 4, 5, 6 twice, all K1 shapes including wrap to 0, K4 procedural and local still, K2 effect and reset, 8 twice, 5 full and back, bypass and restore, resize and snapshot recall. Check first 6 from Cutout and a bare Custom. Verify the actual visible frame including room edges, decoration restore and zero room markers in cutout. Check a delayed paired frame and a rapid turn. Allow safety withholding only, no second fade. Confirm mask visibility is independent and no extra plate appears over a native camera. Record stage size, landmark coordinates, frame time and GL errors. Label simulated evidence separately from hardware.

**Done.** Lead runs focused RED then GREEN, the Chrome replay and `npm run lint && npm run typecheck && npm test` in web. Report SHA, commands, exits and evidence paths.

## Acceptance mapping
| Requirement | CP1 / S1.1 evidence |
| --- | --- |
| Centered lower two thirds from first display, correct source aspect | A1, A2, A4, A5 |
| Stable DJ position and scale through every camera control | A2, A3, A4, A5 |
| Instant frame and fill bypass with privacy and independent stage mask | A3, A4, A5 |
| Editor, recall, legacy compositions and native camera ownership | A3, A4, A5 |

## Verification
2026-12-31. Product 6307549e. The lead reproduced A1 on the unchanged camera code and ran 371 focused tests after the fix. Chrome 159 checked 30 phases with a 16:9 camera and ten phases each at 4:3 and Full HD with a 4:3 camera. The first Full HD pass missed a dim color target. Pixel sampling located the target and an unchanged replay passed. The independent placement check saw no drift. Delayed matte, native ownership, saved Custom, portrait and ultrawide projections have unit coverage. No physical device result. See `scratchpad/dj-anchor30/RUN.md` §§1–4.
