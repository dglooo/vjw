# Spec — Camera Mixer (several live angles)

## TL;DR
- The operator connects several camera angles, picks a main one, and cuts between them from the keyboard or a MIDI pad. Every existing camera effect, mask and scene follows the angle on air.
- An angle is a device OR a crop of a device already open. One wide camera can therefore give "face" and "hands" angles without a second cable.
- Release 1 = mixer, cuts, per-angle framing, safe fallback. Release 2 = automatic direction. Release 3 = two angles at once and replay.

## Freshness
2026-12-23, lead, at 41ea6ccb. The user approved the build on 2026-12-23 after seeing the three-release list. Inputs: `agents/research/_adhoc/multicam_inputs_2026-12-23.md` §§1–4, `thoughts/spec_camera.md` §§1–4, `thoughts/spec_camera_frames.md` §§1–3, `thoughts/spec_live_controls.md`. This spec lifts the one-input limit in the two camera specs. The requirement details below are the lead's; the user saw them in summary form.

## §1 Intent
Suggested roles: DJ face, top view of hands and decks, dancefloor, cinematic side view. Roles are free-text names, never hard-wired behaviour. Cuts must feel like part of the music.

## §2 Release 1 requirements
- **R1 Angles.** A list of up to 4 named angles. Each has a source (video device or the existing local video file) and its own crop, mirror and person-mask settings. Two angles may share one open device. The list survives a reload; device IDs that are gone show as missing.
- **R2 Main.** One angle is marked main. One action returns to it.
- **R3 Warm standby.** The operator enables each device explicitly. A cut to a warm angle never shows black, the previous angle's cutout, or a stale face / hand pose.
- **R4 Take.** Take angle 1–4 and Return to main are actions in the existing keyboard + MIDI Learn system, once per press. Optional timing: now (default), next beat, next bar.
- **R5 One tracking workload.** Person mask and face / hand points run for the angle on air only. Dependent layers hold or hide safely until a matching mask exists for the new angle.
- **R6 Preview.** The camera panel shows small live previews of enabled angles and marks the one on air. Previews never reach the stage or the recording.
- **R7 Failure.** If the angle on air is unplugged or stalls, go to main when main is live, otherwise use today's no-camera fallback. Never open a device the operator did not enable. A failed take keeps the current shot.
- **R8 No regression.** A user with one camera sees the same behaviour, settings and hotkeys as today. Saved scenes and sets load unchanged. The flash gate also covers luminance jumps caused by a cut. REC continues through a cut.

## §3 Later releases (the design must not block them; do not build them now)
- **Release 2, direction.** Angle as a cue field in Sets and the scene builder; automatic rules such as build → hands, drop → face, eight bars later → dancefloor, with a minimum shot length and operator override.
- **Release 3, two angles at once.** Tracking stays on main while another angle is shown (The Choir); different angles on the faces of Black Box; a short slow-motion replay of the last seconds in a breakdown.

## §4 Non-goals
Network video (NDI, WebRTC), recording each camera separately, identity recognition, audio from cameras, native helpers.

## §5 Measurement
Two 720p30 inputs against one, on the target machine. Report switch-to-frame, switch-to-valid-mask, late frames, unplug and REC during cuts. Frame time is reported, not a gate. Automated runs use fake devices or local clips; agents never open a physical camera. The real two-camera check belongs to the user.
