# Design response: camera point tracking · part b: `## Skeptic response` C4–C12, the user decision

## Skeptic response (continued)
| ID | answer | change to the design | test ID or spike rule |
|---|---|---|---|
| C4 MED | accept | `_j` row "extra wasm runtime": A +2 in the mask worker, B +2 in the points worker, C +1, each single-threaded. `_i` row "one worker per family": the same 2 runtimes plus one thread. It becomes the first fallback when hands + face pass 33 ms in one worker (lever L5). `init` carries the family bits, so one lane loads both tasks, or two lanes load one each | spike M1, M3; rule S-R2 |
| C5 MED | accept | §R4. `step()` takes the frame's send time (`h.sentAt`, `camera.ts:351`), read in `onPoints` before it is cleared. No new message field. `GRACE` also counts runs (§R3 rule 1) | T-PT5; spike M5 |
| C6 MED | accept | §R4. `level()` gains a hysteresis `h`, default 0 = today. A binding on a `hands` / `face` source passes .1: on at ≥ .6, off below .4 | T-PT6 with its control |
| C7 MED | accept, lead call | R-B4 and D6 are withdrawn. A points scene follows today's rule for camera scenes: its stage still carries what it draws, and the AI relay is the user's own (STATE HEAD L13). No new privacy mechanism. The overlay keeps its own fail-closed still. G13 is closed | none |
| C8 LOW | accept | `_k` rule: D4 is decided on the slowest of the 0 / 1 / 2-hand rows, with the heavy scene on stage. `_g` row: with `numHands 2` the palm detector runs on every frame while fewer than 2 hands are tracked | spike M1; rule S-R3 |
| C9 LOW | accept, documented | §R4. Point sources follow the analysis switch, as `presence` does today (`bind.ts:95-99`, `live.ts:852`). No code. The textures keep tracking, as the camera picture keeps showing | T-PT9 |
| C10 LOW | accept | §R4. `needsPoints(d)`: such a scene sits out unless the camera is live and the points switch is on | T-PT10 |
| C11 LOW | accept | §R4. `pinch` / `grip` come from `worldLandmarks` (`PointsMsg.world`). P6's line "so a turned hand reads the same" is withdrawn | T-PT11; spike M8 |
| C12 LOW | accept | the spike's order: jitter, then β by research §4, then the L1 look | spike M6 |

## User decision 2026-12-16 (relayed by the lead)
"We build the points, but do not switch them on yet; I will check them myself later."
- §R5 (part `_i`): one app-wide switch, off by default, persisted. While it is off, `need()` is 0: no points lane, no worker, no model fetch.
- No built-in scene and no overlay look claims points in this epic.
- S7 is the user's own check with the switch on. Until then S7 is UNKNOWN, never PASS.
- Tests: T-PT-SW, T-PT-LIB, runner row `points-off`.

## Count
- 12 findings: 12 accepted, 0 rejected.
- Open HIGH after rev 2: none on paper.
- C1 stays open in fact until the spike reads S-R1 and S-R4. The design names what happens on each result (part `_j`).

## Found while revising (not a skeptic finding)
- Rev 1 uploaded the point textures "only when a message arrived" (P7). The `a` texel then freezes when the lane stops: a camera drop would leave lit points on the stage for ever.
- Rev 2: `pack()` and the two uploads also run on every render frame in which an `on` value changed. See §R4 (part `_h`).
