# AV QA: reaction hotkeys (S6)

## TL;DR
- Verdict **PASS on automated scope**, lead waivers below. Matrix §3 (19 rows): 14 PASS, 1 FAIL (waived, M-RG1), 4 UNKNOWN (R5 and C7 wait on the user's M-RK1..3; C5, C6 unjudged by ID → lead: C5 = M-RG5 PASS, C6 = M-RG1 waived).
- Tester re-ran Vitest: 109 files, 1406/1406, exit 0. Recomputed from raw JSON: points-sum ×3 + control, react-keys (11 checks + 4 caught controls), analyser-8hz ruleA (K10). All agree with the lead's verdicts.
- No product bug found. Open items are matrix-text amendments and one unevidenced bad-input mutant (T-RK2d).

## Freshness
- 2026-12-17. Repo HEAD 82a1303 (dev), web tree = 758cde4 (S4.2b merge). Product `web/src` unchanged since daee248 (CP4); only the runner changed.
- The `tester` agent (Haiku 5.5) wrote the content; the lead saved it here (the agent returns its report as its final message).
- Tester commands: `npx vitest run --maxWorkers=4` exit 0; `python3 -I` reads of `scratchpad/overlay-runner/hotkeys-{cp0,cp1,cp3,cp4,cp5,s42b-lead}/`; `git diff daee248 82a1303 -- web`; `git show 04883db -- web/src/camera/points.test.ts`. Lint and tsc: lead record (758cde4, 0/0).

## §1 Results
| ID | Status | Evidence | Note |
|---|---|---|---|
| R1 | PASS | vitest; `hotkeys-cp4/16-react-reach.log`, `17` vs3Caught | |
| R2 | PASS | vitest; `hotkeys-cp4/03–15` (react-8hz, -sum, -level, 4pad), controls caught | T-RK2d at `web/src/gl/post.test.ts:271`; bad-input amendment open (I-2) |
| R3 | PASS | vitest T-RK3, T-RK2b; `hotkeys-cp4/18`; `hotkeys-s42b-lead/01` | |
| R4 | FAIL (waived) | `hotkeys-cp0/m-rg1.log` hold (vs3-mandala own light) | reaction-side R4 PASS: `hotkeys-cp4/20–23`; vitest T-RK4, 4b, 10, T-LG2 |
| R5 | UNKNOWN (user) | vitest T-RK5, 5b, T-MIDI-REG pass | real pad + learn layout = M-RK1, M-RK3 |
| R6 | PASS | vitest T-RK6, 6b, 6c, 5b, 11 | |
| R7 | PASS | vitest T-RK7, 12; `hotkeys-cp4/24-pin`, `25` caught | |
| N1 | PASS | `hotkeys-cp4/01-selftest`; `07–09` overlaySource started | |
| N2 | PASS | vitest T-LG2b, T-LG1 | |
| N3 | PASS | vitest T-LG3b | |
| N4 | PASS | vitest T-LG2c; `hotkeys-cp0/m-rg6.log` | |
| N5 | PASS | `hotkeys-cp1/*`, `hotkeys-cp3/*` ± controls; vitest T-OV-REG, T-PT-REG | |
| C5 | UNKNOWN → lead PASS | `hotkeys-cp0/m-rg5.log` PASS | = M-RG5 |
| C6 | UNKNOWN → lead waived | `hotkeys-cp0/m-rg1.log` hold | = M-RG1 (I-1) |
| C7 | UNKNOWN (user) | vitest T-LG1 (floor 0.39) | needs M-RK1 |
| C8, C9, C10 | PASS | vitest T-RK1m, T-RK6c, T-RK4b | |
| RG3 (T-DOC1) | PASS | `web/src/midi.test.ts:193` | not in matrix YAML (I-5) |

Recomputed: points-sum (`hotkeys-cp5/01–03`, 42bee04) minGap .5, g1/g2/g3/reached/ruleA true, maxSteps 3, 0 errors; control gCaught, minGap .0167. analyser-8hz 4 ≤ max(3, own 4), control maxSteps 6, 94 windows over. react-keys (`hotkeys-s42b-lead/01`, 758cde4) chip press `ours · auto · mid · −kick`, reset `ours · auto · mid`; 4 controls caught.

## §2 Issues
| # | Sev | What | Lead decision |
|---|---|---|---|
| I-1 | MEDIUM | M-RG1: vs3-mandala own light ≥ 4 steps at 1.3 s | waived at CP0 → `agents/hardening.md` (8 vs3 scenes' own light) |
| I-2 | MEDIUM | T-RK2d bad input `cap = Infinity` cannot fail it; the `prev`-forget mutant is not evidenced | waived: the real tick gives ≤ 2 rises per closed 1 s; the cap is caught by the 4 flashGate unit tests; T-OFF1 went RED → GREEN on the prev reset (S2.5). Line in `agents/hardening.md` |
| I-3 | LOW | K10 `own` comes from the same run (partly self-referential) | accepted: the no-press phase precedes the presses, and control 23 fails (6 > 4) |
| I-4 | LOW | matrix says points.test.ts "unedited"; tracking S4.4 widened the import and appended T-PT9 | accepted: additive; tracking owns it |
| I-5 | LOW | T-DOC1, T-RK4h built, not in matrix YAML | accepted: passing |
| I-6 | LOW | stereo fixture marked MISSING; it exists. Amendments A–H not folded into the YAML | accepted: coverage §5 wins (plan `_s`) |
| I-7 | INFO | runner changed after CP4; editorOn mutant text unchanged | CP4 rows hold |

## §3 For the user
- M-RK1: a pad mapped to "kick reaction on/off"; mute the kick for one beat at 174 BPM; judge the return (late → S5.2, GAP 0.4).
- M-RK2: each of the eight keys acts once, with no browser action.
- M-RK3: MIDI learn lists 19 labelled buttons.
