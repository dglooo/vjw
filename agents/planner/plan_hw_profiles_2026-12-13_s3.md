# Plan HW profiles: step S3
Part of `agents/planner/plan_hw_profiles_2026-12-13.md`. Contract: `plan_hw_profiles_2026-12-13_cp.md`, CP2.

### S3 [x] one cap at the reference size; the contract names the profile
Invoke the `ponytail` skill (full) before writing code.

- **Goal:** `checkScene` judges the memory cap at the fixed 1920x1080 on every machine. The AI contract reports the profile in one field.
- **Files:** `web/src/library.ts` and `web/src/library.test.ts`; `web/src/contract.ts` and `web/src/contract.test.ts`; `web/src/editor/Shader.tsx`. Call site only: `web/src/ai-docs.test.ts`. Docs: `docs/ai-shader-guide.md` and its copy `web/public/ai/shader-guide.md`.
- **Depends on:** S1 (`DRAW_REF`, `Profile`) and S2 (`store.profile`). **New npm deps:** none. **Donor code:** none.

**Exact behaviour**
1. `library.ts`, `appKnown()` (L119-122): `size` is `DRAW_REF`, a static import from `./fx/toy`. Remove `import('./gl/engine')` from its `Promise.all`: `shotSize` was its only use there. Update the comments at L113 and L115-118: "the reference draw size", not "the shot's size".
2. Not edited: `check.ts`, `gl/live.ts`, `BUFFER_BYTES_MAX`, `POINTS_MAX`. `create` and `resize` keep judging at the actual draw size (design rule 4.3). No code reads the profile for a cap, so the switch never moves it (design rule 5).
3. `contract.ts` (L78-81): the signature becomes `contract(known, caps, profile: Profile)`. `limits` gains `profile` as its last key. There is no `limits.scale` (the lead: one field). The doc comment (L72-77) gains: `profile` is this machine's hardware profile, a read-out and not a validity limit.
4. `editor/Shader.tsx` L335: pass `store.getSnapshot().profile` as the third argument.
5. `docs/ai-shader-guide.md` L327, the `contract.limits` sentence. The text for `drawSize` becomes: "1920x1080, the reference draw size, the same on every machine: a buffer without its own size counts at it". Add: "`profile` (`light` or `full`: the hardware profile of the machine that previews; it sets the render scale range and changes no limit, so a scene valid on one machine is valid on the other)".
6. Copy the guide, from `web/`: `cp ../docs/ai-shader-guide.md public/ai/shader-guide.md`. `ai-docs.test.ts` (L22-25) checks the copy.
7. The public skill repo is not part of this step.

**Vitest tests to write**

| ID | Test |
|---|---|
| T-HW11 | `contract.test.ts`, T-CON1 (L27, L38): call `contract(KNOWN, CAPS, 'light')`. The expected `limits` gains `profile: 'light'`; `drawSize` stays `[1920, 1080]`. One more line: `contract(KNOWN, CAPS, 'full').limits.profile` is `'full'`. |
| T-HW12 | `library.test.ts`: `(await appKnown()).size` equals `DRAW_REF`, that is `[1920, 1080]`. Add `vi.mock('./app', () => ({ settings: { get: () => ({ custom: [] }) } }))`. The file's `./gl/engine` mock (L15) has no `shotSize`, so a return to the live size fails this test. |

- `ai-docs.test.ts` L32: add the third argument `'light'`. Its assertions do not change.
- If the `./app` mock breaks another test of `library.test.ts`, put T-HW12 in a new file `web/src/library.known.test.ts` with that file's four mocks (L15-18) and the `./app` mock.

**Done-check**
1. `cd web && npm run lint && npm run typecheck && npm test`: exit 0.
2. `git diff --stat` lists no change in `web/src/check.ts`, `web/src/gl/live.ts` and `web/src/quality.ts`.
3. One targeted browser check in an 800x600 window, mode 60A. In the page, as `scratchpad/vs3-engine/h2.mjs` L29-30 imports a module: `(await (await import('/src/library.ts')).appKnown()).size` is `[1920, 1080]`.

**Drift from S3:** none in the product rules. `check.ts`, `gl/live.ts` and `quality.ts` are untouched. Text and test side only:
1. The guide writes `1920 × 1080` (its own prose form, § 7 L160), not `1920x1080`. `profile` follows `postFlashBinds`, the contract's key order.
2. T-HW11's extra line is `expect(contract(KNOWN, CAPS, 'full').limits).toEqual({ ...c.limits, profile: 'full' })`: `profile` is `'full'`, and every other limit equals Light's (the guide's "changes no limit"). T-CON1's title names T-HW11.
3. T-HW12 stays in `library.test.ts`: the `./app` mock broke no other test. It fails on the old `appKnown` (library.ts at dev HEAD: 1 failed).
4. The `contract()` doc comment is reflowed around the new `profile` clause.

Browser check (headless Chrome on the M4, `scratchpad/hw-profiles/s3/check.json`, this worktree's dev server :5191): 800x600 at DPR 1, mode 60A (`vjw.quality` null), profile `light`: the shot is 600x450, `appKnown().size` is `[1920, 1080]`. With G open, `POST /__ai/call { what: 'contract', refs: false }` answers `limits.drawSize` `[1920, 1080]` and `limits.profile` `light` (the CP2 demo 2). No page error.
