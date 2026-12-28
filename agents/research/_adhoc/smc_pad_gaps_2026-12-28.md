## TL;DR
The local map uses all 53 measured USB addresses and reaches all 64 Set positions. Shift remains deferred.
Thirteen Learn actions remain unused. The current Stage can use them. Studio Pads cannot trigger them.
For a DJ input, the leading candidates are BPM ×2 when the display reads halftime, and a direct CUE action when rebasing is needed.

## Freshness
2026-12-28. Reviewed `b6534945` and the untracked local MIDI mirror against `thoughts/spec_veejay_wizard.md` §§2.2, 2.5–2.6 and `thoughts/spec_studio.md` §1 R4. The lead ran `npm test -- src/midi.test.ts` in web/ with exit 0, 42/42 passed. Coverage counts are from the assignments and scene definitions.

## §1 Profile and scope
- `web/scene-marks.json:1` uses 17 key mappings (13 unique actions), 16 position mappings, four bank mappings and 16 knob mappings. They occupy all 53 addresses in `docs/SMC-PAD-Hardware.json` and `agents/research/smc_pad_hardware.md` §§1–3.
- Both Pad Banks use 1/4/7/8 for D/C/N/H. On the upper layer 9–12 recover displaced positions, 13–16 select A–D, and 2/3/5/6 send tap, mask pin, kick and bass. The five top buttons send previous, next, file Play, file Stop/rewind and REC (`web/scene-marks.json:1`).
- Stage and guarded Studio Pads share `← → D C H N File Play File Stop R`, position and bank actions. Play/Stop require a local file. Learn, editing, rehearsal and text entry block the guarded path. `T M 1 2` and all thirteen spare actions have Stage execution only. The Stage MIDI menu teaches key actions. The Studio Pads menu teaches positions and banks. (`web/src/midi.ts:27–47,119–121,146–184`, `web/src/ui/Midi.tsx:23–48,159–166,200–233`, `web/src/app.ts:336–356`.)

## §2 Unused MIDI Learn actions
- `ArrowUp` / `ArrowDown` (previous/next preset in the current scene), `BracketLeft` / `BracketRight` (BPM ½/×2), `KeyB` (downbeat), `KeyX` (text), `KeyA` (analysis off/resume), `Digit3` (snare), `Digit4` (mids/highs), `Backquote` (reset reactions), `Digit8` / `Digit9` / `Digit0` (ours/vs2/vs3 analyser). (`web/src/midi.ts:27–37`, `web/src/app.ts:379–470`.)
- B clears CUE and marks the nearest beat of an existing grid as beat 1. It needs a grid and preserves BPM. CUE marks the exact audio position on file or line-in, starts a fresh beat count and rebases the Set clock. Neither is a Set position take. (`web/src/app.ts:397–419,635–660`, `web/src/audio/sync.ts:135–149,217–233`, `web/src/program.ts:96–114`.)

## §3 Existing controls outside MIDI Learn
- CUE/set count, BPM lock/unlock, keyboard `,`/`.` (grid ±10 ms), Space (pause automatic scene/preset changes), Set start/stop and F (presentation) have no Learn target. Manual steps and scheduled timecode can still change the scene during Space hold. (`web/src/app.ts:65,379–419,489–503`, `web/src/director.ts:325–355,387–398`, `web/src/ui/Bpm.tsx:54–83`, `web/src/ui/Studio.tsx:138–143`.)
- Camera source, picture-only visibility, look, tracking, camera angle take/timing and frame crop/edge settings have no Learn target. The C key switches the camera overlay. (`web/src/ui/Overlay.tsx:303–342`, `web/src/ui/Angles.tsx:44–89`, `web/src/ui/CameraFrame.tsx:135–150,217–247`.)
- Global mask mode and direct shape choice, duration, fade, effect speed and pattern pin have no Learn target. The M/H/N actions cover pin, visibility and cycling. CC Learn handles tagged editor layer sliders and the first VS3 native's supported Look inputs. The current eight scene-specific knobs act only on their assigned scenes. (`web/src/ui/Overlay.tsx:507–569`, `web/src/ui/Midi.tsx:37–43,53–68`, `web/src/midi.ts:180–195`, `web/scene-marks.json:1`.)
- In `SMC-PAD · 64`, slots 1–4 have scene-specific CC38–45, 5–48 have no mapped knob response, and 49–64 share VS3 Look CC30–37. The Limitless scene qualifies via its VS3 effect. (`web/scene-marks.json:1`, `web/src/midi.ts:183–195`, `web/src/scenes/builtin.ts:2586–2789`.)

## §4 Live DnB priorities
- The lead recommends a shared knob layer for effect speed, mask duration, fade time and camera zoom. Reuse the other four knobs for the active scene. Retain VS3 Look on the other bank. This would require new MIDI targets and scene-specific routing.
- For a dedicated line-in profile, CC27/28 can host BPM ×2 and downbeat without taking any Set positions or knobs. Use ×2 only on a half-rate reading, for example 87 → 174. The trade-off is file transport, and both mapped corrections would require Stage today. Keep the current profile for mixed file and DJ use. (`web/src/midi.ts:37–47,70–74,153–182`.)
- For Studio performance, prioritize guarded CUE and BPM ×2 first. Use Space from the Stage keyboard when running timed Sets. The current `SMC-PAD · 64` already has 64 Hold rows with no drop links, so a dedicated Hold binding has little value for that Set. (`web/scene-marks.json:1`, `web/src/director.ts:235–240,355–379`.)
