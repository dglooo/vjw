# Plan — reaction hotkeys, part k2: step S3.2 (the keys, funnel 1, the MIDI list)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S3.2 [x] The eight keys, funnel 1, the MIDI list: the thin slice
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a key or a pad toggles a reaction as a ramp on ours and vs2 scenes; the analyser keys commit through the gate: R1 (ours, vs2), R2, R3, R4, R5 (design `_e`:49-54, `_c`:19-35, `_response_h`:32-36).
- **Files:** `web/src/app.ts`, `web/src/midi.ts`, `web/src/midi.test.ts`.
- **Behaviour:**
  - `app.ts`, module level: `const rx = create()`.
  - `reactFrame: Step`: `tick(rx, t, { editing, analyser: settings.get().analyser }, gate)`, where `editing` = the store's `editor || shader`. A returned analyser goes to `settings.patch({ analyser })`. It is in force by the next frame.
  - `keys` becomes `[reactFrame, camOverlayFrame]`.
  - The key switch (:264). The editor rule above it (:263) blocks all eight on the editor screens, as today.

    | `e.code` | the case calls |
    |---|---|
    | `Digit1`, `Digit2`, `Digit3`, `Digit4` | `toggle(rx, 'kick')`, `'bass'`, `'snare'`, `'lead'` |
    | `Backquote` | `reset(rx)` |
    | `Digit8`, `Digit9`, `Digit0` | `pick(rx, 'ours')`, `'donor'`, `'vs3'` |

    A key case calls nothing else.
  - Funnel 1: `apply(rx, src)` right after `gain(src, st)` (:687) and before `restyle` (:688).
  - The `?debug` hook (:411) gains `__reactions: rx`.
  - `midi.ts` `KEYS` (:24) gains 8 entries. The labels, exact:
    `Digit1: 'kick reaction on/off'`, `Digit2: 'bass reaction on/off'`, `Digit3: 'snare reaction on/off'`, `Digit4: 'lead (mids + highs) on/off'`, `Backquote: 'reactions default'`, `Digit8: 'analyser ours'`, `Digit9: 'analyser vs2'`, `Digit0: 'analyser vs3'`.
  - The comment above `KEYS` (:21-23) gains one sentence: these eight are no strobe pads; a hit changes a `want` or a pick, and the light follows I-RK1 and I-LG1 (`reactions.ts`, `lightGate.ts`).
- **Tests** (`midi.test.ts`; matrix §2):
  - **T-RK5:** each of the 8 codes is in `KEYS`; `mappingsOf` keeps a pad on each; a pad mapped to each code calls `key(code)` once (the pattern of T-OV7 at :165 and of the `dispatch` tests at :93).
  - **T-RK5b:** the lead label is exactly `lead (mids + highs) on/off`; `KEYS` holds 19 entries.
  - **T-DOC1** (the plan's definition; matrix G8): the 8 labels equal the list above exactly.
  - **T-MIDI-REG:** T-OV7 (:165) is not edited and passes.
- **Done:** GATES. RUN `pin`: exit 0. One browser check on `/?debug`, the CP0 record's ours scene, a track playing:
  1. `1`: `__reactions.r.kick.g` passes values between 1 and 0 for about 0.2 s; then `__src.kick` reads 0. `1` again: it ramps back.
  2. `9`: `__settings.get().analyser` reads `donor` within 0.6 s.
  3. The MIDI panel's learn list shows 19 buttons.
  - The report gives one frame-time number.
- **Depends:** S3.1, CP2. **LOCK:** tracking S4.4 (`app.ts`) merged. No tracking step edits `midi.ts`.
- **npm deps:** none. **Donor:** none.

**Changed during implementation:** `reactions.tick` is imported as `reactTick`: `app.ts` already has a module-level `let tick` (the 30 fps skip). `rx` and `reactFrame` sit with `keys` in the S3.1 light-gate block (the key switch only calls `toggle`, `reset`, `pick`; the block is evaluated before any key can fire, as `settings` is).

Notes:
- `midi.ts` changes in the same step as the key cases, so the learn list never shows a dead button (design `_response_l`:18).
- T-DOC1: `web/src/ui` has no hotkey help list. It has only per-control hints (`Tool`'s `<kbd>` in `ui/Overlay.tsx:124-131`, `title` texts). `web/README.md` lists no keys. The learn list (`ui/Midi.tsx:99`) renders `KEYS`, so the `KEYS` labels are the app's key list.
- After this step a vs3 scene in vs3 mode and the natives' own band reads do not answer yet: S3.3.
