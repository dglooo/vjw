# Plan: camera point tracking · part h: steps S2.4–S2.6 (CP2, the pure core 2 of 2)

### S2.4 [x] `points.ts`: the 15 sources and the anchor
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** rule P6 (rev 2 `_response_f` rule 7, `_response_h` C11) and `anchor()` (P9).
- **Files:** `web/src/camera/points.ts`, `web/src/camera/points.test.ts`.
- **Behaviour:** `fill(s, xf, out)` writes the ids of design `_c` P6. `xf` = `cam.xf`: positions are "on the stage as shown" (x 0 left … 1 right, y 0 bottom … 1 top, mirror applied). The mapping: `camera/xf.ts`.
  - `hands` = min(1, `on` L + `on` R). `face` = the face slot's `on`.
  - `handLX/LY/RX/RY` = landmark 9. `headX/Y` = the centre of the box of the face points. `headSize` = the box height ÷ the frame height. `spread` = the distance of the two palm centres ÷ the frame diagonal, in frame pixels. `mouthOpen` = `m.mouth`.
  - `pinchL/R`, `gripL/R` from `m.world` (metres): the thumb tip to index tip gap ÷ the hand size (wrist → landmark 9); the mean fingertip-to-wrist distance ÷ the hand size. One Euro on these 4 scalars. The map from the ratio to 0..1 is the spike's (`ptsFilter`, spike runner :635-710; an open palm read ≤ .39 there). ⚠️ `[R0]` knob.
  - Idle: the X / Y ids .5, the rest 0. On loss every value holds; `hands` and `face` follow `on`.
  - `anchor(s)`: the face slot's centre, size and `on` in camera frame uv, hold-last-valid. No caller in this epic (design P9 exports it only).
  - Fingertip indices: RG4.
- **Tests:** T-PT11 (a synthetic open hand turned 0 → 70° keeps `pinch` < .4; a synthetic pinch reads > .6 at every turn). P-SRC1: the idle values; a mirrored `xf` flips `handLX`; `hands` is monotone inside a shared ramp; `spread`; `headSize`; hold on loss. P-ANC1: `anchor()` holds after a loss; its `on` is the face slot's.
- **Done:** GATES. **Depends:** S2.3. **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) The spike has a map for pinch only (`clamp(1 − gap ÷ size)`). Grip's map is new: 0 at a mean tip reach ÷ size of 1.7 (open hand), 1 at 0.8 (fist), from hand proportions, unmeasured. The One Euro β on the 4 scalars is 1 per unit/s (unmeasured). All are `[R0]` knobs with a `ponytail:` comment. (2) `fill()` has no frame size, so `step()` computes `spread`, on runs that see both hands only. It holds while either hand is lost, as P6 "on loss every value holds". (3) Positions and `headSize` are clamped to 0..1: a hand outside a cropped stage reads its edge. (4) `anchor()` returns `{ x, y, size, on }`, size = the box height in camera uv; before any face it returns .5, .5, 0. RG4 checked against the tasks-vision hand landmarker docs: tips 4, 8, 12, 16, 20.

### S2.5 [x] `points.ts`: `pack`, `setEdges`, `runBits`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the texel rows (P7 rev 2) and the rate table (design `_g`).
- **Files:** `web/src/camera/points.ts`, `web/src/camera/points.test.ts`.
- **Behaviour:**
  - `pack(s, hands, face)`: `hands` = 21 × 3 RGBA floats: row 0 the left hand, row 1 the right hand (point i: `xy` camera frame uv, `z` depth, `a` = the hand's `on`), row 2 the edges (`xy` = two point indices). `face` = 1024 × 4: row 0 the 478 points (`a` = the face's `on`), rows 1–3 the 2556 edges, 1024 per row.
  - `setEdges(s, hand, face)`: the two flat index lists (PP6). Before the call the edge rows are zero, so every index is in range.
  - "Off" = `a` 0 in every point texel. After the last message `pack()` follows `on` down to 0.
  - `runBits(need, profile, k)`: the families to run on lane frame `k`. Full: every needed family on every frame. Light: hands on every frame; the face on every frame alone, on every 2nd frame beside hands. `Profile`: `quality.ts:152`.
  - If S0.0 failed S-R1, the rung that held is the start table, on every profile (the lead's brief names it).
- **Tests:** T-PT12: after the last message `pack()` follows `on` to 0; with the package's two lists every edge texel holds two indices < 478 (face) or < 21 (hand), and the counts are 2556 and 21. The lists come from a test-only import of `@mediapipe/tasks-vision` (⚠️ part `_o`, assumption 7). P-RB1: each cell of the `runBits` table.
- **Done:** GATES. **Depends:** S2.4. **npm deps:** none. **Donor:** none.
- **Changed during implementation:** two details the step left open. (1) `pack()` writes 0 for a missing or NaN point coordinate, so `a` × anything vanishes (NaN × 0 = NaN). (2) On Light the face runs beside hands on even `k`, so lane frame 0 runs both families. Assumption 7 (part `_o`) held: the test file imports `@mediapipe/tasks-vision` in node, and T-PT12 checks the real lists (21 and 2556 edges).

### S2.6 [x] `bind.ts` + `contract.ts`: ids, groups, idle, trigger hysteresis
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the pure part of P6's wiring, and C6.
- **Files:** `web/src/bind.ts`, `web/src/bind.test.ts`, `web/src/contract.ts`.
- **Behaviour:**
  - `SOURCE_IDS` (:34) gains the 15 ids. `sourceGroups` (:39) gains the rows `hands` and `face` after `camera`. The ids are never in an Auto-style map, as `presence`.
  - `IDLE` (:63): `handLX`, `handLY`, `handRX`, `handRY`, `headX`, `headY` join the .5 list.
  - `pointBits(source)`: `HANDS` for an id of the `hands` group, `FACE` for the `face` group, else 0.
  - `level(type, y, held = false, h = 0)`: on = `y >= (held ? 0.5 - h : 0.5 + h)`. `h` = 0 is today's rule. The caller changes in S4.4.
  - `contract.ts`: one row per id, as the `presence` row (:49). Each says: idle while the points switch or the analyser is off.
- **Tests:** T-PT6 (`pinchL` = .5 ± .03 noise at 30 Hz for 10 s with `h` .1: ≤ 1 event; one clean pinch: exactly 1; control: the same input with `h` 0: > 3 events per second). T-PT9 (`gain()` with the analyser off: `pinchL` 0, `handLX` .5). P-GRP1: `sourceGroups` covers every `SOURCE_IDS` entry once; `pointBits` per group. The existing `bind` tests stay as they are.
- **Done:** GATES. No runner row here: the lead runs `pin` at CP4 (every PIN hash as before).
- **Depends:** S2.1 (`HANDS`, `FACE`). **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) Two existing bind tests list every source, so they grew with the ids; their assertions did not change. "returns `out` itself…" now runs points.ts `fill(create(), …)` (so `fill()`'s keys and `SOURCE_IDS` cannot drift apart) and its count is + 15; T3a's group list gains `hands`, `face` after `camera`. (2) Contract rows: "idle while the points switch is off" is true for `hands` and `face` only. `stop()` keeps the last points, so after the switch goes off the other 13 ids hold their last value (`fill()` idles a slot only before its first sighting). The rows say: "holds when lost and while the points switch is off; .5 / 0 before any tracking and while the analyser is off". (3) T-PT6 also walks the lines (.59, .6, .41, .4, .39 with `h` .1): the noise and pinch counts alone miss a rule that turns on at ≥ .4. (4) P-GRP1 also checks that no Auto-style map (`presets.ts` `map`) names a points id. (5) Not changed, out of the step's files: `scenes/calib.ts:41` builds the calibration tiles from `sourceGroups()` minus `camera`, `band` and the donor groups, so the calibration built-in now shows the `hands` and `face` rows (15 tiles, inputs 125 → 200). The lead decides (exclude both groups there + the `calib.test.ts` T6a filter).
  - **Lead decision (2026-12-16), done:** `calib.ts:41` leaves out `hands` and `face` as it does `camera` (6 rows, inputs 125 again); `calib.test.ts` T6a drops the `pointBits` ids and counts the groups − 4. `pin` exit 0 on this tree (5/5 STABLE hashes = base 669fe9f, 4 luma rows within .01).
