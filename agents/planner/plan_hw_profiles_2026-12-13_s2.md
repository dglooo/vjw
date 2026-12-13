# Plan HW profiles: step S2
Part of `agents/planner/plan_hw_profiles_2026-12-13.md`. Contract: `plan_hw_profiles_2026-12-13_cp.md`, CP1.

### S2 [x] wiring: renderer string, override key, governor range, badge button
Invoke the `ponytail` skill (full) before writing code.

- **Goal:** the app detects the profile at every start, runs the governor inside its range, shows the profile, and flips it on one click.
- **Files:** `web/src/gl/caps.ts` and `web/src/gl/caps.test.ts`, `web/src/store.ts`, `web/src/app.ts`, `web/src/ui/Overlay.tsx`. `web/src/ui/overlay.css` only when the button needs a style reset (at most 8 lines).
- **Depends on:** S1. **New npm deps:** none. **Donor code:** none.

**Exact behaviour**
1. `gl/caps.ts`: `rendererOf(gl)` returns the GPU's renderer string. Order: the `UNMASKED_RENDERER_WEBGL` value of `WEBGL_debug_renderer_info`, when the extension exists and the value is not empty; else `gl.getParameter(gl.RENDERER)`; else `''`. It never throws: a lost context reads `null`. The pattern is at `camprobe.ts:104-105`.
2. `export const renderer = rendererOf(gl)`, beside `caps` (L93): read once per start. It is not a field of `Caps`. The contract sends `caps` to a remote AI, and the renderer string stays on the page (design rule 1.1).
3. `store.ts`: `UiSnapshot` gains `profile: Profile` and `profilePicked: boolean`. The first snapshot holds `'light'` and `false`.
4. `app.ts`, beside `QUALITY_KEY` (L44): `const PROFILE_KEY = 'vjw.profile'`.
5. `app.ts` L183: `startProfile(localStorage.getItem(PROFILE_KEY), renderer)` gives `profile` and `picked`. The governor becomes `createGovernor(PROFILES[profile])`. Then `store.patch({ profile, profilePicked: picked })`. The start writes nothing to the key.
6. `app.ts` exports `switchProfile()`:
   1. While REC runs (`store.getSnapshot().recording`), it returns and changes nothing, as `KeyQ` does (L328).
   2. `flipProfile(profile, renderer)` gives the new `profile` and `picked`.
   3. When `picked` is true: `localStorage.setItem(PROFILE_KEY, profile)`. When it is false: `localStorage.removeItem(PROFILE_KEY)`.
   4. `governor.reset(PROFILES[profile])`. Then `store.patch({ profile, profilePicked: picked })`.
   5. It does not call `measure()`: the canvas does not depend on the profile.
7. No keyboard key. The `KeyQ` case (L327-334) is not edited: its `governor.reset()` keeps the profile's range.
8. `ui/Overlay.tsx`, the status group (L345-348): one `<button type="button" className="profile">` between the `compiling` span and the badge span. Text: `profileWord(s.profile, s.profilePicked)`. `onClick={switchProfile}`. `disabled={s.recording}`.
9. The button's `title`, with the profile's own word and the other's. Auto: `Hardware profile: Light, detected. It sets the 60A render scale range. Click for Full.` Hand pick: `Hardware profile: Full, picked by hand. Click for Light.` Both end with ` GPU: <renderer>` (import `renderer` from `../gl/caps`).
10. The button looks like the badge text: the group's font and colour, a pointer cursor, a hover state. It fades with the idle bar as its siblings do (`overlay.css` L291-309).

**Vitest tests to write** in `web/src/gl/caps.test.ts`

| ID | Test |
|---|---|
| T-HW9 | `rendererOf` on a fake `gl` in T-CAPS2's style (L16-25). (a) The extension answers `{ UNMASKED_RENDERER_WEBGL: 37446 }`, and `getParameter(37446)` answers row 12's string: the result is that string. (b) No extension, and `getParameter('RENDERER')` answers `WebKit WebGL`: the result is `WebKit WebGL`. (c) The extension exists, and both reads answer `null`: the result is `''`. |
| T-HW10 | `renderer`, read at import from the file's mock context (L7), is `''`. T-CAPS1 stays unchanged: `caps` holds its 6 keys and no renderer. |

`app.ts` gets no unit test: its logic is S1's pure functions (T-HW3, T-HW4, T-HW7).

**Done-check**
1. `cd web && npm run lint && npm run typecheck && npm test`: exit 0.
2. One targeted browser check on the coder's dev port (headless Chrome on the M4; a scratch script under `scratchpad/hw-profiles/` is allowed). Mode 60A, empty storage:
   1. The button reads `Light`. For 5 s the badge's scale never reads above `0.75×`.
   2. Click: `Full*`. `localStorage['vjw.profile']` is `'full'`. The badge's scale reads above `0.75×`.
   3. Reload: `Full*`.
   4. Click: `Light`. The key is `null`.
   5. In a 1920x1080 viewport at DPR 1 the stage canvas is 1920x1080.
3. Report one frame-time number (the GPU ms of one scene in 60A). It is a report, not a gate.

**Drift from S2:** none in the product rules. `overlay.css` untouched: the shared `.bar button` rules already give the group's font and colour, the pointer, the hover and the disabled state, and the idle rule (L304) fades the button with the badge (opacity 1 → 0 measured, `fade.mjs`). Code and test side only:
1. The start's result is named `boot` in `app.ts`: `first` already names the start playlist (L122).
2. T-HW9 (a) also answers `RENDERER: 'WebKit WebGL'`, so the unmasked string must win, not merely be read. One more row: an empty unmasked string falls through to `RENDERER` (behaviour 1, "not empty").
3. T-HW10 also asserts `caps` has no `renderer` key (T-CAPS1's `toEqual` already holds it).

Browser check (headless Chrome on the M4, `scratchpad/hw-profiles/s2/check.json`): renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)` (row 12). (1) `Light`, 5 s of badges all `0.75×`. (2) `Full*`, key `full`, `1.00×`. (3) Reload: `Full*` before and after Start. (4) `Light`, key `null`, `0.75×`. (5) 1920x1080 at DPR 1: canvas 1920x1080. CP1 demo 5: the button is disabled while REC runs. Frame time (report): `Martin - disco mix` GPU 2.0 ms at Light 0.75×, 4.0 ms at Full 1.00×.
