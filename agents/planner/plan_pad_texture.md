## TL;DR
Require the lead's delete and rebind stacks before changing GL restoration.
Protect saved textures in full snapshots. Preserve the existing array guard on partial restores.
Verify the recorded SMC-PAD sequence in isolated Chrome with warnings enabled.

## Freshness
2026-12-23 · master `6cedd96d`. See `thoughts/spec_veejay_wizard.md` §§TL;DR,5,7 and `thoughts/spec_studio.md` §1 R4, §2.
Lead observed 64 settled takes and zero unavailable cues. `scratchpad/pad-23/ready64/evidence/errors.json` records two INVALID_OPERATION warnings for deleted textures. This alone does not identify the caller.

## Chosen variant
Lead pick, 2026-12-23, conditional on trace. Extend `1d782ed8` for the full snapshot in `web/src/three/host.ts` guard (129–147). `agents/hardening.md` line 86 and `web/src/vs3/host.ts` lines 325–331 suggest deletion during dispose.
**Trace prerequisite** — Lead must confirm both warnings against `scratchpad/pad-23/trace/evidence/run.log`. Match the texture and context at deletion and rebind, identify the cue and target, and verify the failing bind comes from full snapshot restoration. If unconfirmed or different, stop and return the stacks to the lead.

## Checkpoints
CP1 freezes the existing GLState map, restore signature, key lists, unit order and MIDI behaviour.
Demo from `web/` with `npm run dev` in isolated Chrome. Switch across the traced cues with camera off. Confirm each new picture settles and the console stays clean.

## Steps
### [x] S1.1 Restore live textures after disposal
Invoke the `ponytail` skill (full) before writing code.
Only `web/src/gl/glstate.test.ts` and `web/src/gl/glstate.ts`. Depends on the trace prerequisite. No dependencies or donor copies.

1. Tests first. Give fakeGl distinct live and deleted handles and record bind arguments. For each existing target (2D, cube, 3D, 2D array), save a full snapshot with a bound handle, invalidate it before restore, then require an explicit null bind on the correct unit and no bind of the deleted handle. Include another live binding restored by identity and a saved null that clears a replacement. Verify ACTIVE_TEXTURE. Retain T6 for partial arrays. Check that PASS_LIST restores live 2D without a new isTexture call.
2. Pause for lead RED from `web/` with `npm test -- src/gl/glstate.test.ts`. Require the deleted non-array case to fail for the stale bind.
3. In restore, determine once whether the snapshot covers all keys (full GLState size equals KEYS length). Pass the flag internally to the field setter. For full restores or the existing array target only, validate each non-null saved texture with isTexture before binding. Bind null if dead, otherwise the original value. Skip null lookups. Keep partial draw lists free of new GL queries. No getError drains, warning filters, disposal changes or cue swaps.
4. Lead GREEN repeats the focused command, then runs `npm run lint && npm run typecheck && npm test`. Replay the same isolated ready64 fixture and measured MIDI with camera off and unchanged warning assertions. Require 64/64 settled, zero unavailable and no GL warnings. Record SHA, commands, exits and evidence paths.

## Acceptance mapping
CP1/S1.1 covers the switching regression in pilot §7.3 and Studio §1 R4 via focused tests and all four banks including 1, 16, 17 and 64. Pilot §7.6 uses the lead gates. No physical controller or sustained FPS claim.

## Lead verification

The lead ran the following checks in `web/`. Local evidence under `scratchpad/pad-23/` has the command, revision, dirty paths, exit code and log for each run. The Web MIDI inputs in Chrome were isolated and replayed captured bytes. The device was not written to.

| Evidence | Revision | Result |
| --- | --- | --- |
| ready64 | 6cedd96d | Exit 1. All 64 scene takes settled with camera off. Chrome emitted two INVALID_OPERATION warnings. |
| trace | 6cedd96d | Exit 1. Both warnings matched a deleted handle in stage context 1. See `trace/evidence/gl-trace.json`. |
| glred | 6cedd96d with the new tests only | Exit 1. Three stale binds reproduced for 2D, cube and 3D. Nine cases passed. |
| glgreen | 6cedd96d plus changes committed as feca8689 | Exit 0. All 12 focused tests, scoped ESLint, typecheck and diff check passed. |
| finalgates | c12c10ce | Exit 0. Lint, typecheck, 2,078 Vitest tests across 179 files and the build passed. Vite reported large bundles and mixed import paths. |
| final64 | c12c10ce | Exit 0. Same input log, profile and trace enabled. All 64 captured-note take replays settled, no hidden sources, no disabled mappings, no invalid binds, zero errors. The only browser warnings concerned READ-usage buffers. |

Each call to the VS3 dispose guard held a full snapshot. The render target was deleted inside the guard. The next restore tried to bind the same handle. The trace identifies both transitions.

| New position | Outgoing | Incoming | Deleted texture in trace | Target |
| --- | --- | --- | --- | --- |
| D04 · 52 | vs3 Limitless 3D | vs3 Synapse | 357 | TEXTURE_CUBE_MAP |
| D16 · 64 | vs3 Main Stage | vs3 Chorus | 657 | TEXTURE_2D |

The final trace contains only the start marker. No deleted texture was rebound. The first eight knob checks used the measured CC 38–45 and the alternate eight used synthetic CC 30–37. The Raven drop changed from start to release on two separate recorded CC 29 presses. No camera or audio device was opened by the replay.
