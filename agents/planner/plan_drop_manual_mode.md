## TL;DR
Add «Вручную · D» to the session drop selector. Only D (В) or its learned MIDI pad can start a drop in this mode.
Keep the music moving, including sustained release, bar changes and timed cues.
Keep Ordinary on reload and all three existing modes intact.

## Freshness
2026-12-23, main `7cc36ba3`. Scope from `thoughts/spec_veejay_wizard.md` §§2.1–2.6, 6. Reuse `agents/planner/plan_manual_drop.md` and `agents/planner/plan_drop_fx.md` §Steps.

## Chosen variant
`agents/STATE.md` §HEAD, “Lead choice for manual performance”, 2026-12-23. One opt-in routing choice. Leave detectors, scenes, presets and stored settings alone.

## Checkpoints
**CP1 — Manual performance.** Freeze `liveReturn` as false (Ordinary, default), true (Return), 'fx' or 'manual'. In Manual the shared visual drop is zero and `dropTarget` is null. Only the existing local hand gesture may override it.

**Demo.** Run `npm run dev` in `web/`. Play a file on Abyss. Select «Дроп → Вручную · D». A measured return leaves the groove running. Press D or the learned pad for the current scene's gesture. The cue stays put until its normal advance.

## Steps
### [x] S1.1 · CP1 · Gate automatic outputs
Invoke the `ponytail` skill (full) before writing code.

One frontend coder. No dependencies, new packages or donor copies. Paths under `web/src/`.

1. **RED first.** In `audio/liveReturn.test.ts` add M1–2 for the production routing decision beside `createLiveRoute` in `audio/liveReturn.ts`. Hand failing behavior to the lead before implementation. Keep detector factories limited to true and 'fx'.
2. Extend `store.ts` and both selector mappings in `ui/SourcesTab.tsx`. Explain manual D/В and MIDI, continued music response and reload default. Keep Off visibility unchanged. In `app.ts` select a sidecar only for true or 'fx'. Drop it on leaving those modes. Preserve existing resets and ignore unrelated writes.
3. Sample the mode once per draw. Continue arrangement, kick-based grid alignment, features, analysis history and heat. In Manual pass false to Director eligibility, skip `director.fired` and confirmed `director.drop`. Leave elapsed time, grid, scheduled file cues, manual controls, holds, preset and natural 32-bar progression intact. Clear the post flash epoch even on entry mid-flash. Keep heat gain. Never convert D into a global fire.
4. After measured history and before gain, playback sampling, styling and tiles, suppress automatic `src.drop` including rises without a fire, and donor `syn_PrimeBang`. Preserve build, energy, bands and beat. Keep the null target through mask and live delivery. Reuse `gl/live.ts` unchanged for local raw and direct bindings, spacing, mute, sensitivity, Off, gate and release. On exit consume no held attack, hidden bang, stale post epoch or delayed confirmation from a suppressed fire. Allow fresh events normally. Avoid resetting musical analysis.

**Done check.** Lead runs `npx vitest run src/audio/liveReturn.test.ts src/gl/live.test.ts` for RED/GREEN then `npm run lint && npm run typecheck && npm test` from `web/`. Record SHA, commands, exits and M3 evidence in scratchpad. Never commit audio.

## Acceptance mapping
All checks map to S1.1 / CP1.

- **M1 · Vitest.** Manual rejects native fire, independent level, confirmation and post flash. Test a coincident hand with the existing local gesture checks. Ordinary and FX retain native Set edges. Return retains pooled eligibility. Preserve Off and veto behavior.
- **M2 · Vitest.** Switch FX → Manual → Ordinary across a held visual rise and pending confirmation. No replay or cut. Check subsequent fresh fire and reselecting Return.
- **M3 · Chrome.** Compare the same known native fire in Ordinary and Manual. Verify measured activity, no unprompted entrance, Set advance, mask hit or white flash in Manual. Verify one local launch per spaced D and learned pad, continuing release, no cue jump, normal timed advance and Ordinary after reload. Check all four labels fit.

## Integration
Implemented in `20ecf0b7` and merged at `644a724d`. Lead measurements are in `agents/audio-dsp/abyss_music_map.md` §6 and `scratchpad/safe-show-dec22/RUN.md` §8. A simulated Web MIDI port exercised the production mapping UI. The operator still needs to verify the physical path at the desk.
