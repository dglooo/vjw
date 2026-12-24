# plan_multicam · CP4 — take logic (no UI yet)

Part of `agents/planner/plan_multicam.md`. Rules: `plan_multicam_rules.md` §1. Sources: response M2, M3, M6, §7; recheck conditions 1, 2, 5, 6; STATE rulings N1, N2, O3, O4. Lane B = S4.1, S4.2 (pure). Lane A = S4.3, S4.4.

## Steps

### S4.1 [x] Angle list model: parse, stored form, fallback, state (pure) — lane B
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/camera/angles.ts` (new) · `web/src/camera/angles.test.ts` (new, with `vi.mock('./camera')`).
- **Contract.**
  ```ts
  export interface Angle { name: string; source: SourceRef | null; enabled: boolean; crop: Crop; mirror: boolean; mask?: { edge: number; softness: number } }
  export type Timing = 'now' | 'beat' | 'bar'
  export interface AngleList { v: 1; angles: Angle[]; main: number; timing: Timing } // ≤ 4 angles
  export type AngleState = 'off' | 'opening' | 'warm' | 'stalled' | 'missing' | 'failed'
  export function parseAngles(raw: string | null, legacyId: string | null): AngleList // strict, never throws
  export function stored(l: AngleList): AngleList // file sources → null (M6)
  export function fallback(l: AngleList, air: number, lost: boolean, warm: (i: number) => boolean): number | 'off' | null
  export function angleState(a: Angle, deviceIds: readonly string[], status: ReturnType<typeof sourceStatus>): AngleState
  ```
- **Behaviour.** `parseAngles`: a valid list → the list. Absent or invalid (`v` ≠ 1, more than 4 angles, a crop value outside the `frameSettings.ts:7–8` ranges, a bad `main` or `timing`) → one angle from `legacyId` (enabled, identity crop, mirror on, main 0, timing `now`), or an empty list. It writes nothing. `fallback`: not `lost` → `null`; main warm and not on air → `main`; else `'off'`; never another standby. `angleState`: not enabled → `off`; no source, or a device id that is not in `deviceIds` → `missing`; `status.fail` → `failed`; `ended` → `missing` (device) or `failed` (file); else the source state.
- **RED first.** T04: a fallback that picks a warm standby while main is cold.
- **Tests.** T01 · T04 · the pure half of T19 (`stored` never returns a file source).
- **Out of scope.** Takes, storage writes, the store. **Depends on:** S3.1 (types).

### S4.2 [ ] `press` and `stepTake`: pending, due, hold, commit (M2 rev 2, pure) — lane B
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/camera/angles.ts` · `angles.test.ts`.
- **Contract.**
  ```ts
  export const HOLD_AHEAD = 0.5, TAKE_GAP = 0.4, HOLD_AFTER = 0.1 // s
  export type Pending = { angle: number; beat: number; bar: number; forced: boolean }
  export interface TakeIn { t: number; sync: Sync; timing: Timing; air: number; warm(i: number): boolean; last: number; admit(): boolean }
  export function press(p: Pending | null, angle: number, i: Pick<TakeIn, 'sync' | 'air'>): Pending | null
  export function stepTake(p: Pending | null, i: TakeIn): { pending: Pending | null; commit: number | null; hold: boolean; refused: boolean }
  ```
  `last` is `gate.last` as it was before this frame's write (N3).
- **Behaviour.**
  1. `press`: the last press wins. A press for the angle on air returns `null`. A take never expires.
  2. Due: timing `now`, a forced take, or `sync.bpm === 0` → at once. `beat` or `bar` → the frame where `⌊sync.beat⌋` or `⌊sync.bar⌋` differs from the stored value. A grid reset counts.
  3. `hold` is true from `HOLD_AHEAD` before the predicted boundary (beats left × 60 / `sync.bpm`, computed again every frame). For a `now` take and a forced take it is true from the press.
  4. When due and the target is not warm: `refused` true, `pending` null, the air does not change (R7).
  5. When due and warm: commit only if `t − last ≥ TAKE_GAP` and then `admit()` returns true. Call `admit()` last and at most once per frame. If either test fails the take stays pending: a quantised take stores the new `⌊beat⌋` / `⌊bar⌋` and waits one boundary; a `now` or forced take tries again on the next frame.
  6. A pending take to the angle on air is legal here (S6.2 uses it for a view edit).
- **RED first.** T02: a beat take that commits on the press frame.
- **Tests.** T02 · T08 (a bpm step 128 → 174; a gate closed for 6 s: still pending, 0 expiries).
- **Out of scope.** Forced bookkeeping, `gate` writes, `held`. **Depends on:** S4.1.

### S4.3 [ ] `takeStep` on the shared light record (M2.2–M2.3, N3, N6)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/camera/angles.ts` · `angles.test.ts` · `web/src/lightGate.ts` (header comment :1–13: add rule 6) · `web/src/lightGate.test.ts` (T-LG1 :177–204).
- **Contract.**
  ```ts
  export function setList(l: AngleList): void // tests now; S5.1 calls it at Start
  export function takeAngle(i: number): void  // keys, pads, UI: pending = press(pending, i, …)
  export function takeMain(): void            // takeAngle(list.main)
  export function takeStep(t: number, gate: LightGate, sync: Sync, admit: () => boolean): void
  ```
- **Behaviour, per frame, in this order.** (1) With fewer than 2 angles and nothing pending: `held.n = 0`, return; the one-camera path writes nothing. (2) `const last = gate.last`. (3) `r = stepTake(pending, { …, last, admit })`, then `pending = r.pending`. (4) `if (r.hold) gate.last = Math.max(gate.last, t − TAKE_GAP)`. (5) On a commit call `air(key, view, { t, gate })`; true → the angle is on air and `cutAt = t`; false → the shot stays. (6) `held.n = pending || t < cutAt + HOLD_AFTER ? 2 : 0`. `takeAngle` ignores an index that has no angle.
- **RED first.** T09: with the write of step 4 before the read of step 2, ≥ 50 % of bar takes are late at page time 600 s.
- **Tests.** T07 (real `admitOnset`, `flashGate`, `turn`, points `tick`, overlay step; the control arm holds no slot) · T09 (page times 0.5, 10, 600, 1200, 7200 s) · T12 · the release arm of T11 (a non-drop at cut + 0.12 s is admitted). T12 carries the one declared assertion edit, at `lightGate.test.ts:203`: a take needs ≥ 0.4 s before it, every other start ≥ 0.5 s, never 4 starts in 1.16 s.
- **Out of scope.** Failover (S4.4), the store, keys. **Depends on:** S4.2, S3.3, S2.1.

### S4.4 [ ] Forced take to main: failover through the same gates (M3, N1, N8, O3)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/camera/angles.ts` · `angles.test.ts`.
- **Contract.** `const LOST_STARVE = { file: 1, device: Infinity } // s, knob (Q5)`. No new export.
- **Behaviour, inside `takeStep`, before step 3.** `lost` = the status of the source on air is `ended`, or `muted`, or `starve ≥ LOST_STARVE[kind]`. `f = fallback(list, air, lost, warm)`.
  - `f` is a number: on the first lost frame a forced take to `f` replaces any pending take. On later frames it is set again only when nothing is pending. So a press after the loss replaces it, and a refused press for the dead angle brings it back on the next frame (O3). While a forced take waits, call `holdAir()` every frame.
  - `f` is `'off'`: state `ended` → `closeSource(key)`, today's no-camera state. `muted` or starved → nothing; the source stays open (N1).
  - `f` is `null`: a forced pending take is cleared.
  - `air(main)` returns false: the forced take stays pending and tries again while main is warm. The camera is never closed while main is warm (N8).
  - A take to an angle that is not enabled or has no open source is refused. A take never calls `openSource` (R7).
- **RED first.** T05: a forced take that is set once is lost after a refused press, and the dead angle stays on air.
- **Tests.** T05 (on `takeStep`, with `./camera` mocked) · T28b (a take to a disabled angle: 0 opens; `air(main)` false while main is warm: a retry every frame, no close).
- **Out of scope.** UI, storage. **Depends on:** S4.3, S3.2.

## Frozen contract (CP4)
`Angle`, `AngleList`, `Timing`, `AngleState`, `Pending`, `TakeIn`, `parseAngles`, `stored`, `fallback`, `angleState`, `press`, `stepTake`, `setList`, `takeAngle`, `takeMain`, `takeStep`, `HOLD_AHEAD`, `TAKE_GAP`, `HOLD_AFTER`. Later callers (release 2) use `takeAngle` only.

## Demo (CP4)
Nothing new on screen. `cd web && npm run dev`, one camera: as CP3. The lead shows `cd web && npx vitest run src/camera/angles.test.ts src/lightGate.test.ts src/gl/post.test.ts` green.
