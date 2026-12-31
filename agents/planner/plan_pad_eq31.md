## TL;DR
Carry the existing four-count turn direction through K1, K2 and K4. K3 already wraps in both directions.
Use the existing seven-panel Эквалайзер for the global DJ full camera fallback.
Keep the person registered and prevent unrequested room pixels through pad changes.

## Freshness
2026-12-31, Tier 2, product base `6307549e`. See `thoughts/spec_veejay_wizard.md` §§1, 2.6–2.8, 5, `agents/planner/plan_dj_anchor30.md` §§1, S1.1 and `agents/planner/plan_smc_response30.md` §§S1.1, S3.2–S3.4, S4.1, S5.3. `scratchpad/smc-instant30/RUN.md` §§1, 3, 8 records absolute CC traffic and 42 controls. That replay measured counts, not both directions on every knob.

## Chosen variant
Lead pick in `agents/STATE.md` HEAD, Live corrections, 2026-12-31. Clockwise advances, anticlockwise goes back. The DJ fallback uses existing aperture 10 from operator photo 7060. Keep the live checkout, devices and port 5173 untouched. Work serially on isolated branches. Paths below are under `web/src/`. Neither step needs a dependency or donor code.

## Checkpoints
- CP1 freezes existing mapping strings, the per-port step filter and signed cycles with a forward default. Isolated demo via `npm run dev -- --port 59276 --strictPort` on a free private port. Replay both directions on K1–4. Each accepted reversal returns one entry.
- CP2 freezes the DJ pad transitions and preserves snapshot format, manual framing and the lower two thirds. In the isolated demo, enable DJ and alternate 5 and 6. The subject stays anchored. The room is contained in the selected aperture.

## Steps
### [x] S1.1 · CP1 · Signed camera turns
Invoke the `ponytail` skill (full) before writing code.

No dependency. Keep the complete signal path in one patch. `midi.ts` 215–234 computes the sign but returns the same camera key for both directions. `app.ts` 551–559 and all four cycle functions only advance.

**K1 RED.** In `midi.test.ts` 426–487, 561–600, 827ff drive CC30–33 independently, e.g. 64, 67, 68, 71, 67, 63. Expect next, previous, previous. Check the decreasing CC31 trace and mixed sweeps. Change superseded direction expectations, retain counts. In `camera/overlay.test.ts` and `camera/sceneTone.test.ts` assert reverse from zero and forward return, including queued requests before admission.

**K2 GREEN.** In `midi.ts` keep forward strings. On decreasing camera turns emit internal MidiCamShapePrev, MidiCamTreatmentPrev and MidiCamBackgroundPrev, analogous to the existing VS3 branch. Keep Learn, saved targets, preset JSON and live guards unchanged. Preserve explicit MidiMaskNext/Prev on either turn, signed MidiMaskTurn, VS3 and buttons. Keep first anchor, four-count travel and reversal from the extreme, no duplicate or catch-up, resets, mirror suppression and physical endpoints. Wrap the selections only.

In `app.ts` route ±1 under the existing guards. In `camera/overlay.ts` 405, 457, 491 and `camera/sceneTone.ts` 76 accept an optional signed unit, default +1. Add length before remainder. Step the latest requested index. Preserve K2 incoming camera first, global fallback only if unhandled.

**K3 verification.** Check aperture 0 ↔ 10, both tone owners 0 ↔ 9, background 0 ↔ 9 or 10 with a loaded still, and all five manual masks. `scenes/stageMask.ts` 114–118 already wraps its saved choice while hidden. Replay opposite turns while hidden, then pad 8. Keep K3 visibility unchanged. Include Studio and a saved profile. Apply the done check below.

### [x] S2.1 · CP2 · Protect the DJ room on pads
Invoke the `ponytail` skill (full) before writing code.

After CP1 on its isolated green tree. Change only `camera/overlay.ts` and `camera/overlay.test.ts`. `camera/stageWindow.ts` 2, 60–66 already defines the seven panels. Keep its shader and stageBox. The DJ default currently has no window. Pad 5 can select background 0 without an aperture. Pad 6 sets frame 0 and visibleLive only hides backgrounds above 1. The resulting full-mode rectangle still draws raw room.

**E1 RED.** Extend the DJ tests near 1948–2025 and the privacy tests near 1096, 1864. Assert actual first draw after 4 uses window 10, background 0, full video and zero mask leases. From bare Cutout test 5 to full. From full DJ test 6 twice. Fail on any unintended full draw with window absent or zero. Test before and after a delayed matched matte, including a pad change between update and plate.

**E2 GREEN.** Resolve a fresh or reset full DJ to aperture 10 from its first visible frame. Keep bare Cutout person-only. Preserve the default's clean inspector state. Make frameStatus, the first K1 turn, K4, bypass, effective snapshot and the plate agree on the starting aperture. K1 on full video cycles through real openings 1–10, wrapping in both directions. When K4 explicitly selects the room, ensure it has a nonzero opening. Preserve an intentional manual unframed selection in the inspector, rim settings, saved compositions, Corner, Card, Window, Half, Custom, position overrides and native camera ownership.

Pad 5 chooses full through the intentional nonzero active opening or through 10 when bare or bypassed. End bypass on a full request. Returning to cut restores the chosen person background, parked body effect and supported image fallback. Keep a selected frame stable. Pad 6 on cut bypasses rim, aperture and fill together, then restores the selection. Respect K4 edits during bypass.

⚠️ Assumption, needs confirmation. On visible DJ room, 6 requests bare person over scene. Only a deliberate second 6 restores that room and opening, using 10 for a missing or zero opening. A newer pad 5 or explicit camera choice supersedes the parked return. Never restore stale room after a later cut choice, reset or recall.

Use the effective cut request for revise, person, mask demand, admission and saved visible snapshots. Changing visibleLive alone would still allow a raw source. Reuse the existing veto on the first unsafe frame, pair and generation checks, GAP and flash admission. Keep the previous safe decoration only as allowed while waiting. Do not open a device, change persistence format or add another fade.

**E3 verification.** Compare uFrame and uXf before and after alternating 4, 5, 6, 6, 5, 6, 6. Cover interleaved K1 zero and nonzero, K2 body tones, K4 still removal, rapid reversal, hidden layer, snapshot recall and stale source. Keep explicit zero with a chosen fill distinct from pad bypass. Retain existing mirrored, resize and manual geometry checks.

## Done check for each step
The lead records SHA, command, exit status and evidence outside the live tree. First run focused Vitest with the tests-only patch on the step base. Confirm the expected failure. Repeat after implementation. In the isolated web directory run `nice -n 19 npm run lint && nice -n 19 npm run typecheck && nice -n 19 npm test -- --maxWorkers=1`. Leave the show process alone.

One isolated Chrome replay per checkpoint. Use a private profile, synthetic input, no physical MIDI or camera, and the existing `scratchpad/dj-anchor30/probe.mjs` and `scratchpad/smc-instant30/pad/replay.mjs` patterns. For CP1 compare requested indices per accepted CC. For CP2 use the E3 sequence with two stationary interior marks and a room-only color. Compare positions and separation within one pixel at 16:9 and 4:3. Sample outside the matte inside a panel and in a seam. Expect room only inside panels in full mode and nowhere in cut or waiting frames. Check full opacity on admission and no GL errors. Distinguish replay evidence from physical confirmation.

## Acceptance mapping
| Requirement | Step | Evidence |
| --- | --- | --- |
| Signed turns, wrap and stable controller mappings | S1.1 | K1–K3, simulated CC |
| Full DJ room inside the selected opening or Эквалайзер | S2.1 | E1–E3, panel and seam pixels |
| Stable person, privacy, deliberate restore and saved views | S2.1 | E1–E3, synthetic markers and delayed pair |

## Verification
The lead recorded the commands and exit status in `scratchpad/smc-eq31/RUN.md`. CP1 at `07bc1d68` passed lint, typecheck and 2,978 tests. The independent browser runs passed 25 stage checks and 27 Studio checks. Replaying 866 recorded CC messages through the saved profile produced 203 requests. The same trace revealed 91 wrong directions on `6307549e` and zero on `07bc1d68`. Only K3 handled both directions on the earlier version.

CP2 at `1cff77b2` passed lint, typecheck, 2,987 tests and a build. The lead repeated the recorded MIDI and Studio checks. Chrome passed 12 camera changes on each of two synthetic sources, 16:9 and 4:3. Position stayed within one pixel. Five cut views per run showed zero room markers. A bare Cutout starts K4 on the scene. Leaving a silhouette effect with the frame removed keeps the person cut. The second-press rule on pad 6 implements the assumption above. No change to hardware or the live stage.
