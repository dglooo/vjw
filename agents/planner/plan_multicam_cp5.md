# plan_multicam · CP5 — angles in the app: the first real try

Part of `agents/planner/plan_multicam.md`. Rules: `plan_multicam_rules.md` §1. Sources: design MC5, MC6, MC9, Variant A table; response M6, ruling 6; spec §2 R1–R4, R7. All steps are lane A. Files shared with the scenes team: `app.ts`, `midi.ts`, `midi.test.ts`, `store.ts`, `ui/Overlay.tsx` (rules §5).

## Steps

### S5.1 [x] Store fields, list state, Start, picker (MC6 rev 2)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/store.ts` (camera block :46–53, defaults :90) · `web/src/camera/angles.ts` · `web/src/app.ts` (:208, one line) · `web/src/ui/Overlay.tsx` (two call sites: :306 for the devices and «Выключить», :359 for the file) · `angles.test.ts`.
- **Contract.**
  ```ts
  // store.ts, UiSnapshot
  angles: (Angle & { state: AngleState; fail: string | null })[]
  camAir: number; camMain: number; camPending: number | null; camTiming: Timing
  // camera/angles.ts
  export function startAngles(): Promise<void>
  export function setSource(i: number, ref: SourceRef | null, file?: File): Promise<void>
  export function setAngle(i: number, patch: Partial<Angle> | null): void // i === angles.length appends (≤ 4); null removes
  export function setMain(i: number): void
  export function setTiming(t: Timing): void
  export function allOff(): void
  ```
- **Behaviour.** Storage goes through `readCameraSetting` / `saveCameraSetting` (`camera.ts:188, :196`), key `vjw.camAngles.v1`.
  `startAngles()` reads that key and `vjw.camera`, calls `parseAngles` and `setList`, opens every angle that is enabled and has a device source (one `openSource` per key), then airs main cold. Like `startCamera()` today (`camera.ts:802`) it does nothing when a source was picked before Start. `app.ts:208` calls it instead of `startCamera()`.
  `setSource`: close the old source when no other angle uses it. A device source opens only while the angle is `enabled`. A file pick enables its angle and opens at once, because the pick is the operator's act. When the source kind changes, `mirror` returns to its default: device true, file false (`camera.ts:831, :844`). Air the new source cold when angle `i` is on air or nothing is. The stored list (`stored(list)`) is written on an edit. A device source enters it only after `openSource` resolved its key. A file source and a failed open write nothing (M6). `vjw.camera` keeps main's device id, as today.
  `setAngle`: `enabled: true` opens the source; `enabled: false` closes it when no other enabled angle uses it. For the angle on air it ignores `enabled: false` and a removal. `allOff()` closes every source, sets every `enabled` to false and removes `vjw.camera`, as Off does today (`camera.ts:836`). Every change publishes the five new store fields.
  Picker: a pick is the explicit enable, as today. A device → angle 1 `enabled`, then `setSource(0, { kind: 'device', id, label })`; «Выключить» → `allOff()`; a file → `setSource(0, { kind: 'file', name }, f)`. The old store fields `camera`, `camLive`, `camVideo`, `camError`, `camFail` keep their meaning (the source on air, the last failed open), so the picker's pressed state and the error line do not change.
- **RED first.** T19: a `setSource` that writes the list before `openSource` resolves stores a failed pick.
- **Tests.** T19 · T28c (Start: `openSource` calls = distinct enabled device angles, 0 for a disabled one; a device chosen on a disabled angle opens nothing) · one-camera parity: a device pick airs with `mirror` true, a file pick with `mirror` false, and `camera` / `camFail` read as today.
- **Commands.** Targeted Vitest, the done-check, then `cd web && node scripts/overlay-runner.mjs smoke` → exit 0.
- **Out of scope.** The angle rows, keys. **Depends on:** S4.4.

### S5.2 [ ] `ui/Angles.tsx`: the angle list appears
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/ui/Angles.tsx` (new) · `web/src/ui/Overlay.tsx` (one mount line after the camera error line :316–320).
- **Behaviour.** Heading `Ракурсы`. One row per angle, at most 4:
  - name input, placeholder `Ракурс 1` … `Ракурс 4`;
  - source select: `Нет источника`, the labelled cameras (`s.cameras`), `Видеофайл…`;
  - enable button `Камера · вкл.` / `Камера · выкл.` (the explicit enable, R3 and R7); it is disabled on the row on air;
  - `Основной`, pressed on the main angle; its title shows the key K;
  - `В эфир` → `takeAngle(i)`; the row on air reads `В эфире`; a pending row reads `Ждёт…`; the title shows the key U, I, O or J;
  - state: `Открывается…`, `Готов`, `Нет кадров`, `Не найдена`, `Выключен`; `failed` uses the `CAM_FAIL` texts (`ui/Overlay.tsx:36–44`);
  - `Убрать`, disabled on the row on air.
  Under the rows: `Добавить ракурс` (hidden at 4) and the timing control `Переход: сразу · в долю · в такт` → `setTiming`. With one angle the list shows that row and `Добавить ракурс`. The existing picker stays and edits angle 1.
- **Tests.** No Vitest: the file holds no logic beyond calls into `angles.ts`. S5.4 covers it in Chrome.
- **Manual check (coder, fake camera only).** One row is visible. `Добавить ракурс` adds a second. `Видеофайл…` on row 2 opens a clip. `В эфир` cuts.
- **Out of scope.** Previews and crop controls (S6.2). **Depends on:** S5.1.

### S5.3 [ ] Keys U / I / O / J, K and MIDI Learn (R2, R4)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/midi.ts` (`KEYS` :27–34, one line) · `web/src/midi.test.ts` (:188–215) · `web/src/app.ts` (the key switch after `case 'KeyN'` :422; `keys` :568; one import).
- **Contract.** `KEYS` gains `KeyU: 'Ракурс 1 · U (Г)'`, `KeyI: 'Ракурс 2 · I (Ш)'`, `KeyO: 'Ракурс 3 · O (Щ)'`, `KeyJ: 'Ракурс 4 · J (О)'`, `KeyK: 'Основной ракурс · K (Л)'`.
- **Behaviour.** `app.ts`: `case 'KeyU': case 'KeyI': case 'KeyO': case 'KeyJ':` → `takeAngle('UIOJ'.indexOf(e.code[3]))`. `case 'KeyK':` → `takeMain()`. `keys` gains one step: `(t, gate) => takeStep(t, gate, <the frame's Sync>, () => admitTake(flashOnsets, t))`. `e.repeat` is already ignored (:344). A learned pad fires on note-on only and dispatches its key once (`midi.ts:38–45`). With one angle the keys do nothing.
- **RED first.** T03: the five codes are not in `KEYS` today.
- **Tests.** T03: five codes, one action per press, learn and reload as the test at :188–210. The count pin at :212–214 changes from 23 to 28, with its title. This is the second declared assertion edit (Q2).
- **Out of scope.** Cue fields and rules (release 2). **Depends on:** S5.1.
- ⚠️ Assumption, needs confirmation: `app.ts:224` creates `sync` and a frame carries `f.sync` (:978), but `lightFrame` runs earlier, at :939. The coder confirms which `Sync` value is current there and names it in the report.

### S5.4 [ ] Runner: two-source boot and the row `keys` (T34, T35)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/scripts/multicam-runner.mjs`. No product file.
- **Behaviour.** `angles.ts` joins `window.__run`, which the runner builds from the page's own modules (as `overlay-runner.mjs:259–271`). Boot helper: angle 1 = the fake camera (main), angle 2 = `scratchpad/cam/person.mp4` as the file source, both set through `angles.ts`. Row `keys`: 8 key presses per second for 5 s over U, I and K, on the 174 BPM fixture. Checks: commits = accepted presses, 0 extra; ≤ 3 onsets in any closed 1 s (`__flash`); every stage luma step ≥ 10 % of the mean luma matches an admitted onset.
- **Controls.** `--mutant repeatFires` (the `e.repeat` guard removed) and `--mutant noGate` (the take's `admit` always true). Each must be caught.
- **Tests.** T34, T35. The note-on half of T34 is T03 (rules §3).
- **Commands (lead).** `cd web && node scripts/multicam-runner.mjs keys`, then once per mutant with `--control --mutant <name>`.
- **Depends on:** S5.3, S1.2.

### S5.5 [ ] Runner rows `failover` and `busy` (T33, T39)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/scripts/multicam-runner.mjs`.
- **Row `failover`.** Main = the file clip, angle 2 = the fake camera on air. (a) Dispatch `ended` on the camera track: main is on air within 1 render frame of the take step that admits it, and no frame is black while the last frame is held. (b) Only the clip is open and on air, paused 2.5 s: the camera stays open. (c) An unknown device id: `openSource` resolves `null`, the shot stays. The switch-to-frame time is reported. Mutants: `staleMain` (failover to a cold main), `closeOnStall`.
- **Row `busy`.** Angle 2 = the file clip on air, main = the fake camera, warm. 20 busy loops of 1.2 s: the angle on air never changes. Mutant `wallClockStall`: `starve` without the 0.05 s cap.
- **Tests.** T33, T39.
- **Depends on:** S5.4.

## Frozen contract (CP5)
The five store fields · `startAngles`, `setSource`, `setAngle`, `setMain`, `setTiming`, `allOff` · the five `KEYS` codes and labels · storage key `vjw.camAngles.v1` (device sources only).

## Demo (CP5) — the first real try
`cd web && npm run dev` → Источники → Камера → `Ракурсы`. Add angle 2. Choose a second camera and press `Камера · вкл.`, or pick `Видеофайл…`. Press I, U, K or `В эфир`: the picture cuts without black. Choose `Переход: в такт` and play a track: a press lands on the next bar. Pull the cable of the angle on air (not the main one): the main angle returns. A MIDI pad can learn each of the five actions. After S5.5 the lead gives the user the two-camera script (T46, matrix §4) and asks for one take with a cutout look and one with Face Cuts.
