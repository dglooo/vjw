# Design response: camera point tracking · part i: §R5 the points switch (user decision), rev 2 marks

## §R5 The points ship OFF (rev 2; adds to P1)
User, 2026-12-16, relayed by the lead: "we build the points, but do not switch them on yet; I will check them myself later."

1. One app-wide switch: `store.camPoints`, kept in `vjw.camPoints` (`'1'` = on; a missing key = off). Default off. The name follows `vjw.camOverlay`; "points" alone already means particle scenes in this code.
2. One gate, in `camera/users.ts`: while the switch is off, `need()` returns 0, whatever the claims.

```ts
// camera/users.ts (pure, as today)
export function setPoints(on: boolean): void   // the store's setter calls it; nothing else does
export const need = (): number                 // 0 while off; else the OR of the live claims
```

3. With `need()` = 0 the points lane is not wanted (P1: `need() > 0 && cam.live`). So no worker spawns, no `.task` file is fetched, and no landmark wasm runtime or context exists. The sources read their idle values and the textures read "off".
4. Claims are still counted while the switch is off. Switching on takes effect at the next tick, with no scene reload.
5. Control: one row in the Camera menu. No hotkey and no MIDI pad: a pad has an 8 Hz path, the menu has none. ⚠️ Assumption, needs confirmation: the Camera menu is the place; its code was not read.
6. Flash: the switch changes `need()` only. `on` still moves under I-PT1 rev 2, so a flip fades the points in or out through the gate.
7. Ships with nothing that claims points:
   - no built-in scene reads `hands` / `face` or binds a point source;
   - no `OverlayLook` row follows the person (P9: the follow is a later change of the overlay epic). When it comes, its claim passes through `need()`, so the switch gates it too.
8. Playlist: a points scene sits out while the switch is off (§R4, C10).
9. Harness rows and node tests set the switch on themselves (the way H2 pins `vjw.profile`).

## Tests
| ID | check |
|---|---|
| T-PT-SW | `users.ts`: switch off + a live claim: `need()` = 0. Switch on: the claim's bits. Off again: 0 |
| T-PT-LIB | every built-in doc: `needsPoints(d)` is false |
| runner row `points-off` | default storage, the test toy held, the fake camera live, 10 s: 0 points-lane hosts were constructed (so no model was loaded). `--control`: the same row with `vjw.camPoints = '1'` must count ≥ 1 host |

## S7 (rev 2; replaces `_j` "No user gate")
- S7 is the user's own check, at a time he picks, with the switch on. It is not the lead's and not a harness row.
- Until he reports, the S7 row of the gate record is UNKNOWN. UNKNOWN is never PASS. The build can close S6 without it.
- He needs something to look at, and no built-in may claim points. Default: the runner's test toy (gap G15) as a standalone scene file, opened through L → Import. ⚠️ Assumption, needs confirmation: the lead confirms this with the user's next scene order; a Tier S points scene replaces it.

## Rev 2 marks (design text replaced by this response)
| design part | replaced or changed | by |
|---|---|---|
| `_b` P1 | `need()` gains the switch gate | §R5 |
| `_b` P2 | the CPU canvas line; the GPU lost-context clause | §R1 |
| `_b` P3 | `world` field; the synthetic arm's script in `init` | §R4, §R3 tests |
| `_c` P4 | `step()`'s time argument; nearest-wrist rule for `SEEN` | §R4, §R3 |
| `_c` P5 | the diagram, `GRACE`, the slew bullet | §R3 |
| `_c` P6 | `hands` definition; `pinch` / `grip`; the trigger line | §R3 rule 7, §R4 |
| `_d` P7 | the face texture size; the upload rule | §R4 |
| `_d` P10 | items 2 and 4 | §R3 |
| `_e`, `_h` | the `:110` rows | §R1 |
| `_f` | "the GPU does none"; "Its node tests are the guard"; `leaving`; the canvas bullet | §R1, §R2 |
| `_g` | file layout + `lane.ts`; rows "worker's GL context", "page's GL context", "no hand in view" | §R1, §R2, C8 |
| `_h` | R-B2, R-B4 | §R2, C7 |
| `_i` | row "one worker per family" | C4 |
| `_j` | rows `:110-111`, "extra wasm runtime", "`hands`-only scene"; D6; "No user gate" | §R1, C4, C7, §R5 |
| `_k` | the spike's place, list and rules; G6, G13 | part `_j` of this response |
