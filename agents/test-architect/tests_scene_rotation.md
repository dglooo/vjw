## TL;DR

This matrix tests the picked A variant at the existing Library, Director, app, Studio, Builder, and UI seams. It covers public eligibility, strict empty states, deterministic traversal, authored Set/MIDI authority, persistence, and one rendered Chrome confirmation. It deliberately excludes DSP, shader, A/B, physical-device, and performance tests.

## Freshness

2026-12-28 · source commit 7faecfd3 · Coverage reviewed. See `thoughts/spec_scene_rotation.md` §§1–2, `thoughts/spec_veejay_wizard.md` §§2.5–2.7,5,7, `thoughts/spec_studio.md` §§1–2,4, `agents/system-designer/design_scene_rotation.md` §§1–4 (A), `agents/architecture-skeptic/challenge_scene_rotation.md` §§1–3, `thoughts/_archive/creative-engineering-sdlc-v1.2.md` §§3,9,11. Baseline evidence is in `scratchpad/rotation28/RUN.md` §1.

## §1 Test seams and fixtures

Use injected storage, deterministic random draws, a fake clock, loaded-scene availability, and existing Director/Library test seams. Fixture scenes must include public built-ins, a favourite, a named list, a private ID, a trash/quarantine or unavailable ID, and one saved authored scene. Keep Set/MIDI fixtures and browser data isolated. Do not touch the artist mirror. Run the rendered check with `MODE=after PORT=5796 node "$PROBE/rotation.mjs"`.

## §2 Focused matrix

| ID | Acceptance | Surface / setup | Action | Expected falsifier |
|---|---|---|---|---|
| T1 | R1,R2 | Library fixture with public, favourite, named-list, and private IDs | Mark one built-in and one saved scene «Только для сетов». Inspect All, Favourites, named list, search/group, and public take candidates | Any private exact ID appears in a public list or can be taken through a public route. Public marks/memberships/cues change |
| T2 | R1,R4 | Same fixture with a private scene hidden from public pool | Open management view, then Studio explicit private access and a personal Set row. Attempt normal L/Editor/Builder launch | Private scene is not discoverable in labelled management/Studio paths, or is launched by ordinary browsing. Authored exact-ID Set path is blocked |
| T3 | R5 | App cold start with delayed Library load and an explicitly selected empty list | Start before scenes/settings load. Select empty list. Inspect stage and overlay. Choose recovery/public source | Hidden/default shot, modulo/live lookup, fallback to unrelated material, or non-neutral canvas. Empty reason/action missing |
| T4 | R5 | One-item public pool, then remove/disable it during a running shot and during a fade | Advance, edit eligibility, remove branch, and complete fade | Duplicate draw or unsafe lookup. Surprise cut. Running valid shot is not allowed to finish. No honest empty state |
| T5 | R3 | Ordered pool `[A,B,C]`, current `A`, deterministic clock | Test next/previous from current and from off-pool direct cut `X` | Ordered next/previous do not use `B`/`C` and `A`/last as specified. Manual and auto paths disagree |
| T6 | R3 | Shuffle pool `[A,B,C,D]`, deterministic draws | Repeated `peek`. Commit all forward choices through a cycle and boundary. Inspect history | Peek consumes a draw. Premature repeat or immediate cycle-boundary repeat. Bag is sampled more than once per commit |
| T7 | R3,R5 | Shuffle state with committed history and forward stack | Go next twice, previous once, then next. Repeat with signed multi-step MIDI and auto advance | Previous does not return to eligible history, replay redraws, forward replay is lost, or one input causes multiple commits |
| T8 | R3,R5 | Identical pool notifications plus genuine source/order/ID changes with a pending arrow | Queue next, issue metadata-only rename/star notification, then update. Separately change source/order and replace/quarantine an ID | Identical notification cancels pending choice (C3). Genuine change retains stale history/prepared ID. Metadata-only write blacks valid shot (C2) |
| T9 | R4 | Armed Set with private and public exact cues, timing, MIDI position and drop trigger | Start, rehearse, trigger exact cue, stop, then return to public navigation | Shuffle/public edits alter authored order/timing. Opening Studio grants privilege. Stop leaves authored target/queued step. Public reanchor is absent |
| T10 | R1,R4,R5 | Fresh Builder/default example with private default ID hidden and no public replacement | Reset/delete last draft, open Builder, request tile, rehearsal, and explicit authored row | Builder seeds or requests private default, offers an unguarded demo take (C1), or destroys saved authored content |
| T11 | R6 | Valid rotation settings, missing/invalid/unreadable versioned key, storage write failure, reload | Reload each case. Edit source/list/private flag under injected write failure | Existing Sets, MIDI, marks, IDs, or prior snapshot are lost. Unreadable data silently resets. Failed write publishes a partial state |
| T12 | R1–R6 | Isolated Chrome fixture at 5796 with public/private scenes, empty list, ordered/shuffle controls | Run `MODE=after PORT=5796 node "$PROBE/rotation.mjs"`. Verify rendered UI and one normal next/previous path | Russian labels/counts/source distinction, private management affordance, empty recovery, or rendered control wiring is absent. Stage leaks private scene |

## Coverage note

T1–T4 cover eligibility and lifecycle. T5–T8 cover the Director cursor and all shared advance paths. T9–T10 cover deliberate Set/Studio/Builder authority and the C1 finding. T11–T12 cover persistence and rendered confirmation. No new DSP, shader, A/B, physical MIDI, or performance test is warranted for this control-only change.

## §3 Coverage against plan

The matrix covers all planned steps including S1.1 (T1, T4, T8, T11), S1.2 (T3–T9), S2.1 (T1–T2, T9–T10), and S2.2 (T1–T2, T9, T11–T12). R1–R6 are each exercised by at least one unit-seam test and T12. C1 is falsified by T10, C2 by T4/T8, C3 by T8, and C4 by T5/T12. No material coverage gap was found.

After each checkpoint the lead runs `cd web && npm run lint && npm run typecheck && npm test` and records the SHA, command, exit code, and evidence under `scratchpad/rotation28/`. At CP2 also run `npm run build` and `MODE=after PORT=5796 node "$PROBE/rotation.mjs"` using a disposable browser profile and mirror. The browser check must confirm controls and empty recovery at 1440×900, 1280×720, and a narrower laptop viewport, with the artist-mirror checksum unchanged. A gate is PASS only with exit code 0 and recorded evidence. Otherwise it is FAIL or UNKNOWN.
