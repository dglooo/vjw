## TL;DR
Variant A can enforce R1–R6 at existing boundaries. No feasibility spike needed.
Include the Builder default, metadata-only saves and shared Library notifications in the plan.
Make the change from legacy group playback explicit to the operator.

## Freshness
2026-12-28 · 7faecfd3 · static review. Paths below are under web/src/.
Reviewed thoughts/spec_scene_rotation.md §§1–2, thoughts/spec_veejay_wizard.md §§2.5–2.7,5,7 and thoughts/spec_studio.md §§1,4.
Compared agents/system-designer/design_scene_rotation.md §§1–4 and agents/research/research_donor_scene_rotation.md §§1–4. scratchpad/rotation28/RUN.md §1 covers the baseline only.

## §1 Findings
| ID | Severity | Claim | Evidence | Failure scenario | Falsification | Recommended change |
|---|---|---|---|---|---|---|
| C1 | MEDIUM | The Builder default bypasses the public catalog. | composition.ts:20–23, ui/SceneBuilder.tsx:21,84,127–130,212,230,300–306,382 | Hide builtin:slit-vision-ii and enter a fresh Builder. The example seeds the private source, requests its tile and offers rehearsal without selecting a Set row. | Open fresh, reset and delete the last draft. Assert no private default, tile request or demo take. Explicit Set row still works. | Apply §2 to demo selection and reset too. Offer a public source picker when the example is unavailable. Leave saved authored content intact. |
| C2 | MEDIUM | New object identity does not prove scene replacement. | library.ts:324–341,438–451, design §3 | Star change on a playing saved scene calls put with a fresh object. Treating every replacement as unsafe blacks out a valid shot. | Toggle its star during a fade and while armed. Compare to importing new render content under the same ID. | Distinguish metadata-only writes from content replacement when invalidating the drawn branch. |
| C3 | MEDIUM | Public settings can cancel a pending arrow through shared notifications. | app.ts:130–141, program.ts:45–57, director.ts:405–413,445–459 | With no Set, queue next, then notify a rename before update. rearm calls arm(null) and clears the step despite identical IDs. | Queue next, rename, then update. Expect exactly the prior peek. Repeat with Set Stop and expect no queued step. | Avoid a redundant disarm on an unrelated notification. Keep genuine Stop cleanup. |
| C4 | LOW | Independent sources change two existing navigation expectations. | library.test.ts:598–634, director.test.ts:133–145,173–195, design §§2,4 | A returning operator sees a saved narrow group, yet next can play another group. A direct off-pool cut now restarts ordered traversal from the beginning. | Reload an old group, compare the visible group and live count, then take an off-pool tile and step. | Label the browsing filter separately from «В эфире». Disclose both changes. Preserve existing relative slots where practical if the lead chooses continuity. |

## §2 Checked and holding
- The pending state addresses the synchronous first shot and delayed load at app.ts:118,190. Keep Library accessible with edited empty as in editor/Editor.tsx:126–137. Let director.update process a pending Set start or explicit next before skipping the draw.
- Public cut rejection must precede side effects such as presetDue and waitingForPick at app.ts:125–128,164–168. Design §3 provides that boundary. Studio has distinct catalog and authored paths at ui/Studio.tsx:180,216–217,397–407.
- Repeated peek is compatible with app.ts:932–935. At app.ts:982 a drop can follow update in the same frame. Design §4 counts eligible fade completion once. Test fresh drop via the bag separately from direct hand-cut reset at director.ts:425–440.
- The strict empty policy removes the fallback at library.ts:315–321. Browser-only rotation storage avoids a mirror schema change. No added rendering or audio clock is required.

## §3 Verdict
PASS with findings. 0 BLOCKER, 0 HIGH, 3 MEDIUM, 1 LOW. Include C1–C3 in implementation checks. C4 is an operator-facing decision. No runtime gate judgment.
