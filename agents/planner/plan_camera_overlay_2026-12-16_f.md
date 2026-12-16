# Plan: camera overlay · part f: steps S1.1–S1.3

### S1.1 [x] `stepSwitch`, `LOOKS`, the one mask handle (rule I-OV1 lands here)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the pure switch with its flash bound, before any key or pad can reach it.
- **Files:** `web/src/camera/overlay.ts` (new), `web/src/camera/overlay.test.ts` (new).
- **Reads:** design `_b` (the type, line 33), `_f` "Layout rows"; `_response_c`; `_response_e`; `camera/users.ts`; `camera/users.test.ts` (the pattern).
- **Behaviour:**
  1. `OverlayLook` as design `_b`. `LOOKS` with the rows `corner` (first), `card`, `window`, `half`, `cutout`. ⚠️ Assumption, needs confirmation: every value is a start value until the user's screenshot.
  2. `RAMP`, `GAP`, `SwitchIn`, `Switch`, `stepSwitch`, exactly as §R1 rules 1–6 and §R2 rules 1–4: whole linear ramps that never stop or turn; a ramp starts only ≥ `GAP` after the previous start; `shown` takes `pick` only at `k = 0`; `want` and `held` by the two formulas of §R2.
  3. `hold(held)`: keeps ONE release handle from `use(true)`. It takes the handle when `held` turns true and releases it when `held` turns false. No linger (D7).
  4. The module imports only `./users` in this step: no engine, no store, no key.
- **Tests (Vitest, fake clock, 60 steps/s):** T-OV1 (it also fails with `GAP` set to .3), T-OV2, T-OV3 (the `person: 'off'` case adds a test row to `LOOKS`), T-OV5a, T-OV8. T-OV4 and T-OV4b on the real `users.count()`. T-OV4b: a second user is taken and released, as a scene's teardown and `prepare()` do; the count stays ≥ 1 while `held`.
- **Done:** GATES; `cd web && npm test -- src/camera/overlay.test.ts`.
- **Needs:** nothing. It changes no existing file.
- **Changed during implementation:** (1) One extra test, D4: it checks the row names, `corner` first, and that only `card` and `cutout` are `'cut'`. T-OV4 depends on those rows. (2) G4 assumed continuous press times. On the 60/s grid, the window count of T-OV1 also kills the `GAP` .3 mutant (4 runs in one closed 1 s). The explicit spacing assertion (E4, literal 0.5) kills it alone too (0.383 s). (3) `stepSwitch` takes known look names only. S1.3's fallback must clean `vjw.camLook` before the value reaches `stepSwitch`. (4) No initial `Switch` is exported. S1.5 writes `{ k: 0, shown: <first row>, held: false, started: -Infinity, dir: 0 }`.

### S1.2 [x] The engine slot
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the stage pass can be handed to the overlay; with the slot null, `render()` is today's.
- **Files:** `web/src/gl/engine.ts`, `web/src/gl/engine.test.ts` (new, with its snapshot).
- **Reads:** `engine.ts:1-18`, `:49-52`, `:124-128`, `:238-268`; design `_f` "Where it draws"; `_response_b` G4.
- **Behaviour:**
  1. First, on the untouched `engine.ts`: write T-OFF1. It imports the real engine with `twgl.js`, `../bind` and `../audio/vs3` mocked, a stub for `document.getElementById('stage')` whose `getContext` returns a recording object, and a stub scene in `scenes.live`. It records the calls of `render()` (twgl functions and raw `gl` calls, with the bound target and the uniform keys) for three cases: no fade at rest, a fade, a heat post with gain and flash. The log goes into a snapshot.
  2. `export` on `VS` (`:49`). One module variable (the slot) and `setStageOverlay`.
  3. `render()`, at `:252-255`. Slot null: the four lines run as today. Slot set, no fade: bind the stage, call the slot with the stage's size and shot `a`'s texture; `copy` does not run. Slot set, fade: bind `temps[0]`, run the transition call of `:255` with `uRes` and `ratio` from `temps[0]`'s size; then bind the stage and call the slot with `temps[0]`'s texture.
  4. The `FLASH` branch (`:241-246`) and the heat post (`:256-267`) do not change (D2).
- **Tests:** T-OFF1 (the snapshot holds after the edit). P-ON1 (plan-local): with a slot set, `copy` is not called; the slot gets `a`'s texture, or `temps[0]`'s in a fade; the heat post calls follow the slot call.
- **Done:** GATES; RUN `pin` exits 0.
- **Stop rule:** if the engine cannot be imported in a node test within ~15 min, the coder stops and reports. T-OFF1 is then UNKNOWN; it is not replaced silently.
- **Needs:** S0.3 and the `overlay-base` tag.
- **Changed during implementation:** (1) M13: T-OFF1 and its snapshot were committed alone (8173939) on the untouched engine, before the edit (33118ad). (2) The test also stubs `location` (the engine reads `location.search` at import). Programs show as their FS uniforms; shot targets get their names from the stub scenes (`from` draws into `a`, `to` into `b`). `setOutput(1366, 768, .75)` gives 1025 × 576 shots, so their aspect differs from the stage's and the `ratio` check of P-ON1 can fail. (3) Both fade calls go through one function, `transition(progress, uRes)`. The slot-null calls are unchanged: the snapshot holds. (4) The parameter of `setStageOverlay` is named `pass`, because `draw` is the engine's own draw function. (5) RUN `pin`: the first `pin --capture` on a cold worktree Vite cache gave `lumaRepeats` false (milk-geiss .221 vs .2347, dj-over-tunnel .1195 vs .1083). A second capture on the same tree passed, and its 5 STABLE hashes equal the CP0 base.

### S1.3 [x] Shader chunks out of `native/camera` and `native/frame` (G5)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the overlay's shader can reuse the camera and frame maths without a copy; the natives keep their pixels.
- **Files:** `web/src/scenes/camera.ts`, `web/src/scenes/frame.ts`, one scene test file (new or existing).
- **Reads:** `scenes/camera.ts:16-36`; `scenes/frame.ts:55-75`; design `_d` "Reuse and additions".
- **Behaviour:**
  1. First, on the untouched files: write P-FS1 (plan-local). With the engine mocked, it captures the FS text that each native passes to `fullscreenProgram` into a snapshot.
  2. `scenes/camera.ts` exports one GLSL text chunk: the dim term and the mask edge (FS lines 31-33). `scenes/frame.ts` exports one: the line and the glow (FS lines 65, 67-70).
  3. Each native builds its FS from its chunk. The composed text is byte-identical to the snapshot. The credit lines stay (`frame.ts:10-11`: after Inigo Quilez, MIT).
- **Tests:** P-FS1.
- **Done:** GATES.
- **Needs:** S1.2 (order only).
- **Changed during implementation:** (1) `frame.ts` exports two chunks, not one: `FRAME_REACH` (line 65, the glow's knob, a global) and `FRAME_LINE` (lines 67-70: `d`, `e`, `line`, `glow`, main's statements). The plan's lines sit on both sides of `void main() {` (line 66), so one chunk with a byte-identical FS would have to open main. S1.4 joins `FRAME_SDF`, `FRAME_REACH` (before main), then in main `FRAME_LINE` and `CAMERA_DIM_EDGE`. (2) `camera.ts` exports `CAMERA_DIM_EDGE` (lines 31-33: `r`, `dim`, `m`); it needs `c`, `uRef`, `uMask` and `uLimit` in scope. (3) P-FS1 is in `scenes/camera.test.ts` (snapshot `scenes/__snapshots__/camera.test.ts.snap`), committed alone on the untouched natives (0e33c5c), before the edit (5211e92). It also asserts that each native's FS contains its exported chunks, so a native cannot drift from the chunk the overlay joins. Negative control: `REACH` 0.02 → 0.03 fails the snapshot. (4) The `vjw.camLook` fallback that S1.1's note (3) gives to S1.3 is S1.5's (part g, behaviour 1: an unknown name = the first row). Nothing of it is in S1.3. (5) RUN `pin`: the own base `pin --capture` on 0e33c5c passed on the first try (5 STABLE, `lumaRepeats` true). The compare on 5211e92 exits 0: the 5 STABLE hashes equal the base (`show-frame` a7775357d4d2), `dj-over-tunnel` luma .109 vs .1089.
