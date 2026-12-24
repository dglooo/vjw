# plan_multicam · CP2 — dark foundations (no change for one camera)

Part of `agents/planner/plan_multicam.md`. Rules: `plan_multicam_rules.md` §1. Sources: response §1 (C1, C2, C7, C8, C12), §2 M1, §7; STATE rulings N2, O2, O4. Lane A = S2.1, S2.6. Lane B = S2.2–S2.5.

## Steps

### S2.1 [x] Flash budget: two held slots for a waiting take (N2 option 2, O2, O4)
Invoke the `ponytail` skill (full) before writing code.
- **Goal.** The budget can keep two slots for a take. Nothing sets them yet, so today's output is bit-identical.
- **Files.** `web/src/gl/post.ts` (`admitOnset` :45–50, `flashGate` :58–66, `boundStep` :86) · `web/src/gl/post.test.ts`.
- **Contract.**
  ```ts
  export const held: { n: number } // 0; 2 while a take waits and until 0.1 s after its cut
  export function admitOnset(onsets: number[], t: number, cap = WCAG, own = false): boolean // while onsets.length < cap − (own ? 0 : held.n)
  export const admitTake: (onsets: number[], t: number) => boolean // admitOnset(onsets, t, WCAG − 1, true): the drop's slot stays free
  export function flashGate(y, s, onsets, t, cap = WCAG, prepaid = false, own = false): number // passes `own` on
  // boundStep: own = x.b.source === 'drop'
  ```
- **Behaviour.** While `held.n` is 2: a `drop` binding admits against the full cap. The take admits while fewer than 2 onsets lie in the closed 1 s. Every other admission gets 1 per closed 1 s. The total stays ≤ 3. A drop and a take share a boundary when ≤ 1 onset is in the window; if only one fits, the drop is admitted and the take waits (O4).
- **RED first.** T10 against today's `admitOnset`: with a take in the window ≥ 1 % of the drops are refused.
- **Tests.** T10 and T11 in `post.test.ts -t 'camera take'`. The take is a short model inside the test: `held.n = 2` from the press to cut + 0.1 s, the cut is `admitTake`. T10's control arm = one held slot and drops at `cap − 1`. `afterEach` resets `held.n`. One more arm records the numbers at `DONOR_WCAG` (Q3). T11's release arm runs again on the real `takeStep` in S4.3.
- **Out of scope.** `takeStep`, `scenes/stageMask.ts` (Q4), `gl/live.ts`. **Depends on:** nothing.

### S2.2 [x] `Ring.cut` and the three ring natives (C2, M1) — lane B
Invoke the `ponytail` skill (full) before writing code.
- **Goal.** A ring empties when the camera generation changes, so no reader shows the old angle.
- **Files.** `web/src/scenes/history.ts` (`Ring` :20, `ring()` :23–46, the three `draw`s that pass `uFilled` at :101, :151, :195) · `web/src/scenes/history.test.ts`.
- **Contract.** `export interface Ring { /* as today */ cut(key: number): boolean }`. It returns true when `key` differs from the last call, and then sets `filled = 0`.
- **Behaviour.** `rgbaDelay`, `timeMachine` and `slitScan` call `r.cut(clipStatus().generation)` first in `draw` (import as `scenes/blackBox.ts:3, :97`). The readers already pass `r.filled || 1`, so the next frame shows the live input. Add a `ponytail:` comment: the ring also restarts on a layer without the camera (accepted, P9); the upgrade is a per-layer key.
- **RED first.** T14: a new key returns true and leaves `filled` 0.
- **Tests.** T14. The test mocks `../camera/camera`.
- **Out of scope.** Persistent shader buffers in `gl/live.ts` (class E, P9). **Depends on:** nothing.

### S2.3 [x] Infernal Echo and Cosmic Portal (C2, C7) — lane B
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/scenes/echo.ts` (state :325, box ease :335–342, `out` :357, copies loop :374, `uWas` :382) · `web/src/scenes/portal.ts` (state :382, box ease :394–401) · `echo.test.ts` · `portal.test.ts`.
- **Behaviour.** Infernal Echo: first in `draw`, `if (r.cut(generation))` clears both `fig` targets and both `trail` targets and sets `gone = Infinity`. Read `out` (the engine's target, :357) before the clear and bind it again after (recheck condition 6). In that frame the copies loop draws 0 copies. Cosmic Portal: a generation change sets `gone = Infinity`, so the first seen box snaps.
- **RED first.** T15 with a GL stub that logs draw and clear order: today's loop draws stale copies. T16: today the box eases from the old place (τ 0.5 s).
- **Tests.** T15, T16.
- **Out of scope.** Iris Core, Short Circuit, Black Gravity (they hold, response §3). **Depends on:** S2.2.

### S2.4 [x] Face Cuts stays bright until its first lock (C1) — lane B
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/scenes/faceCutsMotion.ts` (:11–28) · `web/src/scenes/faceCuts.ts` (the `motion(…)` call :90, the light factor :141) · `faceCutsMotion.test.ts`.
- **Contract.** `(dt, bpm, cut, reply, build, drop, bass, face?, generation?: number) => { groups, time, trigger, join, overlap, light: number }`.
- **Behaviour.** A changed `generation` sets `fresh`; `face.on === 1` clears it. While `fresh`: `light` is 1, `ready` is true, `join` × 1, and the framing still follows `face.on`. Otherwise `light` is today's factor from `faceCuts.ts:141` (`lock ? .08 + .92 * follow : 1`), which moves into the motion. A new instance is not `fresh`. With `generation` omitted or constant the output is today's, bit for bit.
- **RED first.** T13: a generation change with `on` 0 gives light .08 today.
- **Tests.** T13. T06 for this module: before the first edit, record 600 frames of output at the step's base commit and pin the checksum; after the edit the values are identical (`Object.is`) with `generation` omitted and with a constant one.
- **Depends on:** nothing.

### S2.5 [x] Echo Skin and Alter Ego: `cut` clears the pose ring only (C8) — lane B
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/scenes/echoSkinMotion.ts` (:31–44) · `web/src/scenes/echoSkin.ts` (:201–202) · `web/src/scenes/alterEgo.ts` (:126–128) · `echoSkinMotion.test.ts`.
- **Contract.** `(time, bpm, drop, input, tracking?, follow?, pace?, fxTime?, cut?: number)`.
- **Behaviour.** A changed `cut` clears `ring`, `i` and `sampled` only. Both scenes pass `clipStatus().generation` as `cut`, drop the stream id from `source` and no longer import `video`.
- **Changed during implementation:** the scenes pass the generation only while a face is tracked; otherwise the second head would jump and freeze on every camera off or re-pick. A re-pick from the panel still restarts Echo Skin's drop, as before.
- **RED first.** T17: with today's `source` key a take resets `age`, `high` and `swap`, and two crops of one device do not clear the ring.
- **Tests.** T17. T06 for this module, as in S2.4.
- **Depends on:** nothing.

### S2.6 [x] Points `cut()`, overlay accept rule, `clipStatus().take` (C12c, design MC3.7)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/camera/points.ts` (`reset` :134–142) · `web/src/camera/overlay.ts` (`checkPicture` :271–287) · `web/src/camera/camera.ts` (`clipStatus` :283–294, one field) · `points.test.ts` · `overlay.test.ts`.
- **Contract.** `export function cut(s: PointsState): void` = `reset(s)`, then `on = 0`, `dir = 0`, `seen = 0` on every slot. `clipStatus()` gains `take: number`: the generation made by the last warm take. It is −1 until S3.3 sets it.
- **Behaviour.** `checkPicture`: a generation change with `s.take === s.generation` and a ready picture is not a change, and `appliedSource` follows it. So a `full` look keeps k = 1 through a take. A `cut` look falls at once as today and returns ≥ GAP later.
- **RED first.** T29 with a stubbed `clipStatus` whose `take` equals the new generation: today the `full` look falls to 0.
- **Tests.** T29 (`overlay.test.ts -t take`). `points.test.ts`: after `cut()` every slot has `on` 0, `dir` 0, `seen` 0 (the pure half of T21).
- **Out of scope.** `applyAngleMask()` (S6.3). **Depends on:** nothing.

## Frozen contract (CP2)
`held`, `admitOnset(…, own)`, `admitTake`, `flashGate(…, own)` · `Ring.cut(key)` · the two motion signatures above · `points.cut(s)` · `clipStatus().take`.

## Demo (CP2)
`cd web && npm run dev`, one camera: every scene and key behaves as before. Two accepted differences are visible. After the camera is switched off and on, RGBA delay, Time machine and Slit scan restart. After a camera re-pick, Face Cuts stays bright until its first lock.
