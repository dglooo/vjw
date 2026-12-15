# Design response: global camera overlay · rev 2 (skeptic C1–C12)

## TL;DR
- All 12 findings are answered. 11 are accepted (C1 with a wider rule than the example, C2 without its example lever). C12 is taken as debt, the skeptic's second option.
- **C1 (HIGH) is closed by rule I-OV1** (part `_c`). `k` is the only path from any switch to the overlay's light. `k` moves in whole 0.2 s ramps, and a ramp starts ≥ 0.5 s after the previous start. Every closed 1 s window then holds ≤ 3 luminance runs (≤ 1.5 flash pairs; the app's cap is 3). Vitest T-OV1 presses every 125 ms.
- One derived state closes C3, C4, C5 and C6 together (part `_e`). The key, a pad, the button, a look pick, a camera drop and the editor screens change `want`, never `k`.
- **Privacy (C5, part `_f`):** the overlay is not drawn on the editor screens, and the AI's stage still fails closed. It never encodes a frame with the overlay in it.
- **Recommendation unchanged: Variant B, planned directly.** No "A first" step.

## Freshness
2026-12-16 · source_commit 97a7da0 (dev) · brief `design_camera_overlay_2026-12-16_response`.
- Read: `agents/STATE.md` HEAD; the skeptic's four files in full; design parts main, `_b`, `_c`, `_d`, `_g`, `_j`.
- Narrow code reads: `midi.ts:1-70`; `gl/post.ts:1-96`; `scenes/text.ts:55-76`; `camera/users.ts`; `editor/Shader.tsx:78-117`, `:300-424`; `editor/tiles.ts:96-119`; `ui/Overlay.tsx:193-210`; `app.ts:250-279`; `gl/engine.ts:58-99`; `scenes/frame.ts:40-57`; `scenes/camera.ts:14-53`.
- Greps: readers of the stage canvas; `key` in `ui/Midi.tsx`; `VS` in `engine.ts`; the mount rule of the AI channel in `Shader.tsx`.
- Nothing was run. No number in this response is measured.

## Parts
| file | content |
|---|---|
| this file | TL;DR, Freshness, `## Skeptic response` C1–C5 |
| `_response_b.md` | `## Skeptic response` C6–C12; items taken from the skeptic's §2 |
| `_response_c.md` | §R1 rule I-OV1: the rule, the bound, the state diagram |
| `_response_d.md` | §R1 MIDI pads, tests; §R4 cost on Light (C2) |
| `_response_e.md` | §R2 derived state: `want`, `shown`, `held`; the contract |
| `_response_f.md` | §R2 tests; §R3 the AI's stage still (C5) |
| `_response_g.md` | rev 2 marks, Recommendation, Decision needed, gaps |

## Skeptic response
| ID | answer | change to the design | test ID or evidence |
|---|---|---|---|
| C1 HIGH | accept | Rule I-OV1 (§R1) bounds every path to the overlay's light, not only the key. `_d` Flash bullet 5 is withdrawn. `KeyC` joins `midi.ts` `KEYS` only in or after the step that lands I-OV1 | T-OV1, T-OV2, T-OV7 (Vitest); H2 row `overlay-8hz` (lead) |
| C2 MED | accept the measurement, reject the example lever | §R4: the coder's report carries late frames on vs off and two timer numbers. No Light rule before the number. `'cut'` → `'full'` is excluded: it shows the room | the coder's report, M4 Light |
| C3 MED | accept | §R2: no picture → `want` false → `k` ramps to 0. The picture returns → `k` ramps to 1. The stored switch stays on | T-OV3 |
| C4 MED | accept | §R2 rule 4: one derived `held` and one handle, applied every frame. No setter touches the counter | T-OV4 |
| C5 MED | accept | §R2 + §R3: not drawn on the editor screens; `still()` waits until the overlay is not drawn, and fails closed | T-OV5a (Vitest), T-OV5b (harness) |
