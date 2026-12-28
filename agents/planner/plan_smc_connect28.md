## TL;DR
Offer the 53 calibrated assignments on an eligible SMC-PAD when the operator enables MIDI.
Keep the fallback in memory. Saved mappings, including an explicit empty list, take precedence.
Add the optional 64-position Set only on request. Connection never starts a show.

## Freshness
2026-12-28 · a7ed8fd0 · thoughts/spec_veejay_wizard.md §§2.5–2.7,5,7 and thoughts/spec_studio.md §§1–2 R4. Sources in agents/ are research/smc_pad_hardware.md §§1–4, research/_adhoc/smc_pad_gaps_2026-12-28.md §§1–3 and planner/plan_smc_live28.md §§Steps, Lead profile handoff.

## Chosen variant
agents/STATE.md HEAD, SMC connect pick, 2026-12-28. The user authorizes bundling only the 53 measured assignments and a lead push after checks. No new controls, Shift, firmware, audio or personal mirror.

## Checkpoints
CP1 freezes the existing mapping and Set formats, one live SMC input and an explicit opt-in. Demo in isolated Chrome via `npm run dev` in web/. Enable MIDI, plug in the pad, see «SMC-PAD · 53 назначения». Add the Set once, start it manually, close Learn and try positions 1, 16, 17 and 64. Disconnect and reconnect. Verify no unsolicited action.

## Steps
### [x] S1.1 · CP1 · One frontend-coder worktree
Invoke the `ponytail` skill (full) before writing code.

Ask graphify before reading code. No preceding steps, packages or donor copies. Write src/midi.test.ts first. Hand off RED to the lead with `npm test -- src/midi.test.ts`. Then change src/midi.ts, src/ui/Midi.tsx and one data file under src/ copied from MAIN/scratchpad/smc-connect28/measured.json.

1. C1 · Assert exact source parity, mappingsOf accepts all 53, unique addresses, 17 key, 16 position, four bank and 16 knob targets. Retain aliases, press/release, CC scaling, conflict, readiness, Learn, focus and Studio guards.
2. C2 · Use one conservative name matcher for scan and live dispatch. Prefer the measured Master and Windows MIDIIN2 over the bare and Private fallback ports. Support the measured labels, spacing, case and known vendor spelling. The [SMC-PAD setup manual, pp. 5 and 9](https://manuals.plus/m/83ca95bfdee47204ba87b0ecc8f871bee35606f380fb953cb563db37bb1a922f.pdf#page=5) assigns MIDIIN2 to ordinary input and MIDIIN3 to Mackie. The Mac captured duplicate events on Private and Master. Windows port names and mirroring still require hardware confirmation. Exclude MCP, unknown numbered ports and substring matches from the preset. Test first scan, hotplug, fallback, stale handles, rapid taps and unrelated devices with identical messages. Avoid timing filters.
3. C3 · Use the fallback only for an absent raw profile (undefined on clean checkout). Never infer absence from filtered length. Recompute on scan, stop and library reload, which precedes ready. Gate dispatch and edits on readiness. Never save on connect. Show built-in, saved or cleared status in Russian. Keep saved Learn global. Prevent unrelated inputs from firing or silently copying built-in rows. Explain any deliberate conversion to saved global mappings before editing. Test mirror arriving late, saved overrides, corrupt values, clear, failed save and reconnect.
4. C4 · Remember successful explicit enable in a separate browser preference. Restore once on reload only outside safe start with an existing grant for ordinary MIDI. Skip missing, failed or non-granted permission queries and unreadable preferences. Explicit Off wins over pending async work and cancels future restore. Test these branches and no actions on connect.
5. C5 · In the MIDI popover for connected SMC, offer «Добавить сет SMC-PAD · 64» when ready. Reuse docs/SMC-PAD-64.json as raw text and ui/SetList.tsx:157–168 importSets(have,text) then library.setSets([...have,...got]). Check the current name before import and append once. Report errors. Never select, replace or play. Verify duplicates, same-name edits, unchanged MIDI and running show.

## Acceptance mapping
S1.1 → CP1. Studio R4 and pilot §7.3–4 control routing use C1–C4 Vitest plus the demo. Lead checks C4–C5 in isolated Chrome with synthetic ports, fresh and saved profiles, no live storage. Lead runs GREEN, `npm run lint && npm run typecheck && npm test` (§7.6) and build. Audio, timing, recording output and endurance remain outside this change.

## Gate record
The lead ran each check. Local command, exit code, tree and logs are in `scratchpad/smc-connect28/` under the receipt names below.

| Check | Result | Evidence |
| --- | --- | --- |
| Regression on a7ed8fd0 | Reproduced | red and redChrome2, both exit 1. A new install loaded zero mappings. |
| C3 unrelated Set edit | Reproduced and fixed | setRed exit 1 on b0d5a109. finalFocus exit 0 on the 5d7c7490 tree, 177 tests passed. |
| C1–C5 on 0544ad18 | PASS | cleanGreen exit 0. Lint, typecheck, 2,568 tests across 209 files and build in a clean checkout. |
| Chrome and dev imports on 0544ad18 | PASS | cleanChrome and devAssets exit 0. Synthetic Windows and Mac inputs, profile persistence, reconnect, mirrored events and banks A–D. Confirmed the Set appeared once, stayed stopped until requested and left MIDI storage alone. |
| Windows hardware | UNKNOWN | Windows x64 dependency resolution was a dry run. Physical USB input names and behavior require the stage PC. |

**Changed during implementation**. Library reads distinguish a missing profile from invalid data. A damaged MIDI field in the mirror survives a Set edit on an otherwise blank installation. Existing intentional empty profiles keep their local precedence. The operator flow is in `docs/Studio.md` § M-VAVE SMC-PAD · 64.
