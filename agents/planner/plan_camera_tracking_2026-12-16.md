# Plan: camera point tracking (face + hands), Variant B (points lane)

## TL;DR
- 6 checkpoints (CP0–CP5). 20 coder steps, 1 lead step (S0.0), 1 conditional step (S3.5), 1 optional step (S5.4). One coder per step.
- Step 0 = S0.0: the lead reruns rule S-R1 on an idle M4 from the spike worktree, as it is. Nothing is ported first (part `_b`, PP1).
- Guard order (rev 2 C2): row `lane-pin` + `--control` on the unmoved `camera.ts` (CP0) → the move alone into pure `camera/lane.ts` with T-LANE1–6 (CP1) → the points lane with T-LANE7–9 and row `points-rate` (CP3).
- The points ship OFF behind `vjw.camPoints`. At every merge: switch off → `need()` = 0 → no lane, no worker, no model fetch. No built-in scene and no overlay look claims points.
- The first visible slice is CP4 (a dot on a fingertip). CP5 adds the test toy for the user's own S7 check.

## Freshness
2026-12-16 · source_commit fc0d389 (dev) · brief `plan_camera_tracking_2026-12-16`.
- Brief inputs: STATE HEAD :12-13; design main, `_b`, `_c`, `_d`, `_f`, `_g`, `_h`; response main + `_response_b`…`_k`; skeptic recheck + `_b`; `agents/research/_adhoc/tracking_spike_2026-12-16.md`.
- Extra narrow reads (facts for the steps; no design change): `web/scripts/overlay-runner.mjs:116-128`, `:144-162`, `:226-247`, `:650-719`; the spike worktree's runner `:503-540`; `web/scripts/models.mjs`; `web/.gitignore:30-37`; `web/public/models/manifest.json`; `camera/users.ts`; `camera/segment.worker.ts:124-146`; `ui/Overlay.tsx:262-291`; the spike's `camera/euro.ts`; the overlay plan main :1-45 (its conventions).
- Symbol greps on fc0d389 (file:line in the steps): `camera/camera.ts`, `camera/host.ts`, `camera/segment.worker.ts`, `bind.ts`, `library.ts`, `gl/live.ts`, `fx/toy.ts`, `app.ts`, `store.ts`, `web/THIRD_PARTY.md`; the spike's runner and worker.
- The design's line numbers are from 8506604 / 6949e5f. The numbers in this plan are from fc0d389. A coder greps the symbol again before an edit.
- The brief cites no spec § (design main :33: the acceptance list is the brief's). No test matrix exists for this epic (part `_b`, RG2).

## Chosen variant
Variant B, the points lane: `agents/system-designer/design_camera_tracking_2026-12-16_f.md`, `_g.md`, `_h.md`, the shared parts `_b`, `_c`, `_d`, and rev 2 on top (`_response.md` … `_response_k.md`; rev 2 wins where they differ). The lead picked it on 2026-12-16 (STATE HEAD :13, "LEAD PICK 2026-12-16: Variant B (points lane)") with D9 one shared gate, D11 the switch = one Camera menu row, D12 S7 = the user flips the switch + a test toy Import file, N1 = each gate opening starts ramps in ONE direction only, `lane-pin` gets a `--control` row. The D2 spike ran on branch `worktree-agent-a32031db71243e1a4` (18d7e99, not merged). No step builds on that branch: every step starts from `dev`. Steps that copy from it name the file.

## Parts
| file | content |
|---|---|
| this file | TL;DR, Freshness, Chosen variant, Conventions |
| `_b` | Planner picks PP1–PP14, Research gaps, order against the overlay epic |
| `_c`, `_d` | Checkpoints CP0–CP5: frozen contract, demo, the lead's commands |
| `_e` | Steps S0.0, S0.1 |
| `_f` | Steps S1.1, S1.2 |
| `_g`, `_h` | Steps S2.1–S2.6 |
| `_i`, `_j` | Steps S3.1–S3.4 |
| `_j2` | Step S3.5 (conditional) |
| `_k`, `_l` | Steps S4.1–S4.4 |
| `_m` | Steps S5.1–S5.4 |
| `_n` | Acceptance mapping, test ID map, drift from rev 2 |
| `_o` | Gate record, dispatch order, assumptions |

## Conventions
- GATES = `cd web && npm run lint && npm run typecheck && npm test`.
- RUN `<row>` = `cd web && node scripts/overlay-runner.mjs <row>`. Exit 0 PASS, 1 FAIL, 2 BLOCKED. With `--control` the row runs its negative control and exits 0 only when the check fails as it must (the overlay plan's rule).
- Evidence: `scratchpad/overlay-runner/<row>/` (git-ignored). A gate counts only with commit SHA, command and exit code. A coder's worktree has its own `scratchpad/`.
- Rate rules are relative. They need an idle machine: no second agent, no second browser. A void run is UNKNOWN, never PASS.
- Fake camera only. `lane-pin` plays `person.mjpeg`. Rows with the real models play `tracking.mjpeg` (CC0).
- Every coder step is one `frontend-coder` dispatch (~45 min) in a worktree. Its report carries one frame-time number (reported, never gated).
- No step adds an npm dependency. No step copies donor code. A "spike port" is our own code: read it with `git show 18d7e99:<path>`.
- Runner edits: new rows only. No line changes inside `smoke`, `base8hz`, `pin`, `overlaySurvive`, their constants or their `ROWS` entries. A shared helper changes in two ways only: an added optional parameter whose default keeps today's path, and one more module in `open()`'s import list (the app's own module instance; the tripwire stays).
- Test IDs: rev 2's IDs, plus planner IDs with the prefix `P-` (part `_n`).
