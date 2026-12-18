## TL;DR
Mantis receives the shared audio engine's bass, drum envelopes, build and drop. Large motions share one scene-local pose sequence.
The camera, ambient motion and timed patrol still move in silence. BPM controls their rate independently of beat phase.
Both Bunker traces show 17 strokes each. Eight were timed patrols, seven followed drum accents and two followed bass returns.

## Freshness
2026-12-18. Source checked at `e52d6c4`, shipped Mantis trace at `36ae473`, pre-integration capture labeled `19b3ca4`. Specs: `thoughts/spec_veejay_wizard.md` §2.2 and `thoughts/brief_mantis.md` §2–3.

## §1 Audio path and controls
- File player or line-in → Web Audio hub → energy analyser and drum worklet → `bass` (normalized `att.bass / 2`), drum envelopes `kick`/`snare`/`hats`, and arrangement `build`/`drop`. Sources gain/mute and reaction ramps apply before the built-in overlay and render. `web/src/audio/input.ts:17–31,70–89,124–151`, `web/src/audio/features.ts:119–126`, `web/src/bind.ts:80–93,96–108`, `web/src/app.ts:595–610,630,663,712–716,758–766,788`.
- The built-in maps these six sources through attack/release smoothing into floats, with `bass` named `growl`. It passes the floats plus `dt` and `sync.bpm` to `ambush()`. Genre settings can affect drum envelopes. Current Auto-style maps leave these six IDs intact. `web/src/scenes/builtin.ts:1012–1013`, `web/src/scenes/mantis.ts:10–14,50–51`, `web/src/scenes/mantisMotion.ts:1–7`, `web/src/scenes/flight.ts:3–7`, `web/src/bind.ts:181–189`, `web/src/audio/presets.ts:45–66`.
- `8` selects Ours, `9` Donor and `0` vs3. Donor crossfades eligible `syn_*` inputs and vs3 substitutes sources for scenes containing a `native/vs3-*` node. Stock Mantis uses the same native source path in all three modes. `web/src/app.ts:375–382,722–749`, `web/src/fx/syn.ts:107–114`, `web/src/gl/engine.ts:204–212`.
- `1` toggles kick, `2` bass and `3` snare. `4` toggles lead, outside Mantis's bindings. Backquote resets reaction toggles. `A` switches analysis off/on. Off uses the stored inputs (stock values zero) and an idle sync frame. Sources-tab mutes and sensitivities also affect these bindings. `web/src/app.ts:350–382,429–434,762–766`, `web/src/reactions.ts:19–26,103–114`, `web/src/gl/post.ts:70–80`.

## §2 Visible motion
- A large stroke starts on a rising bound drop above .25, or when bass exceeds .84 while armed. `build > .025` and `bass < .32` refresh a two-second arm. A large stroke needs age >2.5 pose beats after the previous stroke. A rising snare above .34 or kick above .48 can trigger at age ≥7 when unarmed and build <.12. Patrol triggers at age ≥10 under the same free condition. `web/src/scenes/mantisMotion.ts:14–35`.
- Pose time integrates `dt` at estimated BPM clamped 100–200, with 174 when BPM is zero. App arrangement heat can speed `dt`. Camera, body sway, haze, dust and base antenna motion keep moving independently of beat phase. Bass shifts the spine, kick dips the body, snare moves claws and lengthens spark trails, hats speed antenna motion and build loads the stance. Spark emission follows stroke age, including patrols. `web/src/scenes/mantisMotion.ts:14–40`, `web/src/app.ts:750`, `web/src/scenes/mantis.ts:53–72`, `web/src/scenes/mantisRig.ts:82–94,131–162`, `web/src/scenes/mantisShaders.ts:183,228–251`.

## §3 Captured Bunker playback
- `scratchpad/mantis/take2/file.json` and `scratchpad/mantis/live/file.json` show 3,239/3,239 and 3,238/3,238 active, held and drawn frames. Each has 8 patrol, 6 snare, 1 kick, 2 bass-return and 0 drop-labeled strokes. The two bass returns occur at about 38.665 s and 44.163 s in both runs.
- The shared `drop` source crosses .5 around 22.46 s and 44.51 s in both `file-trace.json` traces. The main lunge in the shipped trace starts at 44.164354 s on bound growl .877, with bound drop approximately zero. Both bound drop edges fall within the refractory period in that trace, at pose ages 2.36 and 1.13. The harness observes frame inputs and the real file's playback time. `scratchpad/mantis/file.mjs:19–28,63–86,117–123`.
- Both traces use the same Bunker file excerpt. Other tracks, line-in and the user's current analyser and reaction settings remain unverified by these captures.
