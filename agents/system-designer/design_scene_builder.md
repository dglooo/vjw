## TL;DR
Keep Studio's Set editor and add «Конструктор сцен» beside it. Save a named composition separately. Insert a copy as one timed row, addressable by one pad.
Use one Director clock. Derive the active fragment inside that row and apply its treatment only to program rendering. Leave the editor document alone.
Offer a 32-bar eyes example with a fixed photo, a phrase starting on the first Phaser frame under a real grid, and a return to the same photo.
Decision pending independent review. These are design contracts, with no runtime results claimed.

## Freshness
2026-12-20 · SB-D at 55b8cab. Inputs are thoughts/spec_scene_builder.md §§1–3 (including working §3), thoughts/spec_set_automation.md §§1–2, thoughts/spec_veejay_wizard.md TL;DR, agents/research/research_donor_scene_builder.md §§1–6 (SB-R on 94026f3), agents/system-designer/design_studio.md §§3–6 rev 2 and agents/planner/plan_studio.md §§4–6. S2.3 and S3.1 are interface dependencies in flight. Workspace reference from SB-R §6 is scratchpad/studio/workspace-ui-2/studio-1280.png.

## §1 Constraints
B1 covers authoring, B2 source-aware treatments and B3 deliberate playback and reuse. Preserve saved documents, legacy Set controls, manual settings and the final flash gate. No capture changes, cross-source nesting, additional output, DSP, scheduler or new dependency. Both designs reuse Studio, Live, the current stage passes, camera overlay, Director and library. SB-R §6 identifies the VS3 v0.4.3 vendor early-access timeline as interaction reference only. Reuse existing VS3 ports and licensed MilkDrop recipes in place. Copy no donor code. Future clip mixing or a second display remains separate.

## §2 Variant A · One compound row (M–L)
One source, one row entry, multiple treatments. Save an independent library composition and embed its contents by value on insert. Ordinary Set positions, file crossings and manual navigation stay at row granularity. The cost is recognizing this one new row form in both Set editors and all writers.

```mermaid
flowchart LR
    Studio --> Draft[Composition draft]
    Draft --> Library[Saved compositions]
    Library -->|copy| Set[Studio Set draft]
    Set -->|save and start| Director
    Draft -->|explicit live audition| Director
    Audio --> Analysis --> Director
    Director -->|row and elapsed| Fragment
    Fragment -->|temporary inputs| Live[Live or Butterchurn]
    Analysis --> Live
    Live --> Mix[Camera then stage mask and FX then gated light]
    Fragment --> Mix
    Mix --> Canvas --> Recorder
```

Under web/src, composition.ts owns the bounded value model, validation and span lookup. library.ts and setlist.ts own storage and canonical Set parsing. ui/Studio.tsx hosts ui/SceneBuilder.tsx. ui/SetList.tsx recognizes an embedded row. program.ts and director.ts retain transport. app.ts resolves one frame's treatment. gl/live.ts, scenes/slitVision.ts, scenes/slitGazeMotion.ts, scenes/stageMask.ts and camera/overlay.ts consume it at their existing boundaries. See §§4–7.

### Grounded integration points
Supplement to SB-R §§2–5 from targeted inspection at the lead's request. Paths relative to web/src.

| Seam | Evidence and implication |
| --- | --- |
| Clock | director.ts:193–235,253–284,323–362,466–485. cue().at exposes fractional played(), including fallback. Hold, fade and rehearsal inhibit automatic cuts, while elapsed continues. Confident begin uses a whole grid line. arm keeps a surviving row across edits by identity at 406–446. |
| One frame | app.ts:793–804,826,860,875–899. After update, resolve once before lightFrame and pass the same treatment onward to stageMask.step and render. Global postFor applies heat and a white flash even to a static portrait (gl/post.ts:28–35). |
| Camera | app.ts:478–493 and camera/overlay.ts:267–322. A long-lived keys array invokes camOverlayFrame. Override demand before the cutout lease decision, preserve the old lease through the last lit frame. |
| Instant values | gl/engine.ts:254–265 and gl/live.ts:523–535,747–774,916–934,1158–1169. The cached instance writes uniforms and binding rest, progresses glides, then computes bindings. Native draws receive a reused layer frame. Both GPU timing paths and the wrapped render must forward the same optional inputs. |
| Stage | scenes/stageMask.ts:5–74,166–198 chooses shapes. gl/engine.ts:277–295,341–370 composites camera, then gain and flash, then black geometry and FX. Preserve this exact order. |
| Storage | setlist.ts:24–39,60–102,111–134. validBars caps a whole count at floor(MAX_SAFE_INTEGER / 4). recipeKey uses a recursive field allowlist. A new nested name or camera field missing there would make a real edit invisible. |

## §3 Variant B · Expand at insertion (M)
Same Builder and collection (B1), same render-only controls (B2). In setlist.ts expand a saved recipe into ordinary finite rows carrying an explicit optional fragment treatment. program.ts can rehearse a finite transient Set. Director performs each existing row switch, with the temporary treatment overriding Glide and automatic stepping (B3). Studio shows the number of positions consumed before insert.

```mermaid
flowchart LR
    Builder --> Library -->|copy N rows| Set
    Set --> Director
    Audio --> Analysis --> Director
    Director -->|one treatment per row| Live
    Live --> Stage --> Canvas
```

This simplifies elapsed lookup and makes every fragment independently addressable. A pad can enter midway, editing can split the sequence, and reinsertion can displace many bindings. It meets bulk insertion and playback but fails the stronger one-position requirement. Reconstructing groups would erase its advantage. Both variants need a trusted storage schema and the same visual precision work.

## §4 Data and transfer (A, B1/B3, rev 2)
Proposed TypeScript boundaries, using existing SceneId, Cue and stage enums.

- `Fragment = { bars: number, preset?: string, portrait?: 'photo' | 'phrase', mask?: Cue['mask'], stageFx?: Cue['stageFx'], camera?: 'hide' }`. Missing preset means source baseline. Absent camera and mask mean inherit. Absent FX means none. Only the stock SLIT VISION II may use portrait. Photo stands alone. Phrase requires factory Phaser. Keep legacy Phaser available as ordinary Phaser.
- `Score = { name: string, fragments: readonly Fragment[] }`. `Composition = Score & { id: string, scene: SceneId }`. Store no clips' UI keys, timing offsets, raw input dictionaries, device IDs or serialized state of a renderer. Named presets resolve by current bank at launch, as in Sets. Copying freezes choices and durations. Source or preset edits can affect later launches. Show this distinction.
- `Cue.composition?: Score`. The parent owns scene and exact sum in bars, with optional existing transition, text, analysis, time and inbound drop ID. Forbid parent preset, mask, stageFx, onDrop and Hold. Forbid all routing and nested fields in fragments. No implicit ID for a compound cue. A legacy cue can target this position using normal link tooling.
- Validate nonempty trimmed name, unique nonblank composition ID, one scene, dense nonempty fragments, each exact validBars and safe validBars sum, matching parent bars, enum and portrait combinations. Reject unknown nested fields and malformed values with item and clip numbers. Use one parser for boot, mirror, save, transfer and Set file import. Any Set with a composition follows linked-list atomic parsing and preserves unavailable authored positions. Keep ordinary parse rules unchanged. Extend cueError, explicit field copy, recursive recipeKey allowlist, lossless validateSet and existing file round trip. Do not add fragment keys as independently copied root cue fields.
- Store `vjw.compositions` plus optional compositions in mirror and baked defaults following library.ts:169–229,319–364,447–473,559–571 and SB-R §5. Missing key on first boot means empty. Persist explicit empty collections on deletion to avoid resurrection. Invalid entries get visible reasons without rewriting storage at boot. Keep the previous accepted collection on a rejected write. Preserve the Studio local transaction, readiness, dirty-base identity, immutable writes, Save As with fresh ID and asynchronous mirror caveat. No Set rearming or armed index update on composition-only saves.
- «Вставить копию в сет …» names the destination and requires a current clean saved composition. Append one deep copy to the current detached Set draft and select it. Preserve other dirty rows. If absent offer a new detached Set. Block stale drafts and invalid unfinished fields. Never auto-save or launch. Later switching, deleting or renaming the original cannot affect the copy. Both Set editors display its title, source, clip count and read-only duration. Keep move, duplicate by value, delete, route and transport. Open an embedded copy as a new detached composition. Explicit replacement in a stopped draft must retain the same destination key and external timing/links or fail visibly if stale. Never flatten through the quick editor.

- In both editors, duplicate a compound by deep copy and strip its inbound ID. Allocate an ID only on explicit targeting. Leave legacy duplicateCue unchanged. Composition changes notify the authoring view separately from the general library rearm path.
- Validate the entire collection before accepting any hydration source, including an optional mirror field before it overwrites local data. On malformed input preserve originals and display the source and reason. Block composition mutations and shared mirror POSTs, including unrelated writes, until explicit repair and valid reload. Existing unrelated local actions remain available with a mirror warning. Never publish a filtered collection. Distinguish a missing optional field from an explicit empty array.

## §5 One transport (A, B3, rev 2)
```mermaid
sequenceDiagram
    participant P as Program
    participant D as Director
    participant F as App frame
    participant V as Renderer
    P->>D: Arm saved Set or private rehearsal
    F->>D: update with sync and eligible fire
    D-->>F: Shot, cue, switches and at
    F->>F: Select one half-open span
    F->>V: Camera demand, mask, FX and node patch
    V-->>F: One composed program frame
```

- Start, immediate Take and rehearsal enter on the winning Director.update. Quantized and automatic entries keep their usual admission. For compound rows only, show fragment one at phase zero immediately on its incoming branch. Same-source timing starts there. During a cross-source fade keep phase zero through the first fully incoming frame and anchor there. Show «Переход · затем N тактов». Transition time is extra. A one-bar opener gets a full visible bar unless explicitly interrupted. No internal transitions.
- Director owns one fractional elapsed value for this entry. While trusted use displacement in sync.beat divided by four from its anchor plus the anchor's elapsed, bounded below by the previous elapsed. This avoids downbeatOffset corrections (audio/sync.ts:198–201,230–234). Otherwise use elapsed seconds at cueBpm. On a trust change, rebase, seek/reset or discontinuous beat restart, carry previous elapsed, account for the intervening nonnegative frame interval once at fallback rate, and anchor the new clock at this sample. Do not truncate elapsed or import the new clock's absolute phase. Preserve ordinary timing.
- Use this same elapsed for cue.at, remaining bars, clip selection and parent completion. Resolve the first cumulative end strictly greater than elapsed. Select the final clip beyond the end and clamp local phase while held. At elapsed ≥ total perform a single eligible parent advance on that update without waiting for another integer grid line. A late frame selects only the current span, no catch-up triggers or multiple advances. Retain manual and file priority, rehearsal lock, Hold and following-timecode wait. When blocked, complete on the first eligible update. Wrap starts from zero. No other timer or per-clip begin.
- Key active state by exact cue object and Director.switches(), then fragment ordinal. Repeated consecutive Phaser clips and re-entry both restart. Guard against a quick rearm substituting a different cue underneath an unchanged shot. Require a real matching entry, no suspension and matching incoming ID. If the active object disappears release its overrides and wait for the next real entry. Keep state across unrelated library writes. Suppress auto preset stepping only while an unsuspended composition owns this shot. Keep legacy Set-wide automation criteria unchanged.
- When a quick edit replaces or removes the active compound object, mark the retained position suspended in Director and the UI, including during a timecode wait. Clear ownership and allow explicit Take of that same position for a fresh entry. Preserve an unchanged exact object on reorder.
- Extend presetGuard (presetNode.ts:22–39) over all requested choices before Start, Take and audition and again before entry. Require matching saved/working target path, ref, definition and exact preset identity. Reject ambiguous or incompatible choices. Revalidate on source/preset change and entry, including automatic entry and quick controls. Missing source remains a hole. Block explicit invalid launches. If a target becomes invalid mid-show, release that row's treatment, warn and continue its parent timing on the source look. End invalid rehearsal. Never keep the previous clip by accident.
- For «В эфир — фрагмент» make a private single-clip compound cue. For «В эфир — вся сцена» copy all fragments. Reuse program.rehearse guards, rehearsal flag and lock (program.ts:91–130). Keep finite bars on this private row instead of rewriting to Hold. Director already suppresses outer timer and advances at. At total bars display «Конец · последний фрагмент» and retain final treatment with progress clamped until explicit Return. No automatic wrap, freeze-frame promise or second Set. Normal single-cue rehearsal still holds. Block edits, MIDI launches and competing transport while rehearsing. Always expose Return, including after early exit or teardown. Stop releases transient settings and resumes playlist from the current shot. Do not restore old playback position.

## §6 Immediate visual treatment (A and B, B2, rev 2)
**Same Live.** For the first eligible generator or layer effect resolve the saved target's current defaults plus saved values via presetNode.ts:7–18. Snapshot savable inputs of that target once per entry. For each clip start from that baseline, apply only validated preset keys present in its definition, and cache the patch. No named bank means the source runs as configured. Other nodes and all bindings stay live. No panel.setValues, presetDue, editor write, undo entry or Live rebuild. The guarantee is repeatable authored settings, not resetting simulation history, VS3 native palette smoothing, or audio-reactive pixels.

Pass a transient patch only into the matching program draw. After glideFrame, before boundStep, temporarily overlay targeted inputs and associated binding rests using Live's write semantics. Save underlying values including array references and rests, restore in finally after drawing. Preserve binding state, paidDrops, native limiters, ordinary underlying glide progress and GPU wrapper. Reuse scratch across frames. Clear optional native frame fields on every draw, including other nodes. Never leak to a tile, mirror preview or another source. During a normal cross-source fade keep the outgoing node's last patch only for its outgoing branch through that fade. Drop it when interrupted, disposed, suspended or disarmed. Camera and stage always follow the incoming active row. No fade or separate outgoing branch at an internal boundary.

**Value guard.** Restrict both baseline and patch to savable numeric, boolean and vector inputs (presets.ts:51–54, fx/types.ts:10–19). Reject the entire named choice on any excluded, unknown, flash, event, text or resource key. Require actual booleans, finite floats, integer longs, exact enum membership and dense finite point2D pairs or color quartets. Enforce declared scalar and component ranges. Reject malformed baseline values on eligible keys. Validate before overlay and on invalidation per §5. Clone mutable arrays once into clip storage and use reusable draw scratch for binding writes. Restore exact underlying references and rests even on failure.

**Portrait.** Validate both saved and working stock SLIT VISION II even for Photo without a preset. Require its single native generator, stock bindings and output path (scenes/builtin.ts:1679–1685, doc.ts:14–25). Require normal blend, unit opacity, speed and resolution, no layer bindings, additional FX, post, mask, clip, transform, code or world. Permit ordinary generator values replaced by the treatment. Check again after edits and follow §5 failure rules.

«Только фото» takes the female plate, fixed zoom 1, uPhoto 1 and no native shutter, breath, male fallback or active phase. Keep loading/failure behavior safe and surface unavailable imagery. Pass REST to engine.render during Photo. Clear the post-only dropAt epoch on every Photo frame including entry, even on a fire, instead of writing a hidden pulse (app.ts:854–860). Keep it expired through any exit, Stop or Take until a new permitted post event. Continue analysis, flash accounting and manual controls. The template explicitly requests mask Off, no stage FX and camera hidden. Show separate operator overlays, active pin, fade or pending release honestly. Do not promise to suppress manual text. Compare final canvas after admission, including a fresh drop wholly inside this passage.

«Phaser · с начала» applies the factory look immediately. Reuse the paths and envelope of scenes/slitGazeMotion.ts:67–118, sampling from four times local fractional bars, modulo 16 beats, with a deterministic first path. Use the existing half-beat lead-in and alternate paths by cycle. The first render is in the phrase without any new detector event. Continue cycling for eight bars, restart on a repeated clip. Feed legacy detection its true drop level while disabled so leaving cannot replay a held edge. Do not invent a drop, trigger, mask payment or light onset. Keep the gated shutter coordinator and existing limiter. Clean Drop and ordinary Phaser retain original semantics.

**Grid.** Add Grid to stageMask mode, shape resolution and stage shader. Intersect the positive horizontal and vertical aperture distances with min before the existing smoothstep (scenes/stageChevron.glsl:15–19). Use the same pixel pitch on both axes and thin black separators. Identify the new shape explicitly in the final mask pass. Preserve old pattern encoding and defaults, native replacement branch, pin, through-clear, admission and FX ramps. Show requested and admitted states separately. Grid covers the final composite including the camera. A safety hold can delay its visibility.

**Camera.** Offer «Как на пульте» (absent) and «Скрыть» (hide). A clip can reduce manual demand only. Resolve it before need() in camOverlayFrame. Respect existing editor, Video, cutout lease, readiness, checkPicture, gap, ramp, framing and loss checks. On inheritance and exit use the current manual switch. Expose actual overlay visibility, suppression and missing input by the monitor. Keep a direct manual «Выключить наложение» action available in Studio including rehearsal. Only a deliberate operator action may change that switch. Fragments never call capture, setCamOverlay, setCamLook or framing setters. Native camera inputs stay independent.

## §7 Studio experience and checks
Use adjacent «VJ-сет» and «Конструктор сцен» views. Keep the existing on-air monitor, Stop and independent Set draft visible by status across views. Builder has a saved composition picker, New, Save, Save As, rename, delete and «Вставить копию». Choose one catalog source on New. Changing source starts a new draft with the normal save/discard/cancel prompt. Reuse session-only selection keys, scoped drag, keyboard arrows and dirty/conflict rules from design_studio.md §§3–6. Leave Pads and Learn when entering Builder.

Under the monitor show an actual horizontal proportional timeline with a numbered bar ruler, boundary ticks and a program playhead. Use fit and scrollable zoom with bounded layout size, plus a legible selectable list for tiny spans. Each block shows duration and look. Selection is mint, live is amber with a text label. Show program position from the playing copy independently if the draft differs. Include add, repeat, move and remove, total bars and whole-bar input. Distinguish a source snapshot from live output, use cache-only MilkDrop stills. Reuse the switchable tablet side pane and mobile monitor above scrollable panels. Never dedicate another canvas to preview.

Offer «Глаза · 32 такта» as an editable unsaved example. Bars 1–16 are Photo, 17–24 are Phaser from start with Grid, 25–32 are Photo. Keep camera hidden and FX off throughout. Add a separate visible FX choice to the inspector. Show actual banks only. VS2 Dark Twister can use a user bank. VS3 Ink and Limitless resolve generator and filter respectively. MilkDrop fixes the recipe and only exposes a bank when applicable to sync. Every source offers manual inheritance, Scene, Off, existing apertures, Grid, no FX, Scanlines, Vignette and overlay visibility (SB-R §1).

**Lead evidence required**

- B1 at 1440, 1280, 1024 and 390 px. Exercise keyboard and drag, repeat, delete, 186 bars, invalid sums, dirty switch, storage rejection and retry, reopening, copy, rename, stale destination and insert twice. Compare untouched user records on isolated storage and isolated dev mirror. Include Russian instructions and screenshots.
- B2 on a repeated real SLIT II draw. Record row switch counter, cue.at, source, requested/admitted mask, phase and final program pixels at entry, before and after bars 16 and 24 elapsed, during a real drop inside Photo and during a mid-phrase early return. Verify no drift in settled photo, visible darts without a drop, orthogonal periodic grid edges and safe release under exhausted onset budget. Compare legacy reactive modes. Exercise the four source examples, partial preset then baseline, bound inputs, existing glide and no editor writes. Exercise fake camera present, missing, loss, restoration and manual changes. Check zero new device requests and unchanged framing.
- B3 timed single and whole audition, premature Return, teardown, clean Set launch, timecode interruption, Hold, confidence loss, same-ID consecutive scores, loop, unrelated save, quick edit, invalidation, explicit Take and pad boundary. Assert one authored position per copy, no internal switch, no automatic stepping, no stale mask, camera or node inputs after Stop. Compare old Set/MIDI replay and cold/warm frame times to Studio. Inspect flash budget on dense one-bar changes.

## §8 Research gaps
Confirm reversible patch behavior on VS3 native fade inputs and array-bound shader controls with actual draws. Measure whether a cold portrait decode or outgoing fade obscures short first clips. Verify rapid photo/phrase alternation on final pixels with the shared budget. These are runtime risks requiring lead evidence. Studio draft and pad API names await integration. No physical rig claims.

## §9 Comparison
| Decision | A | B |
| --- | --- | --- |
| Launch | One pad per composition | One pad per fragment |
| Duration | Derived inside one cue | Each row advances separately |
| Copy safety | Atomic grouping | Breakable on ordinary edits |
| Main cost | Two editors recognize compound rows | Position growth and repeated cue entry |

## §10 Recommendation
Pick A. It preserves a musical unit under one pad and shares the existing rehearsal lock, fractional bar progress and render path. Keep the photo and timed Phaser as explicit Builder choices to protect existing presets.

## §11 Decision needed
Lead to select A or B after skeptic review. A includes detached insertion, final-fragment hold on audition completion and safety-gated mask changes.

## Skeptic response
SB-D2, 2026-12-20. Accept all findings in agents/architecture-skeptic/challenge_scene_builder.md §1. Include its falsification cases in §7 lead evidence. No runtime verdict yet.

| ID | Disposition | Contract and verification |
| --- | --- | --- |
| C1 | Accept | §5 zero at entry and through incoming fade. Check one bar at 8.99 on Start, Take and audition. |
| C2 | Accept | §5 monotone elapsed from trusted beat displacement or fallback. One fractional threshold. Check backward bar correction around 16, rebase, trust loss and origin 10.25. |
| C3 | Accept | §§4,6 inherit or hide only. Check manual off before and during playback, Studio veto, actual opacity, loss and reload. |
| C4 | Accept | §6 expire post dropAt during Photo. Fire 10 ms before exit under full budget. Compare white mix through return, manual Take and subsequent fresh event. |
| C5 | Accept | §6 typed savable inputs only. Reject scalar color, short vectors, bad enum or flash impulse at entry and during playback. |
| C6 | Accept | §§5–6 stock pipeline check includes Photo alone. Test extra FX, post, opacity and live edits. |
| C7 | Accept | §5 suspend replaced object. Add inbound link during timecode wait then Take that pad. |
| C8 | Accept | §4 deep independent compound duplicate without ID. Verify unrelated legacy autopilot in both editors. |
| C9 | Accept | §4 quarantine invalid hydration and shared mirror writes. Verify unrelated save preserves original and composition save causes zero rearm calls during a queued Take. |
