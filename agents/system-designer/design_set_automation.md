## TL;DR
Keep the existing Set clock. Give each row a mask, stage effect and optional action on a fresh detected drop.
Recommend A. Pick a specific destination from the cue list or simply advance one row. Reordering preserves explicit links.
The starter runs on bars indefinitely. An early drop goes straight to Phaser. Only the actual audio can make Phaser react.
Keep working preset behavior. Mask and effect belong to playback and never alter the saved scene.

## Freshness
SET-D2 · 2026-12-20 · pending recheck. Baseline b912184050fbae26f4d94959f229ca8e14fa3636. Review agents/architecture-skeptic/challenge_set_automation.md §1.
Inputs are thoughts/spec_set_automation.md §§1–3, thoughts/spec_veejay_wizard.md TL;DR and §§2–7, agents/research/research_set_automation.md §§1–5 and agents/audio-dsp/audio_live_line_2026-12-19.md §5. Lead split contract for SLIT VISION II supersedes ab49727. Confirm trigger and preset wiring on the integrated scene.

## §1 Constraints

Both designs reuse Set storage, Director, preset application, the manual stage menu, the existing final mask draw. Local React, TypeScript, WebGL2 and MediaRecorder only. No detector, scene, camera acquisition, playlist policy, dependency or format envelope change. MIT project. No donor copy. Existing MIT gl-transitions and ISF references in research §5 require no integration. Preserve the shared flash budget of at most three onsets per second. Pilot §4 sync can continue feeding the bar clock. Future camera and clip layers retain one output path.

## §2 Variant A · explicit destination (M) · rev 2

A row has a duration and a separate **On drop** selector with Off, Next and numbered cue names. Next follows row order. A specific destination stays attached to its cue even if two names match. No free-text identifiers.

```mermaid
flowchart LR
  SetList -->|validated cues| library --> app
  audio --> arrangement -->|fired this frame| app
  app -->|clock and edge| director -->|one entry| app
  app -->|preset and effective mask| scenes
  scenes --> engine
  camera --> engine
  app -->|stage FX and mask| engine --> canvas --> REC
```

Extend Cue with optional id (nonempty string) and onDrop ('next' or an object with one cueId string). Mint a set-local unique ID only for a newly referenced row. A smallest unused positive decimal string suffices. Resolve by ID within that set on a fire. Do not use a scene ID, object equality or index for persisted links. Reject self-links, ambiguous or dangling destinations. Next still wraps a one-row set. A duplicate row needs a fresh identity and retains its outgoing action. Deleting a target clears the affected actions to Off in the same edit and reports the count. This avoids redirecting a live drop to a stranger. Preserve links on export, import with renamed Set and reorder.

In A validate authored links before filtering by scene availability. Preserve structurally valid linked rows with missing or quarantined scenes across load, edits and export. Mark them unavailable. Keep the legacy unlinked parser behavior. Build a playable subset in authored order, retaining authored row numbers for display. Resolve explicit links against that subset on the fire. If absent, show “#n unavailable”, discard only the drop action, allow a due timer on that same frame and retain manual Next. Hold still waits. Never substitute an index or call begin outside the playable range. When none are playable, release automation, explain why and retain the saved recipe for rearm. Rebuild on availability changes. A returning target accepts future edges only.

## §3 Variant B · next row only (S)

Cue adds only optional onDrop equal to 'next' for navigation. Offer a **Next on drop** toggle beside duration. No IDs or reference checks. Each successive edge can select a different look. Moving a row changes its predecessor's destination.

```mermaid
flowchart LR
  SetList --> library --> app
  audio --> arrangement --> app
  app -->|clock and edge| director -->|next index| app
  app --> scenes --> engine
  camera --> engine
  app -->|stage FX and mask| engine --> canvas --> REC
```

Use §7 rows with every destination set to Next. An early fire may land on Original with a new mask. A later fire can enter Phaser. B meets R1–R6 with a timed loop and consecutive visual changes, but cannot promise Phaser from either opening row. Use A if the operator needs to select the exact reaction. Both variants share §§4–6 and §8.

## §4 Shared boundaries under web/src (R1, R4) · rev 2

- setlist.ts owns the optional fields above, mask (one existing concrete stage mode, including Scene and Off) and stageFx ('scanlines' or 'vignette'). Omit to inherit the session mask or use untreated stage output. Off explicitly clears native geometry. The preset remains the existing optional name. Use the same validator on reload and import. Reject a present invalid new value, including null, with Set, row and field. Preserve existing dropped-row reporting for unlinked lists. In A reject the affected linked Set as a unit on any structurally invalid row or failed second-pass reference check. Keep other valid sets. Never silently strip an invalid action into a Hold.
- library.ts retains the fields through persistence and copies. ui/SetList.tsx keeps Add's capture behavior. Offer an expanded row editor with current scene preset choices, unchanged duration, On drop, Mask and Stage FX. Include “Keep current” for absent preset. Preserve unavailable names and warn on skip. Show one-based row numbers, active row, actual last entry reason and the next condition, e.g. “8 bars or drop → #3 Phaser”. With Hold show “Wait for drop → #3” or “Manual”. Show lock, timecode precedence and disabled analysis where relevant. Keep Next available. Warn that transitions apply across scenes. The existing panel lock applies during editing.
- app.ts still applies any named preset once on actual entry via the existing working document and undo path. No implicit save or preset rollback. A legacy Set has none of the new fields and keeps preset auto behavior. For Sets using any new field suspend automatic preset cycling while armed to protect authored choices. Leave explicit manual preset changes possible. Resume the existing preference on disarm. Missing presets never cancel navigation.

## §5 Timing (R2) · rev 2

```mermaid
sequenceDiagram
  participant A as app.ts
  participant D as director.ts
  participant G as GL
  A->>A: Snapshot fired immediately after arrangement update
  A->>D: Existing update with optional boolean edge
  D->>D: Arbitrate once and call begin at most once
  D-->>A: Current index and switches with entry reason
  A->>A: Apply entry preset and resolve effective stage
  A->>G: Draw using this frame's normal visual sources
```

1. Use only this frame's fired with analysis enabled on the outgoing cue. Never retain the reused detector object, recheck confirmed, infer from the decay or add a confidence threshold. Source mute/gain still changes only the visual response. F uses the outgoing analysis snapshot for eligibility and sources. A destination switching Analysis Off takes effect on F+1 and can still receive a rise on F. No partial audio resampling. Warn on muted inputs. No synthetic drop or kick, no reset of detector history.
2. Preserve the existing order of arm and manual actions, pending jumps including a crossed file timecode, then eligible automatic movement. A jump already waiting for its boundary reserves that frame. A manual action suppresses any competing drop that frame. Keep existing manual versus timecode queue behavior. A following file timecode that already suppresses duration also suppresses drop automation even without a file. Show “Waiting for timecode” there. Otherwise a fresh eligible drop wins a tie with bars. Call ordinary begin immediately for its destination, reset both clocks and count the switch even on a repeated scene. Bars use the existing grid or unsure 240/174 seconds per bar. Hold has no timer.
3. Require armed, settled and unlocked. Discard drops on transition, lock, cut, arm, disarm or a changed active recipe or playable membership. Compare ordered authored cue values and playable membership with the previous armed snapshot on notification. Ignore no-op rearm, unrelated Set edits and view changes. Keep existing navigation fallback and clocks on structural edits. Refresh the current action and visual targets without replaying text, analysis or preset.
4. On a hand cut consume a one-frame drop veto once. Separately set a visual suspension flag even for a same-ID cut. Keep it through row replacement, deletion and rearm notifications regardless of Director's stand or away state. Suppress all cue mask and FX targets until actual Set begin or disarm. Navigation, including Next and automatic movement after the cut frame, follows existing stand and away rules. Clear visual suspension only on real entry or disarm.
5. Use the existing switch count as the entry signal. On frame F of acceptance commit the preset before drawing F. Preserve immediate mode changes and the normal 1.8 s glides elsewhere. Verify the split Phaser still uses the rising source above .25 and 16-beat active score before asserting those thresholds. It can react to a mixed return or miss a muted or already-high edge. The Set badge reports the navigation reason independently. Never route Set events to playlist cuts.

## §6 Stage scope and camera (R3, R6) · rev 2

Use one effective mask for both native checks and the final stage pass. app.ts resolves the incoming row on the entry frame, including across a blend. The latest manual menu setting remains independent. ui/Overlay.tsx shows the effective override and indicates that menu edits set the live default. Live, stand-in, empty or deleted Set and disarm restore the latest default. Never snapshot and write back a stale value. Track stand-in by hand-cut action until next Set entry, including a hand cut to the same scene. A normal lock freezes navigation and keeps the look.

In gl/engine.ts extend the final black mask fragment. Keep the heat and flash tint unchanged. Expose **Live** (untreated), **Scanlines** and **Vignette**, independent of geometry and preset. Both effects work on monochrome and green. Static Scanlines attenuates two of every four output framebuffer rows by 42%, anchored to integer stage pixels after adaptive scaling. Vignette attenuates by up to 60% using smoothstep from radius .45 to 1.20 in coordinates centered on the stage and normalized independently to ±1 on each axis. Keep the center clear. No motion or phase uniform.

For existing geometric black alpha m and weighted attenuation s the combined black alpha is 1 − (1 − m) × (1 − s). Discard only when both are zero. Full gaps stay black. With no global geometry use m = 0, preserving any native geometry in the incoming image. Use the same draw for FX even when geometry is absent, so an FX-only cue may activate one otherwise idle fullscreen mask draw. Preserve zero-FX output and idle skipping. No new target, source read, additive light or separate FX pass.

Use two playback weights, starting at zero. Aim for (0,0), (1,0) or (0,1) and sum weighted attenuations. Move both toward the current target by a common fraction that caps the largest absolute weight change at one per second of rendered time. Cap elapsed time at 50 ms per frame. This convex mix preserves the bound, including interrupted fades. Retarget on every change. The live target returns immediately on disarm and the visible release takes up to one second at normal cadence.

For automated geometry changes including release, add a one-shot admission operation in gl/post.ts. At the same monotonic frame time t remove shared flashOnsets strictly older than t − 1 s. Deny if three remain, else append t once and admit. Do not use a held flashGate request. Before either mask consumer, compare the latest desired mode with the admitted one. Equal cancels any pending change at no cost. On denial keep both consumers on the admitted mode. Retry once per frame with only the latest desired value, even through disarm or manual changes during a pending release. Resume ordinary manual behavior after resolution.

A successful change grants one frame-local credit only to a simultaneous Chevron Auto opening. Evaluate Auto on the admitted mode, retaining its existing edge and envelope logic. Consume that credit in place of the normal Auto onset debit on that frame only. With no credit use the existing guard. Discard unused credit at frame end. Never share credit with other light bindings.

Camera picture, transition and scene all receive the treatment in the final mask draw before REC. To test without devices choose a Video file, Show overlay, Frame → Use custom frame, centered Rectangle at width and height 1, zero softness, Reset crop and Camera background. Cover crop can trim edges. Camera-only slits would require separate coverage in camera/overlay.ts before mixing, a camera versus stage coordinate rule and decisions for frame edges and popout. No camera controls change here.

## §7 Opt-in starter (R4) · rev 2

“Add SLIT VISION II loop” creates a uniquely suffixed editable Set. Do not replace or arm over a running show. Arm explicitly and close the panel. Every row references only builtin:slit-vision-ii with native/slit-vision-ii. Use normal analysis, unmuted drop source, no timecodes or camera. Verify all three preset names before enabling creation. Leave SLIT VISION and its Journey, Eyes and Gaze choices untouched.

| # | Preset | Bars | Mask | Stage FX | A · On drop |
|---|---|---:|---|---|---|
| 1 | Clean Drop | 8 | Scene | Live | #3 |
| 2 | Original | 16 | Fine slits | Scanlines | #3 |
| 3 | Phaser | 16 | Scene | Live | #4 |
| 4 | Clean Drop | 16 | Scene | Vignette | #3 |
| 5 | Original | 8 | Vertical | Live | #3 |

64 bars per quiet loop, about 88 s at 174 BPM. Open with clear silver eyes. Either opening row can reveal Phaser eyes and contour waves on a detected return. #3 sends its next eligible fire to the contrasting Clean Drop treatment. Each subsequent edge uses the current row's action. Every timer advances one row with wrap. Timed Phaser entry does not synthesize motion or report a drop. Change duration to Hold for indefinite waiting with manual Next.

## §8 Acceptance evidence required (R5) · rev 2

- R1 round-trip both old and new through edits, local reload, export, import twice, duplicate scene rows and missing preset. Check malformed types and unknown enum values. For A cover target reorder, deletion, collision, dangling links, rejected linked imports and preservation of other valid Sets.
- R2 drive deterministic frames with two fires, held decay, confirmed, mixed-only, Analysis Off, muted visual source, ties, queued jumps, file seek crossing, hold, lock, transitions, edits and arm/disarm. Assert switch count, reason, destination and clocks. Check one-row wrap, fallback clock, replay from #1 and manual escape.
- R3 compare identical green and grayscale frames against Live. Check alternating paired rows near 58% and 100% RGB, clear vignette center, corners near 40%, and black gaps with either FX. Test at two adaptive scales. Capture first frame, interrupt ramp, release, stand-in, menu edit, row edit and disarm. Check fast mask changes under a full budget, delayed latest selection, native suppression and no more than three accounted onsets in any second. Verify no changed camera settings or saved scene.
- R4–R6 resolve the II identity and all three preset names before and after round-trip. Verify the original scene and controls unchanged. Use isolated Chrome and local Voltage — Godzilla only. Start continuous audio at 0 s and repeat from +25.9 s. Arm on each start. Log actual fires and indices, with deterministic collisions tested separately. Warm the plate and verify it visible before the edge. On F inspect incoming mode, eligible source rise and beat zero. Check displacement from half a beat onward and later contrasting output. Separately cover cold plate, held source and already-active score without assuming a new dart. Check two quiet wraps, row and badge fit and REC playback with audio and local video beneath slits. No real devices. Keep raw captures and music in scratchpad only.
- Pilot §7.1–2 inputs and analysis stay unchanged. §7.3–4 verify old playlist, keys, switching and REC. §7.5 compare matched frame-time distributions and quality controls. A short file run cannot certify the 30-minute target or hardware. §7.6 lead records SHA, commands and exits for lint, typecheck and Vitest. No results claimed here.

## §9 Comparison

| Question | A · explicit | B · next |
|---|---|---|
| Jump from either opening row to Phaser | Yes | Only the adjacent row |
| After reorder | Explicit targets preserved | Always sequential |
| Extra risk | Reference validation and row deletion | Missed intended reaction |
| Shared risk | Detector misses, visual source divergence, flash budget | Same |

## Research gaps

Verify the split scene's actual mode timing, active score, asset readiness and adaptive GL draw cost during integration. The admission count covers shared onsets only. Detector misses on real mixes are documented in audio_live_line_2026-12-19.md §5. Physical hardware and long-run performance remain unverified.

## Recommendation

Choose A. The operator can specify which mask and effect appear on impact from any timed passage. Stable local references keep this understandable after reordering without a second playback engine.

## Decision needed

Lead selects A or B after independent review and confirms targeted drops, stage-wide Scanlines and Vignette and the timed starter.

## Skeptic response

All findings accepted in rev 2. Required checks supplement §8.

| ID | Sections | Resolution and falsification |
|---|---|---|
| C1 | §§2,4 | Preserve authored links and resolve playable targets. Quarantine #3, test fires before and on timeout, restore it and replay. Reload with missing scene. |
| C2 | §6 | One-shot shared admission, pending latest mode and Auto credit. Seed three onsets, request Off then disarm into another mode. Both consumers wait at oldest + 1 s and release just after. With one free slot and simultaneous Auto expect one debit. |
| C3 | §§5–6 | Visual suspension independent of navigation. Cut to same and different scene, replace or delete row. Check live visuals until actual entry and unchanged Next behavior. |
| C4 | §5 | Compare active values and membership. An unrelated notification allows a fire, an active reorder vetoes it for one frame. |
| C5 | §5 | Preserve outgoing analysis on F. Compare sources on F and F+1 entering Off. |
| C6 | §§5,8 | Separate warm trigger state from later visible displacement. Check cold, held and busy cases. |
| C7 | §§7–8 | II only, Clean Drop opening, Voltage — Godzilla at two offsets. Verify old scene unchanged. |
