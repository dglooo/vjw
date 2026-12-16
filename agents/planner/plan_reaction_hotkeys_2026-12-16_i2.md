# Plan — reaction hotkeys, part i2: step S2.4 (`frame()` and the reach contracts)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S2.4 [x] `reactions.ts`: `frame()` (D4) and the reach contracts
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the natives' band levels answer the bass and lead keys (D4, design `_response_h`:5-30). Three contracts pin the reach and its limits: milk-sync (C8), limit L1 (C9), tunnel (`_response_k`:11-30).
- **Files:** `web/src/reactions.ts`, `web/src/reactions.test.ts`.
- **Behaviour:**
  - `frame(s, f, out)`:
    - at `s.rest` it returns `f` itself (R7);
    - else `out` = a shallow copy of `f` with its own `energy` object and its own `level` and `att`: `bass` × g(bass); `mid` and `treb` × g(lead);
    - `bands`, `onsets`, `lastOnset` and `sync` stay shared;
    - no allocation per frame: `out` and its `energy`, `level` and `att` objects are the caller's.
  - The onset reads stay out (design `_response_h`:20-24): `Onset` has no kick or snare label, and a muted onset would be a step.
- **Tests** (`reactions.test.ts`; matrix §2):
  - **T-RK12:** at g(bass) 0, `level.bass` and `att.bass` read 0, and `mid` and `treb` are bit-equal. The same for lead on `mid` and `treb`. At rest the result `=== f`. `bands` and `onsets` keep their reference.
  - **T-RK12e** (real code): tunnel's uniform builder (`scenes/tunnel.ts:81-82`) on the scaled frame gives `uBass` 0.
  - **T-RK1m** (the real `createMix()`, `milkdrop/levels.ts:17`): after `apply` at kick `g` 0, `val[0]` falls by HIT × the kick level, within 1e-6. Bass and snare likewise. The lead key changes no `val`.
  - **T-RK6c** (limit L1, derived): for each name of `SYN` (`fx/syn.ts:51`), call its raw with a `Sources` object that records its reads: that is the name's ours feed. Compare the `REACT` row of the feed with the row of the name itself. The names where the two differ must equal these 6 exactly: `syn_Level`, `syn_MidLevel`, `syn_MidPresence`, `syn_MidHighPresence`, `syn_HighPresence`, `syn_BassExpoCurve` (design `_b`:32-38, `_response_k`:24-26).
- **Done:** GATES. Mutants named in the report: a `frame()` that copies at rest; a bass key that scales `mid`; a lead key that changes a milk `val`; one L1 name removed from the expected list.
- **Depends:** S2.3. **LOCK:** none.
- **npm deps:** none. **Donor:** none.

**Changed during implementation:**
- The ⚠️ assumption holds: `scenes/tunnel.ts` and the real `createMix()` import and run in Vitest (the `gl/engine` mock already in the file). T-RK12e, T-RK1m and T-RK6c all ran; the G3 fallback (a tunnel built-in in S4.2's `react-reach`) is not needed.
- T-RK12e reads the uniforms through the file's `gl/engine` mock, which now records each fullscreen draw's uniforms (`vi.hoisted`). It also pins a control (the raw frame reads `att.bass` and `level.treb`) and the lead key's `uTreb` 0, from the same probe.
- T-RK1m: the bass key's fall is BODY (0.6) × max(sub, reese), not HIT × a level (`milkdrop/levels.ts:31`); kick and snare fall by HIT (1.9) × their level. `HIT` and `BODY` are literals in the test (levels.ts does not export them and is out of scope), so a retune there fails T-RK1m on purpose.
- T-RK6c: a SYN name's ours feed is its binding's `source` (27 of the 48 names), or the ids its raw reads from the recording `Sources` (9 raws; only `syn_BassExpoCurve` and `syn_Intensity` read any). Clocks, the value, the target and the textures have no feed and cannot differ.
- Extra case beside T-RK12: with the analyser Off (rest, g held at 0) `frame()` returns `f` itself (rule 5).

Notes:
- ⚠️ Assumption, needs confirmation (design `_response_m`:39; matrix G3): the tunnel builder and `createMix()` import in Vitest. If one does not, the coder leaves that test out, says so in the report, and S4.2's row `react-reach` gains a tunnel built-in (the bass key, probe `uBass`) or the lead records the gap.
- New asymmetry to keep in the hotkey labels' notes (design `_response_h`:26): the M button on `bass` does not reach a native's own `att.bass`; `Digit2` does.
