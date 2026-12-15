# Design: global camera overlay · part i: comparison, recommendation

## Comparison
| | A blended plate | B stage compositor | C overlay scene |
|---|---|---|---|
| draws at | `engine.ts`, between `:255` and `:256` | `engine.ts:252-255` (replaces the stage pass while on) | `drawScene` after `:251`, then a copy |
| extra passes, no fade | 1 (stage size) | 0 | 6 (shot size) |
| extra passes, fade | 1 (stage size) | 1 (shot size) | 7 (shot size) |
| extra targets | 0 | 1 | 2 |
| overlay resolution | stage | stage | shot (governor-scaled) |
| survives scene changes by | engine state + one mask user | engine state + one mask user | a `Live` kept by `prepare(keep)` |
| scene inside the frame | crop only | crop, whole scene, re-centred | crop, whole scene, re-centred |
| half / third layouts | scene's centre on the seam | yes | yes |
| audio bindings on the frame | no | no | yes |
| outline, text, effects on the camera | no | no | yes |
| look data | `OverlayLook` row | `OverlayLook` row + `scene` | scene document |
| look edited by | a new row in code | a new row in code | E editor, Remote AI |
| files changed besides the new module | engine, app, UI, store | the same | + live, doc, library, builtin, AI contract |
| blocking gaps | G3, G5, G6 | + G2, G4 | + G7, G8 |
| effort | S | M | L |

All pass counts follow from the design. No ms value is measured.

## Rejected
- **DOM `<video>` with CSS `clip-path` over the canvas.** REC records only the stage canvas (`recorder.ts:37-39`), so the recording would miss the overlay. The mask is a GL texture and is not reachable from CSS.
- **Overlay layers injected into every scene's `Live`.** A fade would draw the overlay twice and the transition would warp it. Camera users would die with each `Live` (research §3.4), which is today's worker-retire problem. Post scenes would run the camera through their own finish, so the person would look different in every scene.
- **Inset by `gl.viewport` on today's stage pass.** `copy` reads `gl_FragCoord.xy / uRes` (`engine.ts:98`), so it needs an origin uniform. `copy` is a shared program (`engine.ts:116`), and uniform values persist per program, so other callers would read a stale origin.

## Recommendation
Pick **B**. It is A's module and data plus one target and one branch in `render()`. It is the only cheap variant that puts the whole scene inside the frame and re-centres the scene for half and third layouts; the user's words ("the whole scene sits either behind this frame or inside it") and the brief's layout list need both. Without a fade it costs no extra pass, and it draws the line and the camera at stage size, so Light at scale .6 to .75 keeps a sharp frame. It does not touch `live.ts` or the scene model, so the PIN and H2 risk stays inside one branch whose off path is today's code. A is the fallback if gap G2 fails, and it is also a valid first step, because B is a delta on A. C is the upgrade path, not the start: choose it only when the screenshot asks for audio-bound frames, text or effects on the camera. An `OverlayLook` row then converts to a frame layer and a camera layer, so no look data is lost.
