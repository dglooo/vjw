# Plan: camera point tracking · part c: checkpoints CP0–CP2

## Checkpoints
The role rule "CP1 = the thinnest end-to-end slice" yields to the brief's guard order (rev 2 C2). The first end-to-end slice (camera in → a point on the stage) is CP4.

### CP0 Baseline: S-R1 rerun + row `lane-pin` (S0.0, S0.1). No product change
The lead runs, on an idle M4:
```
# S0.0, from the spike worktree
cd /Users/shaixee/Codered/Veejay-Wizard/.claude/worktrees/agent-a32031db71243e1a4/web && node scripts/overlay-runner.mjs pts-rate --port 5191 --rows both1,both2,hands,handsGPU
# after the S0.1 merge, from web/
GATES
node scripts/overlay-runner.mjs selftest
node scripts/overlay-runner.mjs smoke
node scripts/overlay-runner.mjs lane-pin --capture
node scripts/overlay-runner.mjs lane-pin
node scripts/overlay-runner.mjs lane-pin --control
git tag lane-base
```
- PASS: every row exit 0. `lane-pin` on the tree of its own base shows the noise floor. Exit 1 on `nearBase` alone = the machine is not idle: UNKNOWN, run again.
- S0.0's verdict: part `_e`. It does not block S0.1–S3.3.

**Frozen contract**
- Row `lane-pin [--capture] [--control] [--root <web dir>]`. JSON: `checks { steady, throw30, cutAway, recycle, dead, nearBase }`, `maskFps`, `picFps`.
- Base file `scratchpad/overlay-runner/lane-pin/lane-pin.base.json`. Tag `lane-base` = the tree it stands for. If `scratchpad/` is wiped, the lead captures again with `--root` on a worktree of `lane-base`.

**User-verifiable demo:** `npm run dev`: nothing changed. The proof is the lead's rows.

### CP1 The move alone (S1.1, S1.2)
The lead runs, on an idle M4, back to back:
```
GATES
node scripts/overlay-runner.mjs lane-pin --capture --root <worktree of lane-base>/web
node scripts/overlay-runner.mjs lane-pin
node scripts/overlay-runner.mjs lane-pin --control
node scripts/overlay-runner.mjs pin
node scripts/overlay-runner.mjs smoke
git tag lane-cp1
```
- PASS: all exit 0. Under `web/src` the commits of S1.1 and S1.2 touch only `camera/camera.ts`, `camera/lane.ts`, `camera/lane.test.ts`.

**Frozen contract** (`camera/lane.ts`, pure: no GL, no DOM, no worker import; rev 2 `_response_e`)
```ts
export interface Host extends HostClock { w: Pick<Worker, 'postMessage' | 'terminate'>; ready: boolean; inFlight: number }
export interface Lane {
  slot: Host | null; next: Host | null; leaving: Set<Host>
  failAt: number | null; nextSpawnAt: number; lastRetryAt: number | null
  wanted(): boolean; recycleMs(): number
  spawn(now: number, incoming: boolean): Host   // S1.2 seam: false = the slot, true = the incoming host
  onSwap(now: number): void                     // S1.2 seam: right after D2's swap
  onData(h: Host, m: FromWorker): void
  onStop(): void
  onFail(why: string): void
}
export function life(l: Lane, now: number): void
export function fail(l: Lane, h: Host, why: string, now: number): void
export function retire(l: Lane, h: Host): void
export function accept(l: Lane, h: Host, m: FromWorker, now: number): void
export const idle: (l: Lane) => boolean
```

**User-verifiable demo:** `npm run dev` → Camera on → a camera scene (`emerald gate`) → cut to a scene without the camera and back. The picture, the mask and the cut look as before.

### CP2 The pure points core (S2.1–S2.6). No worker, no lane
The lead runs: GATES. No runner row.

**Frozen contract** (times in seconds)
```ts
// camera/users.ts
export const HANDS = 1, FACE = 2
export function usePoints(need: number): () => void
export function setPoints(on: boolean): void   // the switch gate; starts off
export const need: () => number                // 0 while off
// camera/points.ts
export const RAMP = .2, GAP = .5, GRACE = .1, SEEN = 2
export type PointsMsg = { type: 'points'; id: number; ms: number; hands?: Float32Array; handed?: Uint8Array; score?: Float32Array; world?: Float32Array; face?: Float32Array; mouth?: number }
export function create(): PointsState
export function step(s: PointsState, m: PointsMsg, t: number, w: number, h: number): void
export function stop(s: PointsState): void
export function tick(s: PointsState, now: number, dt: number): boolean // true: an `on` moved
export function fill(s: PointsState, xf: ArrayLike<number>, out: Sources): void
export function setEdges(s: PointsState, hand: ArrayLike<number>, face: ArrayLike<number>): void
export function pack(s: PointsState, hands: Float32Array, face: Float32Array): void
export function anchor(s: PointsState): { x: number; y: number; size: number; on: number }
export function runBits(need: number, profile: Profile, k: number): number
// bind.ts
export function level(type: 'bool' | 'event', y: number, held?: boolean, h?: number): [value: boolean, held: boolean]
export const pointBits: (source: string) => number // HANDS, FACE or 0
```
- 15 source ids (design `_c` P6) in the groups `hands` and `face`.

**User-verifiable demo:** `npm run dev` → the Panel → a binding's source list shows the groups `hands` and `face`. Every value rests at idle. Nothing else changed.
