# Design response: camera point tracking · part e: §R2 the pure lane module, node tests (C2), 2 of 2

## The pure module (rev 2 of `_f` "The lane (page side)")
The `Lane` record of `_f` stays. What changes: it lives in its own file, with no GL, no DOM and no worker import. `spawn` and the clock are injected. This is the `host.ts` pattern ("two pure seams, testable in node", `host.ts:1-2`).

```ts
// camera/lane.ts (pure)
export interface Host extends HostClock { w: Pick<Worker, 'postMessage' | 'terminate'>; ready: boolean; inFlight: number }
export interface Lane {
  slot: Host | null; next: Host | null; leaving: Set<Host>
  failAt: number | null; nextSpawnAt: number; lastRetryAt: number | null
  wanted(): boolean; recycleMs(): number
  spawn(now: number): Host                // camera.ts: new SegmentWorker + init
  onData(h: Host, m: FromWorker): void    // onMask · onPoints
  onStop(): void                          // mask: resetMask() · points: every `want` false
  onFail(why: string): void               // mask: cam.error · points: a notice
}
export function life(l: Lane, now: number): void                           // today's hostLife (:277-314)
export function fail(l: Lane, h: Host, why: string, now: number): void     // :247-260
export function retire(l: Lane, h: Host): void                             // :240-243
export function accept(l: Lane, h: Host, m: FromWorker, now: number): void // today's onMsg (:316-327)
export const idle: (l: Lane) => boolean // no slot, no next, nothing leaving

// camera/host.ts, beside shows()
export function route(mask: Host | null, points: Host | null, align: boolean): { mask: boolean; points: boolean; show: boolean }
```

- `leaving` is one set per lane (rev 1: one shared set), so `idle()` is per lane. `tick()` returns early only when both lanes are `idle()` (today's test at `:407` reads one lane).
- `route()` is the frame rule of `upload()` (`:486-505`):
  - `show`: true with no ready mask host; else `shows(align, mask.inFlight !== 0)`. It reads the mask host only.
  - `mask`: the mask host is ready and idle.
  - `points`: `show` and the points host is ready and idle. So a points result always belongs to a shown frame.
- RECYCLE's incoming host keeps its rule inside `upload()` (`:499`, `:502`): it is the lane's own business.
- What stays in `camera.ts`: GL, `resetMask()`, `onMask`, `onPoints`, `send()`, `upload()`, the counters of `camMask`.
- The file layout of `_g` gains one row: `src/camera/lane.ts` (new) + `lane.test.ts`. `camera/host.ts` gains `route()`.

## Node tests (proposed IDs; the test-architect may renumber)
Each test drives `life()` / `accept()` with a fake clock and fake hosts (`w` = two spies).

| ID | pins (today's rule) |
|---|---|
| T-LANE1 | K-1: `fail()` terminates at once and clears `inFlight`; a failed incoming host leaves the serving host alone |
| T-LANE2 | N-3: no spawn before `nextSpawnAt`; a respawn at once after the first failure, then at most one per `RETRY_MS` |
| T-LANE3 | K-1 rule 4: `STUCK_MS` after a failure with no good reply, `onStop()` runs once |
| T-LANE4 | K-6: an idle host is terminated at once; a busy one on its reply or by the watchdog; a straggler's message is dropped |
| T-LANE5 | K-3, K-11: wanted spawns one host; not wanted retires both hosts and calls `onStop()` |
| T-LANE6 | D2: the incoming host swaps in at its first reply; its first data is dropped; a stalled incoming host fails alone |
| T-LANE7 | `route()`: a busy points host never changes `show` (regression 1); no ready mask host: every frame shows; no points clone of a frame that is not shown |
| T-LANE8 | not wanted: the lane retires; `idle()` is false while a busy host is leaving and true after its reply (regression 2) |
| T-LANE9 | two lanes: a points failure calls the points `onFail` only; the mask lane's `slot`, `failAt` and retry window do not change |

- T-LANE1–6 land with the move and run against the mask lane's wiring only.
- T-LANE7–9 land with the points lane.

## Ponytail check
- The record has two users at once (mask, points), and a third if rule S-R2 fires (a lane per family). It is not an interface with one implementation.
- No new layer: the functions are today's `hostLife`, `fail`, `retire` and `onMsg`, moved and given their state as an argument.
