# Plan: camera point tracking · part k: steps S4.1, S4.2 (CP4, the page contract 1 of 2)

### S4.1 [x] The points switch: `vjw.camPoints`, one Camera menu row
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** rev 2 §R5 (D11): one app-wide switch, off by default, persisted. No key, no MIDI pad.
- **Files:** `web/src/store.ts`, `web/src/camera/camera.ts`, `web/src/ui/Overlay.tsx`.
- **Behaviour:**
  - `store.ts`: `camPoints: boolean` (false) and `ptsError: string | null` (null), beside `camOverlay` (:51-52, :70).
  - `camera.ts`: `export function setCamPoints(on)`: `store.patch({ camPoints: on })`; the key `vjw.camPoints` = `'1'`, or removed; `setPoints(on)`. At import it reads the key (a missing key = off) and applies it. The pattern is `camera/overlay.ts:187-206`. Nothing else calls `setPoints`.
  - The points lane's `onFail` also publishes `ptsError`. A good points message clears it.
  - `Overlay.tsx`: one row in the Camera menu, after the look list and before `<h3>Clips</h3>` (:286-287): a button with `aria-pressed={s.camPoints}`, text "Hand + face points on / off". Under it `s.ptsError` as `<p className="err" role="status">`, as the camera's own line (:268-272).
  - `midi.ts` and the key handler are not touched.
  - Flash: the switch changes `need()` only. Off → the lane retires → `stop(pts)` → the slots fade through the gate.
- **Tests:** none new in node. T-PT-SW (S2.1) pins the gate. Row `points-off` + `--control` (S5.3) pins the default and the key.
- **Done:** GATES. One browser check on a fresh profile: the row reads off and the key is absent; with a claim held from the console (`usePoints(3)`), `__cam.pts().hosts` stays 0; a click → 1; a reload → still on; a click → `__cam.idle()[1]` true within 1 s.
- **Depends:** S3.3 merged and CP3 passed. **npm deps:** none. **Donor:** none.
- **L11 done (part `_o`, lead edit):** `sourceGroups(custom, points = true)` in `bind.ts` (test `L11` in `bind.test.ts`); `Panel.tsx` and `SourcesTab.tsx` pass the store's `camPoints`. Switch off: 13 groups in both, no `hands` / `face`; on: 15.
- **Changed during implementation:** (1) At import only a `'1'` key is applied (`setCamPoints(true)`); a missing key keeps the default off and nothing is written at import, as `overlay.ts` (its test's `localStorage` stub has no `removeItem`). (2) The error line shows while `camPoints && camLive`, as `camLine` gates `camError` on `camLive`; text `Points stopped (<why>), retrying`, a `Model missing` message as is. (3) The Scene tab select keeps both point groups for a binding already on a point id (`pointBits(b.source) > 0`), so the select shows its real source and not the first option. (4) A good reply also clears `camPts.error` (part `_j`: deferred to S4.1).

### S4.2 [x] Toy channel kinds `hands` / `face` + `fx/lib/points.glsl`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** rule P1 site 1 (the parse) and the GLSL half of P7.
- **Files:** `web/src/fx/toy.ts`, its test file, `web/src/fx/lib/points.glsl` (new).
- **Behaviour:**
  - `ChannelSrc` (:7) gains `'hands' | 'face'`. The directive pattern (:70) accepts both.
  - `readsPoints(passes): number` beside `readsCamera` (:137): `HANDS`, `FACE` or both. `readsCamera` does not change: a toy that reads only `hands` takes no mask user.
  - Grep every closed list of channel kinds (`check.ts`, `contract.ts`, the editor's hints). Add the two kinds where the list is closed. The report lists the places.
  - `points.glsl`, registered as `fx/lib/camera.glsl` is (`#include <points>`):

| function | gives |
|---|---|
| `vec4 ptHand(sampler2D hands, int side, int i)` | the texel of point `i` of hand `side` (0 left, 1 right): `xy` camera frame uv, `z` depth, `a` = `on` |
| `vec4 ptFace(sampler2D face, int i)` | the texel of face point `i` |
| `ivec2 ptEdge(sampler2D tex, int row, int e)` | the two point indices of edge `e`. `row` = the first edge row (hands 2, face 1). It wraps: column `e % 1024`, row `row + e / 1024` |
| `vec2 ptStage(vec2 c)` | the stage uv (y up) of a camera frame uv: the inverse of `camUV` (`camera.glsl:13-17`), mirror included |

  - Every read is `texelFetch`. No filtering is assumed.
- **Tests:** P-CH1: `// @channel1 hands` and `// @channel2 face` parse; `readsPoints` gives 1, 2 and 3; a hands-only toy gives `readsCamera` false; an unknown kind is still an issue. `#include <points>` resolves where `#include <camera>` does.
- **Done:** GATES.
- **Depends:** S2.1. **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) `fx/lib/points.glsl` already existed (GPU engine 3.4: `latticeUV`, layouts, `morphPoints`, `idHash`; used by two built-ins and two editor examples), so the four `pt*` functions are appended to it: `#include <points>` gives both, and the later steps' `#include <points>` holds. (2) `ptStage` reads `iCamXf`, which `camera.glsl` declares too: both files now declare it under `#ifndef VJW_CAM_XF`, so a pass includes both in any order (`camera.glsl` +3 lines). (3) `ptStage` guards its divide: `iCamXf` is 0 before the camera's first frame (`camera.ts:151`), and a plain inverse gives NaN there (NaN × `a` = NaN). (4) "An unknown kind is still an issue": it stays the rule-2 warning it is today (the line stays a comment), not a compile-stopping issue. (5) Closed kind lists: `toy.ts` (type, `FORMS.channel`, the directive pattern, the header) and `editor/Shader.tsx` `srcs`; `check.ts` and `contract.ts` hold none (both go through `splitToy`; `contract().lib` = the `lib` keys, unchanged). (6) Node cannot run GLSL: `ptStage` = camUV's inverse is pinned by a one-off headless WebGL2 check (scratchpad), and later by the `_l` browser check.
