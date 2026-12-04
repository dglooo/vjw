# Research: GPU engine (S1, spec_gpu_engine.md R1–R11)

## TL;DR
- Most engine parts exist in some form, but each sits on its own path. Multipass + persistent/half-float targets exist for ISF and syn shaders (`live.ts:326-329`, `:448-460`). The toy (`mainImage`) path is one pass (`catalog.ts:80`). Compositing is up to 4 layers, 7 blends, masks + clip, 8-bit. GPU particles exist as fixed natives (TF to 1 M, WebGPU splat ≥ 256 K). A post chain exists only inside vs3 natives. Audio reaches every node input through bindings.
- Missing: user vertex shaders, Buffers A–D for toys, user-authored particle systems, layer→layer textures, per-layer transform, Alpha Mask blend, an app-wide HDR/tone-map/post stage, an `#include` GLSL library, a multipass editor, relay calls for scenes/stats, scene `v` > 1, and context-loss recovery (we reload).
- Why the look reads dated (evidence in §3): 8-bit compositing with no global tone map; a different tone curve per native; 1 px aliased GL lines (`antialias:false`); flat 2D sprite discs without depth attenuation in `native/particles`; random-disc particle layouts against the reference's structured parametric point lattices; thresholded 5-tap bloom.
- Budget facts (M4, 1728×1118, billed p95 per scene ≤ 5.0 ms): 1 M TF points cost 14.9 ms at res 1. The WebGPU splat path costs 5.4–8.2 ms for 256 K–1 M points. The done-criterion scene combined is unmeasured (§6).

## Freshness
- 2026-12-04, researcher. Source commit `2208e4f` (branch `dev`). Code read on disk. Earlier artifacts cited, not re-scanned: `research_editor_effects.md` §3–4, `research_gpu3d.md`, `research_donor_vs3_ui.md` §4, `research_donor_visual_system_2.md` §5, `research_td_wave2.md`, `research_camera_xplat.md` §1.
- Versions (npm, 2026-12-04): three 0.187.0 MIT (ours 0.187.0); twgl.js 7.0.5 MIT, modified 2026-12-01 (ours 7.0.0); @mediapipe/tasks-vision 1.3.0 Apache-2.0 (ours 1.2.2); postprocessing 6.39.6 Zlib; lygia 1.4.1 (2026-02-07) Prosperity+Patron; hydra-synth 1.4.0 AGPL-3.0; vite-plugin-glsl 1.6.4 MIT (2026-11-23); glslify 7.1.1 MIT.
- GitHub API (2026-12-04): glslViewer BSD-3-Clause, release 3.5.2 (2026-02-07), push 2026-12-01; glsl-pipeline MIT, release 4.0.0 (2024-10-30), push 2025-09-09; KhronosGroup/ToneMapping Apache-2.0, push 2026-10-06; cables-gl/cables pushed 2026-12-04 (the API shows no licence; the cables docs say MIT).

## §1 Gap table (R1–R11)
| Item | Status | Evidence | Note |
|---|---|---|---|
| R1 mainImage toys | exists | `fx/glsl.ts:15-31,60-63`, `fx/catalog.ts:75-84` | ES 3.00 wrapper, `HW_PERFORMANCE 1`, alpha forced 1 |
| R1 user vertex shader | missing | `fx/glsl.ts:8-10` fixed VS; `fx/types.ts:21` ISF custom `.vs` = `unsupported` | `ShaderDef.vs` field exists, always the engine triangle |
| R1 multipass / FBO / ping-pong | partial | `live.ts:326-329` pairs per TARGET, `:448-460` pass loop + `pair.reverse()` | ISF `PASSES` + syn `PASSES` only; one program per def, dispatch by `PASSINDEX` (`live.ts:317,456`) |
| R1 Buffers A–D (toy) | missing | `catalog.ts:80` `passes: [{persistent:false,float:false}]`; `docs/ai-shader-guide.md:61` "No Buffer A–D" | one `code` string per node (`doc.ts:12`) |
| R1 iChannel0–3 | partial | `live.ts:92-97`: ch0 = audio 512×2 R8, ch1–3 = one 256² noise | no buffer, camera or image channels |
| R1 half-float targets | exists | `engine.ts:36` `HALF` = EXT_color_buffer_float; `:99-100` RGBA16F with `hdr` | RGBA32F never used |
| R1 pass dependencies | partial | `fx/isf.ts:154` pairsByTarget; syn screen pass last (`fx/syn.ts:6-7`) | linear order only, no graph |
| R2 GL_POINTS + GPU sim | exists | `scenes/particles.ts:12-15` TF ping-pong (twgl example, MIT); `scenes/points.ts:1-10` | integrate + rasterise in one pass |
| R2 instancing | partial | `drawArraysInstanced` quads in `scenes/spectrum.ts:134`, `serpent.ts:776,788`, `lasers.ts:617` | particle natives use TF points, not instances |
| R2 curl/simplex/FBM | partial | `points.ts:1-3` swarm curl over webgl-noise snoise | particles.ts has no noise field |
| R2 shapes + morphing | partial | `scenes/creatures.ts:1-6` animal targets, index-stable morph | fixed sets, not user shapes |
| R2 perspective + depth attenuation | partial | `creatures.ts:98` `FOCAL / w`; `gl/view.ts:7-12` orbit camera, no depth buffer | `particles.ts:124` z = 0, flat |
| R2 10 K–1 M scaling | partial | `particles.ts:29` COUNT_MAX 1 048 576; `:38-44` WebGPU splat ≥ 262 144 (`gpu/splat.ts`) | count is a value, no adaptive count |
| R2 user-authored particles | missing | natives only (`gl/scene.ts:8-17`) | |
| R3 layers (≤4) | exists | `doc.ts:13,17,22` LAYERS_MAX 4 | bottom first |
| R3 own shader + target per layer | partial | `live.ts:533,546` gen → `small` or shared `temps` | one shared ping-pong per scene (`engine.ts:120`) |
| R3 blends | partial | `doc.ts:9` normal/add/screen/multiply/max/difference/dodge | no Alpha Mask blend |
| R3 geometric mask | partial | `scenes/frame.ts:1-6,43` SDF rect/rounded/circle/hex/n-gon 3–12; `live.ts:525` scene's FIRST frame clips | one shape per scene, inside/outside |
| R3 position + scale per layer | missing | `LayerDoc` has none (`doc.ts:13`) | |
| R3 layer→layer texture | missing | layer output lives in `temps`, overwritten (`live.ts:546`) | fx chain inside a layer only (`inputImage`) |
| R4 live video | exists | `scenes/camera.ts:1-8` native/camera; `camera/camera.ts:79-90` `cam.tex/mask/xf/ref` | |
| R4 person mask / alpha | exists | `cam.mask` EMA; layer `mask` person/background (`live.ts:216-236`) | |
| R4 outline | exists | `scenes/camera.ts:57,77-84` native/outline, mask iso-line | |
| R4 previous frame / feedback | partial | `scenes/history.ts:1-4` 32-frame RGBA8 ring at ½ size | as a filter native |
| R4 Sobel edges | partial | Sobel taps inside `fx/own/td-feedback.fs:189`, `edge-rings.fs:61` | no stand-alone Sobel filter |
| R4 video→particles | partial | `points.ts:4-6` scatter: the layer image as points | |
| R4 pose landmarks | missing | `camera/segment.worker.ts:84-91` pose-lite gives the mask only | landmarks never posted |
| R4 camera into toys | missing | `live.ts:95-97` | |
| R5 bloom | partial | `gl/bloom.ts:1-4` dual-filter (Bjørge 2015), RGBA16F, threshold .5; used inside natives; `fx/own/bloom.fs` as a layer fx | no bloom on the final image |
| R5 blur / trails / feedback | partial | `fx/own/rgba-blur.fs`, `hsv-blur.fs`, `radial-blur.fs`, `trails.fs`, `feedback-zoom.fs`, `td-feedback.fs` | per-layer fx; no Gaussian on the final image |
| R5 chromatic ab., vignette, grain, grade, tone map | partial | `vs3/chain.ts:34-41,240`, `vs3/host.ts:98-114` (soft luma tone map, grain ±.014) | vs3 natives only; `fx/isf/Chromatic Aberration.fs` as a layer fx |
| R5 DoF | missing | no depth texture except `serpent.ts:714,749` (its own) | |
| R5 final-image chain | missing | `engine.ts:230-258`: copy (or the fade) + gain/flash tint only | |
| R6 GLSL library / `#include` | missing | no `#include` in `web/src`; syn scenes get a 214-line `fx/syn/preamble.glsl` prepended (`fx/syn.ts:19`) | toys get no helpers |
| R7 audio in every shader | partial | `bind.ts:34` `SOURCE_IDS` drive any node input or layer opacity/speed (`live.ts:353-372`); a toy's `uniform float x; // = d` becomes a bindable input (`fx/glsl.ts:37-58`); `iTime` = music time (`edit.ts:165`) | natives get `Sources` per draw (`gl/scene.ts:8`) |
| R8 G editor | partial | `editor/Shader.tsx:1-12`: one fragment, compile after 700 ms rest (`:35`), errors by line, last good keeps playing, Export/Import `.glsl` | no vertex, passes, channels, layers, buffer preview |
| R9 relay contract | partial | `deploy/ai-relay.mjs:1-11,105-111`: `push` / `export` / `state` / `guide`, PNG still back; `shaderfile.ts:78-83`; skill `deploy/skill/vjw-shader/SKILL.md` | no FPS/stats, scenes, layers, passes or versions |
| R10 scene JSON | partial | `doc.ts:17` `SceneDoc v:1`; `parseScene` rejects other `v` (`doc.ts:112`); export `library.ts:344`, import `:348` | no passes, textures, particles, post fields |
| R11 adaptive res | exists | `quality.ts:35` governor scale .6–1; layer `res` .25–1 (`doc.ts:97`) | |
| R11 compile cache / async compile | exists | `engine.ts:54-71` program map + KHR_parallel_shader_compile (`live.ts:91,910`) | toy cache never evicts (`live.ts:121-123`) |
| R11 GPU timing / monitoring | exists | `engine.ts:38,174` timer query per scene; `quality.ts:3-13` | not exposed to the relay |
| R11 capability detection | partial | `HALF` (`engine.ts:36`), timer ext, PARALLEL, WebGPU device (`particles.ts:50-51`) | |
| R11 RT reuse | partial | shared `temps`, `scratch` (`engine.ts:120`, `live.ts:273`) | per-node pass pairs never pooled |
| R11 context loss | missing | `engine.ts:18` `webglcontextlost` → `location.reload()` | |

## §2 Seams (where new kinds plug in, and what each breaks)
- **Multipass toy.** Seam: `toyDef` (`fx/catalog.ts:75-84`) builds a `ShaderDef`. `node()` (`live.ts:316-329`) already allocates TARGET pairs from `passes`. `run()` (`live.ts:448-460`) already swaps them. Breaks: (a) one program per def, so a pass is picked by `PASSINDEX` (`live.ts:317,456`), while Shadertoy buffers are separate sources per pass; (b) the toy limiter redirects every pass into `lim.raw` (`live.ts:451`; its comment assumes "one pass, no TARGET"), so TARGET passes would land in the wrong target; (c) `NodeDoc.code` is one string ≤ `CODE_MAX` 65 536 (`doc.ts:12,21`) and a relay push is ≤ 4×65 536 bytes (`ai-relay.mjs:18`). Back-compat: a single-pass toy has `passes:[{…}]` with no TARGET today, so a multipass toy needs another shape or `ref` prefix.
- **Flash gate on toys.** The toy limiter (`live.ts:140-206`, post.ts `toyLimit`) runs on a toy's final output off a tile (`live.ts:329`). Each multipass output and each new layer kind needs the same, or ⚡-only light (I-FL1, `particles.ts:4-6`).
- **User particle system.** Seam: `Native` / `NativeDef` (`gl/scene.ts:8-17`), the TF pattern (`particles.ts`, `points.ts`), the GL state restore list (`gl/glstate.ts`). `toyOf` (`live.ts:111`) is the precedent for a code-bearing `ref` prefix. Natives get the limiter only for `native/video` and hot vs3 (`live.ts:314`). Budget: the per-scene billed p95 ≤ 5.0 ms line (`design_gpu3d.md:266`).
- **Per-layer transform / shape mask / Alpha Mask.** Seam: the composite shaders (`live.ts:241-272`) sample `uSrc` at `gl_FragCoord/uRes`. Their uniforms are `cu` / `cd` (`live.ts:254,272`). `masked()` (`live.ts:221-235`) already multiplies by the person mask and by the frame clip (`FRAME_SDF`, `frame.ts:19`). The clip comes from the scene's FIRST `native/frame` (`live.ts:525`). Breaks: the fast path (`live.ts:536`) must exclude a transformed layer. `BLENDS` lists live in two places (`doc.ts:23`, `live.ts:209`).
- **Layer→layer input.** A layer's output sits in the shared `temps` / `small` (`live.ts:546`). The next layer overwrites it, so feeding one layer into another needs a kept target per layer (memory × layers).
- **Camera into shaders.** `cam.tex`, `cam.mask` and `cam.xf` are module-level GL textures (`camera.ts:79-82`). Toy channels are fixed in `TOY` (`live.ts:95-97`). A masked layer holds a camera user (`live.ts:468-470`).
- **HDR + final post.** The shots, temps and scratch are RGBA8 (`engine.ts:116,120`, `live.ts:273`). `renderTarget(true)` gives RGBA16F (`engine.ts:99-100`). A final chain fits after `copy`/fade in `engine.render` (`engine.ts:246-258`), before gain/flash.

## §3 Why our look reads dated (evidence)
Reference `scratchpad/cosmic-portal/ref.jpg` (the researcher's visual read, not measured): a black ground and one saturated green; dense point lattices on parametric surfaces (wave sheets, a ring torus, lobed shells); round dots whose size and spacing follow perspective; brightness from point density where the sheets fold; a tight glow; thin anti-aliased white lines (a triangle, a floor grid, a fan from the apex); a mirror floor reflection.
1. **8-bit compositing, no global tone map.** The shots, temps and the difference/dodge scratch are RGBA8 (`engine.ts:116,120`, `live.ts:273`). Layers add and screen in 8 bits (`live.ts:565-575`), so overlaps clip at 1.0 and band. A dither exists in only 4 natives (glitch, shatter, serpent, lasers: grep `dither`). Current practice renders and blends in float, then tone-maps once: three.js skips tone mapping into render targets and needs an explicit OutputPass / ToneMappingPass ([three forum, tone mapping overview](https://discourse.threejs.org/t/tone-mapping-overview/75204)).
2. **A different tone curve per native.** particles / swarm / creatures use per-channel `1 − exp(−1.2·x)` (`particles.ts:66,135-140`). vs3 uses a luma Reinhard-like curve (`vs3/host.ts:113`). Lasers use a max-channel curve (`lasers.ts:6,75`). A per-channel curve drifts the hue toward white as the value rises. Current options: Khronos PBR Neutral (May 2024; Filament, Babylon, model-viewer and three.js adopted it; [Khronos news](https://gamedev.net/news/khronos-pbr-neutral-tone-mapper-released-for-true-to-life-color-rendering-of-3d-objects-r2733), reference code Apache-2.0 at github.com/KhronosGroup/ToneMapping). AgX, as in three.js: "less saturated than ACES Filmic" ([three forum](https://discourse.threejs.org/t/is-agx-tonemapping-implemented-correctly/60609)).
3. **Bloom.** Ours is dual-filter: a 5-tap down / 8-tap up with a hard threshold of .5 on the max channel (`bloom.ts:1-9,22-32`), applied per native. Current practice is Jimenez (SIGGRAPH 2014, CoD:AW): a 13-tap downsample on the HDR buffer with no threshold, a 3×3 tent upsample, and mixing by a small factor. Its stated aim is no pulsating ("fireflies") ([LearnOpenGL, Phys. Based Bloom](https://learnopengl.com/Guest-Articles/2022/Phys.-Based-Bloom), [iryoku slides](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/)).
4. **Aliased 1 px lines.** The stage context has `antialias:false` (`engine.ts:17`). scope and plexus draw `gl.LINES` / `LINE_STRIP` at 1 px; their thickness comes from bloom (`scope.ts:48,87`, `plexus.ts:221`). WebGL ignores most `lineWidth` values; the range is implementation-defined, and wide lines are drawn as triangles ([MDN lineWidth](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/lineWidth), [Mozilla bug 1560771](https://bugzilla.mozilla.org/show_bug.cgi?id=1560771)). Only serpent uses MSAA + depth (`serpent.ts:714-762`).
5. **Flat sprites.** `native/particles` draws at z = 0. Its size depends on audio and hash, not on depth (`particles.ts:123-124`). Its falloff is `(1 − r²)²` (`particles.ts` FS). The three.js points shader scales size by `scale / −mvPosition.z` under perspective ([PointsMaterial docs](https://threejs.org/docs/pages/PointsMaterial), [forum](https://discourse.threejs.org/t/scaling-particles-based-on-camera-distance/5818)). We have this only in creatures (`creatures.ts:98`), via a shared orbit camera with no depth buffer (`view.ts:7-12`).
6. **Unstructured layouts.** particles spawn as a random disc (`particles.ts:92-96`) and swarm as curl noise (`points.ts:1-3`). The reference's look comes from points on parametric surfaces, which TD POPs also build (GPU compute points, "millions+" per Derivative: [Learning About POPs](https://docs.derivative.ca/Learning_About_POPs)).
7. **Counts and resolution.** N\*_shipped = 49 152 points at layer res .5 (`particles.ts:7-10`). The governor floor is .6 (`quality.ts:35`). A lower-res layer is upscaled linearly in the composite (`live.ts:573`), which softens points and lines.
8. **No final grade.** No vignette, grain or chromatic aberration outside vs3 natives (§1 R5). The reference uses none heavily either (visual read).

## §4 Outside references (web)
| Ref | What to reuse | Licence | Fresh | Mode |
|---|---|---|---|---|
| Shadertoy multipass | Buffers A–D render in order before Image; a buffer reads its own last frame. Renderpass JSON: `inputs` with channel/type/src/sampler (`research_editor_effects.md` §3) | site default CC BY-NC-SA 3.0 (`research_render_stack.md` §7) | shadertoy.com returns 403 to our fetchers (2026-12-04) | model only |
| ISF multipass | `PASSES` with TARGET/PERSISTENT/FLOAT/WIDTH/HEIGHT ([ISF primer ch. 7](https://docs.isf.video/primer_chapter_7)) | MIT runtime | ours: `fx/isf.ts` | have |
| glslViewer / glsl-pipeline | one source, passes chosen by `#define BUFFER_n`, `DOUBLE_BUFFER_n` (ping-pong), `BACKGROUND`, `POSTPROCESSING` (`u_scene`, `u_sceneDepth`) ([glsl-pipeline](https://github.com/patriciogonzalezvivo/glsl-pipeline)) | BSD-3-Clause / MIT | 3.5.2 (2026-02-07), push 2026-12-01 / 4.0.0 (2024-10-30) | copy the convention |
| lygia | SDF, noise (simplex/curl/voronoi/FBM), raymarch, colour, tone map; `#include` by file | Prosperity-3.0 + Patron (non-commercial) | 1.4.1 (2026-02-07), push 2026-10-24 | vendor the needed files or `vite-plugin-glsl` 1.6.4 (MIT) for includes |
| three.js GPGPU / TSL | `GPUComputationRenderer` float ping-pong (WebGL2); TSL compute particles: `webgpu_compute_particles` uses 200 000 points (r187 source, 2026-12-04) | MIT | 0.187.0 (2026-10-30) | import-as-dep (already a dep) |
| Khronos PBR Neutral | tone-map reference GLSL | Apache-2.0 | push 2026-10-06 | copy with header |
| Jimenez bloom | 13-tap down + tent up on HDR | technique (slides) | 2014 / LearnOpenGL 2022 | rewrite |
| cables.gl | node-graph web VJ engine, ops for multipass, particles, post | MIT (cables docs) | push 2026-12-04 | reference only |
| hydra | live-coding chain over feedback buffers | AGPL-3.0 | 1.4.0 (2025-09-14) | reference |
| KodeLife (hexler) | desktop live GLSL editor with passes | proprietary ⚠️ unverified | — | UX reference |
| EXT_float_blend | blending into RGBA32F needs it; not Baseline. Apple GPUs lack RGBA32F blending (WebKit bug 247240). RGBA16F is renderable via EXT_color_buffer_float ([MDN](https://developer.mozilla.org/docs/Web/API/EXT_float_blend)) | — | — | capability rule |

## §5 Donor inventory (cited, not re-scanned unless marked)
| Path | Purpose for this epic | Licence | Mode | Source |
|---|---|---|---|---|
| `donor/webgl-noise/src/` (noise2D/3D/4D, noise3Dgrad, psrdnoise2D, cellular*, classicnoise*) | R6 simplex / Perlin / cellular noise; curl from `noise3Dgrad` | MIT (Ashima, McEwan) | copy (already in `points.ts` NOISE) | ls 2026-12-04; INDEX L24 |
| `donor/hg_sdf/hg_sdf.glsl` | R6 SDF primitives + domain ops (raymarched architecture) | MIT OR CC-BY-NC-4.0 | copy | INDEX L24 |
| `donor/ISF-Files/ISF/` (327 `.fs`) | multipass ISF examples (PERSISTENT/FLOAT buffers) | MIT collection; per-file credits vary | copy (have) | `research_editor_effects.md` §1 |
| `donor/interactive-shader-format-js` | the ISF parser, ported to `fx/isf.ts` | MIT | done | `fx/isf.ts:1-30` |
| `donor/visual_system_2/glsl/01–07` | helper library of 160+ functions (preamble, img helpers, hue/sat, `_edgeDetect` via dFdx/dFdy, noise/FBM, the post meta-control chain) and a Shadertoy importer protocol | no header (strings recovered from a commercial app binary) | already prepended to syn scenes (`fx/syn.ts:19`) | `research_donor_visual_system_2.md` §5, L189 |
| `donor/vs3/visual_system_3/renderer/lib/` (`noise-glsl.js`, `limitless3d-stage.js`, `laser-stage.js`) and `visual_kit/src/scenes/` (flow, wisp, grove, forge, fluid: particle scenes on three) | three.js stages and particle scenes; the post chain is already ported (`vs3/chain.ts:7-12`) | friends' code, used with permission (2026-11-19); `noise-glsl.js` = Ashima simplex (MIT) | port via `vs3/host.ts` | `research_donor_vs3_scenes.md`, `_ui.md` §4 |
| `donor/td-reverse/touchdesigner/` POP snippets (plexus via atomicAdd, Verlet chain, pointRender) | R2 particle ops and a 3D point-camera reference | the user's dump, personal use | rewrite by analogy | `research_td_wave2.md` L21, L83 |
| `donor/gl-transitions-2.0.0` | transitions; ships `glsl3`, `wgsl`, `msl` variants | MIT | have | INDEX L24 |
| twgl.js `examples/transform-feedback-particles-va.html` (not in donor/) | the TF particle pattern behind `particles.ts` | MIT | done | `particles.ts:12-15` |
- Not in donor/: a Shadertoy multipass runtime, lygia, an HDR tone-map library, a GPU line renderer. `research_gpu3d.md` §11 found no 3D or particle engines in donor/.

## §6 Unknowns (and how to settle them)
1. **Done-criterion budget.** Unmeasured: hundreds of thousands of points + camera segmentation + a raymarched stage + bloom at Full HD 60 fps. Measured parts (M4, 1728×1118, billed p95, alone): 1 M TF 14.9 ms at res 1, 22.1 at res .5; 65 536 at 5.3–5.9 ms (`particles.ts:7-10`); splat 5.4–8.2 ms for 256 K–1 M plus a 1.05 ms snapshot (`particles.ts:38-44`); swarm 131 072 at 5.6 ms (res .75, `points.ts:20`); scatter ≈120 K at 2.65 ms (`spec_scenes_wave3.md:40`). Full HD is ≈7 % more pixels than 1728×1118 (arithmetic). To settle: a bench run of the composed scene (bench.ts).
2. **Camera segmentation cost on the main GPU frame.** ⚠️ Not found in code headers. Settle with the `camera/metrics.ts` probe or `research_camera_xplat.md` gaps.
3. **Shadertoy buffer format and the Common tab.** Forum sources disagree on 16-bit vs 32-bit buffers ([Babylon forum](https://forum.babylonjs.com/t/shadertoy-using-buffera-as-input-to-buffer-a/27681)). shadertoy.com returns 403. ⚠️ unverified. Settle by reading a public multipass shader's JSON through the Shadertoy API (needs an app key).
4. **RGBA16F blending on the M4 in Chrome.** Not tested here. The bloom and trails already render into RGBA16F (`bloom.ts:51-52`, `points.ts:1-3`), which suggests it works for the TF + additive path ⚠️. Settle with a one-line capability probe.
5. **WebGL context-loss frequency.** Unknown; today the page reloads (`engine.ts:18`).
6. **lygia licence fit.** A fact: Prosperity allows personal use; spec §6 allows any licence. The commercial path is per-version paid ([lygia README](https://github.com/patriciogonzalezvivo/lygia#license), `research_editor_effects.md` L82).
7. **PoseLandmarker landmarks in the worker.** The model already runs (`segment.worker.ts:86-91`); landmark output volume and cost ⚠️ unmeasured.
