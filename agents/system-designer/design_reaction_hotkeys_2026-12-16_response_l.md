# Design response — reaction hotkeys, part l: §R8 merge order (C11); Variant A rev 2 files and effort

Part of `design_reaction_hotkeys_2026-12-16_response.md`.

## §R8 Merge order against the tracking lane
Facts (tracking plan `_b`:33). The tracking steps on shared files are:
- the runner: S3.4, S5.3;
- `camera/camera.ts`: S1.2 (running), S3.3, S4.1, S4.3;
- `app.ts`: S3.3, S4.4;
- `store.ts` + `ui/Overlay.tsx`: S4.1.

S3.3 puts the `P.tick` call into `camera.ts tick()` (plan `_j`:15).

Rule: one lane per file at a time; merges one at a time. In order:
1. **Now, the runner file:** step S0 (M-RG1, M-RG5). It merges before tracking S3.4 starts.
2. **Now, no shared file:** `lightGate.ts`, `reactions.ts` and their tests; `gl/post.ts` (D6); `camera/overlay.ts` (the gate argument).
3. **`camera/points.ts`** (the gate argument, YIELD): between two tracking steps on that file. ⚠️ The file lists of S4.4 (lead edit L12) and S5.4 were not read. The lead checks them before the dispatch.
4. **After tracking S3.3, S4.1 and S4.4 are merged:** the reactions steps on `app.ts` (the key cases, `turn()`, both funnels, `frame()`, the mix line, `camTick(now, lightGate)`); the hand-over line in `camera/camera.ts`; `midi.ts` in the same step as the key cases, so the learn list shows no dead button; D7 (`store.ts`, `ui/bar.ts`, `ui/Overlay.tsx`).
5. **Runner rows** `react-*` and `analyser-8hz`: after tracking S5.3 merges, or before it starts.
6. **Row `points-sum`:** when both lanes are merged. It gates the close of the lane that ends last.

Between tracking S3.3 and step 4 the points tick runs on its private gate. The points ship OFF (`vjw.camPoints`), so no ungated points light reaches a stage.

Lead edit for the tracking plan: after step 4 the only call form is `P.tick(pts, now / 1000, gate)`. The merged signature has no `dt`.

## Variant A rev 2: files (replaces `_e`:26-38)
| file | change |
|---|---|
| `web/src/reactions.ts` (new) + test | the table of §B1, I-RK1 rev 2, `tick`, `apply`, `vs3`, `frame`, `off` |
| `web/src/lightGate.ts` (new) + test | I-LG1: `LightGate`, `turn()` |
| `web/src/app.ts` | the record, `turn()`, 8 key cases, both funnels, `frame()` at `:690`, the mix line, `__reactions` |
| `web/src/midi.ts` + test | 8 `KEYS` entries; the label `lead (mids + highs) on/off` |
| `camera/overlay.ts`, `camera/points.ts`, `camera/camera.ts` | the gate argument: about 5, 4 and 2 lines |
| `web/src/gl/post.ts` + test | D6: the F-OFF fix |
| `store.ts`, `ui/bar.ts`, `ui/Overlay.tsx` | D7: the chip suffix |
| `web/scripts/overlay-runner.mjs` | S0; meter G; rows `react-reach`, `react-8hz`, `react-8hz-sum`, `react-8hz-level`, `react-4pad`, `analyser-8hz`, `react-keys` |

**Count:** 11 product files (2 new, 9 edited) in 4 modules (root, `camera/`, `gl/`, `ui/`), plus the runner. Rev 1 with D6 and D7: 7 files in 3 modules.

## Effort
**M**, the same class. Against rev 1:
- plus about 30 product lines for the gate (`lightGate.ts` 15, the camera modules 11, `app.ts` 4) and T-LG1 … T-LG4;
- plus about 14 lines for `frame()` and T-RK12;
- minus the own gate and the `kind` memory in `reactions.ts`;
- plus step S0 and meter G in the runner. The runner stays the larger half of the work.

## Roadmap (adds to `_h`:5-13)
- A set-list cue calls `toggle`, `reset` and `pick`. Its light goes through the same record with no new code.
- A later light switch (a text layer's fade, a video layer) joins by taking the record as an argument. Nothing is built for that now.
- Hold-to-mute pads, a fifth reaction and Electron stay as `_h` states them.
