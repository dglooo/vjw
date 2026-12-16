# Plan: camera point tracking · part j: steps S3.3, S3.4 (CP3, the points lane 2 of 2)

Step S3.5 (conditional) is in part `_j2`.

### S3.3 [x] `camera.ts`: the second `Lane`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a points host takes a clone of each shown frame while `need() > 0 && cam.live` (design `_f`; rev 2 `_response_e`, `_response_h`).
- **Files:** `web/src/camera/camera.ts`, `web/src/app.ts` (the `__cam` line, :416).
- **Behaviour** (`P` = the module `points.ts`):
  - `export const pts = P.create()`; `camPts` and the two `camHost` fields of the CP3 contract.
  - A second record `ptsLane: Lane`: `wanted: () => need() > 0 && cam.live`; `spawn` = a `SegmentWorker` with `init { model: 'points', delegate: 'CPU', fam: HANDS | FACE, script: camHost.ptsScript, fault: camHost.ptsFault }`, counted in `camPts.hosts`; `onData: onPoints`; `onStop: () => P.stop(pts)`; `onFail: (why) => (camPts.error = why)`. `cam.error` stays the mask's.
  - `ready` with `edges` → `P.setEdges(pts, …)`.
  - `onPoints(h, m)`: read `h.sentAt` before it is cleared (:333, :351); `P.step(pts, m, sentAt / 1000, cam.w, cam.h)`; push `camPts.ts`, `camPts.ms`; mark the points fresh (S4.3 reads the mark).
  - `upload()` (:486): the frame rule becomes `route(mask.slot, ptsLane.slot, ALIGN)`. "Any ready host" makes the `VideoFrame` exist. The points host gets `{ type: 'frame', frame: vf.clone(), run }` only when `route().points` and `run = P.runBits(need(), profile, k++)` is not 0. Each lane keeps today's RECYCLE rule for its incoming host (:499, :502).
  - `tick()` (:406): `life()` for both lanes; `P.tick(pts, now / 1000, dt)` on every render frame, before the early return; the early return only when both lanes are `idle()`.
  - `__cam` gains `pts` and `idle`.
  - With the switch off none of this runs: `need()` = 0, so the lane is never wanted.
- **Tests:** none new in node (T-LANE7–9 and the `points.ts` tests pin the logic).
- **Done:** GATES. In the coder's worktree: RUN `lane-pin --capture` exit 0. One browser check on `?debug` with the fake camera: `u = await import('/src/camera/users.ts'); u.setPoints(true); u.usePoints(3)` → `__cam.pts().frames` rises, `__cam.pts().error` is null; `u.setPoints(false)` → `__cam.idle()[1]` is true within 1 s. The report gives the worker ms p50 / p95 and one frame-time number.
- **Depends:** S2.5, S3.1, S3.2. **npm deps:** none. **Donor:** none.
- **Changed during implementation:**
  - No fresh mark yet. Nothing in S3.3 reads it, and `noUnusedLocals` rejects a variable that is only written. S4.3 adds it (`let ptsFresh`, set in `onPoints`) in the same diff as its reader.
  - `P.tick(pts, now / 1000)` has no `dt` argument: `points.ts` `tick(s, now)` takes none.
  - The S2.2 open item is handled in `onPoints`. A family that is not in `need()` is not run again (`runBits`), so on each reply its slots read lost: `P.ran(slot, false, t)`. They fall after GRACE through the gate. On Light the face skips frames but stays in `need()`, so this rule never touches it. Browser check, synthetic arm: the face falls in 485 ms after the FACE claim drops, the hands fall in 509 ms; the kept family stays at `on` 1 and the lane stays up.
  - `onPoints` also clears `ptsLane.failAt` on a good reply (the `Lane` contract, as `onMask` does). Without it, `life()` calls `onStop` 1 s after any failure, while the respawned host is healthy. A reply that arrives while `cam.w` is 0 (the stream stopped) is not stepped, because a frame size of 0 makes NaN points.
  - `camHost.ptsFault` follows the rule of `camHost.fault`: a fault hits one host, `dead` hits every host. RECYCLE's incoming points host gets `run = need()`. `camPts.error` is not cleared by a good reply (S4.1 adds the clear with `ptsError`).
  - A shared `host()` helper in `camera.ts` wires each worker for both lanes (init, `accept`, `onerror`). The mask lane is unchanged: `lane-pin --capture` PASS. In `app.ts` the import line changes too (`camPts`, `lanesIdle`).

### S3.4 [x] Runner row `points-rate`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** rule S-R1 as a permanent row on the product lane (rev 2 `_response_d` item 4).
- **Files:** `web/scripts/overlay-runner.mjs` only.
- **Behaviour:** one `ROWS` entry, fixture `tracking`. Scene `builtin:emerald-gate` held (a mask user: ALIGN applies). Profile Light; the governor's scale pinned (`--pin`, default .75). `open()`'s module list gains `/src/camera/users.ts`.
  - Arms off → on → off in one page load, `--arm` seconds each (default 60), after a 10 s warm-up. On = `setPoints(true)` + `usePoints(3)`; the arm starts 3 s after the first points message. Mask fps from `camMask.ts`, picture fps from `camStat.at`.
  - `sr0`: the two off arms differ by ≤ 1 fps (mask and picture). Void → BLOCKED (exit 2).
  - `sr1`: mask fps (on) ≥ the mean of the off arms − 1; the same for picture fps.
  - `lossAlone` (PP12): `camHost.ptsFault = 'glloss@30'`, release, claim again → `camPts.error` names the lost context; `camPts.hosts` rises by 1; `cam.error` stays null; `camMask.hosts` does not rise.
  - `idleAfterStop` (last): a camera stop → both entries of `__cam.idle()` are true within 1 s.
  - Reported: points fps, worker ms p50 / p95, the time from the claim to the first points, `uptime`.
  - Shared helpers: `inBrowser` gains an optional `fixture` (default `person`); `parseArgs` gains `arm`, `pin`.
  - `tracking()` remakes `scratchpad/cam/tracking.mjpeg` when it is missing. With `scratchpad/tracking-clip/dl/` empty it fetches the two CC0 clips first (the `person()` pattern; URLs: `agents/research/_adhoc/tracking_clip_2026-12-16.md`).
- **Tests:** no Vitest test. `sr0` is the row's own void rule.
- **Done:** GATES. RUN `selftest`, `smoke` exit 0. RUN `points-rate --arm 15` exit 0 or 2 in the coder's worktree (the rates are the lead's, at CP3).
- **Depends:** S3.3. **npm deps:** none. **Donor:** none.
- **Spike port:** `git show 18d7e99:web/scripts/overlay-runner.mjs`: `tracking()`, `SEGS`, `TRACK_LICENSE`, the arm math of `ptsRate`, `ptsLoss`. Not `PT_ROWS`, the raw log, `pts-look`, `pts-filter`, `pts-recycle`.
- **Changed during implementation:**
  - `uptime` is reported as `load` on each arm: `loadAvg()`, the 1-min load average (the style of `lane-pin` and `overlay-cost`).
  - A void `sr0` sets the row's `blocked` (the reason, with the off-arm spread), and `checks.sr1` is null. The runner's verdict reads `report.blocked` before the checks. A void run therefore keeps its whole JSON (arms, `lossAlone`, `idleAfterStop`) and exits 2.
  - The row waits for the app's compile-all (`lane-pin`'s two lines). Before the warm-up it requires a mask user and a person mask (`lane-pin`'s guards; else BLOCKED). Without these guards, a mask lane that never served would pass `sr0` and `sr1` at 0 fps. The track loops (`overlay-cost`'s rule): the WAV is about 25 s, shorter than one arm.
  - `lossAlone`: the last off arm already released the points. The row sets `ptsFault` and then claims ("release, claim again"). "`camPts.hosts` rises by 1" is read as `lane-pin` throw30's `moreHosts`: from the faulty host's spawn to the respawn's first points. The check also requires `camPts.error` to be null before the fault.
  - `tracking()` writes no `tracking.segments.json`: no row reads it, and `SEGS` holds the same table. Only a missing `tracking.mjpeg` triggers a remake. Each missing clip is fetched from `CLIP_URL` into `scratchpad/tracking-clip/dl/` (`.part`, then rename). Verified: the fetched clips and the remade mjpeg are byte-identical (sha256) to the researcher's and the spike's files.
  - The XNNPACK INFO line is skipped by exact text in `inBrowser`'s console handler (all rows). `opt` reaches the row through `inBrowser`.

### S3.4b [x] `points-rate`: each on arm against its two off neighbours
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the row's verdict survives the slow drift of the mask fps in one page load (lead decision 2026-12-16, after the CP3 runs on 48db18f).
- **Reason:** the mask fps drifts over minutes in one page load (the lead's runs, off / on / off: 17.85 / 19.98 / 23.59 with 60 s arms; 23.42 / 26.23 / 28.01 with 83.4 s arms). S3.4's `sr0` (the two off arms ≤ 1 fps apart) voided every run, while the on arm sat near the mean of its two off arms each time.
- **Files:** `web/scripts/overlay-runner.mjs` only.
- **Rule:**
  - Arms off → on → off → on → off in one page load, after the 10 s warm-up. The `--arm` default is one loop of the tracking clip: `PTS_ARM` = 1251 frames / 30 fps = 41.7 s, summed from `SEGS`. Each arm sees every frame once.
  - `srJudge(arms)`: each on arm against the mean m of its two neighbouring off arms, for mask fps and for picture fps.
  - `sr0` (void → `blocked`, exit 2): an on arm's two neighbours differ by > 30 % of m (`PTS_VOID`), in mask or picture fps (S3.4's S-R0 read both). Gross noise only: a linear drift cancels in m.
  - `sr1`: on ≥ m − max(1 fps, 5 % of m) (`PTS_TOL`), mask and picture. S-R1 holds when both on arms hold.
  - Each on arm reports `mask` and `pic`: `delta` (on − m), `tol`, `spread` (the neighbours' difference / m), `void`, `holds`. Each arm keeps its `load`.
  - `lossAlone` and `idleAfterStop` are unchanged, after the last arm.
- **Tests:** `selftest` gains the check `srJudge`: a hold by the 5 % tolerance only (m 30, delta −1.2), a cost that fails (delta −11.5), a void (picture neighbours 31 / 12). Three mutants (tol = 1, void never, holds always) each fail it.
- **Done:** GATES. RUN `selftest` exit 0. RUN `points-rate --port 5196` exit 0 or 1 (not 2).
  - Coder run on 69c2cbe: PASS, exit 0. Mask fps per arm 29.9 / 29.25 / 23.26 / 22.1 / 18.39 (this time the fps fell over the page load). On-arm deltas +2.67 and +1.27, tolerances 1.33 and 1.04, spreads .25 and .23 (void at > .30).
