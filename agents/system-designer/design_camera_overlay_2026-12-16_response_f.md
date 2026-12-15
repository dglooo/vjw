# Design response: camera overlay · part f: §R2 tests; §R3 the AI's stage still (C5)

## §R2 Tests (proposed IDs)
- **T-OV3** (C3): `picture` false → `k` reaches 0 and stays there. `picture` true → `k` reaches 1. A row with `person: 'off'` keeps `k = 1` without a picture.
- **T-OV4** (C4, on the real `users.count()`): on with `card` → 1. Pick `corner` → 0 after the ramp. Pick `card` → 1. Pick `cutout` → 1, never 2. Off → 0 after the ramp. `editing` with `card` → 0 after the ramp; `editing` off → 1.
- **T-OV5a** (C5, C6): `editing` true → `k` reaches 0 and `held` is false.

## §R3 The AI's stage still never carries the overlay (rev 2, new)
Facts from the code at 97a7da0:
- The stage canvas has two readers. REC (`recorder.ts:38`) writes a local file, and the overlay belongs in it. `still()` (`editor/Shader.tsx:93-100`) is the other reader. A grep for `drawImage`, `captureStream`, `toDataURL`, `toBlob` and `readPixels` in `web/src` finds no third reader of the stage. Tiles read their own target (`tiles.ts:112-113`), and layer stills too (`live.ts:1057`). The overlay is drawn only in the stage pass.
- `still()` feeds `shot()` (`Shader.tsx:105`). `shot()` feeds the answers of `push`, `scene.put` and `still` (`:355`, `:373`, `:417`). The answers go to the dev channel (`:439`) and to the remote relay (`:448-458`).
- The AI channel exists only while G is open: `Open` mounts on `store.shader` (`Shader.tsx:133-135`).

The rule has two layers. Both are required.
1. **Not drawn on the editor screens** (§R2, `editing`). The slot is null at most `GAP` + `RAMP` = 0.7 s after G opens.
2. **Fail closed at the boundary.** `still()` draws the stage only in a frame where `camOverlayDrawn()` is false. Otherwise it waits for the next frame. `in3s` (`Shader.tsx:103`) already ends the wait: after 3 s the call answers "no still". `push` and `scene.put` wait `STILL_MS` (1.5 s) first, so only an immediate `still` call can fall into the 0.7 s.

Why layer 2 is exact: the stage keeps no drawing buffer (`Shader.tsx:91-92`), so an older frame cannot be read. With the slot null, the frame that `still()` copies came from today's stage pass.

Layer 2 does not depend on the screen. If a later change lets the AI channel run on the stage screen, a still with the overlay on fails. It does not leak.

What the AI gets: the scene as it wrote it, with no frame and no person on top. It has no reason to change its shader for them.

Not changed by this epic (for the lead):
- A camera scene's own picture is in its stage still today. The user orders such scenes from the AI on purpose (STATE 2026-12-15: LIMEN, GOLD RIG, TRIAD). The overlay adds no path there and removes none.
- Layer and buffer stills never had the stage.

Evidence:
- **T-OV5b** (harness in the G10 `still.mjs` family, fake camera): `vjw.camOverlay = '1'`, look `card` with a probe backdrop colour, on a scene that has no such colour. Open G. Call `still` at once, then `scene.put` with a still. PASS: neither PNG holds a pixel of the probe colour.
