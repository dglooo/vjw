## TL;DR
Give the operator one safe pool for ordinary scene changes, with an ordered or shuffled advance.
Play all eligible scenes, favourites or a named selection. A per-scene control keeps private material out of every general pool.
An operator can still explicitly program that material in a personal Studio Set.

## Freshness
2026-12-28. Request on 7faecfd3. See thoughts/spec_veejay_wizard.md §§2.5–2.7,5,7, thoughts/spec_studio.md §§1,2,4 and thoughts/spec_set_automation.md §§1–2. Local software controls. No new stage art, audio, device permission, dependencies, services or deployment.

## §1 Acceptance
R1. A reversible per-scene «Только для сетов» action excludes that ID from every public list and all automatic, manual, random and fallback scene changes. Keep it discoverable in a clearly labelled private management view. No destruction of favourites, marks, playlist membership, assets, authored cues or IDs. Apply to built-ins and saved user scenes.
R2. Let operators choose all, favourites or their own named list, see the contents and manage it. Make an independent custom selection easy to create, edit and reuse. Distinguish browsing from launching a Set. Keep the existing group, search and star concepts understandable.
R3. Offer a clearly visible Russian order control. Shuffled next should use the eligible pool without premature repeats or an immediate repeat at the cycle boundary. Previous should make musical sense. Use the same decision for manual arrows, live controls, MIDI and automatic changes. Repeated preview or prewarm must not consume choices.
R4. Hidden material is available by explicit choice in personal Sets, including Studio authoring, saved order, pad slots and playback. Default browsing must not leak it. Armed Sets keep their own cue order, timing and triggers. Returning to normal navigation restores the selected public pool.
R5. Empty and one-item states, app start, scene replacement, removal, camera and tracking availability, quarantine, last resorts and changes while playing must be safe. Empty explicitly chosen lists must not fall through to unrelated material. No surprise cuts while editing. A scene already on stage may finish. Provide an honest empty indication and an easy recovery. No hidden scene at cold start.
R6. Persist preferences, membership and exclusion across reload. Handle legacy or invalid saved data without losing existing sets, MIDI or marks. Preserve live rendering, focus and usability at laptop size. Lead checks lint, types, tests, build, browser interaction and real screenshots using isolated data only. No writing to the artist's mirror or browser for tests.

## §2 Decisions
The distinction is playback intent on this Mac. A deliberately launched Set may include private scenes. This control does not implement access control or encrypted storage. The user requests a UI and playback feature. Keep the Russian vocabulary and visible affordances. Default to ordered playback. Explain any other assumptions to the operator.
