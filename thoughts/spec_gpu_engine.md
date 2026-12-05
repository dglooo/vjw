# Epic spec: Advanced GPU rendering engine (G editor → generative engine)

## TL;DR
The user (2026-12-04, pasted brief «VeeJay Wizard — Advanced GPU Rendering Engine») asks to grow the G shader editor
into a full generative-graphics engine for complex audio-reactive VJ scenes: custom vertex + fragment shaders,
Shadertoy multipass (Buffers A–D, iChannel0–3), a GPU particle engine, a per-layer compositor, the camera as shader
textures, a configurable post chain, a GLSL function library, audio in every shader kind, a richer G editor and a
Remote AI API that exposes all of it. Hard rule from the brief: reuse what works, never rebuild the audio engine
(FFT, BPM, beats) or the video capture.

## Freshness
- 2026-12-04, lead. Source commit `2ffa69b` (branch `dev`). Research: none yet (S1 gap map pending).

## Requirements (acceptance IDs; the user's numbering)
- **R1 Shader pipeline.** User vertex + fragment shaders, GLSL ES 3.0, multipass, FBOs / render targets, ping-pong,
  Shadertoy Buffers A–D, iChannel0–3, pass dependencies, float / half-float targets where the GPU supports them.
  Full backward compatibility with today's `mainImage()` shaders.
- **R2 GPU particles.** GL_POINTS + instancing, GPU simulation (position + velocity buffers), procedural shapes and
  morphing, curl / simplex / FBM, size / colour / speed / alpha control, additive blend, perspective + depth
  attenuation; 10 000 … 1 000 000 particles scaled to the GPU.
- **R3 Compositor.** Independent layers in one canvas, each with its own shaders, render target, uniforms, textures,
  opacity, geometric mask, position + scale, order, blend (Normal, Add, Screen, Multiply, Difference, Alpha Mask);
  one shader's output as another's input texture.
- **R4 Video textures.** The existing capture as shader inputs: live video, person mask, alpha, previous frame;
  background removal, Sobel edges, silhouette outline, video displacement, video feedback, video-to-particles,
  MediaPipe pose tracking. No second capture system.
- **R5 Post chain.** HDR, bloom, Gaussian blur, motion trails, feedback, chromatic aberration, DoF (if depth exists),
  tone mapping, colour grading, vignette, film grain; per layer and on the final image.
- **R6 GLSL library.** SDF, raymarching, ray casting, simplex / Perlin / curl / Voronoi noise, FBM, domain warping,
  fractal geometry, quaternion rotation, fluid, reaction-diffusion, particle morphing, procedural materials,
  volumetric light; includable from user shaders.
- **R7 Audio.** The existing audio engine's parameters reachable from every shader kind, pass, particle system and
  layer. No new FFT / BPM / beat detection.
- **R8 G editor.** Vertex + fragment editing, several passes, texture channels, uniforms, layers, intermediate-buffer
  preview, hot reload, compile errors with line numbers, keep the last working shader on error. Modes: Classic
  fragment, Multipass, GPU particle scene, Composite scene.
- **R9 Remote AI API.** External AI agents get the full engine contract; create complex scenes; upload vertex +
  fragment shaders; manage passes, particle systems, textures and layers; get compile errors and screenshots; get
  FPS and render stats; save and restore working versions of scenes. SKILL.md and the Remote AI docs describe it all.
- **R10 Scene format.** A versioned JSON project: metadata, shaders, passes, textures, uniforms, particle systems,
  layers, masks, audio bindings, post, animation settings; exported and imported as one file.
- **R11 Performance.** Full HD at 60 fps on compatible hardware: adaptive resolution, adaptive particle count, GPU
  resource management, a shader compile cache, render-target reuse, performance monitoring, capability detection,
  graceful fallback, WebGL context-loss recovery; no per-particle CPU work. WebGL2 stays the backend; leave a seam
  for WebGPU / WGSL compute later.

- **R12 AI-authored scenes (user 2026-12-04: «чтобы ИИ мог сам клепать сцены по промпту… разные ИИшки подключать,
  сохранять сцены на нашем движке»).** Any external AI with the skill (Claude, Codex, ChatGPT…) builds a complete
  scene from a prompt through the relay (passes, particles, layers, masks, post, audio bindings), gets validation and
  compile errors back, and saves it into the user's library as a normal scene, with versions to restore. Several AIs
  at once stay apart by relay rooms. Scope note (same day): the FULL R1–R12, not only the look upgrade.

- **R13 Hardware tiers — DEFERRED to the backlog (user 2026-12-05, later the same day: «историю с платформой отложим; сделаем все новые фичи, посмотрим, будет лагать — будем делать профили»).** Original (user 2026-12-05: «на маке это будет работать хуёво, а на компе с хорошей видюхой нормально —
  надо это разруливать»).** The engine must scale by machine: a weak laptop GPU (the M4 MacBook) and a desktop PC
  with a strong discrete GPU get different budgets, particle counts and post quality, chosen by capability detection
  + a measured profile, not one fixed 5 ms line. **Details (user 2026-12-05):** output Full HD, one screen plus a
  projector. Show machines: a Windows PC with a GTX 1070 or an RTX 3060, and the M4 MacBook. Two profiles: **Mac Light**
  (fewer points, cheaper post) and **PC Full**; auto-detected at start, switchable by hand.

## The user's order of work (§12 of the brief)
Audit → multipass + channels → vertex shaders + particles → compositor → video textures → post → G editor + Remote
AI → scene export / import → backward compatibility + performance. Each stage implemented and tested in turn.

## Done criterion (the user's)
One scene, in one canvas, driven from the G editor and the Remote AI API: the live person without background, a
white outline on the person, 3D procedural architecture inside a triangle mask, hundreds of thousands of green
audio-reactive particles outside it, smooth morphing of volumetric shapes, bloom, reflections and spatial effects.

## Kept (safety, not process)
The app-wide flash gate (≤ 3 luma steps > .10 per second, `post.ts`) on every new path; light on a hit only through a
flash-gated ⚡ input (I-FL1); the frame budget; the relay's token-only auth and rooms; headless harnesses only.

## Non-goals
Set after the S1 gap map: anything the codebase already delivers is reuse, not new work.

## Open questions (for S1 research, then the designer)
1. Which R1–R9 items already exist (file:line), which are partial, which are missing.
2. Where a user-authored multipass / particle / composite document lives: the G editor's shader file, the scene
   document (`SceneDoc` layers), or both.
3. How the relay contract grows without breaking today's skill and CLIs (`push` / `state` / `export`).
