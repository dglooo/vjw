# Plan: camera overlay · part b: planner picks, runner definitions, matrix drift

## Planner picks (points the design left open)
| item | pick | why |
|---|---|---|
| G6, the mirror | `cam.xf[0] < 0` | `coverFit` returns a negative x scale only when mirrored (`xf.ts:12`). No `export` in `camera.ts` |
| G5, the chunks | exported GLSL text chunks; each native's composed FS text stays byte-identical | same source, same program, same pixels. A Vitest check proves it without a browser |
| C7, the program | `program(VS, FS)` at import. Null: `camOverlayFrame` returns at once | no handle, no slot, today's stage |
| per-frame entry | `camOverlayFrame(t)`, called in `app.ts` after `camTick(now)` (`:644`) and before `render` (`:706`) | §R2: "read every frame before `render()`" |
| slot writes | only when `k` leaves 0 and when `k` returns to 0 | T-FAIL1 counts slot sets |
| the `still()` guard | a helper beside `camOverlayDrawn`; `drawn` and `raf` are parameters | `Shader.tsx` cannot load in a node test |
| `LOOKS` | plain objects, read every frame, not frozen | the runner writes a probe backdrop in the page; tuning from the screenshot is live |

## Runner definitions (this plan's reading of the lost harness)
- **Luma sample:** the stage drawn into a 64 × 36 2D canvas inside an animation-frame callback that runs after the app's (the rule of `still()`, `Shader.tsx:91-99`). Value: mean Rec. 709 luma, 0..1, with the frame's time.
- **Luma steps of a series:** the count of swings ≥ .10 between successive turning points. A turning point needs a reversal ≥ .10 (peak–valley count). A slow ramp is one step; a small dip inside a ramp does not split it.
- **Rule (a):** for every closed 1 s window of the run, the samples inside it give ≤ 3 steps.
- ⚠️ Assumption, needs confirmation: this replaces `h2.mjs` rule (a) ("no 1 s window holds more than 3 luma steps above .10", `plan_gpu_engine` :330). A frame-to-frame rule cannot see a 0.2 s ramp: the ramp moves < .10 per frame. Sanity value: `exposure-8hz` gave max 2 steps/s on 0d50fcc.
- **Probe:** backdrop `#ff00ff`. A pixel is a probe pixel within 8 per channel (matrix §1).
- **Mutant:** the runner rewrites one served module through a Playwright route (a text replace in the response). 0 replacements = BLOCKED. No bypass code enters the product (I-OV1, N1). ⚠️ Assumption, needs confirmation: `route.fetch` + `route.fulfill` do this in `playwright-core` 1.64.1; the coder checks the official docs.
- **App access:** the page is `/?debug`. The runner calls app modules with `import('/src/…')` in the page. HMR is off, so the import returns the app's own module instance. Tripwire: `(await import('/src/camera/camera.ts')).cam === __cam.cam`, else BLOCKED (the double-instance bug, STATE :146).
- **Pin:** `pin --capture` runs every entry twice and writes `scratchpad/overlay-runner/pin.base.json`. An entry whose two hashes agree is STABLE. `pin` passes when every STABLE entry has the base's hash and every other entry has a mean luma within .01 of the base (`plan_gpu_engine` :329). The base file is disposable: `--root` re-captures it from a worktree at tag `overlay-base`.
- **Late frame** (report only): an animation-frame interval above 1.5 × the run's median. ⚠️ Assumption, needs confirmation: the app's own late counter replaces this when the coder finds one.

## Matrix drift (for the test-architect's S4 coverage)
| matrix row | drift | this plan |
|---|---|---|
| T-PIN1 "33/33; H2 legacy exit 0" | the 33 entries and the legacy rows are lost | `pin` (every entry of the new list) + `base-8hz` (rule (a), overlay off). ⚠️ Assumption, needs confirmation |
| T-SURV1 mutant "clears the slot on scene change" | a text mutant has no line to hit | the control arm switches the overlay off one frame after the cut: the same visible effect. ⚠️ Assumption, needs confirmation |
| T-VIS1, T-VIS2 "probe scene" | no flat built-in is known | a scene whose stage is constant at silence; the checks compare overlay on with overlay off |
| T-FAIL1 "GL log equals T-OFF1" | the overlay test mocks the engine | T-OFF1 carries the log (slot null = the off path). T-FAIL1 asserts 0 slot sets |
| §1 "no audio fixture" | N2 needs ⚡ at its cap | `overlay-8hz` plays `dnb174-arr.wav` (brief) |
| T-OV-8HZ "look window" | the row's own backdrop is a start value | the run sets a white backdrop: the worst case for any later tuning |

## If `overlay-8hz` fails while T-OV1 is green
That is the stage sum of N2 (the switch + the scene's ⚡ + the scene's own steps), not a coding bug. It is a design finding: the lead routes it to `system-designer` (SDLC §3A). S2.3 (the pad) waits for a PASS.
