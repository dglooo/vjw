## TL;DR
A is worth retaining for authored destinations from both opening rows.
Resolve unavailable targets, geometry admission and hand cuts before freezing the design.
The final black pass supports both effects. First-frame motion needs a warm plate and an eligible source rise.
The user moved the template dependency to SLIT VISION II. Use Voltage for the example.

## Freshness
SET-S2-R · 2026-12-20 · b912184050fbae26f4d94959f229ca8e14fa3636.
Static review of thoughts/spec_set_automation.md §§1–3, thoughts/spec_veejay_wizard.md TL;DR and §§2, 5–7, agents/research/research_set_automation.md §§1–5 and agents/system-designer/design_set_automation.md §§1–9 and Research gaps. Paths below are under web/src. The split is in flight. Recheck preset IDs and native trigger after integration. No tests run.

## §1 Findings

| ID | Severity | Claim | Evidence | Failure scenario | Falsification | Recommended change |
|---|---|---|---|---|---|---|
| C1 | HIGH | A validates links only in the authored list. | Design §§2,4–5. setlist.ts:21–25,36,80, library.ts:315–330, app.ts:129–134, director.ts:160–169 | A valid target is quarantined. Its row vanishes from playback. The original index now addresses another scene and ID lookup can yield −1. A missing scene on reload may also discard the entire linked Set. | Quarantine #3 with #1 armed. Fire on and off a timer boundary, unquarantine and replay. Reload with the referenced scene missing. | Distinguish a malformed reference from an unavailable scene. Preserve the authored recipe. Resolve IDs against playable cues. Show an unavailable action, keep ordinary timer/manual progress and never call begin with an invalid index. |
| C2 | HIGH | Existing flashGate cannot directly implement pending retry and same-frame coalescing. | Design §6. gl/post.ts:40–61, scenes/stageMask.ts:27–47, app.ts:807–808 | With three recent onsets, a held request stays blocked even after one expires. A fresh guard per check can spend twice on a simultaneous Chevron Auto hit. Immediate manual fallback after disarm can bypass the denied release. | Seed 3 onsets, request Off, disarm into another mode. Check both consumers at exactly oldest + 1 s and just after. Repeat with one slot and an Auto hit. | Specify a one-shot admission operation using the same closed window, shared array and frame time. Explicitly handle Auto coalescing without changing other bindings. Retain only latest pending geometry through disarm until admitted or cancelled. |
| C3 | HIGH | Existing stand flag can lose a live hand cut on edit. | Design §§5–6. director.ts:151–164,295–304,319–324, ui/SetList.tsx:69–70 | Cut to the same scene and replace the active row to edit its mask. Identity fallback clears stand without a switch. Cue visuals resume on the manual shot. For a different scene, changing stand semantics also changes Next via away(). | Cut to same and different IDs, replace or delete current row, inspect stage and Next until a real entry. | Keep explicit visual suspension from cut until begin or disarm, independent of the existing deleted-row navigation fallback. Consume the cut-frame suppression once. |
| C4 | MEDIUM | A global rearm signal is too broad for suppressing an edge. | Design §5. app.ts:129–143, library.ts:400–419 | An unrelated Set edit or view change notifies rearm. Dropping every rearm-frame fire then silently misses the active action. | Compare an unrelated change and an active reorder on a fired frame with the panel closed. | Compare armed recipe and playable membership before suppressing. Keep a no-op notification passive. |
| C5 | MEDIUM | Entry-frame Analysis Off has a one-frame ambiguity. | Design §5. app.ts:602–604,629,718,779–783 | The incoming row sets Off after the outgoing settings snapshot. The accepted frame can still feed Phaser. | Enter an Off cue on a fire. Compare source and motion on F and F+1. | Document the existing snapshot boundary. Keep the starter enabled and avoid a new partial resample of the audio graph. |
| C6 | MEDIUM | A first-frame dart is an invalid oracle. | Design §§5,7–8. scenes/slitVision.ts:47–86, scenes/slitGazeMotion.ts:61–88 | A cold photo can still display the circuit. A warm trigger starts at beat zero with neutral gaze. An active 16-beat score also rejects a new rise. | Warm the Original plate, then observe mode, source rise and beat zero on F, displacement after half a beat, and a later contrasting treatment. Repeat with held source. | Check first-draw state separately from subsequent visible motion. Verify the split scene still uses that trigger before relying on it. |
| C7 | MEDIUM | Recipe and music example are stale after user steering. | Design §§7–8. presets.ts:26–33 at review SHA. Lead handoff on the scene split. | A starter saved against the original scene after restoring its earlier choices skips its missing Phaser preset. | Resolve Original and Phaser on builtin:slit-vision-ii before and after round-trip. Verify the old scene retains its choices. | Bind the template only to the integrated II identity. Use Voltage — Godzilla with measured fires and separate deterministic collision coverage. Keep Clean Drop optional. |

## §2 Checked and holding

- gl/engine.ts:216–220,276–289,318–348 binds the output framebuffer after scaled scenes. Black with ONE and ONE_MINUS_SRC_ALPHA multiplies destination RGB by one minus alpha. The proposed combined alpha yields both attenuations after camera and heat. Anchor paired rows to floor(gl_FragCoord.y).
- Include nonzero fading weights in both the early return and draw condition at gl/engine.ts:334,344. Zero weights and zero geometry must leave the mask draw idle. Compare whole-frame timings because the scene query ends before this work at gl/engine.ts:260–264.
- director.ts:160–170,220–238 counts repeated IDs and prioritizes step/arm before jumps. A Next wrap on a single row must use begin. A jump to the current row can be ignored. The next timecode suppresses bars even without a file at director.ts:175–178. Describe that existing constraint accurately.
- app.ts:710–718,786–808 applies the entry before drawing. gl/live.ts:1004–1014 and scenes/slitVision.ts:27–28 support immediate mode updates at this SHA. The preset lookup at gl/live.ts:1295–1304 uses the edited scene. For inactive rows inspect the requested working or library document in the same generator/effect order without instantiating a live scene.
- ui/Overlay.tsx:174,400 currently uses one mode for the menu and renderer. Keep the manual selection independently readable while both rendering consumers share one admitted mode. gl/post.ts:28–35 computes the existing heat/drop post separately. The shared onset count proves admission behavior only.

## §3 Verdict

**BLOCKED** pending C1–C3. Zero BLOCKER, three HIGH, four MEDIUM, zero LOW. Retain A for explicit destination control once resolved. B avoids C1 and loses that control. No feasibility spike requested. The remaining decisions concern playback state and admission rules on existing seams. Verify the shared draw with deterministic GL checks and isolated Chrome evidence during implementation.

## §4 Recheck

SET-S2-R2 · 2026-12-20 · design rev 2 and Skeptic response, b912184 plus scene split 3d06642. Static design review against thoughts/spec_set_automation.md §§1–3.

- **C1 closed.** §§2,4 separate authored validation and playable lookup. app.ts:129–134 filters by scene before director.ts:160–168 indexes the playlist. An absent destination now leaves timer and manual progress intact. Use a multi-scene fixture to quarantine only #3. Quarantining II removes every starter row and checks the empty case.
- **C2 closed.** §6 matches the strict expiry in gl/post.ts:54–57 and avoids its blocked latch at 59–61. One retry per frame survives disarm. Only simultaneous Auto shares a successful debit before both consumers at app.ts:807–808. Check the inclusive one-second boundary and one free slot.
- **C3 closed.** §5.4 distinguishes the cut-frame veto from suspension through actual entry or disarm. The stand reset in director.ts:319–324 no longer controls the visual target. Existing away logic at 151–154 stays intact.
- **C4 closed.** §5.3 compares active values and playable membership. A notification alone at library.ts:400–419 cannot veto a fire.
- **C5 closed.** §5.1 preserves the outgoing snapshot at app.ts:602,629 through gain at 779 despite the settings change at 718.
- **C6 closed.** §§5,8 distinguish trigger from later displacement. At 3d06642 scenes/slitVision.ts:36,61–62,130–133 and scenes/slitGazeMotion.ts:61–88 retain immediate mode, shared Clean Drop/Phaser score, rising source above .25 and 16-beat busy guard. Check busy and cold cases separately.
- **C7 closed.** §§7–8 match 3d06642 scenes/builtin.ts:1680–1682 and presets.ts:26–37. II has all three named presets. Voltage is the designated example.

**Design recheck verdict: PASS.** All seven findings closed at design level. No technical spike required. The lead retains the variant decision. Runtime gates, measured fires, first-draw state, pixels, recording and performance remain unverified.
