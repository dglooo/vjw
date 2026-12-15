# Design: global camera overlay · part b: look data, control

## Look data (variants A and B)
One value describes the whole look. Variant C uses a scene document instead (part `_h`).

```ts
// web/src/camera/overlay.ts
export type OverlayLook = {
  person: 'off' | 'full' | 'cut' // no picture · the whole picture · the person only (needs the mask)
  popout: boolean                // 'cut' only: the frame does not clip the person; the person covers the line
  backdrop: [number, number, number, number] // plate colour, straight RGBA; a = 0 leaves the scene visible
  side: 'in' | 'out'             // plate inside the frame (camera in a frame) · outside it (the show in a window)
  frame: { shape: number; sides: number; round: number; size: number; aspect: number; x: number; y: number; rotation: number }
  line: { width: number; color: [number, number, number]; glow: number }
  cam: { x: number; y: number; zoom: number }   // crop of the picture inside the plate
  scene: { x: number; y: number; zoom: number } // B only: the scene's centre and scale; identity = .5, .5, 1
}
export const LOOKS: Record<string, OverlayLook> // named rows; the persisted pick is the row NAME
```

| brief parameter | field | note |
|---|---|---|
| person cut / not cut / off | `person` | only `'cut'` needs the mask, so only `'cut'` runs the worker |
| backdrop none / colour / the scene | `backdrop` | alpha 0: the scene shows behind the person. Alpha 1: solid. Between: a dimmed scene, as `SHOW_FRAME`'s fill at .55 (research §4.4) |
| frame shape | `frame.*` | names, units and shape indices of `native/frame` (research §1.8), so `frameUniforms` (`frame.ts:46-52`) fills the SDF uniforms |
| border width / colour / glow | `line.*` | width 0 = no line |
| position, size, layouts | `frame.x`, `.y`, `.size`, `.aspect`; `scene.*` | half / third / full (research §10.1) and corner (brief) are rows in `LOOKS` |
| scene behind / inside the frame | `side` | `'in'`: scene behind. `'out'`: scene inside, with an opaque backdrop |
| pop-out | `popout` | research TL;DR line 8 (Tella: person in front of the frame) |
| camera crop | `cam.*` | research §10.1 `twin-x`, `twin-y`, `twin-zoom` |

- Pixel order, bottom to top: scene, backdrop, camera picture, line and glow. With `popout` the person is above the line.
- First rows: `corner` (circle, whole picture), `card` (rounded rect, cut person on a colour), `window` (`side: 'out'`), `half`, `cutout` (frame = the stage, no line, cut person over the scene). ⚠️ Assumption, needs confirmation: all values are start values until the screenshot.
- More frame kinds (dashes, corner brackets: research §9.2, §9.3) = one more number in `line` and one function of the SDF distance. Add them when the screenshot asks.
- `plateUniforms(look, k, stage, camera)` is a pure function from this value to shader uniforms. It is the Vitest surface: the identity look, each layout row, no camera.

## Control and persistence (A, B and C)
The text switch is the pattern (research §5.4: `showText`, `vjw.text`, key X).
- `setCamOverlay(on)`: `store.patch({ camOverlay })` + `localStorage 'vjw.camOverlay'` (`'1'` / `'0'`, default `'0'`: the overlay is opt-in).
- `setCamLook(name)`: `store.patch({ camLook })` + `localStorage 'vjw.camLook'`. An unknown name falls back to the first row, so a renamed row cannot break a start.
- Key: `KeyC` in the `app.ts:256-359` switch. It is free there (research §5.3). MIDI follows the key-code mirror (`midi.ts:24`). Gap G9.
- Tool bar: one button beside Text `X` (`Overlay.tsx:336-344`).
- Camera menu (`Overlay.tsx:252-280`): the list of look names. No key steps the looks; add one when the user asks.
- The key never opens a camera prompt. The Camera menu's state line (`camera.ts:159-160`) already tells why a picture is missing.
- The switch slews one number `k` from 0 to 1 (⚠️ Assumption, needs confirmation: 0.2 s). `k` scales the plate's opacity and, in B, the scene placement. A press never hard-cuts a large bright area.
