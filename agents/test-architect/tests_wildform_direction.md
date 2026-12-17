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
