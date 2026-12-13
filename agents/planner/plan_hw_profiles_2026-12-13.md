# Plan: hardware profiles Mac Light / PC Full (spec R13), Variant A as arbitrated

2026-12-14, planner. Artifact `plan_hw_profiles_2026-12-13`. Branch `dev` at `0386265`, clean tree.
The plan is 8 files, because each write is at most 5 KB. Below, `P` = `agents/planner/plan_hw_profiles_2026-12-13`.

| File | Holds |
|---|---|
| `P.md` (this file) | TL;DR, Freshness, Chosen variant, scope, step list, research gaps |
| `P_cp.md` | `## Checkpoints`: CP1, CP2 (frozen contracts, demos) |
| `P_s1.md`, `P_s1_tests.md` | `## Steps`: S1 behaviour; S1 tests and done-check |
| `P_s2.md`, `P_s3.md` | S2; S3 |
| `P_gates.md` | the lead's gates, the harness work, `## Gate record` |
| `P_accept.md` | `## Acceptance mapping`, known limits, assumptions, `STATE entry` |

## TL;DR
- 3 steps in 2 checkpoints: S1, then S2, then S3. One coder each, no parallel lane. No new dependency, no donor code.
- S1 (pure, `quality.ts`): `profileOf` with 3 substrings, the table (Light .6-.75, Full .6-1), `reset(range)`, the 60A canvas at most 2 073 600 px.
- S2 (wiring): the renderer string, the `vjw.profile` override key, the governor's range, one badge button.
- S3: `checkScene` judges at the fixed 1920x1080; `contract.limits.profile`, one field.
- The governor's step rules do not change: `frame()` is not edited.
- The lead's harness gate runs once, after S2: PIN and H2 with `vjw.profile = full`. The canvas rule is the only change H2 can see.

## Freshness
| Input (read 2026-12-14) | Used for |
|---|---|
| `agents/STATE.md` HEAD L12, L17 | the arbitration (the scope), the pick |
| `agents/system-designer/design_hw_profiles_2026-12-13.md` L1-176 | facts F1-F12, rules 1, 4, 5, the canvas rule, Variant A |
| `agents/system-designer/design_hw_profiles_2026-12-13_response4.md` L1-49 | the detection rule, the 23-string table |
| `agents/architecture-skeptic/skeptic_hw_profiles_2026-12-13_recheck.md` L19-68 | C20, C21, the planner's notes |
| `thoughts/spec_gpu_engine.md` L53-58 | R13 |
| Code at `0386265`, narrow reads: `quality.ts` + test, `app.ts`, `store.ts`, `ui/Overlay.tsx`, `ui/overlay.css`, `gl/caps.ts` + test, `fx/toy.ts`, `library.ts`, `check.ts`, `contract.ts` + test, `ai-docs.test.ts`, `gl/engine.ts` | the line anchors, quoted in each step |
| Scratch: `gpu-engine/pin.mjs` L48-61, `donor-mode/lib.mjs` L14-39, `vs3-engine/h2.mjs` L1-30 | the harness pin |

Not read: `ask102.mjs`, `g9.sh`, `report.mjs`; response files 1-3 and 5 (grep only). No test matrix exists for this epic.
Stale when `quality.ts`, `app.ts` L176-345 or `contract.ts` change before S1 starts.

## Chosen variant
Variant A, "the profile is a scale range": `design_hw_profiles_2026-12-13.md` L99-176. Lead pick 2026-12-13 (STATE HEAD L17). The lead's arbitration of 2026-12-13 (STATE HEAD L12) narrows it: detection per `_response4.md` §1 with C21's `RTX `; Light .6-.75; the GPU-evidence governor rule is split out.

## Scope
In: (1) detection at every start and the override key; (2) the scale range per profile on today's governor; (3) one badge, one click; (4) the 60A canvas; (5) one cap at 1920x1080; (6) the harness pin (lead); (7) one contract field.

Out of scope. This plan builds none of these:
- The governor's GPU-evidence rule and `cut()` (C1, C17-C20). They go to the optimisation epic. C20 (the stale median) belongs to that rule.
- Point thinning (Variant B, behind its trigger).
- The PC measurement (G2), the C14 report arms, a Light baseline for H2.
- Rev 1 items that the arbitration dropped: the first-start cache, Shift+Q, `limits.scale`.

## Step list
| ID | Status | Goal | Product files | Depends on |
|---|---|---|---|---|
| S1 | [x] | the pure rules | `web/src/fx/toy.ts`, `web/src/quality.ts` | none |
| S2 | [ ] | wiring and the badge button | `web/src/gl/caps.ts`, `web/src/store.ts`, `web/src/app.ts`, `web/src/ui/Overlay.tsx` | S1 |
| S3 | [ ] | the cap's reference size, the contract field | `web/src/library.ts`, `web/src/contract.ts`, `web/src/editor/Shader.tsx` | S1, S2 |

Each step ends with `npm run lint && npm run typecheck && npm test` in `web/`. A coder that deviates writes `**Changed during implementation:** <what & why>`.

## Research gaps
None blocks the plan. Open and inherited: G1 / G8 (no verbatim renderer string from the show PC), G2 (PC numbers), G4 (60A bases move with the canvas rule).
