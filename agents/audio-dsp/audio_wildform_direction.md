## TL;DR
Let the existing flight clock own animal changes. Choose one shot per accepted flight, using its cause and destination.
Use section energy for shot preference, rising build for a push and a drop for burst clearance. Treat phrase timing as an estimate.
Show the controlled score separately from file analysis. No new detector is needed.

## Freshness
2026-12-17 · a8462a0 · thoughts/spec_wildform_direction.md §1–2 and thoughts/spec_audio_reactivity.md §2.4. Paths below are relative to web/src unless specified.
Existing evidence only. The six-track DnB study, agents/audio-dsp/dsp_phrase_grid_2026-12-13.md §2–4, predates the app's drop-kick alignment. Its alignment results are offline estimates.

## §1 Signals needed
- R1–3. Sample animal, energy and phrase estimate when a flight starts. Hold the choice through travel and landing. Use beat phase for gentle movement. Avoid a separate camera cut on each kick, build peak or bar crossing.
- R4. Keep flight and binding state alive when switching cameras. Blend back from the current pose and seed the camera from current flight progress on re-entry. Discard missed camera cues. Space locks the scene rotation only.

## §2 What exists
- scenes/wildform2.ts:12–37,186–211 and scenes/wildform.ts:178–185. One step per draw. Positive BPM and confidence ≥ .3 schedule by bar (default two bars), otherwise by 2.5 × hold in accumulated dt. Heat scales dt before the scene caps it at .1 s (app.ts:750). Neither a scheduled flight nor its last-second windup indicates a drop.
- Preserve flight priority. A fresh next edge wins a timer tie, skips the scheduled landing's .65 s rest or waits once for scheduled travel to finish. A drop flight protects its own travel and rest. Return the accepted cause with the destination change. Reading next at landing loses the queued reason. Widen during travel, then settle. Never restart from a second clock.
- scenes/builtin.ts:725–728, scenes/wildformData.ts:190–196, bind.ts:195–201. Default next is a rising event at evaluated drop ≥ .5. Raw drop decays over 1 s (time constant). Gain, mute and binding edits affect the edge. Log it as a bound event unless detector evidence is also available.
- audio/arrange.ts:56–78,100–105,167–201 and app.ts:630–637,750–766. A kick-backed low return fires at confidence ≥ .56 by default. Confirmation checks sustained bass after .5 s and can retry. It governs global cuts at ≥ .6 when allowed. Never feed confirmation back as another camera cue.
- app.ts:715–717,762–766, audio/arrange.ts:82–90,139–143. Bind the existing energy source explicitly for a 3 s section level relative to a 60 s reference. FrameInput.energy holds bands instead. Use scatter (build attack .55 s, release .2 s) for gradual approach before mixing in windup. Bass, kick and hats already animate detail.

## §3 Gaps
- No phrase event or anchor timestamp in frame.ts:7–20 or bind.ts:29–38. On fire the app can realign the downbeat to a recent kick before refreshing sync (app.ts:631–637,677). With default bindings and stable tempo, estimate eight-bar windows from the drop frame's corrected bar. Store this before a deferred flight. Without a verified anchor label the count as relative. A manual downbeat alone establishes no section.
- Study lines 117–125,129–150. At tempo, locked beat phase was useful (per-track median error 9–12 ms). Fires covered 9/16 drops, typically .23–.26 bar late. Eight-bar predictions hit the grid 23/23 on aligned tracks, 0/13 on a hook-first track and 31/74 in the synthetic mix. Only 31% coincided with marked section changes.
- R5 evidence under scratchpad/wildform2/. run.mjs:36–41 scripts 120 BPM and beat-perfect cues. final-locked/file.json records dnb174-arr.wav through the app, 2640/2640 frames locked to scene, build at 25.712 s, drop at 34.461 s, scatter capture 34.894 s, settle capture 36.419 s. These are file timestamps. Neither run verifies line-in.
- pre-fix/trace.json shows bar 20.964 → 20.227 at 34.470 s with one next edge while landed. Process a simultaneous drop before invalidating a backwards grid. Rebase without replaying skipped boundaries. Log cue time, accepted start time, cause, anchor quality, energy, shot and destination.

## §4 Risks
- Low confidence, seek or reset should clear stale phrase history. Retain the existing fallback clock and gentle framing. On silence or analysis off, ease to the familiar view. The host pauses after 1 s at ≤ −60 dBFS (app.ts:52–56,593–595). Scenes lack that flag. Sustained quiet bands are a proxy only. Manual tempo can stay confident indefinitely (audio/sync.ts:119–125,151–167).
- Study §3–4. Intro and drop energy overlap, bass-heavy builds can read zero, and 174 BPM can lock at 116. A kick alone cannot fire (audio/arrange.ts:1–9). Treat missing cues as normal. Cross-genre and live mixer accuracy remain unknown.
