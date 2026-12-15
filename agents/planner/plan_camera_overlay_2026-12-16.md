# Plan: global camera overlay, Variant B (stage compositor)

## TL;DR
- 16 steps, 4 checkpoints (CP0–CP3), one coder at a time. Each of the 31 matrix IDs maps to one step, the lead or the user (part `_j`).
- Step 0 (S0.1–S0.3) rebuilds the browser runner in git: `web/scripts/overlay-runner.mjs`. Fixtures and run outputs stay in `scratchpad/`; the runner remakes them when they are missing.
- CP1 is the thinnest slice: key C fades a camera plate in over any scene. Rule I-OV1 (`stepSwitch`, T-OV1) lands in S1.1, before the key (S1.5) and before the MIDI pad (S2.3, D9).
- CP2: the AI-still guard, the tool-bar button, the look list, the pad. CP3: the look rows by pixel and the cost numbers (reported, never gated).
- One gap needs the lead before S0.1: the source URL of the camera clip (RG1).

## Freshness
2026-12-16 · source_commit bc45de6 (dev) · brief `plan_camera_overlay_2026-12-16`. Step 0 follows the lead's correction of the same day: the runner lives in git.
- Brief inputs: STATE :12-13, :469; design main 1-60, `_b`, `_c`, `_d`, `_f`, `_g`; response + `_response_b`…`_g`; matrix 1-85.
- Extra narrow reads (facts for the steps; no design change): `web/package.json`; `web/vite.config.ts`; `web/scripts/make-fx.mjs:1-58`, `ai-shader.mjs:1-32`; `gl/engine.ts:1-128`, `:196-268`; `camera/camera.ts:436-480`; `camera/xf.ts`; `camera/users.ts`; `scenes/camera.ts:1-58`; `scenes/frame.ts:1-108`; `scenes/text.ts:58-73`; `midi.ts:8-29`; `editor/Shader.tsx:84-107`; `app.ts:254-279`, `:404-412`.
- The lost harness's rules: `agents/planner/plan_gpu_engine_2026-12-05.md:322-333`, `:567`; `agents/test-architect/matrix_camera.md:100`; skeptic recheck `_b` :10-11 (N1, N2).
- Line numbers are from bc45de6. The design's `app.ts` numbers are 3 low: `camTick` is `:644`, `render` is `:706`.

## Chosen variant
Variant B, the stage compositor: `agents/system-designer/design_camera_overlay_2026-12-16_f.md` + `_g.md`, the shared parts `_b`, `_c`, `_d`, and rev 2 on top (`_response.md` … `_response_g.md`). The lead picked it on 2026-12-16 (STATE HEAD :12, "LEAD PICK 2026-12-16: Variant B (stage compositor), planned directly"), with D2–D9, N1, N2. There is no spike branch: S0.1 starts from `dev`.

## Parts
| file | content |
|---|---|
| this file | TL;DR, Freshness, Chosen variant, Conventions, Research gaps |
| `_b` | Planner picks, runner definitions, matrix drift |
| `_c`, `_d` | Checkpoints CP0–CP3, order |
| `_e` | Steps S0.1–S0.3 (the runner) |
| `_f`, `_g` | Steps S1.1–S1.6 |
| `_h` | Steps S2.1–S2.4 |
| `_i` | Steps S2.5, S3.1, S3.2 |
| `_j` | Acceptance mapping, matrix ID map, Gate record |

## Conventions
- GATES = `cd web && npm run lint && npm run typecheck && npx vitest run --maxWorkers=4`.
- RUN `<row>` = `cd web && node scripts/overlay-runner.mjs <row>`. Exit 0 PASS, 1 FAIL, 2 BLOCKED. With `--control` the row runs its negative control and exits 0 only when the check fails as it must.
- Evidence: `scratchpad/overlay-runner/<row>/` (git-ignored). A gate counts only with commit SHA, command and exit code.
- Every step is one `frontend-coder` dispatch (~45 min) in a worktree. Its report carries one frame-time number (reported, never gated).
- No step adds an npm dependency (`playwright-core` 1.64.1 is already a devDependency). No step copies donor code.

## Research gaps
| ID | missing fact | blocks | closes |
|---|---|---|---|
| RG1 | The download URL of `person.mp4`. STATE :469 has only: Wikimedia Commons, T. Frei, a pianist at a grand piano, CC BY-SA 4.0, 158 s, 1280×720 | S0.1's fetch branch. T-G1, T-VIS1 and T-COST1 need a person in the picture | Before S0.1: the `researcher` finds the file again and records the URL, or the lead puts a clip of that shot class at `scratchpad/cam/person.mp4` with its licence note |
| RG2 | The two exposure values of the lost row `post:twin-exposure-8hz`. Known: scene `builtin:cosmic-portal-hdr`, key `post.exposure`, swap 125 ms | nothing | S0.2 measures and records them |
| RG3 | The lost `lib.mjs` calls (track load, scene hold) and the exact form of `h2.mjs` rule (a) | nothing | S0.1 rebuilds them by part `_b`; the lead confirms part `_b` |
| RG4 | The Chrome flags that give headless Chrome the real GPU on this Mac | nothing | S0.1: `smoke` fails on a software renderer |
