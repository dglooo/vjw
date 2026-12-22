## TL;DR
Add one opt-in «Возврат · FX» choice in the current audio menu.
An extra bass return may start one visual effect. The Set keeps Ordinary timing.
Keep both old choices. Check detection, navigation and visible motion separately.

## Freshness
2026-12-23 · 3602874d · Tier 2 · `thoughts/spec_veejay_wizard.md` §2 and `thoughts/spec_live_controls.md` §§2,4. The lead measured 18/20 candidate matches and 0/17 marked negatives offline. Product checks remain open.

## Chosen variant
Lead chose `agents/system-designer/design_drop_fx.md` §§1–2 on 2026-12-23. It extends `agents/system-designer/design_live_controls.md` §2 for FX only. Use `agents/audio-dsp/audio_live_drop_v2.md` §§1–3 and the local reference `scratchpad/safe-show-dec22/dsp/v2.ts`.

## Checkpoints
**CP1 — frozen contract.** Session-only `liveReturn` maps false to Обычный, true to Возврат (тест), and `'fx'` to Возврат · FX. Zero-argument factories retain legacy behavior. Keep update signatures and the reusable route frame.

**Demo.** From `web/` run `npm run dev`. Arm a drop cue with a resting reactive scene. Choose FX under «Дроп». Play Micron 3 from 606.10 s. Watch for one accent near 636.10 s. An extra return alone leaves the cue in place. Обычный removes the trial immediately. Reload starts in Обычный.

## Steps
### [x] S1.1 · CP1 · Extend the existing route and expose it
Invoke the `ponytail` skill (full) before writing code.

One coder. No prerequisites, dependencies or donor imports. Paths under `web/src/`.

1. **RED first** in `audio/liveReturn.test.ts`. Extend the prepared stream at 30/60 Hz. Give the lead the failing FX case before implementation. Keep legacy expectations. Cover 5–7 occupied bins versus 8, missing bins across wrap, weak restart with and without renewed bass, absent paired hit, gain step, silence, steady beat and fill. Check duplicate, reversal, 110/250 ms boundaries and transport reset during pending and active states. Assert native tie priority, no second permit at +1 s, eligibility at +2 s, 12 s supplemental lockout and no held-level replay.
2. **Detector** in `audio/liveReturn.ts`. Opt both factories into FX explicitly. Implement DSP §2 exactly with the existing 80 bins, pre-gain bands 0+5, RMS, treble and real kick paired with hat/snare within 100 ms. Freeze depleted references. Apply strict contrast when required. Confirm at 190–250 ms. Only a non-strict weak start can restart once within 110 ms and use the second pulse through 290–350 ms after restart (460 ms maximum overall). No extra FFT or per-frame allocations.
3. **Clock.** FX duplicates emit neither edge nor permit. Reversal or gaps >250 ms reset the entire route including accent, crossing and permit age. For (110,250] ms cancel pending and paired-hit memory, exclude elapsed music time and retain history and lockouts. Invalidate skipped bins.
4. **Ownership** in `app.ts` and `store.ts`. Compare exact modes. Replace only on change. Ordinary runs no sidecar. Preserve across unrelated writes, scenes and presets. Reset on source generation, guarded file pause (even immediate replay), seek and effective analysis disable via `trackAnalysis`, including rehearsal. Reset FX on context interruption. Keep cue revision and generation checks.
5. **Routing.** Only true uses pooled events. For FX and Ordinary pass `!off && arrangeOut.fired !== null` directly to Director even without a route or at +1 s after a rescue. Keep manual, timed, hold, grid, confirmation, history, cuts, post and PULSE unchanged. Retain max(native, 0.56 exponential accent) before gain and reactions. Spend one shared raw/bound permit including independent visual rises, spaced ≥2 s. Preserve mask and flash gates. Set `dropTarget` to undefined for Ordinary, otherwise null unless permitted with positive post-control level, then incoming ID. Never retry on tail, veto, unmute or replacement.
6. **Menu** in `ui/SourcesTab.tsx`. Map all three choices explicitly both ways. Explain «Возврат · FX добавляет только акценты. Возврат (тест) может также переключить сцену в сете. После перезагрузки включится обычный режим.» No persistence, new presets, scene or renderer changes.

**Done check.** Lead runs `npx vitest run src/audio/liveReturn.test.ts` for RED and GREEN, then `npm run lint && npm run typecheck && npm test` from `web/`. Lead records SHA, commands, exits and D1–3 evidence locally. Never commit audio.

## Acceptance mapping
All checks belong to S1.1 / CP1. Lead owns the separate harnesses per design §2.

- **R4–5 · D1.** Repeat the frozen §4 comparison for all modes, levels and cadences per DSP §3. Require ≥17/20 strict at unity at each cadence, no legacy losses, no extra unmatched pooled events, zero marked negatives and identical native fires. Report wide timing, marker changes, repeats, separate 19+5 archive deltas and CPU.
- **R5 · D2.** Compare actual Director inputs, cue IDs, times and switch counts for Ordinary and FX. Require equality on rescue only, tie, late native, timed cue, hold and manual jump. Legacy still advances on eligible rescue. Check trial swaps, unrelated writes, reload, file/device, rapid pause/play, loud seek, effective analysis and context resume for stale effects.
- **R5 · D3.** Replay 197.82, 636.10 and 811.71 s in Chrome with 30 s lead-in per `agents/scene_drop_rule.md` §§1–2. Log event, permit, post-gain level, target, bound rise, score start, first changed frame and cue separately. Require a visible start on a fresh eligible rescue at stock settings with budget. Distinguish earlier crossings and vetoes. Check no replay on outgoing fade or unmute with LC-T12. Inspect rest, sustained motion, fill, stop, seek and release. Record billed p95, gaps and audio continuity. Desk timing and human labels remain open.
