# Skeptic: camera point tracking, part d: §1 Findings (part 4), §2 Checked and holding

| ID | sev | claim | evidence | failure scenario | falsification | recommended change |
|---|---|---|---|---|---|---|
| C10 | LOW | Points scenes stay in the director's playlist with no camera | `library.ts:65-67` `needsCamera`: only `native/camera`, `native/outline` and masked layers; `:210` `camLive \|\| !needsCamera(d)` | No camera live: the director plays a points toy scene with every point effect at `on` = 0, an empty layer | Node: `needsCamera` on a toy doc that reads `// @channel0 hands` returns false | `needsCamera` is true for toy channels `hands` / `face` (and `camera` / `mask`) and for point-source bindings |
| C11 | LOW | `pinch` and `grip` from 2D image distances change with the hand's turn. The result already has metric 3D points | P6: the tip gap ÷ wrist → landmark 9, both in frame pixels. Research §2: HandLandmarker gives image xyz + world metres | An open hand turned edge-on: the wrist → 9 length shortens about 2× in the image, `pinchL` crosses .5 with no pinch, a trigger fires | Clip: turn an open hand 0 → 70°, log `pinchL` | Compute `pinch` / `grip` from `worldLandmarks` (2·21·3 more floats in P3) |
| C12 | LOW | The spike's by-eye L1 check is confounded by the R0 filter: at β 0 and `fcmin` 1 Hz the One Euro is a plain 1 Hz one-pole (τ ≈ .16 s) | D8; `_c` knobs; `_k` "Do the lines slide off the fingers (lever L1)?" | The filter alone puts the lines ≈ 16 cm behind a hand at 1 m/s. L1 (prediction) is then built for a lag that tuning removes | Judge L1 only after the research §4 procedure: β raised until the fast-move lag goes | Order the spike: tune β first, then the L1 look |

## §2 Checked and holding
- B over A: under ALIGN a frame shows only when the mask host is idle (`host.ts:32`, `camera.ts:500-503`). In A, 28 ms + L > 33.3 ms halves the picture, the mask and the points. Holds.
- VideoFrame ownership: one clone per idle host (`camera.ts:501-502`), at most one in flight per host (`inFlight`). The worker closes it in `finally` (`segment.worker.ts:258`), in the fault path (`:137`) and before init (`:243`). A crashed host stays busy, so at most one frame leaks per failure. Holds if the points branch keeps the `finally`.
- Lane isolation by design: own worker, own watchdog, own `fail()` and retry window; `cam.error` stays the mask's. Holds on paper; the code guard is C2.
- Opt-in: `usePoints` follows `use()` (`users.ts:6-17`). Library tiles claim nothing (`live.ts:582`, `!own`). `prepare()` (`app.ts:635`) takes the next scene's claim early, so a cut keeps the worker. Holds.
- Model load at init: before the first reply `INIT_MS` (10 s) applies, so a slow first run cannot trip `STUCK_MS` (`host.ts:17-19`). Holds.
- Page context loss: the page reloads (`app.ts:102-112`). Nothing survives and no restore hook is needed; the `_g` row is moot.
- Flash through bindings: `boundStep` runs `flashGate` last (`live.ts:852`, `post.ts:50-62`); toy output passes the toy or scene limiter (`live.ts:579`, `:949`). Holds for steps; the swing gap is C3.
- Textures: `FACE_LANDMARKS_TESSELATION` has 2556 edges and `HAND_CONNECTIONS` 21 (counted in `vision_bundle.mjs`), so the face texture is 2556 × 2. WebGL2's floor for `MAX_TEXTURE_SIZE` is 2048: ⚠️ check ≥ 2556 at build on each target GPU (not queried here).
- Page cost per message: one clone, `step` on 126 values, two `texSubImage2D` (21 × 3; one 2556-wide row), `fill` on 15 keys. No per-frame allocation besides the transferred buffers. Holds.
- Overlay conflict: its plan changes `camera.ts` only in `timed()` (plan `_i`:32-35). Want / shown / held live in its new `overlay.ts` (plan `_c`:24, `_f`:10-11), and it does not change `users.ts`. No textual conflict with the `Lane` refactor; R-B7's order holds. Cross-epic hooks: the follow claim (P9) and the still guard (C7).
- Light: CPU landmarks still load the GPU less than the GPU delegate. C1 changes the size of the gain, not its sign.
- I-OV1 (P9): points never touch `k`. Frame follow moves a lit plate, which is light outside `k`: the overlay's later follow change needs its own slew limit.
