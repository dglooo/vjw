# Research: global camera overlay (camera over any scene)

## TL;DR
- The camera capture is already app-wide: one `cam` singleton (`camera/camera.ts:145`), one hidden `<video>`, one segment worker. The worker runs only while mask users > 0 (`camera.ts:289`). The drawing is per scene: `native/camera`, `native/outline`, `native/frame` and the layer `mask` / `clip` live inside each scene's `live.ts` composite.
- The final image is composed in `gl/engine.ts render()` (`:238-267`): scene A, plus scene B during a fade, goes into shot targets. Then one pass draws to the stage: a copy, or the transition. The heat post tint comes last. REC captures the stage canvas (`recorder.ts:38`). Today no layer is drawn after the transition.
- "Scene inside a frame" exists only inside one scene. `LayerDoc.clip` clips a layer to the first `native/frame` layer of its scene (an SDF with rect / rounded rect / circle / hexagon / n-gon). No path puts a whole scene into a shape or an inset rect.
- On a scene change, `prepare()` disposes every scene except the current and next ones (`live.ts:1353`). A scene's camera users go with it. When the count reaches 0, the worker retires and the mask resets (`camera.ts:307-312`).
- References: OBS Advanced Masks (GPL-2.0) has rect with per-corner radius, circle, ellipse, polygon, star and heart. Tella has circle, squircle, blob, cut-out and pop-out (person in front of the frame). Overlay kits usually use rect, rounded rect, circle, hexagon and a neon edge.

## Freshness
2026-12-16 · source_commit 118b086 (dev) · web checked 2026-12-16: obs-advanced-masks v1.6.1 (2026-10-24, GPL-2.0, pushed 2026-10-24); obs-backgroundremoval 1.4.1 (2026-07-26, GPL-3.0, pushed 2026-12-15). Read: `camera/camera.ts`, `camera/users.ts`, `camera/xf.ts`, `scenes/camera.ts`, `scenes/frame.ts`, `gl/engine.ts`, `gl/live.ts` (parts), `app.ts` (parts), `director.ts` (parts), `scenes/builtin.ts` (SHOW, EMERALD_GATE), `scenes/text.ts`, `ui/Overlay.tsx` (parts), `library.ts` (parts). Spec pointers: `thoughts/spec_camera.md` (not re-read; facts below are from code).

## §1 Camera pipeline today
1. **Capture.** `selectCamera` (`camera.ts:582-635`) calls getUserMedia with ideal 1280×720 @ 30 fps (`:606-608`), or loads a looping clip file. The device id is saved in `vjw.camera` (`:157`, `:634`). Start reopens it (`startCamera` `:573-576`, called from `app.ts:164-167` at warm-up). Device frames are mirrored, clips are not (`xf.ts:5`, `camera.ts:604`).
2. **Upload** (`camera.ts:485-509`, one rVFC chain). With no ready host, every video frame uploads to `cam.tex` with no mask (`:489-495`). With a host, a `VideoFrame` goes to the idle worker, and `shows()` (ALIGN) picks the frames that upload (`:496-504`).
3. **Host life** (`camera.ts:275-313`). One worker is wanted while `count() > 0 && cam.live` (`:289`). `users.use(mask)` is a pure counter (`camera/users.ts` 1-20). The model is multiclass on the GPU (`camera.ts:196`). The worker is recycled make-before-break (`:291-305`). When users fall to 0, the worker retires and `resetMask()` runs, so person layers go empty and presence = 0 (`:307-312`).
4. **GL per frame.** `tick(now)` runs in `app.ts:641` before `render()`. It does the mask, the EMA, the FGF edge refine and `cam.ref` (`camera.ts:404-437`).
5. **Contract `cam`** (`camera.ts:145-156`):
   - `tex`: the picture.
   - `mask`: never null; all-zero until the first mask.
   - `xf`: cover fit, `camUv = stageUv·xf.xy + xf.zw` (`xf.ts:1-13`).
   - `ref`: 1×1 mean-luma EMA for the limiter.
   - `live`, `video` (the UI "picture shown/hidden" switch), `w`, `h`.
6. **`native/camera`** (`scenes/camera.ts:38-57`) is a generator that draws one fullscreen pass (`fullscreenProgram`).
   - Inputs: `cut` none / person / background (default none), `limit` 0..1 (default 1, dims only), `gain` 0..2.
   - The shader (`:17-35`) samples through `cam.xf` with mask `smoothstep(.35,.65)`. It outputs `rgb·gain·dim·a` with alpha `a`, so the person is black outside the mask.
   - It takes one camera user unless it is a tile (`:45`). It is hidden when `!cam.live || !cam.video || !cam.w` (`:51`), and the compositor then skips the layer.
   - No audio binding, by design: a zoom or shake would split the image from its mask (`:5-6`).
7. **`native/outline`** (`scenes/camera.ts:83-109`) draws the mask's 0.5 iso-line at a constant px width, with a halo and a hue (`:59-80`).
   - Inputs: `width` 1–8 px, `glow` (⚡ flash input, `:90`), `hueStep`. Default binds: sub, kick, snare (`:91-95`).
   - Its output alpha is 1, so scenes use it with `add` (Emerald Gate `builtin.ts:2479-2482`). A flat mask (no camera) draws nothing.
8. **`native/frame`** (`scenes/frame.ts:73-107`) is a straight-alpha generator (`:76`).
   - Inputs: `shape` rect / rounded rect / circle / hexagon / n-gon (3–12 sides), `round`, `size`, `aspect`, `x`, `y`, `rotation`, `width` (line), `color`, `glow`, `fill` (an inside colour; alpha 0 = none), `pulse` (scale, motion) and `hit` (⚡ the only light input, `heatStep`-slewed, `:75`, `:100`).
   - The shape is one SDF, `FRAME_SDF` (`:17-39`), "after Inigo Quilez, MIT" (`:10-11`).
9. **Layer-level mask.** Any layer can set `mask: person | background` (`doc.ts:12,18`). The composite multiplies the layer opacity by the feathered mask (`masked()` `live.ts:414-421`), so the mask is not limited to camera layers. A masked layer holds one camera user (`live.ts:786-788`). Toys read the `camera` and `mask` textures (`live.ts:696-699`) plus `iCamXf` (`:129-134`).

## §2 Scene composition and the final image
1. **Frame order** (`app.ts:491-703`): audio analysis → `director.update` (`:614`) → transition pick on a switch (`:615-620`) → `prepare` between fades (`:626-633`) → `camTick` (`:641`) → bindings → `render(shot, fs, src, styled, post)` (`:703`).
2. **Inside one scene** (`live.ts:858-955`):
   - A layer is `gen` + `fx[]` (`doc.ts:18`). A scene is `layers[]` + an optional `post` = `native/finish` (`doc.ts:24`, `live.ts:823-827`).
   - Layers draw bottom → top into `acc`: the shot target in a legacy scene, a float `hdr` in a post scene (`:858`). Layer 0 clears `acc` (`:890-893`). Each layer's node chain ping-pongs through `tmp` (`:900-906`). It is then composited with blend, opacity, `mask`, `clip` and `xf` (`:907-941`).
   - Blends: normal, add, screen, multiply, max, mask, difference, dodge (`live.ts:376-384`, `:918`).
   - In a post scene, the finish tone-maps `hdr` and the scene limiter writes the shot (`:946-954`).
3. **Stage pass** (`engine.ts:238-267`):
   - `drawScene(shot.from → A)` (`:250`). During a fade, also `drawScene(shot.to → B)` (`:251`).
   - Bind the stage. With no fade: `copy` A (`:254`). During a fade: the transition program with `from` / `to` / `progress` (`:255`).
   - Then the heat post: a gain multiply and a white `flash` tint (`:256-266`).
   - The shot targets are RGBA8 at output × governor scale (`:124`, `setOutput :173-177`). The stage pass upscales.
4. **Flash gate.**
   - `flashGate` (`post.ts:50`) caps every bound ⚡ input at 3 flashes/s (`WCAG = 3`, `post.ts:16`). `boundStep` applies it (`post.ts:72-79`, called at `live.ts:852`).
   - One budget, `flashOnsets`, is shared by every layer of every scene, including both scenes of a fade (`live.ts:114-117`).
   - The heat post's strobe in `engine.render` comes from `postFor` (`post.ts:25-28`) and is also capped at 3/s.
   - Natives with their own light run under the toy limiter; post scenes run under the scene limiter (`live.ts:229-239`).
5. **REC.** `startRecording(stage, …)` (`app.ts:356`) runs `canvas.captureStream()` on the stage (`recorder.ts:37-39`), so it records whatever the stage pass and the post tint leave on the canvas. The stage context is `alpha:false`, `preserveDrawingBuffer:false` (`engine.ts:18`).
6. The editor screens (E / G) show the same stage canvas, CSS-scaled (`engine.ts:21-34` `fitStage`).
- implication: the only code that runs every frame after both scenes and the transition, and before REC, is `engine.ts:252-267`.

## §3 Scene changes and what survives them
1. **Shot** `{ from, to, mix }` (`director.ts:31`).
   - A fade advances `mix` by bars when sync is confident, else by seconds (`:191-197`).
   - `cut(id, at)` switches with no fade (`:35-38`, `:261-264`). `drop()` cuts on a confirmed drop, and a fade begun in the last bar lands on its incoming scene (`:39-41`, `:272-273`).
   - Each switch picks a random transition (`app.ts:615-620`, `engine.ts:166-170`).
2. **Per-scene state** is one `Live` per scene id, cached (`live.ts:1075-1086`): layers, nodes, targets, bindings, smoothing state and camera users. `prepare(keep)` disposes every other `Live` between fades (`live.ts:1351-1359`, `app.ts:626-633`). Undo history clears when the edited scene changes (`app.ts:686-689`).
3. **Preset glides.** A set-list cue's preset is set with `panel.setValues` on the incoming scene. It glides only when the scene is already on stage (`app.ts:693-702`).
4. **Camera across a change.** Camera users are per `Live`. A change from a camera scene to a scene with no camera drops `count()` to 0, so the worker retires and the mask resets (`camera.ts:307-312`). The next camera scene spawns a new worker. ⚠️ unverified: its init time before the first mask.
5. **Playlist.** Camera scenes are in the rotation only while `cam.live` (`library.ts:66-67`, `:209-210`, `app.ts:607`).
6. **State that survives every change:**
   - module-level `cam` (`camera.ts:145`) and the camera users counter;
   - engine module state: `shots`, `temps`, `fade`, the stage (`engine.ts:124-128`, `:163`);
   - app-wide store switches such as `text` (§5).
- implication: anything that holds a camera user outside a scene `Live` keeps the worker alive across scene changes.

## §4 "Scene inside the frame": what exists
1. **`clip`.** `LayerDoc.clip: inside | outside` (`doc.ts:13,18`).
   - Per frame, `live.ts:868-869` finds the scene's first `native/frame` layer and fills `FRAME` (`frameUniforms`, `frame.ts:46-52`).
   - The composite multiplies opacity by `frameIn` or `1 − frameIn` (`live.ts:414-418`, `CLIP :425`, `:912`).
   - The clip ignores the frame layer's opacity and mute, so at opacity 0 the frame is a pure mask (`frame.ts:4-6`). "Inside" ends at the line's inner edge (`frame.ts:39`).
   - Scope: one frame per scene, and only within that scene's layers.
2. **Layer `xf`** (`doc.ts:18`, `live.ts:390-411` `placed()`) places one layer's picture at x, y, rotation and scale. The layer is absent outside its rect, so a single layer can be inset in a smaller rect.
3. **No whole-scene inset.** `td(id)` copies only the first layer of an OWN scene (`builtin.ts:1589`). No path draws another full scene (multi-layer + post) into a layer, a shape or a rect.
4. **`builtin:show-frame-cam`** (`builtin.ts:1726-1756`), bottom → top:
   - the light tunnel;
   - `SHOW_FRAME`: a magenta rounded rect, size .7, aspect 1.45, round .25, fill black at .55 alpha (the window is dimmed); kick → `pulse` + ⚡ `hit`;
   - `native/camera` with `mask: person`, `clip: inside`, opacity bound to `presence`;
   - the DJ name text.
   - `builtin:show-frame` swaps the camera for a second effect clipped inside (`:1757-1760`).
5. **`builtin:emerald-gate`** (`builtin.ts:2447-2495`). "3 sides" is `native/frame` `shape: 4` (n-gon) with `sides: 3`, a regular triangle with an edge at the bottom (the n-gon branch of `FRAME_SDF`, `frame.ts:24-29`): size 1, y .45, white, glow .35, kick → pulse. It is not a frame with one side open.
   - The field layer is `clip: outside`. The hall layer is `clip: inside`, res .75.
   - The camera layer is `cut: 1` (person) with no clip, so the person stands in front of the triangle.
   - Above it: the outline with `add` and a white toy, the floor/shafts toy, and the finish with ⚡ hit on the kick.

## §5 Controls, hotkeys, persistence
1. **Tool bar** (`ui/Overlay.tsx:336-344`): Set, MIDI, Text `X`, Analysis `Y`, Editor `L`, Shader `G`, REC `R`.
2. **Camera menu** (`Overlay.tsx:252-280`): Allow camera…, Off plus the device list, Video file…, and "Camera picture shown/hidden". The last one is `setVideo` (`camera.ts:165-169`), session-only, and it hides only the picture; masks keep working. Error texts by DOMException name are at `Overlay.tsx:28-42`.
3. **Hotkeys bound in `app.ts:256-359`:**
   - `L G E Escape Y W`, the arrows, `Space T [ ] , . B X A P - = F Q R`.
   - Modifier keys are ignored (`:257`). On the editor screens only `L G Escape` pass (`:261`).
   - Free letter codes in this switch: `C D H I J K M N O S U V Z`, the digits, `Slash`, `Semicolon`, `Quote`, `Backslash`, `Backquote`. ⚠️ unverified against browser-reserved keys.
   - The MIDI pad action map mirrors key codes (`midi.ts:24`).
4. **Precedent for an app-wide switch over every scene:** the text switch (`scenes/text.ts:62-70`). `showText(on)` → `store.patch({ text })` + `localStorage 'vjw.text'` ('1' / '0', default on). Each `native/text` reads `hidden: () => !store.getSnapshot().text` (`text.ts:213`), so `live.ts` skips the layer at no cost. The same flag is wired to key X, the tool bar and MIDI.
5. **localStorage keys in use:** `vjw.ai audio autopilot camera device dj favs group losses lost midi persisted presetFavs presets profile quality rework search sets stars text trash view`. The current scene lives in IndexedDB (`aidb`, library), not in localStorage.

## §6 Camera lifecycle and costs
1. **Open.** The camera opens when the user picks a device or clip, or at Start from `vjw.camera` (§1.1). It does not depend on whether a scene uses it.
2. **Close.** Off (`selectCamera('off')` forgets the key, `camera.ts:597`), unplug (`track.onended` → `resetStream`, `:611-615`), or a failed pick.
3. **Idle cost, camera live and 0 mask users:**
   - an rVFC upload of every video frame (`camera.ts:489-495`);
   - `tick` GL for `cam.ref` when the image changed (`:423-437`);
   - no worker.
4. **Cost with mask users** (from earlier measurements, not re-measured):
   - multiclass GPU worker ≈ 28 ms per mask, ≈ 27 masks/s (cutout bench; `agents/STATE.md` 2026-12-11 bench entry);
   - camera GL 2.3 ms p95 next to scene 6.0 ms (cutout step 2 entry);
   - capture → stage 45/55 ms p50/p95 after the lag fix (`STATE.md` camera-lag entry);
   - Emerald Gate GL p50 16.6 ms at scale 1 under load (9.3 entry).
5. **No camera:**
   - `tick` returns after one test (`camera.ts:407`);
   - `native/camera` is hidden, so its layer adds nothing (`scenes/camera.ts:7`, `:51`);
   - the mask stays all-zero, so masked layers vanish and the outline draws nothing (`camera.ts:147`, `:262-270`, `scenes/camera.ts:59-60`);
   - `presence` = 0 (`app.ts:642`), so presence-bound person layers fade (`PRESENCE` bind `builtin.ts:1588`);
   - camera scenes leave the playlist (§3.5);
   - the fixed `native/frame` still draws, because it needs no camera.

## §7 Donor scan (read-only; no donor code run)
| path | purpose | licence | integration mode |
|---|---|---|---|
| `donor/ISF-Files/ISF/Shape Mask.fs` | rect / triangle / circle / diamond alpha mask, invert, repeat | MIT (`ISF-Files/LICENSE`), credit VIDVOX | rewrite by analogy (our `FRAME_SDF` already covers the shapes) |
| `donor/ISF-Files/ISF/Crop and Feather.fs` | 4-side crop with per-side feather | MIT, credit ProjectileObjects / VIDVOX | rewrite by analogy |
| `donor/ISF-Files/ISF/Bordered Box.fs`, `Heart.fs`, `Star.fs`, `Poly Star.fs`, `Neon.fs`, `Layer Mask.fs`, `v002 Vignette.fs` | box with border on transparent bg; heart / star shapes; neon edge; image → alpha mask; vignette | MIT (repo) | rewrite by analogy |
| `donor/gl-transitions-2.0.0/glsl3/{CircleOpen,RectangleIris,HeartWipe,StarWipe,Hexagonalize}.glsl` | shape-iris transitions (shape grows to reveal) | MIT (`gl-transitions-2.0.0/LICENSE`) | already the catalog's transition path (`engine.ts setTransition`) |
| `donor/hg_sdf/hg_sdf.glsl` | SDF helpers (mostly 3D) | `MIT OR CC-BY-NC-4.0` (`:22`) | copy with header |
| `donor/vs3/visual_system_3/renderer/main.js:2600-2640`, `:292-297`, `:2984-3073` | "the layer": a second scene in its own target at 0.5 area, blended screen / over / under / mask into the main scene before the post chain. It **persists across scene switches** (`:295`), and the main scene's pixel budget drops to 0.8 while a layer draws | proprietary early access (`vs3/visual_system_3/report.md:18`) | rewrite by analogy |
| `donor/vs3/visual_system_3/renderer/lib/camlink.js:1-20` | camera shared between windows (H.264 via WebCodecs) | same as vs3 | reference only |
| `donor/td-reverse/.../Samples/Palette/Tools/chromaKey.tox`, `OPSnippets/TOP/cropTOP.tox` | chroma key, crop | Derivative proprietary (`research_td_look.md:10`) | rewrite by analogy |
No donor item gives a camera frame plate or a picture-in-picture compositor beyond the vs3 layer.

## §8 Visual references: how tools do a camera overlay
1. **OBS Advanced Masks** ([forum page](https://obsproject.com/forum/resources/advanced-masks.1856/), [GitHub](https://github.com/FiniteSingularity/obs-advanced-masks); GPL-2.0, v1.6.1, 2026-10-24; actively maintained).
   - Shape masks: rectangle (per-corner radius), circle, ellipse, regular polygon (sides, corner radius), star (spikes, inner/outer radius), heart. Font Awesome icons, squircle and super-ellipse came in later releases.
   - Other mask types: source, image, gradient and chroma masks, plus a separate Feather mask.
   - Masks are filters on one source, not on a whole scene.
   - Integration mode: reference only (an OBS C plugin).
2. **OBS / Streamlabs frame kits** (e.g. [Stream Overlay Maker](https://madegooddesigns.com/tools/stream-overlay-maker/)).
   - Shapes: rect, rounded rect, circle, hexagon, across 12 themes (one is "Neon edge").
   - Method: the frame is a PNG with a fully transparent window, put above the camera source; the camera is moved and cropped under the window.
   - The [Webcam Effects for Streaming Chrome extension](https://chromewebstore.google.com/detail/deigpfkgggbmjpcpcfjicmfnedbccomk) offers rounded rect, hexagon and circle with chroma key and border colour.
   - Paid animated neon frames (e.g. [Elgato Marketplace webcam frames](https://marketplace.elgato.com/product/rgb-stream-8eceffd1-a595-4397-b841-e710700047dd)) ship 16:9 / 4:3 / square / vertical variants.
3. **Tella webcam styles** ([blog](https://www.tella.com/blog/webcam-frame-styles-blob-circle-cut-out)):
   - circle; square with square / round / squircle corners; landscape; portrait;
   - **blob**: a wobbling frame that swells toward gestures, with an optional outline;
   - **cut-out**: the person only, no frame and no background;
   - **pop-out**: the person cut out and in front of a smaller frame, head and shoulders rising out of it; the backdrop inside the frame is the original feed or a solid colour;
   - borders: shadows, a transparent border, a solid offset shadow, and "snake" (an animated glow streak with colour, thickness, glow, pulse length and lap time).
4. **OBS background removal** ([royshil/obs-backgroundremoval](https://github.com/royshil/obs-backgroundremoval); GPL-3.0, 1.4.1, 2026-07-26, pushed 2026-12-15) replaces or removes the background with neural masks: SINet, PP-HumanSeg, MediaPipe Meet. Integration mode: reference only.
5. **Resolume Arena** ([forum search results](https://resolume.com/forum/viewtopic.php?p=58393), [blend modes](https://resolume.com/support/de/blend-modes); ⚠️ unverified: the manual page did not load through the proxy).
   - A layer masks the layers below it through the "50 Mask" blend, or through the layer's Mask Mode (below / all below).
   - A user reported 60–100 ms extra delay on a live SDI camera when it was masked ([thread](https://www.resolume.com/forum/viewtopic.php?p=80444)).
6. **TouchDesigner** ([NVIDIA Background TOP](https://derivative.ca/UserGuide/NVIDIA_Background_TOP)).
   - A key image (white = person) goes into a **Matte TOP** together with the source to replace the background.
   - The key is "multiple frames behind", so the source is delayed with a Cache TOP to match. Windows + RTX only.
   - Mac / no-RTX route: [Derivative tutorial](https://derivative.ca/community-post/tutorial/background-removal-and-custom-webcam-effects-touchdesigner-tutorial/65790).
7. **MediaPipe Image Segmenter** ([docs](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter)).
   - Selfie model (person/bg), "replacing or modifying the background … video calls".
   - Multiclass model: hair, body skin, face skin, clothes, accessories.
   - Output: a category mask and/or confidence masks.
   - This is our model family (`camera.ts:196`).
8. **vs3 "layer"** (donor, §7): a second scene that persists across switches, at half area, with screen / over / under / mask blends.
- **Common across sources:**
  - shapes: circle, rounded rect / squircle, rect, hexagon / polygon, star, heart, blob;
  - backdrop: the camera's own background, a solid colour, a blurred or replaced image, or none (cut-out);
  - scene vs frame: either the frame window shows the camera over the scene, or the person pops out in front of the frame; the scene sits behind both.
- **Not found:** no source above puts the whole program image inside a frame with the camera around it. Close analogues: the vs3 `mask` layer blend (the layer seen only through the main scene's shapes), the Resolume mask layer over all layers below, and our own `clip: inside` (§4).

## §9 MengTo on-demand skills (index only: `~/.claude/skills-library/mengto/INDEX.md`)
1. `webgl-laser` (`INDEX.md:299`): a thin white-hot core with a coloured halo and fog. Our neon frame line uses the same pattern (`frame.ts` "white-hot core").
2. `corner-diagonals` (`:210`): chamfered corners and diagonal-cut frames for sci-fi panels.
3. `framed-grid-layout` (`:228`): thin boundary lines and L-shaped corner brackets.
4. `design-spatial-ar-readouts` (`:157`): reticles, brackets and labels that track a moving subject, with hysteresis on unstable values.
5. `liquid-metal-border` (`:249`): animated WebGL borders, via the React `metal-fx` package on DOM elements, not on our canvas.

## §10 Cinematic camera skills (lead addition; SKILL.md read; no scripts run)
1. `~/.claude/skills-library/mengto/short-twin-camera/SKILL.md` (88 lines). For a person-cam overlay it gives:
   - **Layouts:** half (seam at y = 960 on 1080×1920), third (demo gets the top 1280, camera the bottom 640), full (the camera fills the frame); half is the default.
   - **Framing:** crop knobs `twin-x`, `twin-y`, `twin-zoom` and `top-y` on a 0–1 scale. Keep the mouth, hands and key UI in view.
   - **Timing:** the camera appears three times per cut (open, middle, end). Captions sit near the seam inside a 3:4 safe area (y 240–1680).
   - The rest is the HeyGen avatar / FFmpeg pipeline; `scripts/half.py` and `twin_batch.mjs` were not run.
2. `~/.claude/skills-library/mengto/design-motion-for-shot-transitions/SKILL.md` (19 lines):
   - **Silhouette- or prop-driven handoffs** (match cuts): mark the last outgoing pose, the peak speed and the first incoming pose; a 6–12 frame snap at 24 fps.
   - A picture within a picture needs screen time before the snap. Register its corners and keep the rim and foreground in front.
   - Chromatic aberration follows the zoom *rate*, not the amount, and tapers to 0 at rest.
   - Check: step through the seam frame by frame, and watch it once with the effect off.
3. `~/.claude/skills-library/mengto/control-camera-lenses/SKILL.md` (20 lines; Three.js):
   - **Subject tracking:** focus on the nearer visible eye; keep the last valid focus when the target is lost.
   - Dolly vs zoom (a zoom at a fixed position crops the same perspective). Separate controls for pose, focal length, focus and aperture.
   - Signed thin-lens blur that rejects background bleed across a sharp foreground edge.
   - For a 2D person-cam the transferable parts are: keep the subject sharp, blur only the plate, and hold the last valid target.
4. `~/.claude/skills-library/mengto/direct-procedural-short-films/SKILL.md` (19 lines): shot order by intent. Each beat records verb, object, visible change and frame. A shot owns its local clock; the cut owns its order and duration. A repeated image gets a new job each time. Its relevance to a live overlay is indirect: when the camera appears, and why.
5. Other `[procedural-film]` skills that fit (`INDEX.md:153-161`):
   - `design-spatial-ar-readouts` (§9.4), for brackets and reticles that track the person;
   - `render-eyewear-and-lens-distortion` (`:161`), for a lens / refractive-glass window over the view.
   - The other five (chrome wordmarks, hands, first-person camera, photoreal sets, surface dot grids) do not address a person-cam overlay.
