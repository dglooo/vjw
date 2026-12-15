# Skeptic challenge: camera overlay · part d: §2 Checked and holding, §3 Verdict

## §2 Checked and holding
- **G2 holds (B's fade path).** `wrapTransition` writes `outColor = transition(gl_FragCoord.xy / uRes)` (`fx/glsl.ts:151-152`). None of the 13 files in `fx/transitions/` reads `gl_FragCoord` or `uRes`; DreamyZoom and Hexagonalize read only `ratio`. `engine.ts:255` is the only draw of `fade.info`; `app.ts:67`, `:622-623` and `bench.ts:175` only set it. With `uRes` = the size of `c`, the transition maps the same UV.
- **G4 holds.** `temps` is per-scene ping-pong scratch (`live.ts:838`, `:1020`). Nothing reads it after `drawScene` returns in render(), and `bench.ts` uses it only under `?bench`. B can draw the transition into `temps[0]` and allocate no target.
- **G3 is moot.** A lost context reloads the page (`app.ts:102-112`). Nothing is restored. The overlay comes back from `vjw.camOverlay` / `vjw.camLook`, the camera from `vjw.camera` at warm-up (`app.ts:167`).
- **G9 holds.** `KeyC` appears nowhere in `web/src`. Chords return early (`app.ts:257`), so Cmd+C stays the browser's.
- **G6, partly.** `coverFit` is pure (`xf.ts:6-13`). `mirror` is private to `camera.ts:464`. The overlay can read it from the sign of `cam.xf[0]` (coverFit returns −ax when mirrored), or camera.ts exports it.
- **Worker lifetime holds.** `prepare()` frees the other `Live`s between fades (`live.ts:1353-1360`, `app.ts:631-637`) before `camTick` (`app.ts:644`). A user held outside every `Live` keeps `count() > 0` (`camera.ts:289`), so a cut, a fade or `prepare()` cannot reach the retire branch (`:307-312`). A recycle is make-before-break (`:290-297`).
- **Off path holds.** With the slot null, `engine.ts:252-255` runs unchanged. An extra target, or `temps[0]`, changes no pixel. PIN and H2 still need runner evidence from the lead.
- **REC holds.** `canvas.captureStream()` reads the stage (`recorder.ts:37`). render() is the only code that draws to the default framebuffer (`engine.ts:242`, `:252`; `live.ts:1058` only binds it back), so the overlay is in every recorded frame.
- **Frame line and glow add no automatic flash path.** No audio input. `native/frame` takes light only from ⚡ `hit` (`frame.ts:7-8`), and the overlay has no `hit`. The heat post (`engine.ts:256-267`, `postFor` capped at `WCAG = 3`, `post.ts:16`) stays last. The manual path is C1.
- **Frame order holds.** `camTick` (`app.ts:644`) runs before `render` (`app.ts:706`), so the overlay reads this frame's mask.
- **B's engine cost on Light holds.** Without a fade the plate pass replaces `copy` at stage size: 0 extra passes. In a fade the transition moves from stage size to shot size, at .75 that is 56 % of today's pixels.
- **One UV holds.** Picture and mask sample at the same `c` (`scenes/camera.ts:29-34`), so a plate crop cannot split them (the risk at `:5-6`).
- **No-camera textures hold.** `cam.mask` is all-zero (`camera.ts:147`) and `cam.w` is 0, so the camera term is 0. `resetMask` clears both EMA targets (`:264-273`): no old silhouette on re-entry.
- **No unjustified layer.** One slot (the `setTransition` and `scenes` registry pattern, `engine.ts:38-39`, `:166-170`), one data type, one pure function. B's `scene` transform is what "the whole scene inside the frame" needs.
- **D5 is real, not a defect.** Camera scenes stay in the rotation while `cam.live` (`library.ts:209-210`), so the person shows twice there. The lead decides.
- **Related, outside this epic.** ←/→ already cut at the press rate: during a fade `begin()` makes the incoming scene `from` at once (`director.ts:161`, `:220-221`). Record it in `agents/hardening.md`.

**Claim ledger.** Confirmed: `engine.ts` :18, :85, :92-98, :116, :124-128, :166-170, :173-177, :241-246, :252-255, :256-266 (to :267), :264; `camera.ts` :145-156, :147, :152, :159-160, :165-169, :285-288, :289, :290-297, :296, :298-301, :307-312, :489-495; `users.ts`; `xf.ts:1-13`; `scenes/camera.ts` :5-6, :17-35, :45 (now :46), :51, :59-80; `frame.ts` :10-11, :17-39 (now 19-40), :46-52 (now 47-53); `live.ts` :414-418, :1351-1359 (now 1353-1360); `recorder.ts:37-39`; `app.ts` :256-359, :261, :641 (now 644), :703 (now 706); `text.ts:62-70`; `Overlay.tsx` :252-280, :336-344; `midi.ts:24` (KEYS at 22-25). Wrong: D6's tool-bar switch on E and G (C6); G3's "restore path" (there is none); "`OverlayLook.frame` = the fields of `native/frame`" (C8); "A is a strict subset of B" for the engine hook (C11).

## §3 Verdict
**BLOCKED.** Open: 1 HIGH (C1). 0 BLOCKER, 4 MEDIUM (C2-C5), 7 LOW (C6-C12).

**B vs A: B.** Its one unproven point, G2, holds in code. G4 removes its extra target. Its off path is the untouched branch. Its specific risks are LOW: C7's frozen stage needs a failed link, and C11 is a planning cost. A cannot put the whole scene inside the frame, and it gains nothing on C1-C5, which sit in the shared parts (`_b`, `_c`, `_d`). If B is picked, plan B directly, not A first (C11).
