# Design: global camera overlay · part j: decisions, gaps

## Decision needed
Technical picks are the lead's. The user's gate is the look only: his screenshot, then the stills.

| ID | decision | designer's default |
|---|---|---|
| D1 | variant | **B**. A first and B as a delta is also valid (part `_g`) |
| D2 | overlay under or over the heat post | under. It matches a camera inside a scene today, and the post's 3/s cap covers the whole stage. B fixes this choice: its plate pass is the stage pass, and the heat post blends over the stage after it. Only A can draw the overlay after the heat post (the person then stays steady while the scene flashes) |
| D3 | key | `KeyC` (gap G9) |
| D4 | first `LOOKS` rows | `corner`, `card`, `window`, `half`, `cutout`. Values are tuned on the screenshot |
| D5 | a camera scene under the overlay (the person shows twice) | no rule in this step; tell the user. A later rule could drop camera scenes from the rotation while the overlay is on, as `library.ts:66-67` does for `!cam.live` |
| D6 | overlay on the E and G screens (the same canvas, research §2.6) | drawn there too. Only `L G Escape` pass there (`app.ts:261`), so the tool-bar button is the switch on those screens |
| D7 | linger on the mask user after switch-off | none, until gap G1 is measured |

## Research gaps
| ID | gap | blocks | size |
|---|---|---|---|
| G1 | The first-mask delay after a cold worker spawn. `camera.ts:296` logs the delay for a recycle only | D7 | one fake-camera run |
| G2 | The transition wrapper: its UV source, and every call site of the transition program besides `engine.ts:255` | B's fade path | narrow read of `engine.ts` near `:166-170` |
| G3 | The engine's resize and context-loss path for `fullscreenProgram` programs and `shots` | A, B, C | narrow read |
| G4 | Is a `temps` target (`engine.ts:124-128`) free after `drawScene`? | B's new target | narrow read |
| G5 | Can the GLSL of `native/camera` (`scenes/camera.ts:17-35`) and the line / glow of `native/frame` (`scenes/frame.ts`, shader lines unknown) be exported as chunks without a behaviour change (PIN)? | reuse in A and B | narrow read |
| G6 | Signatures: `camera/users.ts` `use` and its release; `camera/xf.ts:1-13` called for a plate aspect | A, B | two reads of about 20 lines |
| G7 | How the `live.ts` composite reads its destination, and how a generator gets a texture from the engine | C | read of `live.ts:858-955` |
| G8 | A `SceneDoc` mark for overlay looks: its effect on set lists, pickers and the AI contract | C | researcher pass |
| G9 | `KeyC` against browser-reserved keys, and the MIDI action map (`midi.ts:24`). Research §5.3 marks the free list as unverified | D3 | one browser check |
| G10 | Research §8 (lines 136-172: Tella pop-out details) was outside this brief's range. `popout` is one boolean from TL;DR line 8 | the pop-out look | read with the screenshot |

- G2 to G6 are narrow reads for the planner's brief. None needs a new research artifact.
- G1 and G9 are one run each on the fake camera.
- G7 and G8 matter only if the lead picks C.

## Assumptions (all marked in place)
1. ⚠️ Assumption, needs confirmation: `k` slews in 0.2 s (part `_b`).
2. ⚠️ Assumption, needs confirmation: the first `LOOKS` rows and their values (part `_b`).
3. ⚠️ Assumption, needs confirmation: the transition draws into a shot-size target (part `_g`, gap G2).
4. ⚠️ Assumption, needs confirmation: the overlay stays visible on the E and G screens (D6).

## For the skeptic
The claims most worth an attack:
- B's off path is today's code, bit for bit (PIN, H2).
- One mask user outside the scenes is enough to stop the retire branch (`camera.ts:307-312`).
- The overlay adds no flash source (no audio-bound input; `k` slews the key).
- B in a fade: the transition at shot size.
