## TL;DR
Set one ordinary Studio row to the desired duration, then apply it to timed rows in this draft.
Keep held rows and scored compositions intact. Save or save a copy as usual.
One checkpoint, one coder step, three files.

## Freshness
2026-12-30 · `d7aacb04`. Graphify and source check against `web/src/ui/Studio.tsx` L212–239, 279–320, 460–502, `web/src/ui/SetList.tsx` L426–460 and `web/src/setlist.ts` L15–32, 221–316.

## Chosen variant
Lead's Tier 2 choice, 2026-12-30, `agents/STATE.md` HEAD «32 bars». Extend the existing inspector. Follow `thoughts/spec_studio.md` §§1–2 R2–3, `thoughts/spec_live_controls.md` §1 R2, R6 and `thoughts/spec_veejay_wizard.md` §§2, 5, 7.

## Checkpoints
**CP1** · Frozen contract. Only eligible cues' `bars` change. Keep the Set name even if it contains “32”, schema, selection, saved library and running program intact until normal save rules apply.

Demo from `web/` with `npm run dev` in the isolated fixture below. Студия → Микс · 32 такта → select a row → Длительность → 16 → apply to the Set. All 337 rows show 16. Save a copy, reopen it and compare with the original.

## Steps
### [x] S1.1 · Apply selected duration to the draft
Invoke the `ponytail` skill (full) before writing code.

- `web/src/setlist.ts` · Add a pure draft operation deriving the source from the selected key. Require an ordinary row with a valid numeric duration. Return the same draft on missing selection, Hold, composition, invalid source or no differences. Map once, copying only ordinary timed rows with different lengths. Include rows with timecodes or drop targets. Reuse `reviseRow` with the current key and resulting cues. Keep references for untouched rows, keys, base and selection.
- `web/src/ui/Studio.tsx` · Put an explicit keyboard-accessible action next to the existing inspector settings, e.g. «Применить 16 такт. ко всему сету» with visible «Удержание и композиции останутся без изменений». Explain that a timed row is required when unavailable. Use the committed value from `CueFields`, including custom 186. Disable during `frozen || pending` and for ineligible selection. Route an actual change through `change` once. Single-row edits stay local. No automatic save, launch, rename, playback, MIDI or global timing changes.
- `web/src/setlist.test.ts` · **T1** Mixed timed rows, Hold and scored composition. Compare against the full expected draft after applying 16 and 186. Check dirty flag, stable keys, order, IDs, drop references, time, transitions, preset and effects, untouched base and input. **T2** No-op cases above including repeat application and clean uniform draft. **T3** Verify `prepareDraft` blocks active overwrite, permits copy, and a saved inactive Set round-trips with only intended changes.
- No prerequisites, new dependencies, donor copies, or edits to exports, personal files or user storage.

**B1 · One Chrome probe.** Adapt `scratchpad/live-looks30/set16/chrome.mjs` in scratch space. Use temporary localhost Vite, fresh headless Chrome, blocked devices and intercepted in-memory `/__marks` GET/POST. Seed `scratchpad/smc-instant30/mix32/installed.json` and compare the prepared Set with `docs/VJ-MIX-32.json` before editing. Change one row to 16, check only that row changed, then bulk apply and verify all 337. Confirm no library edit before Save. Save, reopen and compare the downloaded Set with the original parsed JSON except bars. Start the simulated Set, verify pending input blocks application, commit 186, apply and save a copy. Verify the active original remains unchanged, overwrite is blocked, and the reopened copy has 337 × 186. Capture the inspector, counts, unrelated Sets comparison and page errors.

**Done check.** Lead runs B1 and `npm run lint && npm run typecheck && npm test` from `web/`. Record SHA, commands, exit codes and B1 evidence under `scratchpad/mix-length30/`. No hardware claims.

## Acceptance mapping
CP1/S1.1 · Studio R2 and live R2/R6 duration → T1–T3, B1. Studio R3 draft isolation and pilot §7.3 playback preservation → T3, B1. Pilot §7.6 → lead gates. No capture, DSP, recording or rendering changes.
