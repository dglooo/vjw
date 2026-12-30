## TL;DR
Accept the observed Windows `SMC-PAD-bt` input and the Sinco Bluetooth label at the existing lowest SMC priority.
Show the detected input and loaded profile independently in the MIDI menu.
Let the operator try the built-in assignments on one selected input until disconnect, without writing to the library.

## Freshness
2026-12-30 · c72e6681 · `thoughts/spec_veejay_wizard.md` §§2.5–2.7, 5, 7. Extends `plan_smc_connect28.md` §Steps S1.1 and `plan_smc_response30.md` §Steps S1.1, S4.1. [Sinco manual, Connection Status](https://manuals.plus/m/159b22e47f07bf3cc728dbc04c6433366452da5b6c43ddb89c65a49102cdc6c4) via lead. ⚠️ Assumption, needs confirmation — the Windows browser may expose the displayed Sinco name. Record the actual input separately.

## Chosen variant
The operator's Windows screenshot shows `SMC-PAD-bt, SMC-P…` on localhost:5173. The second name is truncated. Verify two separate handles for the same label in addition to single-port startup.

Lead decision in `agents/STATE.md` HEAD, Windows profile follow-up, 2026-12-30. Keep one primary input and the current 42-row JSON. A generic port must never select itself. Saving a global copy alone would still leave CC25–29 unavailable on a generic port (`src/midi.ts` 226–251).

## Checkpoints
- **CP1** freezes the existing rank order and profile rules. In `web/`, run `npm run dev`, enable MIDI on a clean library with the Sinco label and see 42 assignments. Press → once to advance one scene.
- **CP2** freezes the existing storage format and reversible session choice. Repeat with an unrecognised input and cleared mappings. Select that input, try →, return to cleared mappings. Reload retains the cleared state.

## Steps
### [x] S1.1 · CP1 · Recognise the Bluetooth input
Invoke the `ponytail` skill (full) before writing code.

No dependency. Query graphify first. In `src/midi.test.ts` 843–962, **W1 RED** add `SMC-PAD (Bluetooth MIDI IN)` to first-scan and hotplug coverage. Exercise case, whitespace, vendor prefix and the existing MIDIIN/MIDIIN2 wrapper. Reject generic Bluetooth MIDI IN, OUT, MIDIIN3, MCP, substring and trailing junk. Send CC26 press/release and a mapped note. Verify exactly one primary, wired takeover including Private, fallback, no stale sends and no writes. Retain the saved, cleared and invalid cases.

**W1 GREEN** change only `src/midi.ts` 87–97. Match the whole model plus either `-bt` or the specific parenthesised suffix at Bluetooth rank 1. Keep Mac Bluetooth, USB and numbered ports unchanged. Use the shared checks below with the CP1 demo and the observed Windows label.

### [x] S2.1 · CP2 · Diagnose and try the preset
Invoke the `ponytail` skill (full) before writing code.

After S1.1. Query graphify first. **W2 RED** in `src/midi.test.ts` 423ff, 913ff exercise a generic port beside a second controller, including duplicate names. Before selection neither fires the built-in. Only the chosen handle fires CC26, notes and a knob during the trial. Test saved/custom, cleared, invalid and absent data, unready and Learn guards, cancellation, disconnect, stale handle, stop, rescan and reload. Require zero writes, unchanged prior rows and restored normal dispatch.

**W2 GREEN** in `src/midi.ts` 149–155, 272–378 reuse `profile(undefined, true)` for an explicit, temporary choice. Keep the chosen connected port object in the controller, never match a saved name. Reuse the scan's ordered handles and reject stale choices. Route through the same primary check at scan and send. When recognised inputs exist, offer only the normal winner. Otherwise allow an explicit choice among eligible inputs, excluding MCP and unsupported numbered SMC ports. End the trial on return, loss, automatic takeover, stop or library reload. Restore from `store.load()`, reset live controls and clear armed state. Block persistent edits during the trial.

In `src/ui/Midi.tsx` 97–109, 131–214 show Russian status when ready. Distinguish MIDI off, no inputs (check Sinco connection or USB on Windows), visible names and no recognised SMC. Show profile source and actual count independently, including none, saved, cleared or unreadable. A count alone cannot identify a version. Keep permission errors, loading and Set guards. When ready, connected and outside Learn, offer “Попробовать SMC-PAD” per eligible port unless already using the preset. Identify duplicates by list position. Explain temporary replacement, show the active input and “Вернуться к прежним назначениям”. Disable editing in this mode. Use the shared checks with CP2.

## Acceptance mapping
- W1 → CP1 automatic discovery. W2 → CP2 explicit recovery and preservation. Both protect §7.3 scene navigation. Audio, rendering, recording and other pilot criteria are unchanged.
- Each step uses one isolated frontend-coder worktree. No packages or donor copies. Lead runs focused RED then GREEN via `npm test -- src/midi.test.ts` and §7.6 `npm run lint && npm run typecheck && npm test` from `web/`. Record SHA, command and exit.
- One isolated Chrome probe per checkpoint following `scratchpad/smc-instant30/pad/replay.mjs` 1–60. Mock the demo ports on a fresh localhost origin, replay CC26 127→0, confirm one advance, unchanged stored MIDI and no action on connect. CP2 also checks return and reload. Never touch the live mirror. Synthetic checks leave the Windows hardware result open.

## Gate record
- CP1 at 62ce4c24 passed lint, type checking, 2954 tests and the isolated Chrome check. Merged as 831b5a76.
- CP2 at 9aa9110b passed lint, type checking and 2961 tests. The identical web tree at 64f3518f passed the build and both Chrome checks. The tracked profile still matches all 42 operator assignments.
- Evidence in `scratchpad/smc-windows30/RUN.md` §§1–2. The browser tests used simulated inputs. A live Windows hardware check remains open.
