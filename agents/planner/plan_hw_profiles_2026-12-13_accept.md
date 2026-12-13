# Plan HW profiles: acceptance mapping, limits, assumptions
Part of `agents/planner/plan_hw_profiles_2026-12-13.md`.

## Acceptance mapping
"Scope n" = item n of the lead's arbitration (the brief). R13 = `thoughts/spec_gpu_engine.md` L53-58.

| Criterion | Proven by |
|---|---|
| Scope 1: detection at every start; 3 substrings; the 23-string table; Quadro RTX and RTX Ada | S1 T-HW1, T-HW2; S2 T-HW9, T-HW10; CP1 demo 1 and 7 |
| Scope 1: the hand pick is an override key; a click back removes it | S1 T-HW3, T-HW4; S2 browser check 2 to 4; CP1 demo 2 to 4 |
| Scope 2: Light .6-.75, Full .6-1 = today's defaults; the governor's rules unchanged | S1 T-HW5, T-HW6, T-HW7; the 10 unchanged governor tests; S1 done-check 2 |
| Scope 3: one badge, one click, no key | S2 behaviour 7 to 9; S1 T-HW4 (`profileWord`); CP1 demo 1 to 5 |
| Scope 4: the 60A canvas holds at most Full HD's pixels | S1 T-HW8; S2 browser check 5 |
| Scope 5: one cap at 1920x1080; the switch never moves it | S3 T-HW12; `check.test.ts:89` (existing); S3 done-check 2 |
| Scope 6: H2 and PIN pin `full` | G-CP1 (lead) |
| Scope 7: one contract field | S3 T-HW11; the guide, L327 |
| R13: two profiles, detected at start, switchable by hand | CP1 |
| R13: "cheaper post" on Mac Light | The draw size: post and sprite fill follow the scale (design F3). No test here. |
| R13: "fewer points" on Mac Light | Not built. Variant A keeps the point counts (C6, a recorded deviation). |
| R13: "a measured profile" | Not in this step (G2). |
| The look | No `user stills review`: the design sets no user gate. The user sees CP1's demo. |

## Known limits (reported, not gated)
1. On a Full HD output the 60A draw size rises. Light: 1152x648 to 1440x810. Full: 1152x648 to 1920x1080. Today: 576x324 to 960x540. A heavy scene on the M4 with a projector can stay late at the floor. The knob is `PROFILES.light.min`. A measured run sets it (G2, out of scope).
2. On the M4's own panel the image is softer: at most 1343x869, against 1728x1118 today.
3. A 60A REC file on a Full HD output becomes 1920x1080 (before: 960x540). `VIDEO_BPS` does not change.
4. In 60F or 30 on a canvas above Full HD's pixel count, a node can still exceed the cap after `checkScene` passed. It draws black with one warning (design rule 4.6).
5. A known misread (C21): `AMD Radeon RX Vega 11 Graphics`, a Vega APU name without "(TM)", reads Full. No test row pins it, because the lead has not set its intended profile. One click corrects it.
6. The PC strings come from a corpus or are composed (G1, G8). CP1 demo step 7 checks the real string.

## Assumptions
- ⚠️ Assumption, needs confirmation: the hand-pick mark is `*`, and the tooltip texts are the planner's. The design says only "the badge marks a hand pick".
- ⚠️ Assumption, needs confirmation: the button shows in every quality mode. The profile acts only in 60A.
- ⚠️ Assumption, needs confirmation: the tooltip's ` GPU: <renderer>` tail is the planner's addition, a calibration aid for G1 and G8. The lead may strike it.
- ⚠️ Assumption, needs confirmation: the test IDs T-HW1 to T-HW12 are local. `agents/test-architect/` holds no matrix for this epic.
- Derived, not assumed: the 60A canvas floors to even sides (`_s1.md`, "Why floor"). The design's "at most" needs it.

## STATE entry
HW PROFILES plan: `agents/planner/plan_hw_profiles_2026-12-13.md` + 7 parts (`_cp`, `_s1`, `_s1_tests`, `_s2`, `_s3`, `_gates`, `_accept`). 3 steps, 2 CPs, 12 tests T-HW1-12, no dep: S1 pure rules in `quality.ts` (3 substrings, Light .6-.75 / Full .6-1, `reset(range)`, 60A canvas <= 2 073 600 px) -> S2 wiring + badge button -> S3 `appKnown().size = DRAW_REF` + `limits.profile`.
Lead: G-CP1 after S2 = PIN 33/33 + H2 with `vjw.profile = full` (H2 canvas 1728x1118 -> 1790x1156 is its only visible change). Flags: the 60A draw size on a Full HD output rises (floor 1152x648 vs 576x324 today); the M4 panel gets softer (<= 1343x869); 4 planner assumptions.
Next: frontend-coder S1 (`_s1.md` + `_s1_tests.md` + `_cp.md` CP1).
