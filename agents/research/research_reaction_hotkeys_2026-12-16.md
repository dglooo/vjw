# Research — live reaction hotkeys + MIDI (codebase map)

## TL;DR
- A global per-source mute exists: `settings.mute` (localStorage `vjw.audio`), applied once per frame by `gain()` (`bind.ts:101-109`, called `app.ts:687`). It is a **step** to 0. The only softening is each binding's own attack/release (most kick/snare bindings: attack 0).
- There is **no source named `lead`**. Kick/snare/bass ids are the same strings in all modes, but vs2 rewires `syn_*` inputs to `syn_*` donor ids, and vs3 overwrites `kick`/`snare` **after** `gain()` for vs3 scenes. So muting `kick` does not reach those two paths.
- Pads press hotkeys: `KEYS` in `midi.ts:24-27` is a fixed `e.code → label` table. Users can learn a pad onto any `KEYS` entry. Keyboard keys cannot be remapped.
- Analyser = `settings.analyser` ('ours' | 'donor' (UI "vs2") | 'vs3' | 'off'). vs2 crossfades over 2 s (`mixStep`). vs3 and off switch at once.
- Per-frame funnels: `gain()` for sources (one call). `boundStep()` (`gl/post.ts:72`) for every bound input. There are side paths: SYN raws/clocks/trail, natives reading `f.energy`/`f.onsets`, Butterchurn's own analyser, and the vs3 host's levels.

## Freshness
2026-12-16. Read at working tree HEAD `24d4d4e` (branch dev; the brief named `4445859`). Codebase only, no internet, no libraries.

## §1 Source ids for kick / bass / snare / lead, per analyser
- **ours:** `kick`, `snare`, `hats` come from `features.ts:124` (decaying drum envelopes). `bass` is the MilkDrop-style level `att.bass/2` (`bind.ts:89`). The bass family is `sub, reese, wobble, wobbleDepth, reeseLevel, subBody, reeseBody` (`bind.ts:46`). Built-in literal binding counts (`scenes/builtin.ts`): kick 56 (+ `KICK_HIT` const `:24`, 78 refs), snare 33, sub 38, reese 36, bass 5, hats 20.
- **lead:** no `lead` id exists in `SOURCE_IDS` (`bind.ts:34`). The nearest ids: the melody group `tonal, pitch, voice` (`bind.ts:48`), `mid`, `treb`, `syn_MidHighLevel`. Built-ins bind `tonal` once and `pitch` once. ⚠️ Which id means "lead" is undefined in the code.
- **vs2 (`'donor'`):** a SYN input (`fx/syn.ts:51-75`) reads ours, e.g. `syn_BassHits ← kick`, `syn_MidHits/syn_Hits ← snare`, `syn_BassLevel ← subBody`, `syn_OnBeat ← kick`. While `donorMix > 0`, `donorChain` (`syn.ts:112-114`) swaps the source to the input's own `syn_*` name (the donor core's value, `audio/donor.ts:51-57`). Non-SYN inputs (a native's `kick`, `bass`) are never rewired (`syn.ts:108-111`).
- **vs3:** for a scene with a `native/vs3-*` node, `gl/engine.ts:212` → `hear()` (`audio/vs3.ts:141-146`) copies sources and sets `kick = vs3.kick` and `snare = vs3.onMid`. The vs3 host reads levels (sub/mids/highs/air/energy/bands) straight from `vs3Live.s` (`vs3/host.ts:51-58, 290`), not from a source id. Other scenes hear ours.
- **Same ids?** The strings `kick`/`snare` are the same everywhere. Their values differ in vs3 (overwritten). In vs2 the SYN inputs read different ids (`syn_BassHits`, `syn_MidHits`, …).

## §2 Global per-source mute
- **Storage:** `AudioSettings.mute: string[]` (`audio/settings.ts:18`). It is persisted as JSON under localStorage `vjw.audio` (`settings.ts:23`) and written by `patch({ mute })` (`settings.ts:104-107`). It is mirrored to the UI store as `store.muted` (`store.ts:48`, `app.ts:439-441`), but only for Calibration tiles (`scenes/calib.ts:242`).
- **UI:** a per-source **M** button (`ui/SourcesTab.tsx:215`), a per-group M (`:230`), and the `mute()` helper (`:166`).
- **Apply:** `gain()` (`bind.ts:101-109`) runs `out[id] = 0` for each muted id. It runs once per frame at `app.ts:687`, after `sources()` (`:683`) and before `restyle` (Auto-style, `:688`), bindings and clocks. Comment: "in every scene" (`settings.ts:11`).
- **Step or ramp:** a **step** to 0 / back. Smoothing comes only from each binding's one-pole (`bind.ts:182-184`): release on mute, attack on unmute. Built-in attack values: kick 0 (48×) / .02 (8×), snare 0 (31×) / .02, sub .02-.1, reese 0-.1, bass .05-.06. A clock binding on a muted source runs at its base, with no position jump (`bind.ts:171-177`; test `bind.test.ts:374`).
- **Gaps (reaches every scene's bindings, except):** (a) vs3 scenes in vs3 mode, where `hear()` runs after `gain()`; (b) vs2 donor chains, which read `syn_*` ids, not `kick`/`snare`; (c) natives that read `FrameInput` directly: `scenes/glitch.ts:88-95`, `spectrum.ts:119`, `tunnel.ts:78-82`, `particles.ts:248-260` (`f.energy`, `f.onsets`); (d) Butterchurn/MilkDrop, which reads `analyser.getByteTimeDomainData` (`milkdrop/native.ts:114-115`); (e) the engine audio textures (`setAudio(magDb…)`, `app.ts:516`).

## §3 Keys: used, free, MIDI pads
- **Handler:** one `keydown` listener on window (`app.ts:258-366`), keyed on `e.code`. It skips repeats and Cmd/Ctrl/Alt chords (`:259`) and focused input/select/textarea elements (`:260`). On editor or shader screens, only L, G and Esc pass (`:263`); this applies to pads too.
- **Used (`app.ts` case lines):** KeyL 265, KeyG 268, KeyE 272, Escape 275, KeyY 280, KeyW 283, ArrowLeft 286, ArrowRight 289, ArrowUp/ArrowDown 292-293, Space 298, KeyT 304, BracketLeft 308, BracketRight 312, Comma 316, Period 319, KeyB 322, KeyX 325, KeyC 328, KeyA 331, KeyP 334, Minus/Equal 337-338, KeyF 341, KeyQ 349, KeyR 357.
- **Other listeners:** Cmd/Ctrl+Z / Shift+Z in `ui/Panel.tsx:781-789` and `editor/Editor.tsx:76`. Delete/Backspace and Alt+↑/↓ only in the editor (`Editor.tsx:79-83`). Esc in capture phase ends MIDI learn (`ui/Midi.tsx:54-62`). Esc closes a popover (`ui/Pop.tsx:56-57`). Any key wakes the overlay bar (`ui/Overlay.tsx:183`). Button hints: X, C, Y, L, G, R (`Overlay.tsx:348-353`).
- **Free (no `e.code` match anywhere in `web/src`):** KeyD, KeyH, KeyI, KeyJ, KeyK, KeyM, KeyN, KeyO, KeyS, KeyU, KeyV, KeyZ (bare), Digit0-9, Numpad*, Semicolon, Quote, Backslash, Slash, Backquote, Enter, F1-F12.
- **Pad → key:** `KeyTarget { kind: 'key'; code }` (`midi.ts:13`). On a mapped note-on, `app.key(code)` runs (`midi.ts:89`), which dispatches a synthetic `KeyboardEvent('keydown', { code })` on window (`ui/Midi.tsx:31`). That is the same path as the keyboard. The top bar buttons use the same path (`ui/bar.ts:36 press`).
- **KEYS shape:** `Readonly<Record<e.code, label>>` (`midi.ts:24-27`) with 11 entries: ArrowLeft/Right/Up/Down, KeyT, BracketLeft/Right, KeyB, KeyX, KeyC, KeyA. The comment says there is deliberately no strobe pad (I-FL1).
- **Learn / remap:** yes, for pads. In learn mode the MIDI popover lists one button per `KEYS` entry (`Midi.tsx:97-103`). The next note-on maps to it, one control per target and one target per control (`midi.ts:81-87`). Mappings are stored in localStorage `vjw.midi` (`library.ts:35, 343-346`) and also mirrored and baked. `mappingsOf` drops any key target whose code is not in `KEYS` (`midi.ts:51-62`). A new action must join `KEYS` to be learnable. Keyboard keys are hard-coded in the switch; there is no keyboard remap.

## §4 Analyser switch
- **Write:** `settings.patch({ analyser })` from the Sources-tab `<select>` (`ui/SourcesTab.tsx:64-82`; labels ours / vs2 (`'donor'`) / vs3 / off, `:77-80`) and from the top-bar `Seg` (`:90, 116`). Stored in `vjw.audio`. `toggleAnalysis` (`settings.ts:127`) is the A key (`app.ts:331`) and the set-list cue `analysis` (`app.ts:630`, `setlist.ts:12`). Off keeps `resume` (`settings.ts:106`). No key or `KEYS` entry selects ours / vs2 / vs3 directly.
- **ours ↔ vs2:** `donorOn` (`app.ts:653`) → `mixStep` ramps `src.donorMix` by at most dt/2 per frame, so 2 s (`audio/donor.ts:84`, `app.ts:673`). `live.ts:849` reads `w = donorMix`. `boundStep` crossfades ours → donor chain by `w`, and the flash cap drops to `DONOR_WCAG = 2` while `w > 0` (`gl/post.ts:19, 72-80`). Donor chains are evaluated every frame, so they are warm at the switch (`post.ts:67-70`).
- **→ vs3:** `vs3Live.s = st.analyser === 'vs3' ? vs3.out : null` every frame (`app.ts:667`). This is **instant**. The vs3 core runs warm in every mode (`app.ts:406`). vs3 ⚡ hit/mid still pass `flashGate` (`audio/vs3.ts:137-140`).
- **→ off:** **instant**. `gain()` writes IDLE (`bind.ts:102-105`). `boundStep` returns `rest` (⚡ inputs return 0, `post.ts:73`). Binding states are not stepped while off, so on return a binding resumes from its pre-off `state.y` ⚠️ (inferred from `post.ts:73`; not tested as a ramp).

## §5 Per-frame funnels (where a ramp-in could live)
- **Sources:** `gain(src, st)` at `app.ts:687` is the single per-frame point. It runs after all sources fill and before Auto-style, bindings, clocks and scenes (`bind.ts:96-100`). It is stateless today (no dt). Its signature takes `Pick<AudioSettings,'sens'|'mute'|'analyser'>`.
- **Bound inputs:** `boundStep()` (`gl/post.ts:72-80`) is called per bound input from `live.ts:851-857`. It is also the flash gate's place (`flashGate`, `post.ts:50-64`; WCAG = 3/s, `:16`).
- **Side paths that bypass `boundStep`:** SYN clocks, raws and trail at `live.ts:735-738` (`synClock`, `synValue`, `pushTrail`); these read `s` after `gain()`. The vs3 `hear()` overlay is `engine.ts:212` (after `gain()`). The other side paths are listed in §2 (c)–(e).
- **Ramp pattern on file (I-OV1):** `camera/overlay.ts:70` `RAMP = 0.2 s`, `GAP = 0.5 s`. `stepSwitch` (`:80-94`) moves k only in whole linear ramps that are never stopped or turned, with starts ≥ GAP apart, on real seconds. Callers change only `want`. I-FL1 = ≤ 3 luma steps > .10 in any 1 s (`agents/research/_adhoc/syn_porting_2026-11-17.md:30`; app cap `post.ts:16`).

## §6 Tests today
- **mute / gain:** `bind.test.ts:392-412` (describe "gain": muted reads 0 whatever its gain; off idles; donor gain), `:374` (a muted source stops a clock), `:143` (off with camera points). `audio/settings.test.ts:131-133` (parse mute), `:191-200` (patch persists mute).
- **KEYS / pads:** `midi.test.ts:94` (a mapped pad presses its key), `:50` and `:70` (learn an action), `:139` (storage), `:165` (T-OV7: KeyC kept by `mappingsOf`). No test enumerates `KEYS` or checks the `app.ts` switch.
- **Analyser switch:** `settings.test.ts:68-106, 210-217` (persist donor/vs3/off, `toggleAnalysis`, T4c invalid keeps mode). `audio/donor.test.ts:457-475` (PA2 `mixStep` 2 s). `audio/vs3.test.ts:59-63` (`hear`). `gl/post.test.ts:152, 174` (T7c w 0 bit-exact; T7a DONOR_WCAG). `ui/bar.test.ts:10-11` (chip text).

## §7 Reset to default
- None for sources. No reset of `sens`/`mute` exists in `settings.ts` or `SourcesTab.tsx`. Defaults are `sens: {}`, `mute: []` (`settings.ts:37`). Note: the gain slider is uncontrolled (`defaultValue`, `SourcesTab.tsx:211`). A programmatic `sens` reset would not move a mounted slider.

## Change surface (facts for tier pick)
Files on the direct path: `midi.ts` (KEYS), `app.ts` (key cases), `bind.ts` (`gain`) and/or `audio/settings.ts` (fields, reset): 3–4 files in 3 modules (root, `audio/`). Reaching the §2 gaps adds `gl/engine.ts` or `audio/vs3.ts` (vs3 kick/snare), `fx/syn.ts` (donor ids) and `ui/SourcesTab.tsx` (slider display), which makes 5–7 files across 5 modules (root, `audio/`, `gl/`, `fx/`, `ui/`). Defining "lead" is open (§1).
