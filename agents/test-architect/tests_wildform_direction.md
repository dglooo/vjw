## TL;DR
Independent S3 spike matrix for Wildform direction, lead pick B (nearest class mean). Rows prove the visual/selection contract and skeptic falsifications without treating integration gates as passed.

## Freshness
2026-12-17. Inputs: `thoughts/spec_wildform_direction.md` §1–2; design §1–5; creative §7–8; score §1–3; probes §1–2; skeptic §1–3; audio §2–3.

```yaml
tests:
  - {id: T-R1-C1, proof: "24s/120BPM: six animals, reflections, five water poses; Wildform remains selectable", covers: [R1,C1], evidence: scratchpad/wfdir/baseline}
  - {id: T-R2, proof: "Replay 96 B rows; log animal/energy/phrase/class/shot; matched input differs; offline", covers: [R2]}
  - {id: T-R3-C2, proof: "Both aspects: wolf span >=1.4x v2, panther eye shift >=10%W, parallax, inset >=4%", covers: [R3,C1,C2]}
  - {id: T-R3-C3, proof: "Same animal/timing A/B; Pursuit vs Mirror viewpoint >=20deg and paws separate; no snap", covers: [R3,C3]}
  - {id: T-R3-C4, proof: "Build approaches landmark; drop bundle has side black space; continuous landing", covers: [R3,C4]}
  - {id: T-R4-C5, proof: "Toggle twice in travel, re-enter, hold Space; one widening, animal/audio/lock unchanged", covers: [R4,C5,skeptic.C4]}
  - {id: T-R5, proof: "174BPM DnB/full cast/Space; log cue/reason/shot/transition; real drop reaches wolf once", covers: [R5,C5], evidence: scratchpad/wildform2/final-locked}
  - {id: T-C2, proof: "Log eye.y through pass/build/toggle; both aspects require >-0.515 margin and finite projection", covers: [C2,skeptic.C2]}
  - {id: T-C4, proof: ".60 early => panther A, stag P, jellyfish M; .65 compares A=M vs B=Descent", covers: [C4,R2]}
  - {id: T-C6, proof: "M4 Chrome 1280x720, full warmup, directed vs stock/no capture; report p95 and >21ms late", covers: [C6,skeptic.C6]}
  - {id: T-F1, proof: "Late edge 7.9 before wrap, accept after wrap, backward correction; one latched phase/energy choice", covers: [skeptic.C1]}
  - {id: T-F2, proof: "Missing/weak/silent/zero/Off inputs => stock or Mirror, no replay; 24 stock PNGs unchanged", covers: [R4,skeptic.C4]}
```

S3 proof is separate from later S4 integration: no row passes app-wide gates, line-in coverage, or full regression suite. Unknowns remain performance distribution and visual measurements until runner evidence is attached.

## §3 Coverage

Coverage mode compares the two S4 implementation steps with R1–R5, C1–C5, and the S3 matrix. This section records planned coverage only; it does not claim runtime results.

| Plan item | Acceptance coverage | Verdict | Exact references |
|---|---|---|---|
| S1.1 local choices and pose controller | Offline model-B fit, digest, 96/96 replay, ties, malformed input, energy sweep, C4 checkpoints, pose finiteness/eye clearance, and fallback behavior are assigned to T-R2, T-C4, T-C2, and T-F2. | COVERED | `agents/planner/plan_wildform_direction.md:24-29`; S3 matrix T-R2, T-C2, T-C4, T-F2 (`tests_wildform_direction.md:10,16-20`) |
| S1.2 flight, generator, and library | Flight edge/rebase/toggle/silence behavior, per-instance lifecycle, defaults and binding regression, native/preset preservation, and the 174 BPM drop are assigned to T-F1, T-F2, T-R4-C5, T-C2, T-R1-C1, and T-R5. | COVERED | `agents/planner/plan_wildform_direction.md:31-39`; S3 matrix T-R1-C1, T-R4-C5, T-R5, T-C2, T-F1, T-F2 (`tests_wildform_direction.md:9,14-20`) |
| Lead integration proof: R1/C1 | Stock parity, three library entries, six animals, and water poses are explicitly required. | COVERED | `agents/planner/plan_wildform_direction.md:46`; T-R1-C1 (`tests_wildform_direction.md:9`) |
| Lead integration proof: R2 | Decision logs, model-B fixture runs, and the .86→.14 matched energy change are explicitly required. | COVERED | `agents/planner/plan_wildform_direction.md:47`; T-R2 and T-C4 (`tests_wildform_direction.md:10,17`) |
| Lead integration proof: R3/C1–C4 | Both aspects, inset, span, eye shift, parallax, paws, viewpoint, push, landing, finite projection, and eye margin are explicitly required. | COVERED | `agents/planner/plan_wildform_direction.md:48`; T-R3-C2, T-R3-C3, T-R3-C4, T-C2 (`tests_wildform_direction.md:11-13,16`) |
| Lead integration proof: R4/C5 | Toggle handoff, no replay, lock/source/instance continuity, editor operations, reload/binding persistence, and tile independence are explicitly required. | COVERED | `agents/planner/plan_wildform_direction.md:49`; T-R4-C5 and T-F2 (`tests_wildform_direction.md:14,20`) |
| Lead integration proof: R5/C5 and cadence | Controlled movie, real file drop/wolf arrival, Space lock, flash review, and M4 performance are explicitly required. | COVERED | `agents/planner/plan_wildform_direction.md:50-51`; T-R5 and T-C6 (`tests_wildform_direction.md:15,18`) |

### Material gaps

- None found for R1–R5 or C1–C5. Every acceptance row has a named S1.1/S1.2 or CP1 proof and an S3 matrix reference.
- Pending runtime measurements remain deliberately unresolved: the plan's integration evidence, app-wide gates, full regression suite, line-in behavior, performance distribution, and final visual measurements are not covered by S3 execution claims. This matches the S3 boundary and the planner's S6/S7 handoff (`agents/planner/plan_wildform_direction.md:53,58-62`; this file §TL;DR and closing note).

**Verdict: COVERED for planned integration coverage; no material omissions. Runtime status remains UNKNOWN until lead evidence is attached.**
