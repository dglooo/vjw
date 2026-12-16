# Plan: camera point tracking · part f: steps S1.1, S1.2 (CP1, the move alone)

No points code in either step (rev 2 `_response_d`: a change that mixes the move and the points lane is not accepted).

### S1.1 [x] The pure lane module + T-LANE1–6
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** today's mask-lane life as a pure module that takes its state as an argument.
- **Files:** `web/src/camera/lane.ts` (new), `web/src/camera/lane.test.ts` (new). `camera.ts` is not edited in this step.
- **Behaviour:** the CP1 contract (part `_c`). The bodies are copies of `camera.ts` (fc0d389): `life` = `hostLife` (:277), `fail` = `fail` (:247), `retire` = `retire` (:240), `accept` = `onMsg` (:316) with `l.onData(h, m)` in place of `onMask`. The state `slot`, `next`, `leaving`, `failAt`, `nextSpawnAt`, `lastRetryAt` (:213-222) becomes fields of `l`. `spawn`, `recycleMs`, `wanted`, `onStop`, `onFail` are injected. `resetMask()` becomes `l.onStop()`. `cam.error = …` becomes `l.onFail(why)`.
  - `Host` keeps every field of today's host record. `leaving` is one set per lane. `idle(l)` = no slot, no next, nothing leaving.
  - Imports: `host.ts` (`stalled`, `retryAt`, the knobs) and the type `FromWorker` only. No GL, no DOM, no worker import.
  - No new branch and no changed order. Each line that differs from `camera.ts` by more than the `l.` prefix or an injected call is listed in the report.
- **Tests** (Vitest, `lane.test.ts`; a fake clock, fake hosts with `w` = two spies; rev 2 `_response_e`):

| ID | pins |
|---|---|
| T-LANE1 | K-1: `fail()` terminates at once and clears `inFlight`; a failed incoming host leaves the serving host alone |
| T-LANE2 | N-3: no spawn before `nextSpawnAt`; a respawn at once after the first failure, then at most one per `RETRY_MS` |
| T-LANE3 | K-1 rule 4: `STUCK_MS` after a failure with no good reply, `onStop()` runs once |
| T-LANE4 | K-6: an idle host is terminated at once; a busy one on its reply or by the watchdog; a straggler's message is dropped |
| T-LANE5 | K-3, K-11: wanted spawns one host; not wanted retires both hosts and calls `onStop()` |
| T-LANE6 | D2: the incoming host swaps in at its first reply; its first data is dropped; a stalled incoming host fails alone |

- **Done:** GATES. Each test fails under one mutant of its rule (the report lists the mutants tried).
- **Depends:** S0.1 merged and CP0 passed (the base exists before any lane code).
- **npm deps:** none. **Donor:** none.
- **Changed during implementation:** the bodies are copies except six mask-only lines that write `camMask` / `camHost` (camera.ts today: `fail` :259, `hostLife` :298-299, :304, :308, :314, `onMsg` :324-327). The frozen contract has no seam for them and `lane.ts` cannot import camera.ts, so they are not in `lane.ts`; the `ready` branch lost its `if (h === slot)` block. S1.2 must re-home them in camera.ts (`lane-pin` reads `recycleCount`, `model`, `readyAt`): seam-free options are in the S1.1 coder report.

### S1.2 [x] `camera.ts` runs its mask lane through `lane.ts`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** one copy of the lane life. `camera.ts` keeps GL, `resetMask()`, `onMask`, `send()`, `upload()` and the `camMask` counters.
- **Files:** `web/src/camera/camera.ts`. `lane.ts` only if a seam is missing (the report says which).
- **Behaviour:**
  - Delete the module state at :213-222 (not `nextId`) and the bodies of `retire`, `fail`, `hostLife`, `onMsg`.
  - One record `const mask: Lane`: `wanted: () => count() > 0 && cam.live`, `recycleMs: () => camHost.recycleMs`, `spawn` = today's `spawn` body (:226), `onData: onMask`, `onStop: resetMask`, `onFail` = today's `cam.error` write.
  - `tick()` (:406) calls `life(mask, now)`. Its early return reads `idle(mask)`. The worker's `onmessage` and `onerror` call `accept` and `fail` with `mask`.
  - `upload()` (:486) reads `mask.slot` and `mask.next`. Its frame rule does not change: it still calls `shows()`. `route()` comes in S3.2.
  - `camMask`, `camStat`, `camHost` and `__cam` keep their fields and meanings: `lane-pin` reads them.
- **Tests:** none new (T-LANE1–6 pin the module; `camera.ts` has no node test, rev 2 `_response_d`). The guard is the browser row.
- **Done:** GATES. In the coder's worktree: RUN `lane-pin --capture` exit 0 (the five checks on the moved code). The report gives the mask fps and the picture fps. The base comparison (`nearBase`) is the lead's, at CP1, on an idle machine.
- **Depends:** S1.1.
- **npm deps:** none. **Donor:** none.
- **Changed during implementation:** two seams in `lane.ts` (the CP1 contract grows by them; the fake lane gets `onSwap`, T-LANE6 pins both). `spawn(now, incoming: boolean)`: camera.ts's spawn sets `camMask.model` for the slot and logs "recycle started" for the incoming, with no reliance on the evaluation order of `l.slot = l.spawn(now)`. `onSwap(now)` after D2's swap: `recycleCount++` and the "recycle N is live" log. The no-seam tick placement (after `life()`) was not taken: the two recycle logs swap order when the swap and the next incoming fall in one `life()` call, and a spawn that throws in that call skips `recycleCount++`. `onStop` = `if (!mask.slot)` null `camMask.model`, `ready`, `readyAt`, then `resetMask()` (K-1 rule 4's stop keeps a respawned slot's; with no slot they are null already). `onFail` nulls the three after the `cam.error` write. The `ready` branch runs in `onmessage` after `accept`. `onerror` calls `accept` with an error message, as `onMsg` did, not `fail()`: a retired host's crash would null `next`.
