# Skeptic recheck: global camera overlay, rev 2

Artifact id `skeptic_camera_overlay_2026-12-16_recheck`. Under recheck: `agents/system-designer/design_camera_overlay_2026-12-16_response.md` + `_response_b` … `_response_g` (rev 2), against `skeptic_camera_overlay_2026-12-16.md` + `_b` … `_d`. Parts: this file (TL;DR, Freshness, §4 C1-C7); `_recheck_b.md` (§4 C8-C12, N1-N2, notes, verdict).

## TL;DR
- **Verdict: PASS.** No open BLOCKER or HIGH.
- **C1 is closed by I-OV1.** The bound holds by arithmetic, for any frame timing. Every switch cause reaches the light only through `want` → `k`. KeyC joins the MIDI pads only with I-OV1.
- C2-C11 are closed. C2 is a report obligation: its three numbers stay UNKNOWN until the coder's report.
- C12 stays open (LOW). The debt line in `agents/hardening.md:119` records a different issue.
- New: 2 LOW, no BLOCKER or HIGH. N1: the shader's picture gate is not specified. N2: H2 `overlay-8hz` measures the switch alone, not the stage sum.
- The new parts hold. The want/shown/held state has no stuck state. The AI still's fail-closed path is exact. The editor-screen rule matches the key guard.

## Freshness
- 2026-12-16, architecture-skeptic (Opus 5.5). Source commit `13e742f` (dev HEAD). `git diff --stat d560098 13e742f -- web/` is empty: no code changed since the first pass.
- Read: the response, main + `_b` … `_g`, in full.
- Code rechecked: `midi.ts:10-14, 48-56, 84-90`; `ui/Midi.tsx:17, 31`; `editor/Shader.tsx:82-137, 350-420, 436-459`; `camera/camera.ts:240-243, 511-520, 639`; `camera/host.ts:1-20`; `gl/post.ts:40-47, 84-90`; `gl/live.ts:112-118, 516`; `ui/Overlay.tsx:270-276`; `app.ts:254-262`; `gl/engine.ts:49, 68, 77`; `agents/hardening.md:118-119`.
- Nothing was run.

## §4 Recheck

| ID | sev | status | evidence (file:line) and reason |
|---|---|---|---|
| C1 | HIGH | **closed** | A run with a swing ≥ 0.1 inside [w, w+1] must start in [w − 0.18, w + 0.98], a span of 1.16 s. Four starts ≥ 0.5 s apart span ≥ 1.5 s, so a closed 1 s window holds ≤ 3 runs (≤ 1.5 pairs; the cap is `WCAG = 3`, `post.ts:16`). Starts are spaced in real time, so a stalled frame cannot break the bound. The key, pad, button, pick, drop and editor causes all change `want` only (`_response_c` rule 4, `_response_e` rules 1-3). A pad presses the same hotkey path (`ui/Midi.tsx:31` → `midi.ts:87`). `midi.ts:52` keeps a stored key mapping only if its code is in `KEYS`, and KeyC joins `KEYS` only with I-OV1 (`_response_d`). T-OV1 traced by hand: ramps start at 0, 0.625, 1.25 and 1.875 s; ≤ 2 runs per window; k ends at 0. |
| C2 | MED | **closed** (report owed) | `_response_d` §R4: late frames on vs off and two TIME_ELAPSED numbers, M4, the 3 heaviest scenes; no lever before them. Rejecting `'cut'` → `'full'` is sound: it would show the room (`_c` row 3). UNKNOWN until the report. |
| C3 | MED | **closed** | For looks with a picture, `want` needs `picture`, the inverse of `hidden` at `scenes/camera.ts:51` (`_response_e` rule 2). A replug does not reopen the camera (`camera.ts:639` only lists cameras), so a drop is one event. A start without a camera draws nothing. T-OV3. |
| C4 | MED | **closed** | `held` is derived every frame, with one handle (`_response_e` rule 4). With no live camera, a held user spawns nothing (`camera.ts:289`). T-OV4 runs on the real `users.count()`. |
| C5 | MED | **closed** | The AI channel mounts only on G (`Shader.tsx:133-135`), where `editing` turns `want` false. Fail-closed is exact. `frame()` re-arms its rAF first (`app.ts:494`), so still()'s callback runs after the draw in the same animation frame. No drawing buffer is kept (`engine.ts:18`), so the frame read is the one just drawn. `in3s` ends the wait (`Shader.tsx:103`). Answers go to HMR (`:439`) and to the relay (`:446-458`). T-OV5a, T-OV5b. |
| C6 | LOW | **closed** | D6: not drawn on the editor screens. The tool-bar sentence is withdrawn. Key guard `app.ts:262`; no tool bar there, `Overlay.tsx:199-208`. |
| C7 | LOW | **closed** | `program(VS, FS)` answers null on a failed link (`engine.ts:68`). The module draws with `draw` (`:77`). `VS` is `engine.ts:49`: one export. The slot stays null for the session. |
