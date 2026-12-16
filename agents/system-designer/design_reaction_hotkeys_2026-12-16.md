# Design — live reaction hotkeys + MIDI (Tier 3 S2)

## TL;DR
- Three variants. **A, recommended: a reaction layer beside `gain()`.** One new pure module `reactions.ts`; edits in `app.ts` and `midi.ts`. 3 product files, 1 module, effort M.
- B: the keys write `settings.mute` and `gain()` ramps (4 files, 2 modules; it breaks the spec line "the Sources tab mute stays as it is"). C: a gate per bound input in `boundStep` (6 files, 3 modules; smaller reach).
- One rule for all eight keys, **I-RK1** (part `_d` §I1): gains move in whole 0.2 s ramps; a change of direction or an analyser switch waits ≥ 0.5 s after the last start. 8 presses per 1 s on a key start ≤ 2 ramps per 1 s.
- **"lead"** = the mid and high levels plus the melody levels `tonal` and `voice` (part `_b`). `pitch` and `hats` stay out.
- **Finding F-OFF** (part `_d` §I3): the return from analyser Off is a step, and a ⚡ input can return with no counted onset. That is today's key A, already on pads.

## Freshness
2026-12-16, system-designer, source commit `24d4d4e` (dev). Inputs:
- `thoughts/spec_reaction_hotkeys.md`: Triggers, Constraints, Non-goals, Acceptance IDs R1–R7.
- `agents/research/research_reaction_hotkeys_2026-12-16.md` §1–§7.
- The brief's code ranges: `camera/overlay.ts:60-100`, `bind.ts:85-115`, `midi.ts:15-40`, `app.ts:255-360` and `660-700`, `gl/post.ts:60-90`, `audio/vs3.ts:130-160`, `fx/syn.ts:100-125`.
- Narrow reads for missing facts: `bind.ts:28-57, 62-71, 158-189`; `fx/syn.ts:44-79, 133-143`; `gl/post.ts:10-61`; `audio/vs3.ts:16`; `vs3/host.ts:46-68, 290-291`; `gl/engine.ts:204-212`; `gl/live.ts:734-738, 851-853`; `camera/points.ts:15-17, 120-143`; `audio/settings.ts:98-127`; `audio/onset.ts:4`; `audio/donor.ts:49-57, 112-113`; `ui/bar.ts:8-16`; `web/scripts/overlay-runner.mjs:33-62, 354-407`; `app.ts:384, 411, 514, 541, 649, 653`.
- No web source was needed. No donor module applies (the research is codebase only).
- ⚠️ `spec_veejay_wizard.md` §4 was not in the brief. Roadmap items come from `STATE.md` HEAD.

## Parts
| part | content |
|---|---|
| this file | TL;DR, Freshness, Constraints |
| `_b` | all variants: the reaction table, the "lead" mapping (R6), limit L1 |
| `_c` | all variants: scope in and out, keys, the two mutes |
| `_d` | all variants: rule I-RK1, the flash argument, finding F-OFF |
| `_e` | Variant A: summary, component diagram, files, reuse, frame order |
| `_f` | Variant A: contracts, sequence and state diagrams |
| `_g` | Variant A: R1–R7 → contract → tests |
| `_h` | Variant A: roadmap, risks, effort |
| `_i` | Variant B |
| `_j` | Variant C |
| `_k` | Comparison, Recommendation, Decision needed, Research gaps |

## Constraints (what the spec fixes)
- **Scope** (Triggers): four reaction toggles (kick, bass, snare, lead), one default key, three analyser keys (ours, vs2, vs3). Every key is learnable on a pad.
- **Flash:** a returning reaction ramps in. The app-wide flash gate stays the last word. The press rate never sets the light rate.
- **Reach:** ours, the vs2 donor chains, vs3 `hear()`. The design states the scope of the raw-audio natives and of Butterchurn.
- **Keys:** free keys only (research §3). On the editor screens only L, G and Esc pass (`app.ts:263`).
- **Analyser keys** use `settings.patch({ analyser })`. vs2 keeps its 2 s crossfade.
- **Existing mute:** the Sources tab mute and gain stay as they are.
- **Non-goals:** no keyboard remap UI, no new analyser, no per-scene reaction presets, no change to the bindings' attack and release.
- **Acceptance:** R1–R7. R7 = the PIN hashes stay equal with no key pressed.
- **Licensing:** no new dependency and no donor code, so nothing to record.
- **Tier 3, non-visual:** no stills, no creative spec.
