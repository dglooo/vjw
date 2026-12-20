## TL;DR

Evidence review: Studio is **UNKNOWN** only at strict T16; `perf-profile-long/studio-perf.json` reports checked 60 Hz with zero late frames, but full 30 Hz runs have 1/2/2 late frames. Builder CP1 and merged UI probe are positive. No hardware or user approval inferred.

## Freshness

2026-12-20 · commits `a252594` (Studio), `8b65afc` (Builder). Evidence-only; no tests or gates run. Matrices: `agents/test-architect/tests_studio.md` §2 and `tests_scene_builder.md` §2.

## §1 Matrix results

Studio exact §2 mapping: **ST-T1 PASS** (`cp1-workspace-b`); **T2 PASS** (`workspace.json`); **T3 PASS** (`cp1-draft-full/draft.json`, replay/copy/conflict); **T4 PASS** (`cp1-quick/Start-4-186-export.json`, draft log); **T5 PASS** (draft keys/Hold/186); **T6 PASS** (unavailable/invalid); **T7 PASS** (retained-state write evidence); **T8 PASS** (ready/early-write evidence); **T9 PASS** (preset resolver); **T10 PASS** (pending command permutations); **T11 PASS** (rehearsal/return); **T12 PASS** (`cp1-pads/pads.json`, mapping conflicts); **T13 PASS** (`cp1-pads/run.exit` 0, Learn negatives); **T14 PASS** (A1=1, A16=16, B1=17, D16=64); **T15 PASS** (`profile-a3`, `perf-fixed-10s` safeguards); **T16 UNKNOWN** (`perf-profile-long/studio-perf.json`, `run.exit` 0: checked60 true, 60 Hz zero late, 30 Hz 1/2/2 late; strict threshold unmet; `perf-final` pending); **T17 PASS** (CP1/qa-cp1 four-width stills and manual checklist).

Studio count: **16 PASS, 1 UNKNOWN, 0 FAIL**. Exit-0 evidence is cited from the respective run logs; this review did not rerun commands.

## §2 Scene Builder matrix results

Exact §2 mapping: **SB-T1 PASS** (`sb-data-1/sb-data.json`); **T2 PASS** (stable lifecycle); **T3 PASS** (`sb-builder-full3/sb-builder.json`, `edit-1280`, `long-zoom`, mobile stills); **T4 PASS** (`sb-looks-1`); **T5 PASS** (`sb-render-2` trace/veto/shown/hidden); **T6 PASS** (`sb-clock-2`); **T7 PASS** (`sb-builder-full3`, copy into dirty Set); **T8 PASS** (`sb-builder-full3`, `pads-resumed`); **T9 PASS** (clock phase-zero); **T10 PASS** (monotone elapsed); **T11 PASS** (render restoration trace); **T12 PASS** (data + builder deep-copy/hydration evidence).

Builder count: **12 PASS, 0 UNKNOWN, 0 FAIL** for the supplied CP1/UI probe scope. `sb-builder-retain-red` is historical negative evidence, not a final failure. `sb-capture-1` and `sb-wisp-1`/`sb-wisp-plain` provide additional exit-0 playback/recording evidence.

## §3 Gaps and verdict

- T16 remains UNKNOWN/failed for the available sample: full-minute 30 Hz late frames violate the strict threshold; await `perf-final`.
- Physical USB audio, camera, MIDI, venue latency, and long-session stability remain untested.
- This operator UI does not require creative signoff; no approval is inferred.

Verdict: Studio **UNKNOWN**; Builder available evidence **PASS**.

STATE entry: Corrected both matrices to their actual §2 IDs. Studio T1–15/T17 pass; T16 is UNKNOWN from 30 Hz late frames. Builder SB-T1–12 pass on supplied CP1/UI evidence; await `perf-final` for T16.

## §4 Lead follow-up

At 8b65afc the final FULL=1 run of studio-perf.mjs exited 0. The independent review predates this result. In scratchpad/studio/perf-final/studio-perf.json the 60 s closed, cold and warm trials respectively recorded 2/3596, 0/3601 and 0/3601 late at 60 Hz and 3/1799, 1/1800 and 0/1801 at 30 Hz. Billed p95 stayed within 2.4 ms. T16 fails the independent zero-late requirement. Final tally for Studio is 16 pass and 1 fail. No waiver. See agents/hardening.md for follow-up. Builder remains 12/12 in this scope.
