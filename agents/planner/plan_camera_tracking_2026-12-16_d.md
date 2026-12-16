# Plan: camera point tracking · part d: checkpoints CP3–CP5

### CP3 The points lane (S3.1–S3.4; S3.5 only if S-R1 fails)
The lead runs, on an idle M4:
```
GATES
node scripts/overlay-runner.mjs selftest
node scripts/overlay-runner.mjs smoke
node scripts/overlay-runner.mjs lane-pin
node scripts/overlay-runner.mjs lane-pin --control
node scripts/overlay-runner.mjs points-rate
git tag points-cp3
```
- `lane-pin` (base = the `lane-base` tree) proves the mask lane with the second lane present and not wanted.
- `points-rate`: exit 0 = rule S-R1 holds on the product lane (the S3 row of the gate record takes this JSON). Exit 2 (S-R0 void) = UNKNOWN, run again. Exit 1 on `sr1` = step S3.5.

**Frozen contract**
```ts
// camera/segment.worker.ts (today's fields stay)
export type ModelId = 'synthetic' | 'multiclass' | 'selfie' | 'pose-lite' | 'points'
export type PtsScript = Partial<Record<'handL' | 'handR' | 'face', [seenMs: number, lostMs: number, phaseMs?: number]>>
// init gains:  fam?: number; script?: PtsScript      frame gains:  run?: number
// ready gains: edges?: { hand: Uint16Array; face: Uint16Array }      FromWorker gains: PointsMsg
// camera/host.ts
export function route(mask: HostState | null, points: HostState | null, align: boolean): { mask: boolean; points: boolean; show: boolean } // HostState = { ready: boolean; inFlight: number }
// camera/camera.ts
export const pts: PointsState
export const camPts = { hosts: 0, frames: 0, ts: [] as number[], ms: [] as number[], error: null as string | null }
// camHost gains: ptsScript?: PtsScript; ptsFault: string
// app.ts, __cam gains: pts: () => camPts; idle: () => [boolean, boolean] // mask lane, points lane
```
- Row `points-rate [--arm <s>] [--pin <scale>]`. JSON: `checks { sr0, sr1, idleAfterStop, lossAlone, gpu, fakeCamera }`.

**User-verifiable demo:** `npm run dev`: nothing visible. No switch exists yet, so `need()` = 0. The proof is the lead's rows.

### CP4 The page contract + the switch (S4.1–S4.4)
The lead runs: GATES; RUN `lane-pin`; RUN `pin` (points off: the STABLE scenes hash as before); RUN `smoke`; `git tag points-cp4`.

**Frozen contract**
- `store.camPoints: boolean` (default false), `store.ptsError: string | null`. Key `vjw.camPoints`: `'1'` = on, a missing key = off. `setCamPoints(on)` in `camera/camera.ts`.
- Toy channels `// @channelN hands` and `// @channelN face`. `readsPoints(passes): number` in `fx/toy.ts`.
- `cam.hands` 21 × 3 and `cam.face` 1024 × 4, RGBA32F, NEAREST. Layout: design `_d` P7 + rev 2 `_response_h` "Textures".
- `#include <points>`: `ptHand(hands, side, i)`, `ptFace(face, i)`, `ptEdge(tex, row, e)`, `ptStage(c)`.
- The 15 sources are written into `src` every frame.

**User-verifiable demo:** `npm run dev` → Camera on (a real camera) → Camera menu → "Hand + face points" on → the shader editor (G) → paste the toy of step S4.3. A dot sits on each index fingertip. It fades out when the hand leaves. Bind `pinchL` to a size input in the Panel: a pinch scales it. Switch off: the dot fades and the points worker stops.

### CP5 Playlist rule, test toy, flash rows (S5.1–S5.3; S5.4 optional)
The lead runs, on an idle M4:
```
GATES
node scripts/overlay-runner.mjs selftest
node scripts/overlay-runner.mjs smoke
node scripts/overlay-runner.mjs pin
node scripts/overlay-runner.mjs lane-pin
node scripts/overlay-runner.mjs lane-pin --control
node scripts/overlay-runner.mjs points-rate
node scripts/overlay-runner.mjs points-off
node scripts/overlay-runner.mjs points-off --control
node scripts/overlay-runner.mjs points-sweep
node scripts/overlay-runner.mjs points-sweep --control
git tag points-cp5
```
- PASS: all exit 0. Then S6: the `tester` (AV QA) on the evidence paths. S7 stays UNKNOWN until the user reports.

**Frozen contract**
- `needsPoints(d: SceneDoc): boolean` in `library.ts`. A points scene sits out of the rotation unless the camera is live and the switch is on.
- `web/scripts/points-toy.json`: a standalone scene file for L → Import. It reads `camera`, `hands` and `face`.
- Rows `points-sweep [--control]`, `points-off [--control]`; one more series in `selftest`.

**User-verifiable demo (= the user's S7 check, at a time he picks):** `npm run dev` → Camera on → Camera menu → "Hand + face points" on → L → Import → `web/scripts/points-toy.json` → open it.
- See: lines on the fingers of both hands, lines between the matching fingertips of the two hands, a mesh on the face, over the camera picture.
- A hand that leaves stays lit for ≤ 0.6 s, then fades in 0.2 s. A hand that returns fades in. Nothing flickers.
- Switch off: everything fades, and the toy leaves the playlist rotation.
- With no points scene open, the switch changes nothing on screen.
