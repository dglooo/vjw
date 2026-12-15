# Design: global camera overlay · part h: Variant C

## Variant C: overlay scene
**Summary.** The look is a normal scene document. After the transition, the engine draws it with `drawScene` into its own target, and the stage pass copies that target. A new generator `native/show` puts the mixed scene into the overlay scene as layer 0. This is the vs3 "layer" (research §7: a second scene in its own target, kept across scene switches), rewritten by analogy.

```mermaid
flowchart LR
  SA["scene A into shot a"] --> TR["transition into shot d<br/>fade only"]
  SB["scene B into shot b"] --> TR
  SA -->|no fade| SH
  TR --> SH["native/show<br/>layer 0 of the overlay scene"]
  SH --> CO["live.ts compositor<br/>into shot c"]
  FR["native/frame"] --> CO
  NC["native/camera, native/outline"] --> CO
  CO --> SP["stage pass: copy c"] --> HP["heat post"] --> CV["stage canvas"]
```

**Look as data.** Existing `LayerDoc` fields only (research §2.2, §4).
| brief parameter | field |
|---|---|
| person cut / not cut / off | `native/camera` `cut` (research §1.6); the layer muted |
| backdrop | `native/frame` `fill` (research §1.8) |
| frame, border, glow | `native/frame` inputs |
| scene behind / inside | `clip: inside / outside` on the `native/show` layer and on the camera layer (research §4.1) |
| placement, scene zoom | layer `xf` (`placed()`, `live.ts:390-411`) |
| pop-out | a camera layer with no clip, as Emerald Gate (research §4.5) |

`builtin:show-frame-cam` (research §4.4) is the template: its tunnel layer becomes `native/show`.

**Modules and files.**
- `web/src/scenes/show.ts` (new native).
- `gl/engine.ts`: two more shot-size targets, the route above, a module variable for the show texture.
- `gl/live.ts` + `app.ts:626-633`: `prepare(keep)` keeps the overlay `Live`.
- `doc.ts`: a mark "this scene is an overlay look". `library.ts`: overlay looks stay out of the rotation, as `:66-67` does for camera scenes.
- `scenes/builtin.ts`: the look scenes. The switch: part `_b`, with a scene id instead of a row name.

**Acceptance.**
| criterion | how |
|---|---|
| scene changes | the overlay `Live` is in `keep`, so `prepare()` never disposes it (`live.ts:1351-1359`) |
| fades | drawn once, on the transition result |
| worker lifetime | the camera layer's user lives in the overlay `Live` (`scenes/camera.ts:45`) and holds `count() > 0` while the overlay is on |
| flash | bound inputs pass `boundStep` / `flashGate` on the shared budget (`live.ts:114-117`, `:852`). Audio bindings (kick to `pulse`, a gated `hit`) come free |
| cost per frame | each layer = 1 generator pass + 1 composite at shot size (`live.ts:900-941`). 3 layers = +6 passes; +7 in a fade. +2 targets |
| REC, control | unchanged stage canvas; part `_b` |
| look editing | the E editor and Remote AI `scene.put` edit the look with no new UI |

**Risks.**
- The overlay is drawn at shot size. On Light (scale .6 to .75, STATE HEAD) the line and the camera are upscaled. A and B draw them at stage size.
- `native/show` reads a shot target. In a normal scene it would read the target that is being drawn (a feedback loop). It must be `hidden()` unless the engine has set the show texture.
- The change reaches `live.ts`, `doc.ts`, `library.ts` and the AI contract (`checkScene` over 246 built-ins, STATE HEAD GPU 10.8). PIN and H2 risk is the highest of the three.
- A swap between two look scenes can drop `count()` to 0 between dispose and create: a worker restart (`camera.ts:307-312`).
- Gaps G7 and G8 block C.

**Roadmap.** Any scene could become the overlay (the full vs3 layer). That is a larger feature than the brief asks for.

**Effort.** L.
