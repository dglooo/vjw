# Plan — reaction hotkeys, part i: step S2.3 (the two funnels)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S2.3 [x] `reactions.ts`: the funnels `apply` and `vs3`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** R1 on ours, vs2 and vs3; R7 at rest; the two mutes multiply (design `_f`:28-31 and :40-41, `_c`:37-45, `_d`:11).
- **Files:** `web/src/reactions.ts`, `web/src/reactions.test.ts`.
- **Behaviour:**
  - `apply(s, out)`, funnel 1:
    - at `s.rest`: no write at all (R7);
    - else, for each reaction whose `g` is not 1 and each id of its `src` row that `out` already has (`Object.hasOwn`): `out[id] *= g`;
    - it never creates a key; it returns `out`.
  - `vs3(s, v, out)`, funnel 2:
    - at `s.rest`: it returns `v` itself (R7);
    - else `Object.assign(out, v)`, then each field of each row × its `g`; it returns `out`;
    - `bands` and `specHi` stay shared by reference (a raw spectrum: out of scope, design `_c` C1).
  - A reaction never writes `settings.mute` or `sens` (design `_c`:38-41). The module has no access to them.
- **Tests** (`reactions.test.ts`; matrix §2):
  - **T-RK1:** per reaction at `g` 0: its `src` ids and its `vs3` fields read 0; every other id is bit-equal; no new key appears.
  - **T-RK7:** with no press, `apply` writes nothing (count the writes) and `vs3` returns `v` itself. Third clause, changed (matrix note 2, part `_r`): `boundStep` on the sources after `apply` at rest is bit-equal to `boundStep` on untouched sources.
  - **T-RK8:** the real `gain()` (`bind.ts:101`), then `apply`. M on and the reaction muted: 0. Either one alone: 0. Both off: the value. `reset` leaves the `mute` list alone.
  - **T-RK9:** after a `tick` with `analyser: 'off'` and a reaction at `g` 0, `apply` leaves every reaction id identical (rule 5).
  - **T-RK1e** (real code): a binding on a kick-row id through `boundStep` (`gl/post.ts:72`) with its `donorChain` (`fx/syn.ts:112`), at mix w = 0, 0.5 and 1. At `g` 0 the input reads its minimum. As `g` falls in steps of 0.01 the value never rises. Then `hear()` (`audio/vs3.ts:141`) on the output of `vs3()`, and the host's `signal()` (`vs3/host.ts:49`): at `g` 0 the muted level reads 0.
- **Done:** GATES. Mutants named in the report: a row that zeroes another reaction's id; the `Object.hasOwn` guard removed; a `vs3` that copies at rest; a funnel that skips the mute (`hear()` reads the raw level).
- **Depends:** S2.2 (rule 5 sets `rest`). **LOCK:** none.
- **npm deps:** none. **Donor:** none.

**Changed during implementation:**
- G3 (matrix §4): `hear()` and `signal()` import in Vitest, so both halves of T-RK1e run and none is left to `react-reach`. `signal()` needs one stub: `vi.mock('./gl/engine', () => ({ fullscreenProgram: () => () => {} }))`, because `gl/engine` takes the page's canvas at import (`vs3/host.test.ts` stubs it the same way). `three/host` needs none.
- T-RK8: `reset` takes no settings, so "leaves `mute` alone" is checked on frozen settings (a write throws) through `reset` and `keyA`, the only call that takes them.
- T-RK1 and T-RK1e take their expected values from the test's own `B1` and `HEARD` tables, never from `REACT`: a table mutant (a row that zeroes another id) fails them, not only T-RK6.

Notes:
- If `signal()` or `hear()` does not import in Vitest, T-RK1e keeps its `boundStep` half, the report says which half is missing, and S4.2's row `react-reach` carries that check (matrix G3).
- The design's assumption stands closed by the skeptic: every id of §B1 is rewritten each frame before `gain()` (`_response_m`:44). So `apply` may multiply in place.
