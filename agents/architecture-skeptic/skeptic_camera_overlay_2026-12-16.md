# Skeptic challenge: global camera overlay, Variant B (A as fallback)

Artifact id `skeptic_camera_overlay_2026-12-16`. Under challenge: `agents/system-designer/design_camera_overlay_2026-12-16.md` + parts `_b`…`_j`, Variant B (recommended). Consumer: system-designer (`## Skeptic response`), then the lead (variant pick).

## TL;DR
- **Verdict: BLOCKED.** 0 BLOCKER, 1 HIGH, 4 MEDIUM, 7 LOW. The HIGH is shared by A and B, so it does not decide B vs A.
- **HIGH C1:** the C switch is a manual light toggle with no rate bound. `k` (0.2 s) softens one press, not a train of presses. The design puts the key on the MIDI pads, which `midi.ts:21` keeps flash-free under I-FL1.
- **B over A holds.** G2 closes from code: every transition samples `gl_FragCoord.xy / uRes` (`fx/glsl.ts:152`), and `engine.ts:255` is its only draw, so a shot-size target works. G4 holds: `temps` are free after `drawScene`, so B needs no new target. G3 is moot: a lost context reloads the page (`app.ts:102-112`).
- Worker lifetime holds through cut, fade and `prepare()`. The cold-start gap is longer than G1 measures: the jump gate adds about 0.45 s after the first mask (C10).
- MEDIUM: the `'cut'` cost on every scene is unbilled, and the governor cannot cut it on Light (C2). An empty plate stays over every scene after the camera drops (C3). The mask user does not follow look changes (C4). AI stills carry the camera picture (C5).

## Freshness
- 2026-12-16, architecture-skeptic (Opus 5.5). Source commit `d560098` (dev HEAD). The design cites `c928066`. Its `app.ts` line numbers are now +3 (the preset-autopilot merge). The other file:line claims still match (ledger in `_d` §2).
- Design: main file, `_b`, `_c`, `_d`, `_e`, `_f`, `_g`, `_i`, `_j` in full; `_h` lines 1-30. Research: `research_camera_overlay_2026-12-16.md` lines 1-122 (TL;DR, §1-§6).
- Code (graphify first, then narrow reads): `gl/engine.ts` (whole), `fx/glsl.ts:92-152`, `fx/catalog.ts:63-70`, `fx/transitions/*.glsl` (grep), `camera/camera.ts` (4 ranges), `camera/users.ts`, `camera/xf.ts`, `camera/smooth.ts:8-48`, `scenes/camera.ts:1-110`, `scenes/frame.ts:1-110`, `scenes/text.ts:60-72`, `gl/live.ts` (6 ranges), `gl/post.ts:1-80`, `quality.ts`, `recorder.ts:30-45`, `app.ts` (8 ranges), `midi.ts:18-25`, `director.ts:160-300`, `library.ts:65-80, 204-212`, `ui/Overlay.tsx:195-346`, `editor/Shader.tsx:80-115`.
- Nothing was run: no browser, no camera. Every number comes from code, STATE or arithmetic.

## Parts
| file | content |
|---|---|
| this file | TL;DR, Freshness, §1 C1-C2 |
| `_b.md` | §1 C3-C6 |
| `_c.md` | §1 C7-C12 |
| `_d.md` | §2 Checked and holding (incl. the claim ledger), §3 Verdict |

## §1 Findings

| ID | Sev | Claim | Evidence | Failure scenario | Falsification (cheapest) | Recommended change |
|---|---|---|---|---|---|---|
| C1 | HIGH | The overlay switch is a manual light toggle with no rate bound. `k` softens one press, not a train of presses. | `_b`: k 0.2 s; "MIDI follows the key-code mirror". `_d`: faster than 3/s "is outside the automatic gate, as with the text switch X". `midi.ts:21`: "No flash: a manual strobe pad would bypass the flash gate (I-FL1)". X toggles text glyphs (`text.ts:62-70`). The plate reaches the whole stage (`window`, `half`, `cutout`). | Look `window` (opaque backdrop, about 60 % of the stage) over a bright scene. A pad roll or key taps at 8/s: k swings 0 ↔ 0.62 at 4 Hz. That is 4 opposing luminance pairs/s over > 25 % of the stage. WCAG 2.3.1 allows 3/s. `flashGate` (`post.ts:50`) never sees the switch. | Vitest with a fake clock: alternate presses every 125 ms for 2 s. Count k reversals with a swing ≥ 0.1 per 1 s window. ≤ 3 kills C1. | Bound the rate in `camera/overlay.ts`. Example: ignore a press while 0 < k < 1, so one on/off pair takes ≥ 0.4 s (≤ 2.5/s). Keep `KeyC` out of `midi.ts` KEYS until the rate is bounded. Keep the Vitest. |
| C2 | MEDIUM | With `person: 'cut'`, every scene pays the camera cost. None of it is billed, and the governor cannot cut it. | `_c`: "every scene now pays what a camera scene pays". The GPU timer wraps `drawScene` only (`engine.ts:209-220`). The step rule reads late frames and JS time only (`quality.ts:89-108`). The plate pass runs at stage size (`_g`, Light row). The worker runs inference in its own GL context. | Light (M4, scale .6-.75), look `card`, the heaviest non-camera scene (ELECTRIC BREAK: GPU 8.15 ms at .75, STATE). It now also pays the worker (about 27 masks/s) and camera GL (2.3 ms p95). Late frames rise. The governor drops the scene to .6; the overlay and worker cost stay. The per-scene bill does not change, so a report built on billed ms still shows PASS. | H2 on the M4, Light, look `card` on vs off, the 3 heaviest non-camera scenes, 60 s each: late frames per 60 s, plus a TIME_ELAPSED query around `camTick` GL and the plate pass. Equal late counts kill C2. | The coder's report carries these numbers. The lead adds a Light rule (example: `'cut'` → `'full'` on Light) only if late frames rise. |
