# Plan: camera point tracking · part j2: step S3.5 (CP3, conditional)

### S3.5 [ ] CONDITIONAL: one rung of the S-R1 ladder
Dispatch only if `sr1` fails at CP3, or S0.0 failed after S2.5 merged.
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the first rung that holds (rev 2 `_response_j`, "S-R1 ladder"). One rung per dispatch, measured again each time.
- **Files:** `web/src/camera/points.ts` + `points.test.ts` (`runBits`). Rung 2 also `web/src/camera/segment.worker.ts` and `web/src/camera/camera.ts`.
- **Behaviour:**
  - Rung 1: the face on every 2nd lane frame beside hands, on every profile.
  - Rung 2: `numHands 1` (an `init` field of the points worker).
  - Rung 3: every family on every 2nd shown frame (`runBits` gives 0 on odd `k`).
- **Tests:** P-RB1 with the new table.
- **Done:** GATES; the lead's RUN `points-rate` exit 0 on an idle M4. No rung holds: BLOCKED. The lead decides: points on Full only, or lever L6 (a half-size frame; back to the designer).
- **Depends:** S3.4. **npm deps:** none. **Donor:** none.
