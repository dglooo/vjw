## TL;DR

Independent matrix for A rev 2 live controls. Twelve deterministic checks cover R1–R6 and skeptic findings C1–C6; browser checks use isolated Chrome and local fixtures only. No device, upload, or production run is required.

## Freshness

2026-12-20 · LC-TA · source commit 5ad87f9. Inputs: `thoughts/spec_live_controls.md` §§1–4, `agents/system-designer/design_live_controls.md` §§2–6 rev 2, `agents/architecture-skeptic/challenge_live_controls.md` §§1,4, `agents/research/research_live_controls.md` §§1–5.

## §1 Strategy

Use Vitest for pure parsing, clock, event, admission, and lifecycle contracts; use isolated Chrome replay for compositor pixels, Russian status, and operator flows. Fixtures are `scratchpad/liveframes/live-ru/Start-4.json`, `scratchpad/liveframes/mix-base-compare`, `scratchpad/live-a60`, and `scratchpad/mix-native/trial.mjs`; audio remains local and read-only. Fake clocks are integer milliseconds and seeded event traces are fixed. Browser replay duration is fixture-driven: do not impose a 60 s ceiling because the first real return may occur later. The user must still manually review the illustrated PDF and actual visual quality; this matrix does not certify musical labels or hardware timing.

## §2 Matrix

```yaml
- req: R1
  test: LC-T1
  layer: integration
  fixture: web/src/gl/live.test.ts + seeded mask trace
  bad_input: pin during 1% outgoing/50% incoming fade, then switch to Clean
  expected: one deterministic visible owner; pinned geometry remains, camera and REC are unchanged; release resolves current state
  command: cd web && npx vitest run src/gl/live.test.ts src/gl/post.test.ts
  threshold: 0 duplicate shutters, 0 stale target, 0 camera pixel delta
  owner: frontend-coder
- req: R1
  test: LC-T2
  layer: browser
  fixture: scratchpad/liveframes/live-ru/Start-4.json
  bad_input: set shape duration, smoothness, and FX tempo to 1/2/2x while held and during a light-gated swap
  expected: geometry dwell changes independently from effect motion; latest denied opening retries after wall-time credit; Russian labels and Hold state are visible
  command: ROOT="$ROOT" OUT="$OUT" PORT="$PORT" node "$WT/scratchpad/live-check/geometry.mjs"  # planner §7
  threshold: flash <=3 onsets/s; 0 late frames at 1.00x
  owner: lead
- req: R2
  test: LC-T3
  layer: browser
  fixture: scratchpad/liveframes/live-ru/Start-4.json
  bad_input: selected Set is disarmed, locked, waiting on timecode, or has missing middle row
  expected: «Сет», start/stop, running name, row/total, blocker and direct recovery action distinguish selection from playback; no silent fallback
  command: ROOT="$ROOT" OUT="$OUT" PORT="$PORT" node "$WT/scratchpad/live-check/set.mjs"  # planner §7
  threshold: 0 untranslated live-control labels; 0 unexpected row advances
  owner: lead
- req: R3
  test: LC-T4
  layer: manual
  fixture: scratchpad/liveframes/live-ru/Start-4.json
  bad_input: follow PDF launch, pin, release, seek, align, and second-drop steps with a stuck Set
  expected: every click path names «Кадр камеры», «Маска сцены», «Сет» and recovers without editing stored files
  command: ROOT="$ROOT" OUT="$OUT" PORT="$PORT" node "$WT/scratchpad/live-check/guide.mjs"  # planner §7
  threshold: 100% of listed paths executable; 0 required source edits
  owner: lead
- req: R4
  test: LC-T5
  layer: integration
  fixture: scratchpad/liveframes/mix-base-compare
  bad_input: silent, steady, broadband gain, and marked negative traces
  expected: no synthetic enable fire; no marked-negative advances; raw fire, accepted event, bound edge, and consumer counts are separate
  command: cd web && node ../scratchpad/mix-native/trial.mjs --fixture ../scratchpad/liveframes/mix-base-compare --replay
  threshold: 0 new marked-negative hits; repeat event trace identical
  owner: frontend-coder
- req: R5
  test: LC-T6
  layer: performance
  fixture: scratchpad/liveframes/mix-base-compare + scratchpad/live-a60
  bad_input: optional Return trial at 60/30 Hz, level change, source switch, seek, and analysis disable
  expected: native wins ties; pending evidence is discarded on invalidation; default mode is unchanged; trial adds matches without losing baseline
  command: cd web && node ../scratchpad/mix-native/trial.mjs --fixture ../scratchpad/liveframes/mix-base-compare --cadence 60,30 --repeat 2
  threshold: additional matches >=1; lost baseline matches =0; new negatives =0; billed p95 <=5 ms
  owner: lead
- req: R6
  test: LC-T7
  layer: unit
  fixture: web/src/library.test.ts + web/src/director.test.ts
  bad_input: 0, fraction, exponent, overflow, incomplete input, and Hold passed as a number
  expected: reject invalid values while retaining last valid; 128, 186, 256 round-trip through parse/import/duplicate/reload/runtime
  command: cd web && npx vitest run src/library.test.ts src/director.test.ts
  threshold: 6 invalid cases rejected; 3 exact values preserved
  owner: frontend-coder
- req: R6
  test: LC-T8
  layer: integration
  fixture: web/src/audio/sync.test.ts + deterministic heard clock
  bad_input: CUE during unsettled seek, pause, track switch, missing period, stale callback, and near-end 186-bar row
  expected: CUE captures one heard point/generation; no seek or fabricated kick; stale callbacks cannot clear newer anchor; count has no catch-up burst
  command: cd web && npx vitest run src/audio/sync.test.ts src/director.test.ts
  threshold: 0 stale clears, 0 free bars, 0 audio seeks
  owner: frontend-coder
- req: R1,R6
  test: LC-T9
  layer: browser
  fixture: scratchpad/liveframes/live-ru/Start-4.json
  bad_input: CUE then ×2/÷2, BPM nudge, forward/back seek, stop, and source replacement
  expected: marker and bar count remain honest until explicitly released; status explains unavailable CUE; Set and mask remain playable
  command: ROOT="$ROOT" OUT="$OUT" PORT="$PORT" node "$WT/scratchpad/live-check/cue.mjs"  # planner §7
  threshold: 0 re-entry cuts; 0 catch-up bursts; 0 persisted CUE timestamps
  owner: lead
- req: C1,C2
  test: LC-T10
  layer: integration
  fixture: web/src/gl/post.test.ts + seeded wall-credit trace
  bad_input: three onsets at wall 10.0, release at 10.1 and 11.0, coincident branch openings
  expected: credit remains occupied through 11.0; first eligible retry is strictly after 11.0; one same-frame opening pays once
  command: cd web && npx vitest run src/gl/post.test.ts
  threshold: admitted openings <=3 in every rolling 1 s window; double-charge =0
  owner: frontend-coder
- req: C3,C5
  test: LC-T11
  layer: integration
  fixture: web/src/audio/sync.test.ts + deterministic director trace
  bad_input: CUE at 285.75 s (185.75 bars), pause 10 s, resume callback from prior seek
  expected: atomic rebase preserves 185 completed bars, waits one full bar, clears pause anchor, and ignores stale callback
  command: cd web && npx vitest run src/audio/sync.test.ts src/director.test.ts
  threshold: completed bars =185; early entry =0; stale callback effects =0
  owner: frontend-coder
- req: C4,C6
  test: LC-T12
  layer: browser
  fixture: scratchpad/liveframes/live-ru/Start-4.json + scratchpad/live-a60
  bad_input: accepted Return, scene replacement at +0.7 s, muted/busy target, and A→missing B→C→A navigation
  expected: one source-generation permit yields at most one start; badge reports authored row, resolved playable row, skipped entries, restart/unavailable target distinctly
  command: ROOT="$ROOT" OUT="$OUT" PORT="$PORT" node "$WT/scratchpad/live-check/set.mjs"  # planner §7
  threshold: Set advances <=1 per accepted event; deferred tail starts =0; ambiguous destination statuses =0
  owner: lead
```

### Gaps

Hardware labels, desk latency, true human musical-return labels, and subjective visual approval remain manual-only. No test can prove those from local fixtures.

## §3 Coverage

Planner LC-P acceptance mapping is complete: R1 → LC-T1/T2/T9/T10; R2 → LC-T3/T12; R3 → LC-T4 plus lead rehearsal; R4 → LC-T5; R5 → LC-T5/T6/T12; R6 → LC-T7/T8/T9/T11. Skeptic findings map C1/C2 → LC-T1/T10, C3/C5 → LC-T8/T11, and C4/C6 → LC-T12. Steps S1.1–S6.1 are represented by LC-T1/T2/T10, T3/T7/T12, T8/T9/T11, T1/T2/T9/T10, T5/T6/T12, and T2/T3/T4/T9/T12 respectively. Browser commands now use the executable worktree runner contract in planner §7; Vitest commands use real `web/src` paths. Verdict: COVERED for planned local evidence; hardware, desk latency, musical labels, and subjective visuals remain manual-only.

STATE entry: LC-TA matrix drafted at 5ad87f9: 12 checks map R1–R6 and C1–C6; no execution performed. Lead should review runner paths, then hand LC-T1–T12 to planner/coders.
