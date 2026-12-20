## TL;DR
Use `src.hats` and `src.kick` after user gain and reaction mutes. Both are live levels.
Hold the source choice between points and sample its changing value each draw.
Drive bounded local eye motion. Preserve the existing clock and shared flash gate.

## Freshness
AP-A · 2026-12-20 · 8b65afc · S1 source inspection only. No audio, tests or browser runs. Source paths below are relative to `web/src/`.
Scope per thoughts/spec_scene_automation.md §§1–2, thoughts/spec_scene_builder.md §§1–3, thoughts/spec_veejay_wizard.md §2.2 and agents/planner/plan_scene_builder.md §§3–4.

## §1 Signals needed
For A1–3 use a small explicit allowlist. `hats`, `kick` and optional `snare` are drum attack envelopes. Fixed and off are authored modes. `bass`, `mid`, `treb` are optional broad levels (average ≈ 0.5). `beat` and `bar` count cycles, and `confidence` concerns sync only (bind.ts:37–51,81–93).

## §2 What exists
- At 48 kHz the 512-sample FFT spans 10.67 ms and advances every 256 samples (5.33 ms). Worklet hits carry AudioContext seconds at hop end. Snare waits another hop for rejection (audio/analysis.ts:11–12,80–90, audio/drums.ts:8–13,126–148).
- Hats use 7–16 kHz flux with a 50 ms minimum gap. Kick uses a low transient ratio and energy share, default 40–150 Hz and 60 ms gap (300 ms in psy, techno and house). Snare spans 1–5 kHz. See audio/onset.ts:14,58–78, audio/drums.ts:11–32,130–148 and audio/presets.ts:45–76.
- Files drain through heard time, line-in on arrival. Hits aged ≥1 s are discarded. Each drained drum resets age to zero. Simultaneous same-drum hits coalesce. Drain occurs once per rendered frame (app.ts:54,673–684,692–694,711–723,781). End-to-end latency is unmeasured.
- Initial value 0. Unity settings give 1 on drain then exp(−age/τ), τ = 60 ms hats and 120 ms kick/snare. Age advances by frame seconds after reading. Strength is unused. Values are dimensionless 0–1 after preset scaling (audio/features.ts:16,49–52,98–101,119–126).
- Select the point at app.ts:821. Read `src` after app.ts:892–893, before scene-specific remapping (gl/engine.ts:255–258). This preserves Sources sensitivity/mute and reaction ramps. Hats have no reaction hotkey (reactions.ts:18–29,103–113). Existing bindings can smooth with attack/release seconds and map to target units (bind.ts:101–114,145–147,170–189).

## §3 Gaps and reset behavior
- SLIT II lacks an exposed eye-rotation input. Its shader rotates the iris via yaw from `uLook` and moves it vertically via `uPhase.x` (scenes/slitVision.ts:35–48,93–107,151–154, scenes/slitGaze.frag:39–50). Scale local excursion within the existing range. Keep color, blink, shutter and emission independent.
- Suggested A4 mapping uses a normalized amount 0–1 times the selected level, fixed = amount, off = zero added movement. A point applies on the first frame at or beyond it. A held source supplies its current level, without manufacturing a fresh hit. Avoid extra smoothing that smears the short hats pulse.
- Silence allows normal decay. Explicitly zero audio modulation on absent input, paused/seeking file, analysis off, missing or nonfinite level. Off idles some general levels at 0.5 and bound inputs may return to rest (bind.ts:66–74,101–114, gl/post.ts:77–86). Keep manual fixed independent.
- Source changes, pause and seek reset selected transport state, yet the shared hit queue and drum ages can survive (audio/input.ts:34,54–65,85–100, app.ts:476,602–650,716–723). For strict isolation after discontinuity, require a fresh matching drained hit timestamped since the new audio epoch before reusing that drum. Leave global analysis untouched.
- Use Director's monotone bars and equivalent elapsed wall seconds starting fully incoming. A clock reset rebases progress. Re-entry starts at zero. Release local state on disarm or invalidation. Heat and layer speed scale downstream deltas (director.ts:185–204,271–273,318–325,383–384, app.ts:877–878, gl/live.ts:771).

## §4 Risks and proposed A5 evidence
- Bright percussion can register as hats. Bass beds can mask kicks. No per-hit probability exists. The historical eight-window replay reported kick recall 0.70 and precision 0.79 under its proposed tuning (agents/audio-dsp/dsp_kick_snare_misses_2026-11-20.md §6). Current hats accuracy on the demonstration track is unknown.
- Keep any light control on the existing final limiter (gl/post.ts:16–19,52–86, gl/live.ts:940). Check frame luminance on dense hats, with the shared budget occupied, and verify movement spends no flash onsets.
- Reuse seeded 48 kHz stems from audio/synth.ts:86–118. Repeat hats-only, silence, kick-only under each selection. Compare worklet hits to known times (±30 ms per audio/acceptance.test.ts:25–43,161–174), then compare target against the selected envelope frame by frame at 30/60 Hz. Include a held level, fixed/off, mute, seek during decay, repeat and disarm.
- Extend the sb-render-2 method with local two.wav playback. Trace the point, both `?debug` `__src` levels (app.ts:516), final eye motion and frame time together. Check frames where levels differ on both sides of the switch and a second effect. Verify one uninterrupted colored scene with no reset or extra flash. This tests routing on a mix without claiming isolated instrument truth.
