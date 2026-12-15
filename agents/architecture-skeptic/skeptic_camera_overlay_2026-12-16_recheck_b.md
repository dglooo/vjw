# Skeptic recheck: camera overlay · part b: §4 C8-C12, N1-N2, notes, verdict

| ID | sev | status | evidence (file:line) and reason |
|---|---|---|---|
| C8 | LOW | **closed** | `{ ...look.frame, pulse: 0, width: look.line.width }` gives both names that `frame.ts:52` reads. T-OV6 checks every value is finite. |
| C9 | LOW | **closed** | The inside test on `c` sits after the shared chunk, so `native/camera` keeps its pixels. Evidence: one still. |
| C10 | LOW | **closed** | G1 is now press → 50 % mask. D7 is decided on that number. |
| C11 | LOW | **closed** | "Strict subset" is limited to the data and the module. "Order of work" is withdrawn. D1 = B, planned directly. |
| C12 | LOW | **open** | The agreed debt text (`_response_b` C12 row: take the dim from the plate's crop; a clip with a 6 Hz patch in one quarter, look `half`) is not the line the lead wrote. `agents/hardening.md:119` says "the plate crop dims the scene edges (scene-inside looks); tune by eye". That is a look note. It loses the flash-limiter gap and its clip. Closes when line 119 carries the response's text. |
| N1 | LOW | **new** | Rule 1 says `k` scales the picture. The response does not say whether the plate shader still zeroes the picture at once when `picture` is false, as `native/camera`'s `hidden` does (`scenes/camera.ts:51`) and as the replaced `_c` rows 1-2 said ("the camera term is 0"). If it does, the Camera menu's toggle (`ui/Overlay.tsx:274-275`, `setVideo`) flips the plate's picture area at the click rate, outside `k`. T-OV2 checks `k` only, so it cannot see that. If it does not, "picture hidden" leaves the picture on for up to `GAP` + `RAMP` = 0.7 s after the click. Fix: state one rule. Make T-OV2's `picture` flips also check the shader's picture uniform. |
| N2 | LOW | **new** | §R1's "Limit" bullet relies on H2 `overlay-8hz` to measure the stage sum: the switch + a scene's ⚡ flashes + the heat post. The row runs on "a bright scene" (`_response_d`), so it measures the switch alone. The premise of the bullet is also off. The ⚡ budget is one array shared by every scene and by both scenes of a fade (`live.ts:114-117`; `post.ts:44-46`: "one array = one shared budget"), not one array per scene. Fix: run `overlay-8hz` over the `exposure-8hz` scene, with ⚡ at its cap. PASS when the stage's luma steps stay ≤ 3/s. |

## Notes (checked; no finding)
- While `k = 0`, `held` follows `on`, `editing` and `pick` directly, not I-OV1. An input train at `k = 0` (looks picked or L pressed every 125 ms) spawns and ends one worker per flip. `retire` terminates an idle host at once (`camera.ts:240-243`), so the cost is CPU only. T-OV2 can assert ≤ 1 `held` change per ramp.
- If the plate program fails to link, rule 4 can still take the user, and the worker runs with nothing drawn. Add "and the program linked" to `held`.
- still()'s retry loop must stop when `in3s` gives up. Today no loop survives: the overlay leaves G within 0.7 s (`_response_f` layer 1).
- Instant changes outside `k` are one-shot, or ≥ 1 s apart. On a drop, `resetMask` clears the mask (`camera.ts:514`). After a worker failure, `STUCK_MS` 1 s passes first (`camera.ts:285-288`, `host.ts:3`). Neither can pass the cap alone.
- There is no second output window (only `requestFullscreen`, `app.ts:343`). Hiding the overlay on the editor screens therefore hides it on no audience screen.
- Correction to my first pass: the chord check and the key guard are `app.ts:258` and `:262`. I wrote `:257` and `:261`. The response's numbers are right.

## Verdict
**PASS.** 0 BLOCKER, 0 HIGH open. Open LOWs: C12 (debt line), N1, N2. C1-C11 are closed, with C2's numbers owed at build. None of the open LOWs blocks the lead's pick of B or the planner. N1 and N2 are one sentence each in the plan.
