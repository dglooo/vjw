# Plan: camera overlay · part c: checkpoints CP0, CP1

## Checkpoints

### CP0: the runner is back (S0.1–S0.3; no product code changes)
**Frozen contract.**
- CLI, from `web/`: `node scripts/overlay-runner.mjs <row> [--control] [--capture] [--root <web dir>] [--port <n>]`. Exit 0 / 1 / 2. The last stdout line is one JSON object: `{ row, verdict, sha, renderer, … }`.
- Rows at CP0: `selftest`, `smoke`, `base-8hz`, `pin`.
- Fixtures: `scratchpad/cam/person.mjpeg` (+ `person.mp4`, `person.LICENSE.txt`) and `scratchpad/fx_audio/dnb174-arr.wav`. When one is missing, the runner remakes or fetches it. When it cannot, it exits 2 and names the path.
- Helpers that later rows use: `open`, `hold(sceneId)`, `sample(seconds)`, `steps(samples)`, `probeShare(rect)`, `jump(key, a, b, ms)`, `mutant(file, from, to)`.

**Demo (headless; the user or the lead runs it).** `cd web && node scripts/overlay-runner.mjs smoke` prints a PASS line with the GPU's renderer name, `cam.w` 1280 and a mean luma above 0.

**The lead runs:** GATES; RUN `selftest`; RUN `smoke`; RUN `base-8hz` and RUN `base-8hz --control`; RUN `pin --capture`, then RUN `pin`. All exit 0. Then the lead tags `overlay-base`.

### CP1: key C puts the camera plate over any scene (S1.1–S1.6)
**Frozen contract.**
```ts
// web/src/camera/overlay.ts
export const RAMP = 0.2, GAP = 0.5 // s (D8); GAP never under 0.39
export type OverlayLook = { /* the 8 fields of design _b */ }
export const LOOKS: Record<string, OverlayLook> // corner, card, window, half, cutout; the first row is the fallback
export type SwitchIn = { on: boolean; pick: string; editing: boolean; picture: boolean }
export type Switch = { k: number; shown: string; held: boolean; started: number; dir: -1 | 0 | 1 }
export function stepSwitch(prev: Switch, i: SwitchIn, t: number): Switch // pure; t = real seconds
export function plateUniforms(
  look: OverlayLook, k: number,
  stage: { w: number; h: number },
  camera: { w: number; h: number; mirror: boolean },
): Record<string, unknown> // pure; every value finite
export function setCamOverlay(on: boolean): void // store + 'vjw.camOverlay' ('1' | '0'; default '0')
export function setCamLook(name: string): void   // store + 'vjw.camLook'; an unknown name = the first row
export function camOverlayFrame(t: number): void // app.ts: every frame, after camTick, before render
export const camOverlayDrawn: () => boolean      // the slot is set

// web/src/gl/engine.ts
export const VS: string
/** Set: the overlay writes the stage from `scene` (shot a, or the transition result). null: today's stage pass. */
export function setStageOverlay(draw: ((uRes: number[], scene: WebGLTexture) => void) | null): void

// web/src/store.ts
camOverlay: boolean
camLook: string
```
- Rules behind the types: §R1 rules 1–6 (I-OV1) and §R2 rules 1–5 of the response. No caller writes `k`.
- With the slot null, `render()` issues today's GL calls (T-OFF1).

**Demo (user).**
1. `cd web && npm run dev`, open http://localhost:5173/.
2. Play a track. Switch the camera on in the Camera menu.
3. Press C. A round plate with the camera picture fades in over 0.2 s (look `corner`).
4. Press ← or →, and wait for a fade. The plate stays through every scene change.
5. Press C. The plate fades out. Fast presses never strobe it: a change starts at most every 0.5 s.
6. Reload the page. The switch is as you left it.
7. Open L or G. The plate is gone there. Back on the stage it returns.
- Known (D5): on a camera scene the person shows twice. The lead tells the user.
- Not yet at CP1: the button, the look list (CP2). To see another look now: `localStorage.setItem('vjw.camLook', 'window')` in DevTools, then reload.

**The lead runs:** GATES; RUN `pin`; RUN `base-8hz`; RUN `overlay-8hz` and RUN `overlay-8hz --control`; RUN `overlay-survive` and RUN `overlay-survive --control`. All exit 0. A failed `overlay-8hz`: part `_b`, last section.
