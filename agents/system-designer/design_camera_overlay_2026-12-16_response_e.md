# Design response: camera overlay · part e: §R2 derived state (C3, C4, C5, C6)

## §R2 One derived state (rev 2)
Replaces `_c` Worker lifetime bullet 1, `_c` failure rows 1 and 2, and `_j` D6.

Inputs, read every frame before `render()`:
| name | source |
|---|---|
| `on` | `store.camOverlay`, kept in `vjw.camOverlay`. The key, a pad and the button flip it |
| `pick` | `store.camLook`, a `LOOKS` key |
| `editing` | `store.editor \|\| store.shader`: the two screens where `app.ts:261-262` passes only L, G and Escape (the design's "E and G" screens) |
| `picture` | `cam.live && cam.video && cam.w > 0`: the `hidden` rule of `native/camera` (`scenes/camera.ts:51`), inverted |

Rules, applied in this order:
1. `shown` is the look that the pass draws. While `k = 0`, `shown = pick`. A look never changes while any part of the overlay is drawn, so I-OV1 also bounds a look pick.
2. `want = on && !editing && shown === pick && (LOOKS[shown].person === 'off' || picture)`.
3. `k` follows `want` under I-OV1 (§R1).
4. `held = (k > 0 || (on && !editing)) && (LOOKS[shown].person === 'cut' || LOOKS[pick].person === 'cut')`. The module keeps ONE release handle from `use(true)` (`users.ts:6-14`). It takes the handle when `held` turns true and releases it when `held` turns false. No setter touches the counter.
5. The slot is set while `k > 0` and the program linked (C7). Otherwise it is null.

```ts
// web/src/camera/overlay.ts (contract only)
export const RAMP = 0.2, GAP = 0.5 // s
export type SwitchIn = { on: boolean; pick: string; editing: boolean; picture: boolean }
export type Switch = { k: number; shown: string; held: boolean; started: number; dir: -1 | 0 | 1 }
export function stepSwitch(prev: Switch, i: SwitchIn, t: number): Switch // pure; the Vitest surface
export const camOverlayDrawn: () => boolean // the slot is set; read by the AI still (§R3)
```
`setCamOverlay` and `setCamLook` (`_b`) keep their signatures. They patch the store and `localStorage` only.

What each finding gets:
- **C3.** Camera unplugged, or "picture hidden": `picture` is false. The overlay ramps out on every scene, and it ramps back when the picture returns. A look with `person: 'off'` stays, because it shows no picture. A camera that flaps cannot flash the plate (I-OV1). `vjw.camOverlay` stays `'1'`. The Camera menu's state line (`camera.ts:159-160`) tells why nothing shows. With no live camera a held user spawns no worker (`users.ts:1-2`).
- **C4 (a).** `corner` → `card`: `pick` has `'cut'`, so the handle is taken at once. The worker starts during the ramp down.
- **C4 (b).** `card` → `cutout`: `held` stays true. There is one handle, so the count stays 1.
- **Switch off.** The handle is kept until `k = 0`. The person does not vanish during the ramp down.
- **C5, C6.** `editing` is true: the overlay ramps out and the mask user is released. Key C and the tool bar do not exist on those screens (`app.ts:262`, `Overlay.tsx:199-208`), and nothing there needs a switch. The panel (key E, `store.panel`, `app.ts:271-272`) is on the stage screen, so the overlay stays with it.
- Known effect: REC taken while an editor screen is open records the stage without the overlay.
