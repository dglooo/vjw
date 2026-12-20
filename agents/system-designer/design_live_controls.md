## TL;DR
A adds live overrides to existing clocks, masks, Set transport and Russian overlay. B isolates the same controls in a second performance coordinator.
Pin the shape on screen while its scene plays. Make the next change, its timing source and any block visible.
Keep native drop detection by default. Trial a bounded optional second source for the same live visual and Set event.

## Freshness
LC-SD · 2026-12-20 · af8272a. Scope from thoughts/spec_live_controls.md §§1–4 and thoughts/spec_veejay_wizard.md §§2,5–7.
Evidence from agents/audio-dsp/audio_mixes_native.md §§1–3, audio_mixes_music.md §§1–4, agents/research/research_set_automation.md §§1–4 (historical) and research_live_controls.md §§1–5 (current).

## §1 Constraints
Both variants use existing TS, React, Web Audio, WebGL2 and MediaRecorder. Local dev only, no dependency, donor copy, audio upload, model, new page, Studio, new controller bindings or Set schema. Preserve default rendering, playlist, keyboard/MIDI, existing file/device routes, separate camera crop, final canvas REC and shared light gate. Mask, CUE and detector overrides are session state. Preserve autopilot persistence. Explicit Set duration edits still save.

Shared TS boundaries under web/src/ are `LiveEvent = 'native' | 'return' | null` per frame, `MaskFrame = {scope: 'scene' | 'stage', pattern: string, strength: number, aperture: number}` using existing pattern IDs, and `CuePoint = {generation: number, heard: number, position: number}` in seconds.

## §2 Live event contract for both variants (R4–5) · rev 2
- The lead's baseline in scratchpad/liveframes/mix-base-compare/scores.json matched 8/20 structural proxies within ±350 ms, 0/3 first, 5 unmatched and 0/17 marked negatives. Both extra visual-only accents miss these returns. Keep native Auto/Mid, thresholds, confirmation, confidence, post, beat inference and playlist cuts intact.
- Offer «Дроп · Обычный / Возврат (тест)» in existing audio controls only after trial. Ordinary is default and immediate rollback. Disabled adds no analysis work. Trial a sidecar in web/src/audio/ next to arrange.ts, after raw features and before bindings. No extra FFT, worklet or per-frame allocations.
- DSP trial budget: fixed ring of ≤80 trailing 100 ms bins or equivalent bounded state for fftLow (0+5), RMS, high, kick and otherHit (hat or snare). Require a musical reference, then a depleted low or rhythm over the last ~1–2 bars against earlier activity. On a fresh kick test recovery of the depleted cue plus independent body or rhythmic support. Reject broadband gain alone and sustained grooves. Freeze reference at attack. Confirm on trailing evidence in <250 ms or expire. Permit one candidate per depletion. DSP specialist owns numeric calibration and documents changes against frozen labels.
- With trial on, take one frame-local event (native wins a tie). Coalesce rises within 2 s of the accepted event, including a later native fire for the same attack. Never replay a confirmation, held level or vetoed event. Discard pending evidence on source switch, seek, analysis disable or mode change. Never synthesize a fire at enable.
- Pass the accepted edge once to the existing Director with its usual eligibility and priority. Apply the entering cue before rendering. Feed eligible reactive scene drop bindings a shared live accent on that frame, combining by maximum with existing decay. Respect gain, mute, analysis and scene busy rules. In trial mode app.ts owns consumption per input generation across all scene and preset changes. Only the incoming active scene can start, on the accepted frame, via one permit shared by raw and bound paths. Consume even if busy, muted, absent or vetoed. Preserve continuous decay but forbid new starts from its tail or a coalesced follow-up. A fresh independent visual-only edge gets the same one-shot protection without Set navigation. Ordinary mode is unchanged. Count raw fire, live event, bound edge, score start, cue entry and admitted pixels separately. Never write the accent into global sync, confirmation or unrelated post effects.
- Adoption requires the frozen §4 comparison at 60 and 30 Hz, repeats, level changes, silent/steady input, archive 19+5 separately and local real-time replay. Require additional matches, no original matches lost, no new marked negatives or hard-negative advances. Expose all extra advances and delay shifts. Report CPU per block and frame, billed p95 A/B, frame gaps and monitor audio continuity. If unsafe or inconclusive, keep the trial out of normal use. Desk timing and musical labels still need human validation.

## §3 Stage and scene controls (R1) · rev 2
- Put «Закрепить сетку» and «Открыть» directly beside «Маска сцены». Pin captures the last actually displayed shape, including current aperture and opacity, immediately. Freeze only mask geometry. Show «Закреплено · …» with one persistent «Вернуть авто» action. If the frame is fully open, show «Сейчас открыто» and offer shapes explicitly. Never inject a mask into the clean introduction automatically.
- One session override wins across preset, cue, Set stop and scene changes until released. Explicit manual choice replaces the latch. Otherwise resolve current cue override, existing stage choice, then native mode. Show the owner and pending target. Continue underlying clocks. On release resolve the current active state, dropping all stale requests. Preserve authored values. Camera frame controls remain separate.
- Capture admitted descriptors per presented shot only. Ignore skipped draws and tiles. Visible stage wins, else choose outgoing below 50% fade progress and incoming from 50%, falling back to the only presented branch. Freeze its pattern, aperture and opacity. On each branch enforce that native pin exactly once before mixing and camera, using native output where compatible and one replacement pass with native shutters disabled otherwise, including Clean bypass and fallback. Stage pins stay after post and cover camera and REC.
- «Длительность фигуры» scales native mask intervals and gap frequency (½, 1, 2, 4, 8× duration). «Плавность» adjusts opening and closing ramps. «Темп эффектов» separately scales motion (¼, ½, 1, 2×). Keep 1× and authored ramps exact until changed. Integrate elapsed deltas from the last phase, never multiply the absolute clock. Show when a pinned or static shape suspends timing. Reset restores authored timing without saving a preset.
- Separate slitGazeMotion.ts mask windows (fine slits, bars, chevrons and gaps) from Duo face, macro and print. Preserve the original 32-beat default. Phaser retains its authored 16-beat wave and Clean Drop retains its clean entry. Decouple the geometry of Stage Auto, Vector, Acid, Eyes and Journey from effect motion. Never retime input, scene entry, presets, beat grid, event refractory period or Set length.
- New changes use reversible smoothstep ramps from the last rendered strength. Cross through open for a shape swap. Keep only the latest target. Charge every new light-revealing segment to the existing shared ≤3/s gate before it begins, including release, replacements, native and stage changes. Denied means hold the current mask and retry while still desired. Pinning the current state needs no new light. A resumed or interrupted transition gets no free credit.
- App supplies one unscaled wall timestamp for all gate reads and charges, independent of heat, layer speed, audio or FX clocks. A gated binding pays once for its own same-frame visible opening only. Other branches, retries and later segments need separate credit. Keep onsets aged exactly 1 s. At saturation at 10.0, hold even at 11.0 and retry the latest request strictly after 11.0.

- For intrinsic geometry, pin only the discrete selector or aperture phase of CHROMA objects, TYPE pages, Ghost grille/banks and Split Voltage cutout. Continue jitter, text treatment, traces and corona. Keep a per-look selector separate from the stage mask and report scope explicitly. A content pin expires on leaving its look. A stage latch stays. Leave tiles alone.
- Route the FX multiplier to local accumulated generator/effect motion in gl/live.ts, including shader beat-time motion, Ghost, Split, TYPE/CHROMA, Echo Skin exchange, Dead Signal, Infernal Echo and Galaxy Trip V3. Split shared mask clocks first. Scale Phaser darts from heard deltas separately. Preserve real pose sample times, event admission, busy windows, face selection and safety envelopes. Clamp altered motion to the existing entry/exit windows. Stage Scanlines and Vignette stay static.

## §4 Set and operator guidance (R2–3) · rev 2
- Use «Сет» in the overlay and «Запустить сет» for the selected valid list. Keep «Остановить сет» next to the actual running name. Distinguish selection from playback. Keep the nonblocking Set popover usable. Safe Start keeps its restriction with an explanation. Explain other blockers with direct recovery actions, never silently clear a user lock. Stop restores ordinary playlist behavior. Offer existing starter and new list. Warn on missing content, skipped entries or absent preset and disable empty starts.
- One Director-derived status in the badge and panel includes running name, actual row/total, scene, preset, override, timing source, elapsed/total bars and next cause. Distinguish repeated scene rows, manual stand-in, lock/panel/editor, transition, hold, next file marker, waiting for beat, disabled analysis, explicit drop target and no drop route. Preserve timecode crossings, manual jumps and MIDI. Do not infer playback from selection or a decaying drop.
- Director reports the resolved playable destination with its authored row and skipped entries to badge and panel. Next wraps through playable rows, identifying a sole survivor as a restart. Missing explicit targets remain unavailable, never fall through to Next. Show a blocking timecode even when a drop target resolves.
- Show why a 64-bar row takes ~88 s at 174 BPM. Reproduce with the operator's Set read-only. Exercise short rows and two real drops. Use the same Russian control names in the illustrated PDF, including «Кадр камеры», «Маска сцены» and «Сет». Include the runnable Start-4.json, steps to launch, pin, release, seek, align, recover and verify a second drop. Preserve proper names, stored keys, shortcuts and binding identifiers.

- Preserve existing priority of manual step/arm, then queue or latest crossed timecode, then unlocked settled drop, then timer. A queued jump or next timed row can block progression. Report fallback at 174 BPM and continued elapsed time under lock. Explain that Drop mute affects visuals while Analysis Off suppresses Set drops. Translate visible warnings, titles, accessible names, status and document language as well as controls.

## §5 Exact bars and CUE (R6) · rev 2
- Pair quick lengths with «Свои такты» and keep Hold distinct. Require a positive decimal safe integer with safe beat arithmetic. Reject zero, fractions, overflow, exponent and incomplete strings visibly before commit. Preserve the last valid value. Round-trip 128, 186 and 256 across editor, import, duplicate, reload, runtime and status. Apply to Set and exposed autopilot length. No silent clamping or conversion of Hold.
- «CUE · первая доля» in ui/Bpm.tsx and the live transport is a keyboard-accessible button. At activation sample heard() once, capture the corresponding audible file position or live elapsed point and active input generation. Display this point, bar 1 beat 1 and advancing count separately from current cue duration. No audio seek, track restart or fabricated kick. Preserve B as nearest downbeat outside explicit CUE.
- In audio/sync.ts set exact beat phase and bar origin at that instant, retaining the current trusted or manually locked period. While anchored, accept tempo corrections continuously from current phase. Ignore automatic phase snaps, kick downbeat rewrites and stale post-seek relocks. Keep confidence honest. Without a usable period show «Метка · задайте BPM» and retain the point, using existing fallback until tempo is available. Derive elapsed beats from the point when the period first arrives, never replay elapsed crossings.
- Explicit BPM and ×2/÷2 keep current progress and change slope, nudge stays effective. B/Tap, «Сбросить CUE», seek, new track, input replacement or stop release the override and any unresolved point. A later CUE supersedes the earlier one. Do not clear an anchor on a delayed callback belonging to a prior seek. Reject CUE during an unsettled seek or missing source with a visible reason. Never persist its timestamp or modify tempo lock.
- In director.ts rebase on CUE and clock changes, preserving completed cue bars and resetting fractional progress at CUE. Retain seconds fallback progress across acquisition, with no free elapsed bars or re-entry. A reset alone never steps or cuts. Pending quantized jumps wait for the first future line. Preserve manual step/arm, actual file crossings and already-due immediate jumps. Leave trackAt, Hold, lock and fade progress intact. No catch-up burst. Validate near end of 186 bars, on a held row and across forward and backward seeks.
- Atomically snapshot progress from the active timing domain. Floor only on CUE. Reconstruct both grid and 174 BPM fallback origins from that progress, carry trusted confidence age (sureSince), reset previous line and fade delta baseline, and translate the preset cursor preserving its remaining bars. Preserve independent seconds timers. At 120 BPM, CUE at 185.75 of 186 leaves exactly four beats. Reacquisition translates fractional progress without replay.
- File pause clears even an unresolved anchor. While paused disable CUE with «Возобновите воспроизведение». Resume normally without changing manual BPM. Ignore obsolete callbacks by generation and transport revision.

## §6 Variant A · extend owners (M)
```mermaid
flowchart LR
  Input --> Analysis --> App
  Overlay --> App --> Sync --> Director --> Scene
  App --> Scene --> Composite --> Canvas --> REC
```
Under web/src/ let app.ts sample inputs once. Keep the anchor in audio/sync.ts, duration ownership in director.ts and mask arbitration in scenes/stageMask.ts. Pass read-only live values through gl/live.ts to the §3 motion owners and gl/engine.ts. Use existing UI and status seams. Risk is missing one clock or rendering path. Compare actual frames per look, including a fade, camera and REC.

## §7 Variant B · separate coordinator (L)
```mermaid
flowchart LR
  Overlay --> Performance
  Analysis --> Performance --> Director --> Scene
  Performance --> Scene --> Composite --> Canvas --> REC
```
Move transient ownership and routing to web/src/performance.ts. Given heard time, input generation, analysis and commands, emit one immutable frame of clock overrides, mask and event requests. Keep the same §2–5 consumers and existing owners of gate, rendered state and cue progression. Easier isolated replay, greater risk of duplicate state during manual changes and stale feedback.

## §8 Comparison and decision needed
| Variant | R1–6 behavior | Primary risk | Effort |
|---|---|---|---|
| A | §§2–5 in existing owners | clocks diverge | M |
| B | §§2–5 via one coordinator | duplicate state | L |

Recommend the lead pick A. Keep the runtime independent of future Studio. Both preserve the browser pilot gates and require actual dev replay plus lint, typecheck and Vitest. Hardware lag and sustained target-machine performance remain unverified.

## Skeptic response
Accepted C1–C6 from agents/architecture-skeptic/challenge_live_controls.md §1 at 5ad87f9.
- C1/C2 · §3 rev 2 defines branch selection, exactly one shutter per shot, wall time and charge ownership.
- C3/C5 · §5 rev 2 rebases all bar consumers together and clears CUE on pause.
- C4 · §2 rev 2 consumes raw and bound starts together across scene replacement.
- C6 · §4 rev 2 resolves authored and playable destinations in Director.
