## TL;DR
Use one input stream for the measured SMC-PAD mirror pair.
Allow its five momentary CC buttons to learn banks or keys on press.
Keep scene launches on notes, preserve existing assignments and leave configuration to the lead.

## Freshness
2026-12-23. Worktree base 38005047. See scratchpad/pad-23/midi-input.log lines 8–12 and 204–224. Private sent the same Note and CC messages as Master, including releases.
See thoughts/spec_veejay_wizard.md §§2,5,7, thoughts/spec_studio.md §1 R4 and §§2–4, agents/research/research_donor_studio.md §§4–5. Current src/midi.ts lines 51–95 and 120–188 supersede the pre-Studio routing inventory.

## Chosen variant
Lead decision recorded 2026-12-23 in agents/STATE.md HEAD. Extend agents/system-designer/design_studio.md §6 only for this pair and its button presses. No device writes, defaults, dependencies or donor copies.

## Checkpoints
CP1 freezes the existing Control, Target, Mapping, storage and public message(bytes) contracts. No source field in persisted mappings. Bank selection never takes a row. Only a mapped positive Note On launches a position through MIDI.

Demo in isolated Chrome from web/ with `npm run dev`. Connect MIDI on request. Learn a button for B and another for an available toggle. End Learn. With a 64-position test Set playing, switch to B and press the first mapped pad. Expect one take of 17. Press and release the toggle once. Its state changes once. Repeat immediately to restore it.

## Steps
### [x] S1.1 · CP1 · One frontend-coder dispatch
Invoke the `ponytail` skill (full) before writing code.

No prior step. In an isolated worktree, add tests first in src/midi.test.ts using access, rig and Studio setup. Hand off for the lead to run `npm test -- src/midi.test.ts` on the unchanged implementation. Wait for observed RED on duplicate delivery and denied button mappings before fixing src/midi.ts. In src/ui/Midi.tsx lines 99–106 and 169–172 distinguish CC from ♪ on bank labels and mention buttons for key/bank Learn only.

1. At delivery reuse the existing live input membership check. Suppress the exact SMC-PAD -Private stream while SMC-PAD -Master is connected, independent of enumeration or send order. Keep both under scan and stop ownership. Preserve stale-handler rejection, disconnect cancellation and immediate Private fallback. Leave MCP and other ports independent. No timers or message comparisons.
2. Carry verified source eligibility privately from the input handler. Only those two exact names can learn or execute ch1 CC25–29 at value 127 for a bank or allowed key. Reject release and intermediate values for actions, including while armed. Bare message(bytes) has no eligible source. Keep CC parameter Learn and scaling for all values, including zero. Keep press, app.key, readiness, focus and Learn guards intact.
3. In mappingsOf accept just those extra control/target combinations after validation. Include control kind in duplicate identity. Retain note-only pads. Apply existing Studio duplicate, conflict, disabled and explicit unbind rules to new CC actions so they cannot displace a legacy parameter or note assignment. Preserve legacy-only behavior. No writes on load.

## Acceptance mapping
All checks belong to S1.1 / CP1. Studio R4 and pilot §7.3 control coverage use these Vitest cases and the demo.

- P1. Paired ports deliver one Note take, toggle, CC write and Learn save per gesture. Two immediate real hits give two actions. Check both port orders, removal, stale callback, restoration, MCP and unrelated inputs.
- P2. Learn and reload bank and key mappings. Cover 25–29, 127 then 0, intermediate values, wrong channel, knobs 38–45, unrelated sources, bare bytes, unassigned controls and a blocked bank. No execution in Learn. No CC pad binding. Retain 1/16/17/64 coverage.
- P3. Check ordered and reversed conflicts with legacy maps, identical pairs and same-number Note and CC. Preserve parameter endpoints, failed-save behavior and explicit unbind.
- Pilot §7.6. Lead alone reruns focused tests, then `npm run lint && npm run typecheck && npm test` from web/ and the isolated demo. Record SHA, commands, exits and whether input was simulated. No personal storage or audio in git.

## Lead verification

2026-12-23. Lead ran each command from the relevant web directory. Each folder under `scratchpad/pad-23/` contains the command, revision, dirty paths, exit code and log.

| Revision | Evidence | Result |
| --- | --- | --- |
| 38005047 plus regression tests | red | Focused Vitest exited 1. All eight new cases failed. The previous 28 passed. |
| 38005047 plus the changes committed as 875d5498 | green | Focused Vitest passed 36/36. Targeted ESLint, typecheck and diff check exited 0. |
| 6cedd96d | gates | Lint, typecheck, Vitest with four workers and the build exited 0. 2,073 tests passed across 179 files. |
| 6cedd96d | proof and checkmirror | Both isolated Chrome runs exited 0. Four bank switches, eight settled takes, 53 mappings and no disabled mappings. Each mirrored simulated CC 29 press emitted one D. |
| c12c10ce | second | Isolated Chrome exited 0. Each captured second-layer press on notes 52–67 produced exactly one matching show key. All releases were silent. Prev and Next moved A2 → A1 → A2. |

The USB monitor recorded channel 10 notes 36–67 and channel 1 CC 25–29 and 38–45. The two knob runs did not produce CC 30–37. Chrome used isolated inputs. The full replay checked native Raven start and release and changes to eight real-sample knob inputs on A1–A4. The optional eight VS3 knob inputs used synthetic data. The live browser's device grant and physical button legends remain operator checks.

The separate 64-take replay surfaced a hidden camera-only source and two render warnings. Dead Signal replaced Face Cuts in B11 for camera-free operation. The library retained both. See [the follow-up on texture restoration](plan_pad_texture.md) for the rendering result.
