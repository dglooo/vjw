# Plan — reaction hotkeys, part l: steps S3.3, S3.4 (vs3, the natives, key A, the chip)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S3.3 [x] Funnel 2, `frame()`, key A
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** R1 on vs3 scenes and on the natives' own band reads (D4); key A joins the rule (D5, C10) (design `_e`:51, `_response_h`:14, `_response_k`:32-36).
- **Files:** `web/src/app.ts`.
- **Behaviour:**
  - Funnel 2 (:667): `vs3Live.s = st.analyser === 'vs3' ? <reactions' vs3>(rx, vs3.out, <scratch>) : null`. The scratch is one module-level `Vs3Out` beside the `vs3` instance (:406). `app.ts` already has a `vs3` constant: import the function under another name.
  - D4 (:690): `const fs = off ? Object.assign(idle, f, IDLE_FRAME) : frame(rx, f, heard)`. `heard` is one module-level frame beside `idle` (:385), with its own `energy`, `level` and `att` objects. Off's path is untouched.
  - Key A (:331): the case calls `keyA(rx, settings.get())` in place of the direct patch.
  - The set-list cue's analysis toggle (:630) stays as it is (roadmap, design `_response_l`:48).
- **Tests:** none new in node: T-RK1e, T-RK12 and T-RK4b pin the three functions. This step only calls them.
- **Done:** GATES. RUN `pin`: exit 0 (R7: at rest `frame()` and `vs3()` return their input). Browser checks on `/?debug`, a track playing:
  1. The CP0 record's vs3 scene in vs3 mode: `1` → `(await import('/src/audio/vs3.ts')).vs3Live.s.kick` reads 0 after the ramp.
  2. `builtin:tunnel`: `2` → the tunnel's bass pulse stops; `` ` `` → it returns.
  3. `A` twice within 0.3 s: the analyser does not change. `A` once: the chip reads `analysis off` within 0.6 s.
  - The report gives one frame-time number.
- **Depends:** S3.2. **LOCK:** tracking S4.4 (`app.ts`) merged.
- **npm deps:** none. **Donor:** none.

**Changed during implementation:** (a) the module-level frame is `heardFrame`, not `heard`: `app.ts` already has `const heard = () => heardAt(...)` (:231). (b) `frame` is `app.ts`'s own rAF function, so both functions come in renamed: `frame as reactBands`, `vs3 as reactVs3`; the scratch beside `vs3` is `vs3Heard = { ...vs3.out }`; `heardFrame` takes its `level` and `att` as copies of `AVERAGE`. (c) The plan's line numbers had moved: found by text. (d) Done line 3, "`A` twice within 0.3 s: the analyser does not change", holds when the first `A` lands in a closed gate (design `_response_k` C10; T-RK4b: "the gate is closed in all three cases"). At an open gate the first `A` commits Off at the next frame and the second returns at the next opening: measured off at +2 ms, ours again at +502 ms.

### S3.4 [x] The chip shows the muted reactions (D7)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the user sees a mute at the press, also while a ramp waits behind the gate (design `_e`:35 and :54, `_response_d`:52).
- **Files:** `web/src/store.ts`, `web/src/ui/Overlay.tsx`, `web/src/app.ts`.
- **Behaviour:**
  - `store.ts`: `reactOff: readonly Reaction[]` in `UiSnapshot` (:8); `[]` in the first snapshot (:70). It lives in memory only: no storage key, and a reload starts with all four on (design `_c`:43).
  - `app.ts`: each of the five reaction cases (`Digit1`–`Digit4`, `Backquote`) ends with `store.patch({ reactOff: off(rx) })`.
  - `Overlay.tsx` (:332): `audioSummary(a, s.style.detected, s.sceneGenre, s.reactOff)`.
- **Tests:** none new in node: T-RK11 pins the text (S2.6); `off()` is pinned with the state tests.
- **Done:** GATES. One browser check: `1`, then `4` → the chip ends with `· −kick −lead` at once, before the ramps end; `` ` `` → the suffix goes; with the editor open the suffix stays (it names `want`). One frame-time number.
- **Depends:** S3.2, S2.6.
- **LOCK:** tracking S4.1 (`store.ts`, `ui/Overlay.tsx`) and S4.4 (`app.ts`) merged.
- **npm deps:** none. **Donor:** none.

**Changed during implementation:** (a) `off` comes into `app.ts` as `off as reactOff`: `frame()` has its own `const off` (the analysis-off flag, :562), and the other imports from `reactions.ts` are renamed the same way. (b) The editor screens draw no audio chip: `Overlay.tsx` returns only the transport and the notice when `s.editor || s.shader`, and `app.ts` ignores every key there but L, G and Esc. So "with the editor open the suffix stays" is read from the store: `reactOff` stays `["kick","lead"]` while the editor is open (`want` false, `g` back at 1 by rule 6), a `` ` `` pressed there changes nothing, and the chip reads `· −kick −lead` again the moment the editor closes. (c) A `pin` run in a fresh worktree needs the git-ignored `web/public/mediapipe/` and `web/public/models/*.task` (copied from the main repo; without them `pin` exits 2 BLOCKED, "Model missing").

Notes:
- S3.3 and S3.4 both edit `app.ts`: one at a time, S3.3 first.
- The M button of the Sources tab never changes a reaction, and a reaction key never changes `settings.mute` (design `_c`:38-41). No step adds a link between them.
