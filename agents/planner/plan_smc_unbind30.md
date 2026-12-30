## TL;DR
Remove 16 direct cue targets and four software bank targets from the calibrated SMC-PAD profile.
Keep the other 33 mappings in order, including navigation. Leave Studio, Learn, Sets and custom profiles intact.
One coder changes the bundled data and tests. The lead separately updates the matching dev mirror and operator materials.

## Freshness
2026-12-30, master `16bddd86`. The ignored `web/scene-marks.json` MIDI array matched all 53 tracked `web/src/smc-pad.json` rows at inspection. Recheck at install. USB addresses follow `agents/research/smc_pad_hardware.md` §§1–4.

## Chosen variant
`agents/STATE.md` HEAD, 2026-12-30 SMC-PAD scope change, supersedes direct slots and banks in `thoughts/spec_smc_performance.md` §2 R3 and the launch demo in `agents/planner/plan_smc_connect28.md` §Checkpoints. Retain `thoughts/spec_studio.md` §1 R2–R4 manual operation.

## Checkpoints
CP1 freezes existing Mapping and Set formats, routing and storage. Demo with `npm run dev` in web/. Connect MIDI in isolated Chrome and expect «SMC-PAD · 33 назначения» on a fresh profile or «Сохранённые назначения · 33» with the updated mirror. Manually start SMC-PAD · 64, open Studio Pads with Learn off, select bank B and verify the freed notes leave both bank and cue unchanged. Confirm screen pads still work.

## Steps
### [x] S1.1 — frontend-coder, isolated worktree
Invoke the `ponytail` skill (full) before writing code.
Only `web/src/midi.test.ts` and `web/src/smc-pad.json`. No prerequisites, dependencies, donor code or migrations.

1. Update C1 (413–441) first. Expect 33 unique addresses, 17 keys, zero pad or bank targets and 16 params. Keep channel 1 CC25–45. Sweep channel 10 notes 36–67 with releases. Expect only 36/39/42/43 → D/C/N/H and 52–59 → D/T/M/C/1/2/N/H. Check no take, bank change or save on the freed notes 37–38, 40–41, 44–51 and 60–67. Keep transport, arrows and blocked-input checks.
2. C2/C3 counts at 452 and 491 become 33. The Learn copy at 552 becomes 34. In C2 (464–483), use distinct **bound** notes such as 36/39/42 for the three ports and 39/36 for fallback. Expect Master N followed by rapid D twice and ArrowLeft. Preserve stale-handler and custom pad/bank tests.
3. Run `npm test -- src/midi.test.ts src/library.test.ts` before and after deleting only rows whose target.kind is pad or bank (JSON lines 68–408). Compare with the original filtered array, including every parameter and ordering. Report red and green evidence. Lead runs `npm run lint && npm run typecheck && npm test`, build and CP1.

## Lead install and evidence
- Quiesce dev writers and back up the original mirror outside Git. Vite POST replaces the entire file without conflict checks (`web/vite.config.ts` 12–40). Require exact MIDI equality with the base JSON. On any difference preserve the file and reassess. Stage only the filtered MIDI array inside the original document. Compare all source bytes again immediately before atomic replacement, abort on drift and verify all other fields including all 64 cues after readback.
- Reload dev tabs before edits. On successful load `/__marks` restores the array over `vjw.midi` and refreshes the active map (`library.ts` 438–490, `ui/Midi.tsx` 54). Verify with an isolated browser. Do not clear storage. Without a dev mirror, stored layouts override baked defaults and the connected preset only applies to a missing profile (`library.ts` 244–258, `midi.ts` 135–140).
- Use fresh replay evidence. In a copy of `scratchpad/smc-connect28/probe/smc.mjs` adjust label line 28 and replace launch assertions 340–351 with unchanged bank/cue checks. Keep 53 measured addresses at line 29 and the historic receipts. Lead updates `docs/Studio.md` §M-VAVE SMC-PAD · 64 and operator map separately.

## Acceptance mapping
S1.1 C1–C3 and CP1 cover the revised R3 and R5, retained control behavior in `thoughts/spec_veejay_wizard.md` §§2.6, 7.3 and Studio R2–R4. CP1 lead gates cover §§5 and 7.6.
