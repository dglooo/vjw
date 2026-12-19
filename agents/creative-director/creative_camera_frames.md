## TL;DR
Keep the whole stage visible beside a narrow right inspector. Place the window, then move the performer inside it.
Give the performer room to gesture into the scene. Let hair, hands and fabric define the silhouette without a luminous rim.
Keep the five streaming looks one click away. Opening the inspector leaves the current picture untouched.

## Freshness
2026-12-20 · CF-S2-ART · 6772aee · proposed direction for S3 review.
Brief — `thoughts/spec_camera_frames.md` §§1–3, `thoughts/spec_camera.md` §§1–2, `thoughts/spec_veejay_wizard.md` TL;DR.
Process — `thoughts/_archive/creative-engineering-sdlc-v1.2.md` §§3,5.
References — `agents/research/research_camera_overlay_2026-12-16.md` §§1,4,7–8 (OBS shape and feather, Tella cut-out, TouchDesigner matte alignment).
Controls — `agents/research/_adhoc/camera_overlay_hotkey_2026-12-18.md` §§1–2 and `scratchpad/camera-hotkey-295d5dd/inspect.jpg` (1152 × 648).

## §1 Intent
The reference performer faces left. Leave open space on that side so the hands reach into moving light.
Keep the framing steady through intro, build, drop and break. Let the scene supply the movement behind the performer.

## §2 Look and controls
From the camera controls, “Edit frame…” opens “Camera frame” on the right. Keep “Hide overlay” or “Show overlay” and “Close” in reach.
Fit the complete stage in the remaining space at its output ratio. Leave the rightmost pixels visible and keep the output composition fixed.
Target 304 px wide, 12 px insets, 28–32 px rows, a fixed header and a scrollable body below the toolbar.
Match inspect.jpg with near-black #101110, muted rules #303234, off-white #F1F1ED and amber #F4BC42 for focus and selection. Reuse the toolbar type and checkmark.
Show “Look” with the selected name. Offer corner, card, window, half, cutout and Custom. Keep the first five directly accessible in the existing menu.
With a streaming look selected, offer “Use custom frame” and name its saved background before activation. Never imply the preset itself will be edited.
In Custom, use three compact groups separated by rules. Pair sliders with editable values and units. Keep labels visible while dragging.
“Frame” — Rectangle, Rounded, Circle. Show a small outline beside each name. Offer “Radius” for Rounded and “Edge softness” for the window.
“Move frame” — drag inside to place, drag a corner to scale and drag a side to change proportions. Keep circles round and hide their side handles.
Show four small amber corner marks with a dark keyline and generous hit areas. Keep the subject clear of labels, grids and permanent guides.
Use paired “X / Y” centre coordinates and “Width / Height” as stage percentages. “Center frame” changes position alone.
“Crop” — select “Move picture” to pan under the fixed window. Hide resize handles and show a move cursor. Keep the active drag mode visibly selected.
“Zoom” starts at 100% cover. Offer horizontal and vertical offsets, bounded to keep the window filled. “Reset crop” restores centred cover.
“Background” — Camera keeps the room, Scene reveals the live artwork, Color replaces the room inside the window with a chosen solid swatch.
For Scene and Color, show “Person cutout” with “Edge” from Trim to Expand and independent “Softness”. Explain that other people may appear.
For a free silhouette, use Scene with a borderless rectangle large enough for the gesture. Start Custom this way. Leave no visible box behind the person.
“Reset custom” restores this safe composition without switching the camera on. Keep the saved Custom values when selecting a streaming look.

## §3 Signal map
Frame, crop and edge edits follow the operator continuously at full strength with no easing or delayed release.
Kick, snare, hats, bass, tempo and section changes have zero influence on Custom. No new signal or flash input is needed.

## §4 Transitions
Changing the look requires an explicit selection. Close removes guides immediately. A scene change leaves the framing and crop in place.
Show “Camera off”, “Picture hidden” or “Waiting for mask” in the inspector as applicable. Leave the overlay absent until the selected view is safe.
Keep the camera switch, C, MIDI and L/G behaviour from the controls reference. The frame inspector alone permits live composition.

## §5 Randomness
Use no random placement, automatic recentring, gesture tracking or beat-driven zoom. Keep source orientation through every edit.

## §6 Must not happen
Reject stretched faces, a doubled hand, bright fringes, a hard stair-step profile, a transparent torso or a visible patch of room on mask loss.
Never hide a poor edge with glow, shadow or a wide blur. Keep the existing flash limit. Keep every control and guide out of recorded output.

## §7 Stills for S3 and S7
Use one local clip and a repeatable scene moment. Supply downscaled views and matched detail crops. Mark time and settings outside the image.
A — Full editor at 1152 × 648. Place a rounded portrait one third across the stage, with headroom and a muted petrol #12454A Color background.
B — Clean output. Stretch a sharp rectangle across the middle 80% of stage width at 22% height. Use Camera and pan the crop onto the hands.
C — Clean output. Place the free silhouette low on the right with the face looking left. Show light passing through the gap between the arms.
D — Match C at rest and during a reach. Compare the original cutout and tuned Custom at equal subject scale. Inspect hair, nose, fingers and sleeve at 1:1.

## §8 Creative acceptance
C1 (R1,R5) Opening and closing preserves the selected look and visibility. All five choices remain available and Custom recalls its last composition.
C2 (R2,R3) A drag reaches an arbitrary off-centre position. Crop edits leave all four frame edges fixed. A circle stays round on wide output.
C3 (R3,R4) A, B and C read as distinct compositions. Frame softness leaves the face sharp. Person softness leaves the window edge intact.
C4 (R4,R7) In D, compare room spill and retained finger detail at both moments. Record any remaining segmentation defects for the user to judge.
C5 (R4,R6) Missing masks reveal no room. Closing the inspector and recording preserve the same placement without guides or controls.
