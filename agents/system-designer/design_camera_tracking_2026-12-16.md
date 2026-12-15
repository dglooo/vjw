# Design: camera point tracking (face + hands)

## TL;DR
- Landmarks come from `HandLandmarker` + `FaceLandmarker`, already inside `@mediapipe/tasks-vision` 1.2.2. No new npm dependency. Two model files (7.8 + 3.8 MB) join `web/public/models/`.
- One shared contract for every variant (parts `_b`–`_d`): an opt-in claim `usePoints`, slots with One Euro + hold-last-valid, 15 named sources, two float textures (`hands`, `face`) as toy channels, one anchor for the overlay.
- **A, same worker (M):** the landmark tasks run after the segmenter on the same frame. Simplest. The worker period becomes 28 ms + L, above one camera period, so the camera picture, the mask and the points fall to 15 fps while points are on.
- **B, points lane (L, recommended):** a second instance of the same worker script runs the landmark tasks on its own clone of each shown frame. The mask path does not change. Points arrive L after their frame, not 28 ms + L.
- **C, holistic graph (L):** B's lane with one `HolisticLandmarker`. It adds the body, but it is all-or-nothing and unmeasured.
- L (hand / face ms on the M4 and the GTX 1070) is unmeasured: gap G1. The first spike measures it and fixes the delegate.

## Freshness
2026-12-16 · source_commit 8506604 (dev) · brief `design_camera_tracking_2026-12-16`.

Read (the brief's ranges):
- `agents/STATE.md` HEAD (lines 1-55).
- `agents/research/research_camera_point_tracking_2026-12-16.md` lines 1-88 (TL;DR, §1–§6).
- `web/src/camera/segment.worker.ts:90-130`, `web/src/camera/smooth.ts:1-30`, `web/src/bind.ts:40-80`.
- `agents/system-designer/design_camera_overlay_2026-12-16.md:1-20`.

Extra narrow reads, one per claim:

| claim | read |
|---|---|
| worker messages, init, the missing-model check | `segment.worker.ts:14-37`, `:196-300` |
| host life, frame clone, ALIGN rule | `camera/camera.ts:207-354`, `:484-505`; `camera/host.ts:1-32` |
| opt-in counter and claim sites | `camera/users.ts` (17 lines); grep `users.use(` (`gl/live.ts:582`, `:788`); `fx/toy.ts:7`, `:137` |
| how a toy reads the camera; pass kinds | `fx/lib/camera.glsl:1-40`; `gl/geo.ts:1-26` |
| flash gate | `gl/post.ts:10-66`; grep hits `live.ts:852`, `fx/types.ts:16` |
| source ids, binding shape, bool / event level | `bind.ts:12-39`, `:164-190`; `app.ts:636-651` |
| overlay look fields | `design_camera_overlay_2026-12-16_b.md:8-34` |
| profile type | grep hit `quality.ts:152` |

Not read: `thoughts/spec_*.md`, `live.ts` (beyond the grep hits), `contract.ts`, `engine.ts`, the body of `toy.ts`, `camprobe.ts`. The brief names no spec section, so the acceptance list is the brief's.

## Parts (11 files)

| part | content |
|---|---|
| this file | TL;DR, Freshness, Constraints |
| `_b` | shared contract 1: terms, opt-in, models, raw message (P1–P3) |
| `_c` | shared contract 2: slots, smoothing, hold, sources (P4–P6) |
| `_d` | shared contract 3: textures, drawing, overlay, flash rule (P7–P10) |
| `_e` | Variant A: same worker |
| `_f`, `_g`, `_h` | Variant B: points lane |
| `_i` | Variant C: holistic graph; rejected options |
| `_j` | Comparison, Recommendation, Decision needed |
| `_k` | the spike's report, Research gaps, open levers |

## Constraints
- Stack (spec §5, quoted from `CLAUDE.md` § Stack): browser, Chrome-first, WebGL2, localhost. Model files are same-origin; the worker blocks foreign fetches (research §1).
- No new npm dependency (brief). Licences recorded (spec §6 through `CLAUDE.md`): `tasks-vision` and the `.task` files Apache-2.0 (research TL;DR, §2); the One Euro reference code BSD / MIT, a copy of ≈ 30 lines with its header (research §4).
- Opt-in: no model loads until a scene or the overlay asks (brief).
- Flash ≤ 3 / s for anything a point drives; light inputs under I-FL1 (brief; `gl/post.ts:44-62`).
- Frame time is reported, never a gate. HW profile Light stays usable (brief).
- Fake camera only in harnesses (brief). The old fixture was deleted (STATE HEAD L14): gap G8.
- Fit: the overlay epic (its Variant B, the stage compositor) is at its plan stage. This design adds one anchor for it and changes none of its parts.
- Non-goals here: generic point tracking (research §3), person identity, canned gestures (`GestureRecognizer`), gestures that call app actions (backlog: hotkeys + MIDI), body pose (Variant C only).
