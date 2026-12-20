## TL;DR
A is the smaller design. Keep its single performing Set, session row keys and explicit live rehearsal.
Five HIGH findings affect persistence, startup, output or intentional launches. Resolve these contracts before planning.
No separate technical spike required. Existing seams support bounded checks in the affected build steps.

## Freshness
ST-SK, 2026-12-20 at aa660ab, static review only. Inputs are thoughts/spec_studio.md §§1–3, thoughts/spec_veejay_wizard.md TL;DR, agents/system-designer/design_studio.md §§1–6 and §9 (A), and agents/research/research_donor_studio.md §§1–5. Paths below are relative to web/src. Checks are proposed for the lead, with isolated storage and synthetic inputs. No hardware or performance claims.

## §1 Findings

| ID | Severity | Claim | Evidence | Failure scenario | Falsification | Recommended change |
|---|---|---|---|---|---|---|
| C1 | HIGH | A failed save can become active. | §3, library.ts:203–210,395–405, midi.ts:88–90,151–158 | Quota failure after publishing a replacement loses base identity. Failed Learn can still bind a pad. A later unrelated mirror write can include either change. | Throw on each local write. Compare prior references, mappings and next mirror payload. Retry once. | Persist candidate locally before publishing library or MIDI state. Keep the draft and old bindings on error. Notify and mirror only accepted changes. |
| C2 | HIGH | Existing MilkDrop exclusion assumes a static program. | §5, app.ts:806–824,884–894, editor/tiles.ts:143–164, milkdrop/native.ts:26–27,60–62 | A long MilkDrop bake keeps drawing through a live fade. The previous edited ID misses the arriving scene and later the outgoing one. A started job bypasses the filter. The shared texture resizes between tile and stage. | Start a deep bake, Take into and out of MilkDrop, check zero overlapping MilkDrop tile draws and eventual resumption. | Use current shot endpoints. Release conflicting started work before live acquisition and defer new MilkDrop work until clear. A simpler safe option is deferring cold MilkDrop tiles throughout Studio with a visible reason. |
| C3 | HIGH | Boot can replace a successful action. | §§2–4,6, boot.tsx:11–19, app.ts:131–149,177, library.ts:299–330 | Slow mirror replaces a freshly saved Set or learned map. Reparse and rearm can move an early Start to another Set at the same index. | Hold mirror then database resolution separately. Supply a different Set at index zero. Check no premature write, arm or replay. | Gate Studio writes, Start, rehearsal and new MIDI assignments or launches on completed library hydration. Fail closed on partial failure and surface the reason. |
| C4 | HIGH | Persisted conflicts bypass Learn. | §6, midi.ts:61–64,92–95 | Two individually valid records share a note. A bank selection launches a pad if the pad appears first. Two notes can silently claim one pad. | Load both record orders for pad/bank and pad/key, then conflicting targets and identical pairs. Verify no ambiguous launch. | Validate the collection on load and reload. Keep legacy behavior, exclude conflicting new actions, show conflicts and collapse identical pairs. |
| C5 | HIGH | Saved preset validation can differ from playback. | §§3–4, edit.ts:15–18,29–35, gl/live.ts:1165–1173,1334–1345, app.ts:895–904 | Remove or replace a preset-bearing node in an unsaved working scene. The saved name validates but the stage switches before finding a missing or different preset. | With divergent working and saved nodes, try Start, rehearsal and both Take paths. Watch switch count and preset writes. | Validate requested names against the effective working document using the same preset resolver. Reject missing or changed target references before launch. Use document lookup without constructing Live instances. |
| C6 | MEDIUM | Gating only tile draws misses compile work and 30 Hz starvation. | §5, editor/tiles.ts:19–20,44–50,60–76,223–230, app.ts:675 | A cold search can start compilation during REC. At 30 Hz the ordinary 33 ms frame exceeds the fixed 20 ms threshold forever. | Count new requests during REC and selected-still completions at steady 30/60 Hz. Compare cold and warm program intervals. | Gate new requests as well as draws. Budget by actual output mode. Request selected and visible IDs first. Defer the rest under load. |
| C7 | MEDIUM | A default parse can accept a row that reload omits. | §3, setlist.ts:60–79, library.ts:329 | A scene disappears from an unlinked draft before Save. Default validation succeeds. Next boot drops the row and changes pad positions. | Remove one scene, then save/reopen linked and unlinked fixtures. | Use the boot availability predicate during validation. Reject lossy writes with a row error. Keep unavailable linked rows and avoid synthesizing IDs. |
| C8 | MEDIUM | A pending manual step can cross Stop. | §4, director.ts:289–294,351–356,385–392 | Next then Stop before one update leaves a step to execute on the restored playlist. A prior step can also defeat a later Take without feedback. | Issue both command orders before one update. Check shot, switch count and cue reason. | Clear pending manual steps on disarm. Reject Take with a visible reason if a step is already pending, or explicitly replace it. |
| C9 | MEDIUM | Temporary rehearsal switches can outlive the tab. | §4, app.ts:815–817, scenes/text.ts:66–69, audio/settings.ts:89–106 | Reload during rehearsal with text or analysis flipped can retain the temporary settings. Ordinary exit cleanup cannot cover every abrupt close. | Compare stored keys before and during rehearsal, then reload the isolated profile. | Keep rehearsal switches transient where practical. Otherwise explicitly document the reload consequence and restore on ordinary teardown. |

## §2 Checked and holding

- Session keys avoid changing automation semantics. director.ts:399 treats even a persisted cue ID as automation.
- Unchanged cue objects preserve the active index on unrelated Set writes. director.ts:394–416 rebuilds playable rows by identity. library.ts:395–398 does not notify on a MIDI save.
- CSS fitting can leave recording dimensions untouched. app.ts:678–682 freezes drawing size during REC.
- The one-row rehearsal needs its own lock. director.ts:333–345 allows preset cycling on a plain Hold cue. A already requires this lock.

## §3 Verdict

**BLOCKED** on C1–C5. No BLOCKER severity findings. A needs targeted contract changes, with no reason to adopt B. No separate feasibility spike. Verify cold baking and fade contention at the first integrated monitor checkpoint before broadening thumbnail work.

## §4 Recheck

ST-SK2, 2026-12-20. Compared ST-D2 §§3–6 and Skeptic response with aa660ab. All closures below concern design coverage. Lead execution remains pending.

| ID | Disposition | Evidence and scope |
|---|---|---|
| C1 | Closed | §3 moves both publications after local acceptance, including the dispatch map that midi.ts:88–90 updates early. Preserve the armed index too on failed quick deletion, currently changed at ui/SetList.tsx:138. |
| C2 | Closed | §5 disposes prior work using the existing lifecycle at editor/tiles.ts:213–220. Cache-only MilkDrop and exclusion at dispatch cover the inherited jobs allowed at line 164. |
| C3 | Closed | §3 places readiness beyond library.ts:329–330 and MIDI reload. Distinguish the swallowed read failure at line 300 from an absent mirror in the failure fixture. |
| C4 | Closed | §6 checks all pairs before filtering. The first-match dispatch at midi.ts:92 cannot select an ambiguous new mapping in either record order. |
| C5 | Closed | §4 accounts for working-copy precedence at gl/live.ts:1165 and the resolver at lines 1337–1345. Revalidation precedes shot entry, covering the late lookup at app.ts:900–904. |
| C6 | Closed | §5 gates requests and draws, limits admissions and gives 33 ms draws a 40 ms threshold. Verify progress and cost at both rates. |
| C7 | Closed | §3 requires the availability predicate used at library.ts:329 and refuses lossy writes without introducing cue IDs. |
| C8 | Closed | §4 specifies both manual command orders and clears the pending step omitted by director.ts:385–390. |
| C9 | Closed | §4 bypasses the persistent calls at app.ts:816–817 during rehearsal, including the abrupt-reload case. |

**Design disposition** — PASS for planning. No unresolved HIGH or BLOCKER. No technical spike required. Keep failed-write, delayed-load, mapping conflict, working-node and live tile checks in the independent matrix.
