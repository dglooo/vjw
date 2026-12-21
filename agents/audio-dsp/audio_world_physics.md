## TL;DR
World can observe a visual attack. It cannot identify a confirmed musical event from that input alone.
Ordinary mode supplies a decaying level. Return mode admits one draw frame for a targeted scene, including some visual-only accents.
For R3 distinguish a visual launch from detector confirmation. Rehearse with explicit events independent of audio.

## Freshness
2026-12-21 · 20b5a4d · Static review for thoughts/spec_world_physics.md §1 R3–R4 and thoughts/spec_veejay_wizard.md §§1,5. Paths below start at web/src/ unless stated. No new runs.

## §1 Signals and delivery
- Native `audio/arrange.ts:23–28,57–70,254–292` emits `fired` on one update (minimum confidence 0.56, 20 s refractory). `confirmed` can follow after a 0.5 s sustain check or retry. The director uses it for cuts (`app.ts:908`).
- `drop` rises immediately and decays exponentially with a 1 s time constant. A separate mix cue can raise it to 0.56 without firing and slow the decay for up to 2 s (`audio/arrange.ts:78,106–110,179–183,287–292`).
- Optional Return accepts native fires ≥2 s after its last accepted event. Its own return needs ≥12 s since acceptance, ≥20 s of music and about 200 ms of contrast. It adds a 0.56 accent with the same 1 s decay (`audio/liveReturn.ts:16–75,94–99`).
- Return's `event` is native, return or null. `permit` lasts one update, ≥2 s apart, on acceptance or a non-native-fire crossing above 0.25. A visual cue can spend that permit before a real event. A missed draw loses it (`audio/liveReturn.ts:81–105`).
- `app.ts:769–771,867,915–919,948–951` applies gain, mute and reactions. Ordinary `dropTarget` is undefined. In Return mode only a permit with positive output gets the current scene ID. Other frames get null.
- `gl/live.ts:768–786` masks Return for tiles and non-target scenes. Each eligible World reads the same `sources.drop`, or zero for null (`scenes/world.ts:188–205,262–266`). No event ID, origin or confirmation reaches it. Night Shift separately latches a rise during travel (`world/night.ts:79–88`).

## §2 Limits and test events
- A positive-level check repeats throughout decay. A strict rise can also follow unmute, a gain change or entry mid-tail. No amplitude threshold distinguishes all visual cues from fires. A scene permit does not select one layer.
- Detector time uses animation-frame seconds. World receives layer seconds scaled by heat, speed and live rate. Neither time nor delta identifies file position, pause or seek (`app.ts:714–716,901–902`, `gl/live.ts:768–773,937,972–975`, `frame.ts:7–30`).
- Pause and seeking reset and suppress the file Return route. Seek completion restarts native section detection for 1 s while the prior native tail can remain. Silence for 1 s flags analysis pause. A gap >110 ms resets Return detector history (`app.ts:61,640–668,730–736`, `audio/arrange.ts:95,210–218,250–254,287–292`, `audio/liveReturn.ts:18`).
- Existing captures with Return enabled, outside World, recorded one permit each. Native reached 0.616 at +321 ms and Return reached 0.56 at +280 ms. Both stayed above 0.01 for about 4 s (`scratchpad/six/show-redline/summary.json:126–149`, `scratchpad/six/show-tesla-cam3/summary.json:122–145`). Kicks alone missed four markers (`agents/audio-dsp/audio_return_misses.md` §1).
- Safe synthetic cases at 30 and 60 Hz include zero throughout, one manual press, one 0.56 permitted frame then null, a sustained 0.56 then decay, and a second attack after reset. Count launches per instance. Include pause, seek, stall and re-entry during the tail. These cases test consumption only.
