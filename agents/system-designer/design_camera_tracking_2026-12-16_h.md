# Design: camera point tracking — part h: Variant B, points lane, 3 of 3 (acceptance, roadmap, risks, effort)

## Acceptance (the brief's list)

| item | B |
|---|---|
| where the models run | a second instance of the worker script. `:110` is untouched on the CPU delegate |
| frame sharing | one more clone of a shown frame (`camera.ts:501-502` is the pattern). No pixel copy on the page |
| rate | every shown frame while the lane keeps up; the table in part `_g` |
| smoothing, hold-last-valid | P4, P5 |
| data contract | P6 (15 sources), P7 (two textures), `anchor()` |
| cost per frame | L in its own thread. 28 ms for the mask, as today. On the page: one clone, one small filter pass, two small uploads |
| Light | part `_g`: CPU delegate, face on every 2nd lane frame beside hands |
| failure modes | part `_g` |
| how a scene draws | P8 |
| overlay | P9 |
| opt-in | P1: no points host, no model fetch and no second wasm runtime until a claim |
| flash | P10 (I-PT1) |

## Roadmap (spec §4 through `CLAUDE.md`: Electron; backlog: text layer, MIDI, video files)
- Electron: a worker and wasm run there as in Chrome. Recording captures the stage. Nothing changes.
- Hotkeys + MIDI (backlog): a gesture can call an app action later through the same .5-line rule. Not built.
- Body pose or canned gestures: one more family bit and channel, or a task swap in the points worker. Not built.
- A lane per family (hands and face in separate workers) is the same `Lane` record a third time. Not built; see part `_i`.

## Risks
- R-B1: the CPU landmark time is unmeasured (gap G1). Above 33 ms the points run at 15 fps. The picture and the mask are safe.
- R-B2: the `Lane` record moves the mask lane's life code. The harnesses that guarded it were deleted (STATE HEAD L14). Node tests and the rebuilt probe are the guard.
- R-B3: a second wasm runtime. Its memory and init time are unmeasured (gap G10).
- R-B4 (privacy): a still of a points scene sent over Remote AI shows face geometry. Proposed rule: the points textures read "off" on every path that withholds the `camera` channel. ⚠️ Assumption, needs confirmation: those paths were not read. The overlay's D6 is the precedent (STATE HEAD L12).
- R-B5: the points trail the picture by L for part of each camera frame. Lever L1 (part `_d`).
- R-B6: if the spike moves the landmarks to the GPU, they share the GPU with the segmenter and the stage. A segmenter that passes 33 ms drops the picture to 15 fps, as in Variant A. So a GPU pick must show the mask rate kept.
- R-B7: this build and the overlay build both touch `camera.ts` and `live.ts`. Merges go one at a time. This build starts after the overlay's steps merge. The spike runs on its own branch now.

## Effort
L = the shared contract (M) + the lane and the second worker instance (M).
