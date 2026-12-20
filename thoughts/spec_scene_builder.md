## TL;DR
Keep Studio Set assembly. Add a distinct workflow for authoring a named sequence of timed treatments on one source scene and reusing it as a unit.
The artist wants to arrange what the audience sees within one visual before assembling the show.
Prefer the current cue model, renderer, automation and persistence. No second display, new art or new DSP.

## Freshness
2026-12-20 user clarification during Studio S2.3. See thoughts/spec_studio.md §§1–4, thoughts/spec_set_automation.md §§1–2 and thoughts/spec_veejay_wizard.md §§1–2,5–7. This supersedes the deferral in Studio §4.

## §1 Operator contract
B1. Keep Studio and its Set actions. Provide a distinct named Scene Builder, preferably as a separate Studio view. Let the artist choose one existing source and compose an ordered timeline of short fragments. Show bar spans, total bars and active fragment. Add, repeat, move, delete, select and edit clips. Keep a safe draft and save, reopen, rename or copy the result. A test case should keep SLIT VISION II on the clean photo for 16 bars, then use Phaser with a geometry mask for 8 bars, then return to the photo. Use the actual best available clean preset and existing geometry, checking the visible result.

B2. Let the artist choose duration, a real scene preset if available, mask and effect per fragment. Enumerate what actually applies on built-ins including VS2, VS3 and MilkDrop and show only useful controls. Include per-fragment visibility of an already connected camera if feasible, preserving operator framing and global device ownership. Never request a camera, microphone or MIDI device automatically. A missing camera cannot block a timeline. No fictitious access to MilkDrop internals. Do not imply arbitrary video-frame editing.

B3. Audition one or all fragments with honest output labelling, clear play and stop, no implicit cuts during browsing. Replay in order, propagate timing and changes on repeated source with no unintended transition or automatic preset churn. Preserve the regular playlist, old sets and active show. Include an explicit insert into a Studio Set as a complete sequence with a clear copy or reference policy. Switching the operator's selected Set must not corrupt the composition. One visual step can be used more than once.

## §2 Verification
Use isolated web tests with existing originals, a saved custom sequence, a clean eyes→Phaser+grid transition, VS2/VS3/MilkDrop source coverage, short real timed playback, scoped camera override with fake input, save/reopen and insertion into an independently edited Set. Verify old Set/MIDI playback, no change to real user data. Include screenshots and concise Russian instructions for the distinction between a scene, a fragment and a Set. Lead runs gates, no production or push.

## §3 Precision requirement
SB-R establishes that Clean Drop reacts to an incoming drop during a supposedly still fragment, and that the existing Phaser can wait for audio. Preserve both legacy modes. Provide reliable photo-only eyes and a Phaser treatment that starts on its authored fragment without waiting for a fresh drop, using the existing imagery and movement with the same flash gate. Provide a selectable two-axis grid as well as previous geometric masks. Verify visible timing on an actual repeat of SLIT VISION II. Keep the camera control a transient visibility choice over an already enabled device. Never start, stop or reconfigure capture as a side effect of a fragment.
