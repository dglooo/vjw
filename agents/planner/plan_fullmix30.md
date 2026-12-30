## TL;DR
Restore show MIDI in the app's fullscreen stage. Keep actual dialogs and editing guarded.
Make the tracked 32-bar Mix available on a new PC. Keep existing Sets and edits intact.
Two independent frontend fixes. Each needs its own failing reproduction and isolated Chrome replay.

## Freshness
2026-12-30 · Windows base `4522689a`. `thoughts/spec_veejay_wizard.md` §§2,5,7 and `thoughts/spec_smc_performance.md` §2 R3–6. See `docs/Studio.md` §§Микс · 32 такта, M-VAVE SMC-PAD and `plan_smc_windows30.md`, `plan_mix_length30.md` §Steps. Use the current 42 assignments.

## Chosen variant
`agents/STATE.md` HEAD, Windows follow-up, 2026-12-30. Exempt only the fullscreen stage. Use the existing Set library and one tracked JSON. No migration of the operator's storage.

## Checkpoints
- **CP1 · F1** freezes the existing MIDI router, profiles and safety rules. In `web/` run `npm run dev`, enable MIDI, close the menu, enter “На весь экран”, press → once, toggle pad 8 twice and turn a mapped knob. Each operates as in the window. Exit and repeat.
- **CP2 · M1** keeps the Set format and playback controls. Run the same command on a clean profile. Open Сет and Студия → Сет. Find one “Микс · 32 такта” with 337 rows. Start it explicitly. On a profile with other Sets, add it once from Сет.

## Steps
### [x] S1.1 · F1 · CP1 · Keep MIDI live in stage fullscreen
Invoke the `ponytail` skill (full) before writing code.

Independent. Query graphify first. Trace `src/app.ts` 323–390 → `src/ui/Midi.tsx` 25–48 → `src/midi.ts` 55–60, 265. **F1 RED** adapt `scratchpad/smc-windows30/status/replay.mjs` in scratch. Use duplicate simulated `SMC-PAD-bt` handles, one real click on the fullscreen button and wait for `document.fullscreenElement` to equal the stage. Record the element matching `:modal`, focus, `midiPadMode()` and actual actions before, during and after fullscreen. Require window success and fullscreen suppression before changing the guard. A CSS-only presentation cannot prove this failure.

**F1 GREEN** in `src/app.ts` 372–377 exclude only the fullscreen stage canvas from the `:modal` branch. A second matching dialog must still block. Preserve every other selector, start, visibility, focus, Learn, editor, Studio, held control and safe live-effect check. No bypass for presentation mode. No routing changes.

Replay CC25/26 press and release on both handles, pad 8 and a live turn with an observable target. Require one action per mirrored press, no release action, normal turns in all three states, 42 bindings intact and no binding writes or media requests. Open a real modal over the stage and verify suppression then recovery. Check MIDI menu, Learn and editing outside fullscreen. Run existing `src/midi.test.ts` including padMode guards. The browser replay covers selector semantics that the Vitest router cannot exercise. Use shared checks. Record F11 and physical Windows results separately only if tested.

### [x] S2.1 · M1 · CP2 · Include the prepared Mix
Invoke the `ponytail` skill (full) before writing code.

Independent. Query graphify first. **M1 RED** in `src/library.test.ts` use the browser fixture at 44–70. Verify a clean profile, absent mirror, empty mirror object and a previously opened marks/MIDI-only profile each see one exact `docs/VJ-MIX-32.json` Set after load. Compare all 337 cues in order, 32 bars, own/crossfade and every scene resolved. Check no automatic `vjw.sets` write or POST. An unrelated mark edit leaves the default out of the mirror. Retain assertions at 932–947, 1072–1085 and 1291–1351.

**M1 GREEN** in `src/library.ts` 215–305, 454–490, 599–632, 752 import only the tracked export using the existing JSON pattern in `src/ui/Midi.tsx` 2, 112–128. Reuse `src/setlist.ts` 67–111 validation and library resolution. Reject partial data for the starter. Use one source for default and add action. No private mirror, MIDI, marks, media or duplicate JSON.

After successful hydration, offer the validated Set in memory through `library.sets()` only when no Set source exists. Track absence separately from parsed length. Preserve dev mirror array over local over baked, including explicit empty arrays. A mirror with no sets field leaves the lower source intact. Do not replace malformed data, bypass failed reads, cache the fallback, or serialize it on unrelated saves. The first successful ordinary Set write takes ownership. Test unrelated lists, mirror precedence, same-name edits, quota failure, deletion of the final Set and reloading with local `[]`. Keep omitted empty mirror behavior. Clearing browser data after deleting the last Set can bring the starter back because the mirror carries no deletion marker.

In `src/ui/SetList.tsx` 55–84, 122–169, 223–315 offer “Добавить «Микс · 32 такта»” when ready and missing, including after deletion. Suppress duplicates by name even after edits. Recheck the current library at click, append once through existing write handling and select only on success. Leave armed Set, other objects, order, imports and manual launch intact. No autoplay, auto-arm or automatic permission requests.

**M1 Chrome** adapt `scratchpad/mix-length30/chrome.mjs` in scratch using synthetic data only. Compare a fresh real app load against the tracked JSON in both menus and by export. Repeat with an empty mirror object, unrelated saved Sets, an edited Mix and explicit local `[]`. Check no startup writes of the starter. Add once, reload, edit, reload, delete and reload. Verify the action returns without resurrecting the deleted Set. Start explicitly and check row navigation. Confirm unrelated data and any previously running Set remain intact on add. Run `src/library.test.ts`, `src/setlist.test.ts` and shared checks.

## Acceptance mapping
- CP1/F1 → pilot §7.3 and SMC §2 R3–5 via actual fullscreen replay and router tests. CP2/M1 → pilot §7.3 and SMC §2 R5 via library tests, Studio, launch and preservation replay. No changes to audio, recording or rendering.
- Both → pilot §7.6 and SMC §2 R6. One isolated frontend-coder worktree per step. No packages or donor copies. Lead runs each RED then GREEN, focused tests and `npm run lint && npm run typecheck && npm test` from `web/`, then integrated build. Record SHA, command, exit and Chrome evidence in scratch. Use a fresh localhost origin away from port 5173, in-memory /__marks and blocked live devices. Never write the operator mirror. The earlier Chrome receipts cover windowed MIDI and a preinstalled Mix only.

## Gate record
- F1 reproduced at 4522689a. The stage was the sole modal element. At 267818ca, lint, types, 2961 tests and the Chrome controls replay passed.
- M1 reproduced on four unconfigured profiles. At 2583a657, 126 focused tests and the 12-step setup, export and preservation replay passed. Existing automatic writes of unrelated marks stay unchanged.
- Combined web tree 38dbbfdb passed lint, type checking, build and 2967 tests. The full Mix replay advanced rows 1 → 2 → 1 in native fullscreen. The stage guard replay passed 13 phases in Chrome 159. See `scratchpad/smc-fullscreen30/RUN.md` §§1–4. MIDI inputs were simulated. Browser window fullscreen used CDP. Real Windows hardware and physical F11 remain unverified.
