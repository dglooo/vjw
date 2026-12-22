## TL;DR
Physical D (В) and a learned note request one drop on the current scene.
Feed its existing raw and bound inputs together on the next live draw.
Keep the actual music in charge of sustain, release, detection and Set timing.

## Freshness
2026-12-23 · Tier 2 · inspected 0a2409ca. See `thoughts/spec_veejay_wizard.md` §2, `thoughts/spec_reaction_hotkeys.md` §§Triggers, Constraints, `thoughts/spec_live_controls.md` §§2,4 and `agents/research/research_reaction_hotkeys_2026-12-16.md` §§3,5–6. Current MIDI has 19 keys, including 8 reaction keys.

## Chosen variant
Lead chose KeyD and existing learn on 2026-12-23. Preserve `agents/planner/plan_drop_fx.md` §Steps and `agents/scene_drop_rule.md` §§1–2. A trial permit at >.25 can leave an armed .5 reveal at rest. That permit alone must never lock out D.

## Checkpoints
**CP1** freezes one visual request in all three detector modes. From `web/` run `npm run dev`. Let МОЛНИЯ rest, press D in a groove and watch the zip open. Choose MIDI → Подключить MIDI → Назначить → Дроп сцены · D (В), tap a free note, then Готово. Once rested, repeat by pad. The Set stays on the same cue.

## Steps
### [x] S1.1 · CP1 · Deliver the scene gesture
Invoke the `ponytail` skill (full) before writing code.

One coder after 0a2409ca. Paths under `web/src/`. No dependencies or donor copies.

1. **RED** in `midi.test.ts` and `gl/live.test.ts`. Add MD1–3 below. Update T-RK5b title and count to 20. Retain all reaction expectations. Hand the failing cases to the lead before implementing.
2. **Input.** Add `KeyD` with the Russian demo label in `midi.ts` KEYS. The fallback in `ui/Midi.tsx` already serves learn and saved mappings. Handle only the existing guarded switch in `app.ts` at 335. MIDI dispatches on window, so check focused fields including contenteditable for D even on a synthetic key. Keep existing editor, Studio, rehearsal, modifier, IME, repeat and pick guards.
3. **Single draw.** At press capture the visible incoming ID from onStage and monotonic time. Coalesce pending presses. Consume once on the next rendered frame, including at 30 Hz. Compare age using performance.now() at both ends. Discard after 250 ms, hidden tab, transport discontinuity, blocked screen, lost stage or changed target. Never queue behind a veto. Reuse the 2 s visual spacing for repeated manual hits. Ignore repeats inside it without extending it.
4. **Local delivery.** After playback.sample, history, tiles and stageMask.step in `app.ts`, scope the request to this draw in `gl/live.ts` (e.g. a small helper keyed by ID and exact frame time). Only the matching live instance may raise its local source copy to max(actual, manual). Use full-scale drop through effective drop sensitivity and mute once. Authorize this ID locally even without liveDrop.permit. Leave shared sources and frame untouched. Both raw and bound paths see one rise. Include every direct drop binding regardless of input name. Keep clocks, user mappings, manual poses, busy rules and natural musicTail. No invented beats, changes to trial state, Director, grid, PULSE, post flash, stage mask or history.
5. **Admission.** Use boundStep and existing flashGate, paidDrops and donor cap unchanged. Merge simultaneous auto and hand. During the 2 s after a hand start, use the existing spent ceiling and raw null target for a duplicate automatic start on that scene. Do not replay a held duplicate when time expires. Keep unrelated scenes and all real auto navigation intact. With analysis Off, allow only the explicit direct drop gesture through the gate. Keep other inputs idle and avoid saving synthetic smoothing in frozen Off state. No automatic retry on unmute, resume, re-enable or budget recovery.

**Done check.** Lead runs `npx vitest run src/midi.test.ts src/gl/live.test.ts` for RED and GREEN, then `npm run lint && npm run typecheck && npm test` from `web/`. Record SHA, commands, exits and MD4 evidence in scratchpad. No audio in Git.

## Acceptance mapping
All checks belong to CP1 / S1.1.

- **MD1** · Learn note 36, persist, reload, dispatch exactly one KeyD. Ignore learning hit, release, zero velocity and CC. Preserve bank and pad conflict handling.
- **MD2** · Extend LC-T12 with incoming, outgoing, tile and replacement. Check raw Phaser plus actual bound rise, another input name and unchanged source. Cover ordinary, spent trial below .5, auto tie and late automatic follow-up. Check release, sustained duplicate, a fresh later press, expiry, repeated note train and scene swap.
- **MD3** · Test explicit mute, gain zero, gate exhaustion and Off with unrelated bindings frozen. Assert no deferred edge and the existing shared onset cap.
- **MD4** · In Chrome repeat the demo with real keyboard input including Russian layout code and Web MIDI input through the actual learn menu. A fake MIDI port is acceptable if recorded as such. Check reload, held D, blocked fields, editors, silence and Off. In each mode replay Micron 3 from 606.10 s. Press before the 636.10 s return on a resting scene. Compare against a no-key run. Record key, first bound and displayed change, auto event, cue and grid separately. Verify sustained motion and natural close. A simultaneous genuine musical Set advance must match control. Confirm no new effect on a scene lacking drop inputs.
