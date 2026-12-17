## TL;DR
Take Variant A into the isolated Night Shift spike. It keeps the floor pass outside the beauty render.
Preserve the local ticket exchange. Define lens holds and manual handoff before recording the directed take.
Exercise actual render errors, textured metal and bright reflected strips before selecting integration defaults.

## Freshness
2026-12-17, feature/world3d `6209e15`, static review only. Inputs are `thoughts/spec_veejay_wizard.md` TL;DR, `thoughts/spec_world_direction.md` §1–2, `agents/system-designer/design_world_direction.md` Variants A/B and §1–5, `agents/research/research_donor_world_direction.md` §1–3. Paths below start at `web/src/` or, for Three r187, `web/node_modules/three/src/`.

## §1 Findings
| ID | Severity | Claim | Evidence | Failure scenario | Falsification | Recommended change |
|---|---|---|---|---|---|---|
| C1 | MEDIUM | Public renderer cleanup cannot unwind every internal throw. | Design §2, Three `renderers/WebGLRenderer.js:1684–1708,1829–1857,3656–3665`, `three/world.ts:113–122` | A shader-error callback throws inside the mirror draw. Repeated attempts leave private render lists and states stacked despite a clean raw GL diff. | In the isolated tab repeat an in-draw throw and inspect retained render lists and the next healthy layer. A throw before render misses this path. | Record shader failure, let render return, then reject the staged frame. Disable retries for unexpected internal faults until recovery. |
| C2 | MEDIUM | A lens hold lacks an unambiguous exit rule. | Design §3 key schema and §4 lens-only clause | A moving runner advances during a FOV change. Re-resolving the ending key as the next segment starts snaps aim to the new center. | Hold anchor, yaw, lift and distance constant while varying FOV. Compare pose immediately before, at and after the joint. | Infer lens-only from identical spatial fields and changed FOV. Start the next segment at the latched exit pose. |
| C3 | MEDIUM | Existing A/B travel cannot resume an intermediate pose as written. | Design §4, `world/travel.ts:77–91`, `world/night.ts:42–47,70–76` | Takeover midway through the crossing starts at a saved endpoint or flips the runner by π in one frame. | Stop during crossing, travel toward either endpoint and check adjacent camera and runner transforms plus gait. | Seed takeover from the visible shot and cast phase. Preserve facing through the handoff and turn smoothly on reversal. |
| C4 | MEDIUM | Stage and array position alone cannot establish anchor identity. | Design §3, `world/spec.ts:94–123`, `scenes/world.ts:198–203` | A reordered Night Shift document swaps lead and runner. Replacing the lead drops its role while keeping the stage. A saved eye key can become invalid. | Reverse instance order, then replace the wolf and reload an eye take. Check offered anchors and playback refusal. | Resolve Night Shift by role and verify the calibrated asset locally. Revalidate stored takes after cast edits and before playback. Keep manual operation available. |
| C5 | MEDIUM | Source maps can defeat a metal override. | Design §1, Three `renderers/shaders/ShaderChunk/metalnessmap_fragment.glsl.js:2–9` | A dielectric GLB with a black metalness channel stays dielectric at metalness 1. | Compare chrome on equal swatches with absent and zero metalness maps, then restore both. | Clear the metalness map on metal clones. Preserve the original and any shared roughness texture. |
| C6 | LOW | RGBA8 can lose reflection hue before attenuation. | Design §1, `world/hall.ts:119–121`, `three/host.ts:73–83` | Blue (1.6, 4.5, 9.0) saturates to white if unattenuated in the linear mirror target. | Compare reflected strips at a grazing angle against half float at equal exposure. | Keep RGBA8 if the look holds. Otherwise measure half float before choosing. |

## §2 Checked and holding
- A can reuse one pose for both draws. `scenes/world.ts:173–187` separates mixer advance and stage draw. B adds a nested callback to C1.
- Explicit clone maps isolate original actors and hall steel. `three/world.ts:72–94` has no global environment assignment.
- Design §3 needs no general remote World access. Test stale ticket replay and invalid input during active playback in the same tab.

## §3 Verdict
PASS with findings for S3 only. Zero BLOCKER, zero HIGH, five MEDIUM, one LOW.
GPU cost, sampler use, disposal, recovery, crossing visibility and continuous handoff remain unmeasured. Collect design §5 evidence before integration.
