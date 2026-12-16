# Plan: camera point tracking · part m: steps S5.1–S5.4 (CP5)

### S5.1 [x] `library.ts`: `needsPoints` + the playlist rule
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** C10: a points scene sits out unless the camera is live and the switch is on.
- **Files:** `web/src/library.ts`, `web/src/library.test.ts`.
- **Behaviour:** `needsPoints(d)` beside `needsCamera` (:67): a node of `[l.gen, ...l.fx]` whose toy `code` declares a `hands` / `face` channel (through `toy.ts`'s own parser; no second parser), or a binding of a layer, a node or the post with `pointBits(source)` not 0 (field names: `doc.ts`). The rule at :210 also asks `!needsPoints(d) || (camLive && ptsOn)`; `ptsOn` = the store's `camPoints`, read where `camLive` is read. A manual pick still opens the scene. No new group.
- **Tests:** T-PT10 (a doc with a `hands` channel, and a doc with a `pinchL` binding: out with the switch off, out with the camera off, in with both on). T-PT-LIB (every built-in doc: `needsPoints(d)` is false).
- **Done:** GATES. **Depends:** S4.1, S4.2, S2.6. **npm deps:** none. **Donor:** none.
- **Changed during implementation:** `camLive` is read in `app.ts` (the director's playlist, `slot`, the frame() re-set) and `editor/Library.tsx:69` (the dimmed out-of-rotation rows), so `ptsOn` is read there too: `playlist(camLive = true, ptsOn = true)`, `slot(id, camLive = true, ptsOn = true)`, frame() re-sets the playlist when `camPoints` changes. The Files list named neither file. `needsPoints` checks a `toy/` ref before parsing, as gl/live.ts `toyOf` does. T-PT10 also covers G9 (`slot(id, false, false)` places the scene).

### S5.2 [x] The test toy `web/scripts/points-toy.json`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** gap G15 + D12: one standalone scene file for the runner and for the user's S7 check. The lead may send this step to the scene coder.
- **Files:** `web/scripts/points-toy.json` (new), one test in `web/src/library.test.ts`.
- **Behaviour:** one layer, one toy node, GLSL embedded (RG5). Channels `camera`, `hands`, `face`; `#include <points>`. It draws the camera picture, dimmed; `// @lines` passes for the two hand skeletons (the 21 edges), 5 lines that join the matching fingertips of the two hands (colour × both `a`) and the face mesh (2556 edges); a soft full-frame glow × (aL + aR + aFace) ÷ 3, strong enough for S5.3's guard. Light is linear in the `a` values or a product of two (N1). No light level from raw positions. No binding to a flash-class input.
- **Tests:** P-TOY1: the file parses through the app's doc parser; `needsPoints(d)` is true; `readsPoints` of its passes is 3.
- **Done:** GATES. One browser check: L → Import → the file, the switch on, `tracking.mjpeg`: skeletons on both hands, the mesh on the face. One frame-time number.
- **Depends:** S4.3, S5.1. **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) ONE `// @lines 5206` pass holds all 2603 lines (ids ÷ 2: 0–41 the two hands' bones, 42–46 the fingertip links, 47–2602 the mesh): `splitToy` refuses a second lines pass. (2) The glow is far above the 0.15 guard on purpose: mean luma 0.455 (every `a` 1) vs 0 (every `a` 0) with the camera picture hidden, 0.741 vs 0.258 with it shown; one slot alone moves it 0.147. A pre-flight of S5.3's pattern 100/200 (phases 0, ⅓, ⅔; scratch harness, `overlay-runner.mjs` untouched) showed why: each gate opening moves ONE slot, so the meter (step 0.1) sees a ramp only when one slot's share is ≥ 0.1. With the glow scaled to the guard's 0.15 the `GAP = 0` control reads 0–1 steps (not > 3) and the row reads 0–1 (vacuous); as shipped the row reads 2 and the control 4 (the control holds 4 down to 0.7 × the glow). **S5.3's guard should ask ≥ 0.36 (0.12 a slot), not 0.15.** (3) The glow is fixed in stage space, most at the frame's rim (0.45 of it at the centre), so the person and the lines stay readable. (4) P-TOY1 reads the file's text and brings it in through `library.importFile` (parseLibrary + checkScene), the call S5.3 makes. (5) Out of scope, seen on `tracking.mjpeg`: in the `face2` and `fast` segments (the face and two hands) the face slot never turns on, so no frame holds all three; the stills show the mesh with one hand, and two hands with their links.

### S5.3 [x] Runner rows `points-sweep`, `points-off`, the selftest series
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** rule I-PT1 and the OFF rule as rows that can fail (rev 2 `_response_g`, `_response_i`).
- **Files:** `web/scripts/overlay-runner.mjs` only. `open()`'s module list gains `/src/library.ts`.
- **Behaviour:**
  - `points-sweep`: `vjw.camPoints = '1'` set before the page loads; `camHost.ptsScript` = the pattern (synthetic arm, no model); the toy through `library.importFile(new File([text], 'points-toy.json'))` (`library.ts:396`), then `hold()`. Guard, else exit 2: the mean luma with every `a` = 1 and with every `a` = 0 lie ≥ 0.15 apart. Patterns 100/200, 70/130, 50/100, 62/62 ms, 10 s each, the slots at phase 0, ⅓, ⅔. Meter `maxSteps()`. PASS: ≤ 3 on every pattern.
  - `points-sweep --control`: `mutant(page, '/src/camera/points.ts', 'GAP = .5', 'GAP = 0')`; pattern 100/200 must read > 3.
  - `points-off`: default storage, the toy held, the fake camera live, 10 s: `__cam.pts().hosts` is 0. `--control`: the same with `vjw.camPoints = '1'` must count ≥ 1 host.
  - `selftest`: one more series: a 3.3 Hz triangle of amplitude 0.15 with 0.15 s ramps must count > 3 steps in a second.
- **Tests:** no Vitest test; each row has its control.
- **Done:** GATES. RUN `selftest`, `smoke`, `points-sweep`, `points-sweep --control`, `points-off`, `points-off --control`: each exit 0.
- **Depends:** S5.2. **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) The guard asks ≥ 0.36 (lead edit L14 in `_o`), not 0.15. (2) `points-sweep` hides the camera picture through the Video switch (`setVideo(false)`, L14's allowance), so the guard and the meter read the points' light alone: measured gap 0.455; the control reads 5 (the S5.2 pre-flight read 4 with the picture shown). (3) `ptsScript` is read at a host's spawn, so each pattern runs on a new host (the switch off → the script → the switch on), all in one page load after the guard; a pattern's samples go to `samples[.control].json`. (4) Both rows use the tracking fixture. `points-off` sets no `ptsScript`: its control's host is the real one.
- **S6.1 (lead fix of AV QA ISSUE-1–4):** (1) `points-rate --control` (L1 / G1): `PTS_MUTANT`, two edits in the served `camera.ts`: each points reply stalls the main thread 40 ms (`sr1` must read false), and a points host failure also drops the mask host (a mask host spawns: `lossAlone` must read false); exit 0 = both caught. `mutant()` takes several (from, to) pairs. (2) `points-off` (G3) counts requests for `hand_landmarker.task` / `face_landmarker.task`: 0 (`noFetch`); its control ≥ 1 (`fetched`). (3) P-CL1 (G6) + G7 in a new `web/src/gl/live.test.ts`: a real `live()` over a stub WebGL2 (5 mocks, a stub catalog def with a bool input): the OR claim of one owner, a rebind that releases and claims again, `dispose()` → `need()` 0, `h` 0 on an audio source and .1 on a face source. Four hand mutants of `live.ts` each fail it (h forced 0; `bits =` for `|=`; dispose's release skipped; bindAll's old release skipped). No product change. (4) Row `overlay-ctx-points` (G10): `overlay-ctx` with `vjw.camPoints = '1'` and the points claimed and served before the loss; + check `points` (the switch on after the reload).

### S5.4 [ ] OPTIONAL: lever L1, the lead of each hand point
Dispatch only on the lead's word (PP14).
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the lines stay on fast hands (the spike saw ≈ 150 px off).
- **Files:** `web/src/camera/points.ts`, `points.test.ts`, `euro.ts` (it exposes its filtered speed).
- **Behaviour:** `pack()` and `fill()` give each hand point as `p + speed × min(now − t, LEAD_MAX)`. `speed` = the One Euro filter's own derivative; `t` = the frame time of the slot's last run; `now` = the last `tick`'s. `LEAD_MAX` = 0.1 s. ⚠️ `[R0]` knob. A lost slot is not led. `on` and `want` never read the lead.
- **Tests:** P-L1: a point at constant speed reads within 1 px of its true place; a still point does not move; the lead stops at `LEAD_MAX`. T-PT1 and P-N1 stay green.
- **Done:** GATES. One browser check: the toy on the fast-hand segment of `tracking.mjpeg`. RUN `points-sweep` exit 0.
- **Depends:** S5.3. **npm deps:** none. **Donor:** none.
