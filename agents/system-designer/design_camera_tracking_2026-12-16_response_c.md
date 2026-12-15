# Design response: camera point tracking · part c: §R1 contexts and GPU work on the CPU delegate (C1)

## §R1 Facts (rev 2)
Source: the skeptic's read of `tasks-vision` 1.2.2. Re-checked here: `vision_bundle.mjs` uses a given canvas, else it makes `new OffscreenCanvas(1,1)`.
1. Every task owns one WebGL2 context, on either delegate.
2. Every detect call uploads the frame into that context (`texImage2D`), pre-processes it on the GPU and reads it back, on either delegate.
3. So "CPU delegate" means CPU inference only. The upload, the pre-processing and the readback run in the GPU process that also serves the segmenter and the stage.

## Corrected rows
| part | rev 1 text | rev 2 |
|---|---|---|
| `_b` P2 | "CPU needs no canvas, so `:110-111` stay" | each landmark task gets its own `OffscreenCanvas` as the task's top-level `canvas` option, on both delegates (the `:108-110` rule: inside `baseOptions` it is ignored). The segmenter's `canvas` variable is untouched |
| `_b` P2 | "A lost landmark context rebuilds that family on the CPU in place" | withdrawn: see "Lost context" |
| `_f` | "On the CPU delegate the GPU does none either" | per run and per task: one 1280×720 upload, GPU pre-processing, one sync readback. "The mask period stays 28 ms" becomes a claim to measure (rule S-R1) |
| `_f` | "One `canvas` variable per worker instance is enough" | the points worker holds one canvas per task: 2 (Variant C: 1) |
| `_g` | "CPU delegate: there is no context" | see "Lost context" |
| `_e`, `_h`, `_j` | "`:110` untouched on CPU" | A: 2 more contexts inside the mask worker. B: 2 in the points worker; the mask worker's `:110-111` do not change. C: 1 |
| `_j` | (new row) GPU work per run on the CPU delegate | A: yes, inside the mask host's period. B and C: yes, in the lane's own thread, in the shared GPU process |

## Lost context (rev 2, both delegates)
- Before each run the points worker polls each task's context with `isContextLost()`. This is how `:248` polls the segmenter's context through `lost()` (`:111`).
- The poll reads a context only after its task's first run. The library makes the context; the worker never does.
- A lost context: the worker answers `error` ("points context lost: hands"). The points lane takes the one failure path (`fail()`, `camera.ts:247-260`): terminate, then respawn by `retryAt` (at once after the first failure, then at most once per `RETRY_MS`). The new worker makes new contexts.
- No rebuild in place and no CPU fallback branch. The start delegate is already CPU, and the lane's failure path exists.
- The mask lane is not touched: its own host, its own `canvas`, its own `fallback()`.
- Probe: `glloss@N` in a points worker loses the hand task's context (the `:133` pattern).
- Why `lost()` must cover these contexts: without an own canvas the context is private to the library. A loss then gives empty results and no error until RECYCLE (30 min).
- Whether a detect call throws or returns nothing after a loss is spike output M4. The poll covers both cases. Rule S-R4 sends the design back if the poll cannot see the loss.
- Variant A: the same loss sits inside the mask worker, where an `error` fails the mask host. A would need a rebuild in place. This is one more point for B.

## What C1 changes in the comparison
- B's edge over A is smaller than `_j` said: CPU landmarks use the GPU in every variant.
- The pick does not flip (skeptic §3). In A the landmark time sits inside the mask host's period, so the picture halves by construction. In B the cost is contention only. Rule S-R1 measures it, and `runBits` can thin it without a change to the mask path.

## New gap
G14: Chrome's cap on live WebGL contexts, and whether a worker's contexts count against the page's. The lanes add mask 1 + points 2. A RECYCLE swap doubles a lane's contexts while the new host inits. The page's own contexts were not counted here. Default: spike M9 recycles both lanes at once and watches for a lost context. No number is assumed.
