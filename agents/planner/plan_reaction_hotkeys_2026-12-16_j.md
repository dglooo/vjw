# Plan — reaction hotkeys, part j: steps S2.5, S2.6 (F-OFF, the chip text)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S2.5 [x] F-OFF: Off clears the flash memory (D6)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the root fix of finding F-OFF (design `_d`:25-34). A bugfix by SDLC §6: the failing test first.
- **Files:** `web/src/gl/post.ts`, `web/src/gl/post.test.ts`.
- **Behaviour:**
  1. RED: write T-OFF1 and run it on today's code. It must fail (exit 1). The report holds that output.
  2. Root cause (design `_d`:28): while Off a ⚡ input reads 0, but `FlashState.prev` holds. With `prev` ≥ .5 at the turn, the return passes `min(y, prev)` and counts no onset (`post.ts:53`, `:61`).
  3. Fix, one statement: in `boundStep` (:72), on the Off path (:73), set that input's `flash.prev = 0`. A return then needs a counted onset.
  4. GREEN: T-OFF1 passes. The other tests of `post.test.ts` pass unedited.
- **Tests** (`post.test.ts`; matrix §2):
  - **T-OFF1:** a ⚡ input on a source held ≥ .5; Off for some frames; then back. The return is a counted onset. 0 uncounted returns.
  - **T-RK2d:** a ⚡ input on a held source × `g`, where `g` comes from the real `reactions.tick` under `toggle(kick)` every 125 ms for 10 s. `flashGate` (:50) counts ≤ 3 onsets in any closed 1 s.
- **Done:** GATES. The report gives the RED output, the GREEN output and the number of changed lines in `post.ts`.
- **Depends:** S2.1 (T-RK2d drives the real `tick`). **LOCK:** none: no tracking step edits `gl/post.ts`.
- **npm deps:** none. **Donor:** none.

**Changed during implementation:**
- The fix is the one statement of the plan: `post.ts:74` `if (off) return x.flash ? (x.flash.prev = 0) : (x.rest ?? 0)` (the same 0 returns). I also reworded the `boundStep` doc comment (+1 line): "its states hold for the turn back on" is no longer true for a ⚡ input's `prev`.
- T-RK2d asserts one more thing than the plan: `ups(out)` equals `ups(g)` (each rise of `g` through .5 is one counted onset: none refused, none the held source's own). `≤ 3` alone is too weak here: under the real `tick` the run has 9 rises in 10 s, at most 2 in any closed 1 s (0 and 0.87 s, then ≥ 1.23 s apart), so the cap never acts. Mutation checks on `post.ts` (restored after): `flashGate` forgetting `prev` each frame fails the equality (exit 1); `cap = Infinity` (the matrix's second bad input for T-RK2d) does NOT fail T-RK2d. The four existing `flashGate` tests catch that one (4 fail), so the per-second limit stays pinned there.

Not in this step:
- F-OFF's twin for a built scene that is cut back in (`gl/live.ts:621`): a hardening line (design `_response_m`:49).
- The non-⚡ step at the turn to Off and back (design `_d`:27): the row `analyser-8hz` measures it.

### S2.6 [x] The chip text
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the text half of D7 (design `_e`:35, `_response_h`:36): the audio chip names what the user muted.
- **Files:** `web/src/ui/bar.ts`, `web/src/ui/bar.test.ts`.
- **Behaviour:** `audioSummary(s, detected, scene?, off: readonly Reaction[] = [])` (:12).
  - With an empty `off` the text is today's, character for character.
  - Else the text gains ` · ` and one token per reaction, in key order, joined by one space. A token = U+2212 (the minus sign of the design's example) + the reaction's name: `ours · auto dnb · mid · −kick −lead`.
  - With the analyser Off: `analysis off · −kick`.
  - `Reaction` is a type import from `reactions.ts`.
- **Tests** (`bar.test.ts`):
  - **T-RK11:** the exact token for each of the four reactions; all four together; no suffix at rest; the Off case.
  - Today's assertions (:8-17) stay unedited and pass.
- **Done:** GATES.
- **Depends:** S2.1 (the type). **LOCK:** none: tracking's lead edit L11 touches `Panel.tsx` and `SourcesTab.tsx`, not `bar.ts`.
- **npm deps:** none. **Donor:** none.

Notes:
- ⚠️ Assumption, needs confirmation (part `_r`, choice 7): the suffix also shows on `analysis off`. Reason: `want` outlives Off, and the chip names what the user muted (design `_response_h`:24). The design gives no Off example.
- S2.5 and S2.6 need only S2.1. The lead can use either to fill a wait on a locked file.
