## TL;DR
Recommend A. The Library owns public eligibility and independent named selections. The director owns traversal.
Keep the public source separate from the catalog being edited. Only deliberate Set actions can take private scenes.
Wait for loaded data before selecting the first scene. An empty selection stays empty.

## Freshness
2026-12-28 · ROT-S2 · 7faecfd3 · proposed, pending review.
Inputs in thoughts/ are spec_scene_rotation.md §§1–2, spec_veejay_wizard.md §§2.5–2.7,3–7 and spec_studio.md §§1–2,4.
Facts and reuse come from agents/research/research_donor_scene_rotation.md §§1–4. No new package or donor code.

## §1 Constraints and variants
Both variants implement §§2–4 for R1–R6 under web/src/. Preserve the pilot's input, clock, transitions, lock, canvas recording, quality and flash gate. No new renderer, permissions, services or deployment. Future scene engines keep using scene IDs.

### A · Library projection and director cursor
```mermaid
flowchart LR
    Library -->|public IDs| Director --> Stage
    Studio -->|exact cues| Program --> Director
```
library.ts returns filtered catalogs and an ordered ID array. app.ts feeds the existing director.ts playlist updates and gates public cuts. The director keeps a shuffle cursor beside its current ordered index. program.ts retains authored authority.

### B · Dedicated rotation controller
```mermaid
flowchart LR
    Library --> Rotation -->|peek and commit| Director --> Stage
    Studio --> Program --> Director
```
rotation.ts subscribes to Library and availability inputs. It owns the same projection and traversal under one interface, exposing catalog, pool, peek, commit and reconcile. app.ts and director.ts must coordinate every shot change with it.

| Comparison | Effort | Main risk |
|---|---|---|
| A | M | A raw catalog or direct cut can bypass the filter. Audit every entry in research §3. |
| B | L | Two owners track what is on stage. A relist during a fade can desynchronize them. |

## §2 Library and operator contract (R1, R2, R4, R6)
- Persist one independent, versioned browser key with active source (all, favourite or list ID), order (ordered or shuffle), private scene IDs and named lists (stable ID, trimmed unique name, unique scene IDs in insertion order). Keep marks, stars, saved scenes, Sets, MIDI and the dev mirror format intact.
- Missing key means ordered All, or Favourites for a legacy favourite view. Other legacy views remain browsing filters. Validate before use. Preserve unknown scene IDs, including privacy on same-ID replacement. Deduplicate without reordering. Missing active list resolves to empty. Never replace unreadable data automatically.
- Publish edits only after a successful storage write. On failure keep the prior snapshot and show an error. For unreadable settings or unsuccessful Library load, block public selection and catalogs until retry or explicit recovery. Reset only the rotation key after warning that exclusions will be lost. Preserve failure details and unrelated data.
- In editor/Library.tsx and ui/Overlay.tsx share «В эфире» source selector and «По порядку / Вразброс» control with eligible count. Show Set priority while armed. Editing future rotation never changes a cue. Preserve keyboard focus and suppress stage shortcuts inside inputs.
- L offers «Списки» with create, rename, delete, membership toggles on cards and contents in playback order. Creation, inspecting another list and editing membership never select a source. Confirm deleting the active list and leave an explicit empty source until another is chosen.
- Catalog search, group, trash, rework and management views only affect browsing. All uses normal eligible stars, Favourites uses the favourite mark, named lists use explicit membership. Keep existing All/Favourites order and opener preference where eligible. Do not apply opener or star sorting to named lists.
- All ordinary catalogs exclude private IDs before search, grouping or membership intersection. This covers L, Editor Open, Panel stars, preset references, recovery, relay list/open, Studio, Builder and thumbnail requests. Filter every selection independently of cached tiles. Do not alter underlying marks, memberships, bindings or cues.
- Each scene card offers «Только для сетов». L has a clearly labelled management view for restoration, without public take. ui/Studio.tsx offers explicit «Только для сетов» access for adding to personal Sets. Keep this mode out of Builder and reset on exit. Authored rows remain visible by exact ID.
- Exclusion applies by exact scene ID across every list containing that ID. Restoring a scene restores its previous memberships. Do not inspect shared shader names, expand authored rows or change saved Set or Builder content.

## §3 Playback authority and lifecycle (R1, R4, R5)
- Library exposes public catalog eligibility, public take eligibility and the active pool as distinct queries. All rotation sources additionally reject trash, rework, quarantine and unsupported camera/tracking requirements. No fallback ladder. Refresh from loaded scenes, settings, marks and actual availability, including bulk warmup. Never use permissive defaults for live decisions.
- Gate every public take at dispatch, including stale handlers, presets, relay, generated or reused editor targets and GPU recovery. A deliberate playable public tile or editor cut may be off-pool. Leave the chosen source intact. Recovery also requires its existing safety checks. No general take from management, missing IDs or private copies.
- Keep Director public state pending until Library and rotation settings settle. Use an explicit no-shot state with no live lookup, stepping, warmup or modulo when empty. Clear the output canvas to neutral black, including recording, and show a separate overlay with reason and «Выбрать список» or retry. GPU waiting still requires an explicit safe pick.
- On first valid load choose the first eligible ordered item or a shuffle draw. Once empty, a newly nonempty pool enables an explicit next or take. Browsing, edits and capability changes alone never start a new shot. Keep a still-valid running shot or committed fade through edits, even if now off-pool. Never select it afresh by fallback.
- If a drawn branch disappears, is replaced under the same ID, becomes quarantined or otherwise cannot render safely, drop that branch before lookup. Keep a valid committed survivor, otherwise enter neutral. Invalidate stale prepared scenes. Exclusion alone can let an already running shot finish. An empty pool holds a valid shot and indicates no next.
- Set start, guarded rehearsal, exact live take, MIDI position, timecode and linked drop retain existing authored checks, slots, order and timing. Never infer this privilege from opening Studio. Armed playback ignores shuffle and public edits. Stop clears authored targets and queued steps, preserves the valid shot, and reanchors on the latest public pool. No private history replay.

## §4 Traversal and decision (R3, R5, R6)
- Keep ordered stepping and existing timing. From an off-pool shot ordered next goes first, previous last. Empty means no choice. A singleton may renew its timing without a second draw. Route manual controls, MIDI arrows, auto and public drops through the same traversal.
- Shuffle keeps an unplayed bag, bounded history and a forward stack. Start with eligible IDs less the current eligible shot. Refill with all IDs each cycle, ensuring the first differs from current when possible. Precompute the order once per refill. Peek reads the next forward or bag entry without changing state or sampling again.
- Commit exactly once per accepted advance, including signed multi-step input. Previous returns to eligible history, saving the displaced eligible shot for forward replay. With no history it holds. A replay consumes no fresh draw. Direct public cuts reset traversal around the taken ID.
- Preserve traversal on identical pool notifications. On a genuine source, order or ordered-ID change, rebuild around the committed destination or current shot and discard stale history, forward and prepared choices. Recheck eligibility at commit. A drop completing an eligible incoming fade counts no second advance. Otherwise use current peek or hold.
- Verify with injected storage, clock and deterministic draws plus isolated Chrome and mirror fixtures. Cover stale requests and fade races, reload failures, strict empties, restored Sets and all cut surfaces. Lead owns gates, build, screenshots and focused controls at 1440×900, 1280×720 and narrower.

## Recommendation and decision needed
Lead pick A or B. Prefer A for one owner of shot changes and minimal changes to Set timing. Confirm browser-local settings, strict empties and intentional public off-pool takes as described above.
