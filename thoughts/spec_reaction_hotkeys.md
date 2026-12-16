# Epic spec: live reaction hotkeys + MIDI

## TL;DR
- The user wants to switch a scene's reaction to kick, bass, snare and lead off and on live, one key each.
- One key brings every reaction back. Keys pick the analyser: ours, vs2 or vs3.
- Every one of these keys can also be learned onto a MIDI pad.
- Tier 3, non-visual: no creative director, no S3 spike, no S7 stills, unless the skeptic flags a feasibility risk.
- Facts: `agents/research/research_reaction_hotkeys_2026-12-16.md`.

## Freshness
2026-12-16, lead (S0 intake). Source: the user's words of 2026-12-16 and `agents/backlog.md:27`.

## The user's words
«Хоткеи на отключения на сценах реакция на Кик, бейс, снейр, лид + вернуть дефолт + переключать наш, в2, в3 — было бы прикольно уметь этим управлять + уметь это мапить в миди»

## Mood
- This is a performance tool for a live set. A DJ mutes the kick reaction during a breakdown and brings it back on the drop.
- A press must feel immediate. The return must never flash.

## Triggers (what the user does)
1. **Reaction keys.** One key each for kick, bass, snare and lead. A press toggles that reaction off and on, on every scene and with every analyser.
2. **Default key.** One key turns every reaction back on.
3. **Analyser keys.** One key each for ours, vs2 and vs3.
4. **MIDI.** Every key above appears in the MIDI learn list (`midi.ts` KEYS). A learned pad does the same as the key.

## Constraints
- **Flash.** A returning reaction ramps in, never steps (I-FL1; the I-OV1 pattern `camera/overlay.ts` stepSwitch). The app-wide flash gate stays the last word. The press rate never sets the light rate.
- **Reach.** A muted reaction is muted on every analyser path:
  - ours;
  - the vs2 donor chains;
  - vs3 `hear()`.
  
  Research §2 lists today's gaps. The design states which raw-audio natives are in scope.
- **"lead".** There is no `lead` source today. The design maps "lead" to existing ids and says why. The research names the candidates: the melody group `tonal` / `pitch` / `voice`, `mid`, `treb`.
- **Keys.** Use free keys only (research §3). On the editor screens the keys follow today's rule: only L, G and Esc pass.
- **Analyser keys.** These keys use today's switch path, `settings.patch({ analyser })`. vs2 keeps its 2 s crossfade.
- **Existing mute.** The Sources tab mute and gain stay as they are. The design says how a reaction mute and a source mute combine.

## Non-goals
- No remap UI for keyboard keys.
- No new analyser.
- No per-scene reaction presets.
- No change to the bindings' own attack and release.

## Acceptance IDs
- **R1.** A kick-reaction press mutes kick-driven motion on ours, vs2 and vs3 scenes alike.
- **R2.** A second press brings it back as a ramp. The stage's luma steps stay ≤ 3 per 1 s under a press rate of 8 per 1 s.
- **R3.** The default key turns all four reactions back on, each as a ramp.
- **R4.** Each analyser key selects its analyser. vs2 still crossfades.
- **R5.** Every new key appears in the MIDI learn list, and a learned pad acts like the key.
- **R6.** The design states the "lead" mapping, and a test pins it.
- **R7.** Today's behaviour does not change with no key pressed: the PIN hashes stay equal.
