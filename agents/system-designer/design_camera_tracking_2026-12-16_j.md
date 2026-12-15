# Design: camera point tracking — part j: Comparison, Recommendation, Decision needed

## Comparison

| | A same worker | B points lane | C holistic graph |
|---|---|---|---|
| camera picture and mask rate while points are on | 15 fps expected | unchanged | unchanged |
| point delay after its frame shows | 28 ms + L | L | the graph's time |
| a landmark fault fails the mask host | yes | no | no |
| mask hot path changed | yes | no (its life code moves into a record) | no |
| `segment.worker.ts:110-111` | untouched on CPU | untouched on CPU | untouched |
| extra wasm runtime | no | yes | yes |
| model files | 11.6 MB | 11.6 MB | 13.7 MB |
| hands only on Light | yes | yes | no |
| a `hands`-only scene skips the segmenter | no | yes | yes |
| body points | no | later, one more family | yes |
| new npm dependency | none | none | none |
| effort | M | L | L |
| top risk | R-A1 | R-B1, R-B2 | R-C1, R-C2 |

## Recommendation
Variant B, with two separate tasks on the CPU delegate. The reason is a mechanism in our code. Under ALIGN the camera picture runs at the mask host's rate (`camera/host.ts:27-32`), and that host has 5 ms of room per camera frame (28 ms of 33.3 ms). Variant A spends that room on any landmark time above 5 ms, and then the picture, the mask and the points all halve together. Variant B leaves the mask path as it is. It gives the points their own period and their own fault isolation, and it lets a `hands`-only scene run with no segmenter. Variant C is B with a heavier all-or-nothing model whose cost and person count are not documented; it stays one row of the spike. The shared contract (parts `_b`–`_d`) is the same in all three, so the pick fixes only the wiring. The spike runs first: it measures L and confirms or flips the CPU start.

## Decision needed
The lead decides. No user gate: this epic draws nothing by itself. Scenes on the contract come later as Tier S.

| # | decision | recommended |
|---|---|---|
| D1 | variant | B |
| D2 | a technical spike before the plan (gap G1) | yes: the probe page with a points arm, on its own branch, no merge |
| D3 | the 15 source ids, camelCase, polarity (`pinchL` 1 = pinched, `gripL` 1 = fist) | as P6 |
| D4 | start delegate for the landmark tasks | CPU on both profiles |
| D5 | linger after the last claim | none; revisit on the spike's init time |
| D6 | privacy rule (R-B4) | the points read "off" wherever the `camera` channel is withheld |
| D7 | order with the overlay build | the spike now; this build after the overlay's merges |
| D8 | start knobs: `RAMP` .2 s, `GRACE` .1 s, One Euro `fcmin` 1 Hz / `β` 0 | accept as `[R0]` values; the spike tunes them |

## What the lead gets from each pick
- A: the smallest diff, and a 15 fps camera picture while points are on, unless the spike shows 28 ms + L ≤ 33 ms.
- B: the picture and the mask stay as they are; one more worker; the largest change is the `Lane` record in `camera.ts`.
- C: B plus the body; no way to load one family; three undocumented facts.
