# Design: camera point tracking — part d: shared contract 3 (textures, drawing, overlay, flash rule)

## P7 Textures (toy channels)

| channel | size | row | texel |
|---|---|---|---|
| `hands` | 21 × 3 | 0 = left hand, 1 = right hand | point i: `xy` camera frame uv, `z` the model's depth, `a` = the hand's `on` |
| | | 2 | edge e: `xy` = its two point indices (`HandLandmarker.HAND_CONNECTIONS`) |
| `face` | W × 2, W = max(478, E) | 0 | point i, `a` = the face's `on` |
| | | 1 | edge e: `xy` = its two point indices (`FaceLandmarker.FACE_LANDMARKS_TESSELATION`) |

- Format RGBA32F, NEAREST, read with `texelFetch`. The edge lists come from the package (research §5: `vision.d.ts:635`, `:974`). Their lengths are read at build (gap G6).
- The textures always exist at full size. "Off" = the point rows are zero (`a` = 0); the edge rows stay valid. Every fetch is in range, and anything multiplied by `a` vanishes. This matches "camera off reads black" (`camera.glsl:7`).
- Upload: `pack()`, then two small `texSubImage2D` calls in the camera tick, only when a message arrived (the mask's `fresh` pattern, `camera.ts:216`, `:339`).
- `cam.hands` and `cam.face` join the `cam` record beside `cam.mask`. `live.ts` binds them for the two channel kinds, as it binds `camera` and `mask`.
- New `fx/lib/points.glsl` (`#include <points>`), four functions: `ptHand(hands, side, i)`, `ptFace(face, i)`, `ptEdge(tex, row, e)`, `ptStage(c)`. `ptStage` gives the stage uv (y up) of a camera frame uv. It is the inverse of `camUV` (`camera.glsl:13-17`), mirror included. So a point lands on the picture that `camUV` draws.

## P8 How a scene draws (toy passes only)

| effect | how |
|---|---|
| lines between the fingertips | a `// @lines` pass (`count / 2` segments, `gl/geo.ts:2`): segment k joins tip k of the left hand and tip k of the right hand; colour × both `a`. Or a fragment pass: the distance to ≤ 10 segments |
| pinch-to-scale | a binding: `pinchL` / `spread` → a size input (P6). No GLSL |
| particles from the hands | a `// @points` pass (`count` vertices by `gl_VertexID`, `geo.ts:2`) + a buffer pass for the particle state. The emitter is a fingertip texel through `ptStage`. Spawn rate × `a`: spawning pauses on loss. Hand speed = this texel minus the copy that the buffer kept |
| face mesh wireframe | a `// @lines` pass with count = 2·E: a vertex reads edge e from row 1, then its point from row 0 |
| gesture trigger | a `bool` / `event` binding on `pinchL` / `gripL` (P6) |

Scenes on this contract are Tier S work. The engine gains no native layer for them.

## P9 Overlay (its Variant B, the stage compositor)
- `anchor()` gives the face slot's centre, size and `on` in camera frame uv, hold-last-valid.
- Crop follow: the anchor drives `cam.x`, `cam.y`, `cam.zoom` of `OverlayLook` (overlay design part `_b`, line 15). The head stays centred and keeps its size in the plate.
- Frame follow: the anchor through the stage fit drives `frame.x`, `frame.y` (line 13). The frame floats on the person.
- The overlay owns how it applies the anchor: one `follow` field in a look row, its own lag, and a return to the row's values while `anchor.on` = 0. That is a change of the overlay epic after its build. This epic only exports `anchor()`.
- The overlay takes `usePoints(FACE)` while such a look is shown (P1).
- Follow does not have to wait for this epic: `cam.stats.box` (`smooth.ts:3-8`) is an anchor that exists today. The face anchor replaces that input later.
- I-OV1 holds: points never touch `k`, the overlay's only light path (STATE HEAD L12).

## P10 Flash rule I-PT1
1. A point source reaches an input only through a binding. A flash-class input passes `flashGate`: at most 3 rises through .5 in any 1 s, whatever the source (`gl/post.ts:44-62`, `live.ts:852`). So no new light path exists.
2. `on` is slew-limited (P5). An off-on-off pair takes ≥ 0.4 s. So anything multiplied by `a`, or bound to `hands` / `face`, makes ≤ 2.5 pairs / s.
3. Light that a shader computes from raw point positions is the scene's own light. It goes through a flash-class input (I-FL1), as light computed from the audio texture does. The engine cannot enforce this for raw texel reads.
4. Check: an H2-style run `points-8hz` (synthetic points: presence toggles at 8 Hz, positions jump) over a points scene. Pass = luma steps ≤ 3 / s.

## Latency note (all variants)
- The camera picture has 30 steps per second (⚠️ Assumption: 30 fps cameras; the Osmo runs 720p30, STATE HEAD L35). Points at the camera rate therefore match what they stick to. No 60 Hz interpolation is built.
- Lever L1, not built: lead each point by its filtered speed × the point delay. The One Euro filter already holds that speed. Use it only if the lines slide off the fingers by eye.
