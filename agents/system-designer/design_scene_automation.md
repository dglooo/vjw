## TL;DR
Put editable points under each Studio fragment. Each parameter follows its own last point and samples the selected live sound on every draw.
One colored SLIT VISION II fragment can follow hats from entry and kick from 4 seconds. Its Phaser depth can follow a separate source.
Both designs reuse Director, the existing detector envelopes, the guarded portrait draw, stage effects and ordinary Studio save. Technical pick pending.

## Freshness
AP-D · 2026-12-20 · 8b65afc. Design only. Inputs are thoughts/spec_scene_automation.md §§1–2, thoughts/spec_veejay_wizard.md §§5–7, agents/research/research_donor_scene_automation.md §§1–5 (AP-R), agents/audio-dsp/dsp_scene_automation.md §§1–4 (AP-A), agents/planner/plan_scene_builder.md §§1–5 (SB).
Prior evidence scratchpad/studio/sb-builder-full3 and scratchpad/studio/sb-render-2 covers SB only. All paths below are relative to web/src unless stated.

## §1 Constraints
A1–5 keep the one monitor, Set row, cue clock, pad, saved copies, camera veto, recording and final flash limiter. No new detector, capture, source-style remap, executable input or AI connection.
Reuse local MIT project components only. VS3 timeline is interaction precedent under the vendor early-access license (AP-R §5). No donor code or dependency.

## §2 Variant A · One list per target (M)
Optional Fragment.maps is a sparse object keyed by allowed visual parameter. Its value per key is a Track with one unit and a dense array of points. No IDs, independent clock runtime, new cue type or keyed events.
```mermaid
flowchart LR
  Studio --> Fragment --> Resolver
  Director --> Resolver
  Heard[Existing post-reaction levels] --> Resolver
  Resolver --> Portrait --> Stage --> Canvas
  Resolver --> Stage
```
composition.ts owns Fragment and scoreError. A small automation.ts owns data types, shared bounds, point validation and a pure last-point lookup. programFrame.ts combines local position and winning treatment. app.ts supplies live levels. Existing renderer owners keep transient motion and stage state. ui/SceneBuilder.tsx edits detached values.
A's restriction is one time unit per target per fragment. Different targets may run together in different units. Narrow values keep ownership and duplicate rejection local.

## §3 Variant B · Sparse snapshots (M+)
Store Fragment.events as two optional sorted arrays, one per unit. Each event carries at and a sparse changes object keyed by the same targets. One target stays in one unit. Each change uses §4 source and amount. Unmentioned targets retain prior choices.
```mermaid
flowchart LR
  Studio --> Events --> Index[Per-target lists at validation] --> Resolver
  Director --> Resolver
  Heard[Existing post-reaction levels] --> Resolver
  Resolver --> Portrait --> Stage --> Canvas
  Resolver --> Stage
```
Same files, timing, guards and A1–5 outcomes as A. automation.ts additionally indexes events. Studio must split and merge events when moving one parameter. Shared timestamps compact synchronized changes but complicate independent edits, duplicate validation, selection and copies.

## §4 Values and ownership · A notation
- Closed maps keys are `eyeOrbit`, `phaserDepth`, `scanlines`, `vignette`. Require at least one key if present. Track = {unit, points}. Point = {at, source, amount} plus required speed only for eyeOrbit. All numbers finite.
- Unit `tick` has 16 ticks per 4-beat bar. Safe integer at ≥0 with at/16 < fragment bars. Unit `ms` accepts integer 0…3,599,999 (one-hour editing bound). Display local seconds to 0.001 s. Never estimate seconds positions using the current BPM.
- Require 1…128 strictly increasing points per track. Reject holes, extra keys, unknown modes, malformed nested values or incompatible targets with indexed reasons through scoreError. Reject a shortening or mode change that would orphan points until explicitly corrected or removed.
- Source is one of `hats`, `kick`, `snare`, `fixed`, `off`. Amount is 0…1, displayed as 0…100%. Value = amount × clamped current level. Fixed supplies 1, off supplies 0. No interpolation between points. Each visual parameter owns its physical response.
- Example A maps value for the guarded Phaser phrase is `{"eyeOrbit":{"unit":"ms","points":[{"at":0,"source":"hats","amount":1,"speed":1.5},{"at":4000,"source":"kick","amount":0.9,"speed":1.2}]},"phaserDepth":{"unit":"tick","points":[{"at":0,"source":"fixed","amount":0.65}]}}`. Proposed, unvalidated until A5.
- scoreError covers embedded and named recipes. Retain SB parent constraints, atomic rejection, stale checks and blocked-write behavior. Include maps and every descendant field in recipeKey's recursive property list. Preserve canonical key order. Point edits invalidate live matching. Clone down to each point on every transfer including fragment repeat and generated defaults. Omission means exact legacy behavior.
- Document the verified complete Set JSON in docs/Studio.md for human and future AI authors. Use existing Set validation and import into a separate collision-safe saved Set, open its row detached, explicitly audition and insert or replace in a stopped draft. Import never rewrites an original or takes the stage.

## §5 Clock and signals
- director.ts keeps cue().at authoritative. Expose elapsed monotonic frame seconds alongside bars from the same fully incoming anchor, zero through fade and on same-source entry. programFrame.ts records that value at first frame of each winning ordinal. Subtract this origin for local seconds. Solo, repeat and new switch restart at zero. Skipped fragments never enter.
- Resolve each track independently by greatest at ≤ local position on every draw. Use comparisons in bars or seconds without rounding up. Before its first point preserve the configured parameter. A point holds the mapping through subsequent frames. Crossing points never fires a Take or synthesizes an onset.
- The bar boundary wins. Seconds points beyond it may never play. Freeze both selectors at final hold using the last in-range sample, keep sampling live levels. If the first visible final frame already reached the end, resolve that fragment at zero. Retain the outgoing branch's last resolved native values only through its fade.
- Carry position on seeks, grid rebases, trust changes and source interruptions. Preserve normal Director time through pause and loss. Use frame time before Heat and layer scaling. Clear local state on owner change, suspension, invalidation, Stop, Return, disarm and disposal.
- app.ts resolves selectors after Director, then samples src after gain and apply(rx,src), before scene styling. Read held levels directly. Use existing heard-hit drain and AP-A §3 epoch guard independent of selection. After input change, seek, pause or disabled analysis, a drum needs a fresh matching drained hit timestamped since resume in the same audio clock. Never clear shared detector state.
- Absent, paused, seeking, disabled, missing or nonfinite audio contributes zero. Silence decays normally. Keep fixed independent. No new binding engine, hit queue, lookahead, capture, mutation of presets or per-frame score parsing.

## §6 Target contracts
- A1 replaces the new eyes recipe, generated eyes Set starter and opening eyes row in docs/Studio-64.json with one 32-bar stock SLIT II timed Phaser phrase, camera hidden, §4 example. Keep the remaining independent Wisp example. Use the colored branch from first frame through hold. Preserve explicit Photo, legacy live presets, existing stored documents and manual source choices.
- The two portrait keys require SB stock guarded SLIT II, portrait phrase and factory Phaser on saved and working source. Validate at launch, entry and invalidation. Keep SB rejection, fallback and warning behavior. Deliver resolved values only to the matching draw via existing treatment and frame fields, after normal input binding where applicable. No tile/editor leakage. Restore scratch in finally.
- eyeOrbit replaces the scripted yaw and pitch excursion with a local ellipse. Speed is 0.05…2 turns/s at full drive. Use radius 0.15 × amount + 0.85 × value and speed × (0.12 + 0.88 × level) so quiet passages retain a gentle idle. Fixed gives the selected radius and speed. Off or amount zero centers and stops the orbit. Keep phase continuous across points, initialize once at mapped entry, use unscaled elapsed frame delta bounded to 0…0.1 s.
- In scenes/slitVision.ts supply radius × cosine of phase to uLook (±1) and 0.92 × radius × sine of phase to uPhase.x (±0.92), retaining native idle detail. These replace the timed path when mapped. Shutter and blink remain authored independently.
- phaserDepth scales only the engraving displacement term 0.37 × ripple.x in scenes/slitGaze.frag by value (default 1). Label as Phaser distortion. Leave uPhase.z, crest brightness and tone unscaled. Check visibility during a wave independently of eyeOrbit. Neither key controls tint, exposure, blink, gated shutter, flash inputs or plate blending.
- At most one of scanlines or vignette may target its corresponding selected stage FX. No FX means neither. Any compatible source can use this via a single Studio fragment. Ordinary cues and unmapped effects retain the current behavior. No control of mask geometry, pin, admission or post light.
- app.ts supplies the incoming value as target (value,0) or (0,value) to scenes/stageMask.ts. Reuse its common convex ramp including release and switches. Preserve sum ≤1 and per-axis movement ≤min(nonnegative wallDt,0.05) per draw. gl/engine.ts receives only ramped weights. This darkening pass follows the shared flash stage and has no independent admission. Require dense-hit luminance evidence under saturated ≤3/s budget. No raw audio input to that final pass.

## §7 Studio and evidence
- In the existing selected fragment, show valid target rows, point labels and selected track. Draw tick points on the local bar ruler and seconds on a labeled local seconds ruler with independent scale in the same timeline. Keep the bar playhead visible and show actual elapsed seconds. Warn that the fragment can end before a seconds point.
- Click to add, select a marker or its list item, change source, amount and eye speed, drag or enter position, delete. Offer keyboard adjustment and numeric entry on narrow screens. Reject collisions and preserve the previous point. Keep track unit fixed after creation. Removing the last point removes the key and any empty maps object.
- Show mint edit selection, held program choice and amber actual source/level as distinct text states, including fallback, absent audio, final hold and pending stage response. Use the existing monitor cadence and detached audition controls for selected fragment and full scene. Preserve transport locks and Return. Edits never silently alter air.
- A5 needs real heard-hit → level → resolved value → final movement/FX traces using isolated hats, silence and kick plus two.wav and mixed simultaneous controls. Check entry, boundary, held input, missing input, stale tails, tempo, seek, repeat, fades, disarm, dense hits, saturated light budget, unchanged photos and manual modes, invalid data and independent copies.
- Lead evidence includes normal gates, SB/Studio S6 regression references, isolated 1280 and narrow Chrome, frame-time distributions, uninterrupted colored recording with audio, importable Set and Russian instructions. Keep unknowns explicit. No pilot latency or frame-rate claim follows from this design.

## §8 Comparison
| Choice | Independent edits | Synchronized changes | Main risk |
|---|---|---|---|
| A · M | One local list | Repeat timestamps | Wrong time ruler |
| B · M+ | Split shared events | Compact snapshots | Accidental sibling edits |

## §9 Recommendation
Prefer A. Both reuse the same performance and save paths. A keeps the author's question local to a visual parameter and leaves future Studio JSON authors the same validation path without extending the runtime.

## §10 Decision needed
Lead to select A or B after independent challenge. No pick recorded here.

## Research gaps
AP-R §3 establishes the renderer limits. Actual visibility of quiet bass and short hats through the stage ramp, Phaser distortion strength, orbit feel and combined luminance require the visual spike. Adjust response within these limits if weak.
