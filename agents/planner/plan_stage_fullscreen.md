## TL;DR
Display the live canvas alone from the toolbar or F.
Keep controls mounted and hidden until exit, including when Chrome refuses fullscreen.
One Tier 2 checkpoint covers entry, exit and continuity.

## Freshness
2026-12-22 · 0bc402c7 · `thoughts/spec_veejay_wizard.md` §§1, 2.5–2.7, 7. Reviewed `web/index.html` lines 8–16 and the existing app and toolbar below.

## Chosen variant
`agents/STATE.md` §HEAD, “Fullscreen choice”, 2026-12-22. Stage-only native fullscreen with an in-window fallback. Browser window fullscreen alone leaves the sibling controls visible.

## §1 Checkpoints
**CP1 — Live stage.** Frozen contract — one shared zero-argument action in `app.ts` operates on the existing `#stage`. Presentation visibility is transient. The store, renderer, camera, audio and recording interfaces stay unchanged.

**Demo.** From `web/`, run `npm run dev`. Play a file, open the panel and click “На весь экран”. Move the mouse. Only the live scene stays visible. Press Esc to see the same panel and ongoing track. Repeat with F to enter and F to exit.

## §2 Steps
### [x] S1.1 · CP1 · R1–R3
Invoke the `ponytail` skill (full) before writing code.

1. In `src/ui/Overlay.tsx` (184–233, 400–434), add a keyboard-operable toolbar button named “На весь экран” with a recognizable expand icon. Follow existing compact labels and include exit guidance in the tooltip. Call the shared action directly. In `src/app.ts` (294–323, 429–436), route ordinary KeyF to it after the existing guards. Preserve DEBUG KeyF as force-flash. The button must still work in debug and advertise Esc there.
2. Request fullscreen on `stage` synchronously during activation. Hide open popovers. Use one presentation flag on the document for both paths. In `src/ui/overlay.css`, hide the entire mounted `#ui` from display and focus, and hide the stage cursor throughout presentation. Keep canvas containment and letterboxing. Mouse movement must never reveal controls.
3. On unavailable API, throw or rejection, remain in clean window mode. Handle native exit via `fullscreenchange`, including browser-owned Esc. Exit only stage-owned fullscreen. Ensure delayed results or double taps cannot reactivate a dismissed view. Give presentation Esc priority over panel dismissal and the camera frame capture listener (`src/ui/CameraFrame.tsx` 92–102). Keep F exit reachable even if a hidden editor opens. On exit restore normal toolbar wake and idle behavior, including after browser exit without a key event. Preserve panel selection and state. Reuse measurement and REC freeze (`app.ts` 245–253, 709–710).

**Tests.** DOM behavior belongs in H1. No new pure algorithm or Vitest fixture required. Existing `src/quality.test.ts` outputFor cases cover sizing math. Avoid importing the live boot loop into Vitest.

**H1 — lead, one localhost dev-only headless Chrome check.** First reproduce the old F target. With a playing file and open panel, click the button and assert `document.fullscreenElement === stage`. Move the pointer, press Tab and wait beyond the hide interval. Assert no visible or focusable UI and a hidden cursor. Exercise browser exit and F round trip. Repeat with rejected and absent requests, confirm Esc restores the same panel and no unhandled rejection occurs. Check focus, Ctrl+F, editor and debug guards. During REC resize the viewport and verify unchanged canvas backing dimensions, advancing playback and same scene under hold. Stop REC and verify sizing resumes. Check toolbar reachability at 1280 and 1440 px.

**Done.** Lead records commit, commands and exits for H1 and `npm run lint && npm run typecheck && npm test` in `web/`. No dependencies, donor code or prerequisite steps.

## §3 Acceptance mapping
R1 (§7.3) → S1.1/H1 button, guards and F. R2 (§2.6) → S1.1/H1 native, fallback and clean exit. R3 (§§2.5, 2.7) → S1.1/H1 continuity and resize. §7.6 → CP1 gates and demo.

## §4 Gate record

Lead checks on 2026-12-22. Evidence in `scratchpad/roots-dec22/`. The lead ran the following commands from `web/` with OUT pointing to the named run folder.

- RED at 0bc402c7. `PORT=5231 node ../.claude/worktrees/stage-fullscreen/scratchpad/stage-h1.mjs --baseline` exited 1 in stage-red. The previous F selected HTML.
- stage-green through stage-green3 reproduced a refused repeat entry after Tab. stage-probe on 99a954a4 isolated the focus loss. 72b89ed3 keeps Tab and Shift+Tab on the stage during presentation. stage-green4 passed all 13 checks in isolation.
- PASS on 27df0ee2 + 72b89ed3, staged tree eb752ca1. `PORT=5232 node ../.claude/worktrees/stage-fullscreen/scratchpad/stage-h1.mjs` exited 0 in stage-h1. All 13 checks passed. Playback advanced from 7.41 to 8.86 s. Recording kept its original 1280×720 size. After stopping, the canvas adapted to 1040×810. See h1.json and toolbar-1440.png. No physical projector was connected.
- PASS on the same staged tree. `npm run lint && npm run typecheck && npm test -- --maxWorkers=4 --reporter=verbose && npm run build` exited 0 in gate-stage. 1,941 tests in 164 files passed.
- PASS after all five scenes landed. The H1 command repeated on 10baff7e with OUT set to stage-final, exit 0. All 13 checks passed. The final web tree matches gate-wall with 1,944 passing tests.
