# Plan — reaction hotkeys, part g2: step S1.2 (the points take the record)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S1.2 [ ] `points.ts`: the gate argument and YIELD
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the points read and write the shared record, and they yield to the key features (design `_response_c`:18, `_response_d`:11, :29, :47-48; D14).
- **Files:** `web/src/camera/points.ts`, `web/src/lightGate.test.ts`.
- **Behaviour:**
  - `export const YIELD = 0.05` on its own line (s, real time). The constants line :17 keeps its text: tracking S5.3's control replaces `GAP = .5` there.
  - `tick(s, now, gate?)` (:123):
    - without `gate`: today's code, unchanged (:124-141). So T-PT1, P-N1, P-GAP and T-PT1c run unedited;
    - with `gate`: the opening test (:134) is `now - gate.last >= GAP + YIELD`; a frame that starts ≥ 1 ramp writes `gate.last = now` (:140). The rest of the rule stays: one direction per opening, falls first.
  - `camera.ts` is not edited here. It still calls `P.tick(pts, now / 1000)`, so the shipped points keep their private gate until S3.1. The points ship OFF.
- **Tests:**
  - **T-LG4** (`lightGate.test.ts`): `points.tick` and the real `stepSwitch` on ONE record, through `lightFrame` (the points in its `points` slot). (a) The points never start sooner than GAP + YIELD = 0.55 s after `gate.last`. (b) When the overlay and the points both wait at an opening, the overlay starts: 100 % of the contested openings. Mutant: YIELD removed.
  - **T-PT-REG:** `points.test.ts` is not edited and passes (T-PT1 with both patterns at 30 and 15 fps, P-N1, P-GAP with GAP ≥ 0.39, T-PT1c).
- **Done:** GATES. `git diff --stat` shows no change in `web/src/camera/points.test.ts`. Mutants named in the report: YIELD at 0; a `tick` that ignores `gate`; a `tick` that does not write `gate.last`.
- **Depends:** S1.1.
- **LOCK** (`camera/points.ts`): tracking S3.5 (only if it was dispatched), S5.4 (only if it was dispatched), and S4.4 if its lead edit L12 (reset the slots on switch-off) touches `points.ts`. Gap RG8: the tracking plan does not name L12's file; the lead checks it before this dispatch.
- **npm deps:** none. **Donor:** none.

Notes:
- YIELD needs ≥ 20 frames per 1 s to order the points behind the keys. Below that the code order decides. The bound of I-LG1 does not depend on the order (design `_response_d`:48).
- A tracking step that edits `points.ts` after this merge keeps the `gate` parameter and the YIELD line.
