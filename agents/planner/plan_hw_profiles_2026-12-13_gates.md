# Plan HW profiles: the lead's gates, harness work, gate record
Part of `agents/planner/plan_hw_profiles_2026-12-13.md`.

## Lead gates
After each merge into `dev`: `cd web && npm run lint && npm run typecheck && npm test && npm run build`. Record the commit SHA and the exit codes. Vitest was 1185/1185 at `20c2983` (STATE HEAD L13). Each step adds tests and removes none.

| Gate | When | What |
|---|---|---|
| G-S1 | after S1 | The four commands. No harness run. |
| G-CP1 | after S2 | The four commands, then the harness work below. |
| G-CP2 | after S3 | The four commands. The G10 contract harness `ask102.mjs`: exit 0. |

**Harness work at G-CP1** (scratch work the lead does; scope item 6, skeptic C5):
1. Pin the profile. Add `localStorage.setItem('vjw.profile', 'full')` to two init scripts: `scratchpad/gpu-engine/pin.mjs` beside L56, and `open()` in `scratchpad/donor-mode/lib.mjs` (L24; H2 imports it, `h2.mjs:13`). With the pin the range is .6-1, which is today's.
2. Run on an idle machine with no other browser open.
3. PIN: 33/33 against `pin.pre.json`. PIN runs 60-full at 1920x1080, DPR 1 (`pin.mjs:56-58`). The canvas rule and the profile do not act there, so a new hash is a FAIL. It goes to the coder.
4. H2 rows legacy, post and camera (or `g9.sh` for all rows): rule (a) must PASS. H2 runs 60A at 1728x1117, DPR 2 (`lib.mjs:26`). Its canvas moves from 1728x1118 to 1790x1156, which is 7 % more pixels. This is the only change H2 can see.
5. If rule (b) flips while (a) passes: rerun that row once, idle. If it stays, take one new base on this commit and record it (design gap G4: 60A bases move with the canvas rule).
6. The un-pinned default on the M4 is Light. S2's browser check proves it.

Notes:
- ⚠️ Assumption, needs confirmation: `ask102.mjs` does not assert the exact key list of `limits` (not read). If it does, the lead adds `profile` to the harness.
- Push to `master` only after G-CP1 is PASS: S1 alone already changes the 60A canvas.
- At close the lead writes: one line in `agents/hardening.md` (C8: the scale at REC start holds until the stop); the backlog item "resolution per machine" as closed (design L82); a note to the user that Light does not thin points (C6).

## Skeptic notes for the planner (recheck, "Lead arbitration items" 4)
- The `app.ts` references are re-anchored at `0386265`: L44, L183-186, L327-334, L479-484, L688.
- `design_milkdrop.md` L404 needs no update. The governor rule is not built, so "it never reads `gpuMs`" stays true.
- C21 is applied: `RTX ` replaces `GeForce RTX` and `RTX A`. C20 is out of scope.

## Gate record
The lead fills this table. UNKNOWN is never PASS.

| stage | status | reviewer | evidence | waiver |
|---|---|---|---|---|
| S2 skeptic | PASS (by arbitration) | architecture-skeptic, lead | `skeptic_hw_profiles_2026-12-13_recheck.md` (verdict BLOCKED on C17); C17's subject (the GPU-evidence rule) split out to the optimisation epic, so C17 is void, not waived | lead 2026-12-13 |
| S3 spike + user | N/A | lead | no spike planned; the design sets no user gate | |
| S4 coverage | UNKNOWN | test-architect or lead | T-HW1 to T-HW12 (`_s1_tests.md`, `_s2.md`, `_s3.md`); the mapping in `_accept.md` | |
| S5 build, G-S1 | PASS | lead | 5004ffa: lint 0, tsc 0, vitest 1193/1193 | |
| S5 build, G-CP1 | PASS | lead | 3069197: lint 0, tsc 0, vitest 1195/1195, build 0; `gate.sh gcp1 post preview camera` with `vjw.profile = full` pinned (pin.mjs + lib.mjs): PIN 33/33, H2 legacy (b on) / post / preview / camera PASS; idle machine (load 5) | |
| S5 build, G-CP2 | PASS | lead | 04049c7: lint 0, tsc 0, vitest 1196/1196, build 0; `g10.sh gcp2`: e2e-ai, ask102, put103, ver104, still.mjs exit 0; marks identical | |
| S6 gates + AV QA | UNKNOWN | lead (runner), tester | PIN 33/33; H2 rows with `vjw.profile = full`; a new base, if taken | |
| S7 user | UNKNOWN | the user | CP1 demo, steps 1 to 7 (`_cp.md`) | |
