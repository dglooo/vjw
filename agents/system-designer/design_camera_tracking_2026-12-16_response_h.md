# Design response: camera point tracking · part h: §R4 small contract changes (C5, C6, C9–C11, §2 items)

## §R4 Frame clock (C5; rev 2 of P3, P4)
- `step(s, m, t, w, h)`: `t` is the frame's send time. `onPoints` reads `h.sentAt` (`camera.ts:351`) before it clears it. One frame is in flight per host, so no id map and no new message field are needed.
- The One Euro filter's Δt and `want`'s `GRACE` use `t`. The ramps use the render clock (§R3 rule 5).
- `GRACE` also counts runs (§R3 rule 1), so a 133 ms face period does not dip `face` after one empty run. Test T-PT5.

## Trigger hysteresis (C6; rev 2 of P6 "Gesture trigger")
```ts
// bind.ts: h = 0 is today's rule (on at .5)
export function level(type: 'bool' | 'event', y: number, held = false, h = 0): [value: boolean, held: boolean]
// on = y >= (held ? 0.5 - h : 0.5 + h)
```
- The caller passes `h` = 0.1 for a binding whose source is in the `hands` or `face` group: on at ≥ .6, off below .4.
- Default 0 keeps every audio binding and every PIN hash as it is.
- `pinchL` stays one continuous source for both scale and trigger. No latched ids.
- T-PT6: `pinchL` = .5 ± .03 noise at 30 Hz for 10 s gives ≤ 1 event; one clean pinch gives exactly 1. Control: the same input with `h` = 0 gives > 3 events per second.

## Analysis switch (C9)
- Decision: point sources follow the switch. With the analyser off, `gain()` sets every source to its idle value and the bypass skips every binding (`bind.ts:95-99`, `live.ts:852`). `presence` follows it today.
- No code. An exemption would need two changes (the sources and the bypass) for a mixed rule.
- Known effect, documented in the contract rows: pinch-to-scale and triggers stop; the point textures keep tracking, as the camera picture keeps showing.
- T-PT9: `gain()` with the analyser off gives `pinchL` 0 and `handLX` .5.

## Playlist (C10)
- `needsPoints(d)`: a toy node whose passes read `hands` / `face` (`readsPoints`), or a binding whose source is in those groups.
- Rule beside `library.ts:210`: such a scene sits out of the rotation unless the camera is live and the points switch is on. A manual pick still opens it.
- ⚠️ Assumption, needs confirmation: where a `SceneDoc` holds a toy's passes is the planner's read.
- Existing gap, not this epic: `needsCamera` (`library.ts:65-67`) does not see a toy's `camera` / `mask` channels. The lead decides (a hardening line).
- T-PT10.

## Pinch and grip from metric points (C11; rev 2 of P3, P6)
- `PointsMsg` gains `world?: Float32Array // n·21·3, metres` (`worldLandmarks`, research §2).
- `pinch` = the thumb tip to index tip gap ÷ the hand size (wrist → landmark 9), both in world metres. `grip` likewise. A turned hand keeps its ratio.
- One Euro runs on the 4 scalars, not on 126 more values.
- `spread` and `headSize` stay image-space: they are meant as frame fractions.
- ⚠️ Assumption, needs confirmation: the noise of the world points is unmeasured. Spike M8 compares both on the turn clip. World stays unless it is worse.
- T-PT11: a synthetic open hand turned 0 → 70° keeps `pinch` < .4; a synthetic pinch reads > .6 at every turn.

## Textures (rev 2 of P7)
- The face texture is 1024 × 4: row 0 = 478 points, rows 1–3 = 2556 edges, 1024 per row. `ptEdge` wraps (`e % 1024`, `1 + e / 1024`). 1024 is under WebGL2's 2048 floor, so no GPU check is needed.
- Upload: `pack()` and the two `texSubImage2D` calls run when a message arrived, and also on every render frame in which an `on` changed. Rev 1 uploaded on messages only: `a` froze when the lane stopped.
- T-PT12: after the last message, `pack()` output follows `on` down to 0; every edge texel holds two indices < 478 (face) or < 21 (hand).

## Kept as constraints (from the skeptic's §2)
- The points branch of `dispatch` stays inside the `try / finally` that closes the frame (`segment.worker.ts:250-259`).
- P9: the overlay's later frame follow moves a lit plate outside `k`. It carries its own slew limit on `frame.x` / `frame.y`. This epic exports `anchor()` only; `anchor().on` is the face slot's `on` under I-PT1.
- `_j` row "a `hands`-only scene skips the segmenter": true only for a scene that reads neither `camera` nor `mask` (`toy.ts:137`).
- `_g` row "the page's GL context is lost": deleted. The page reloads (`app.ts:102-112`).
