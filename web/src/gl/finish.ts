// native/finish (GPU engine 2.3; design_gpu_engine L175, L498-513, L824, L920): the one node that turns a post scene's
// HDR composite into the displayed image. Bloom v2 (createBloom2) mixed in, exposure, the NaN / Inf guard and max(c, 0),
// Khronos PBR Neutral, a dither, alpha 1, into the bound target. Stage 6 (6.2; design L175, L588) adds, inside the same
// pass, the grade (aberration, contrast, saturation, tint; vignette and grain after the curve) and the ⚡ `hit` glow.
// No encode follows the curve (L5): display-referred in, display-referred out, as the composite holds it today. Not in
// `catalog` (the layer picker never offers it); gl/live.ts draws it, gates its ⚡ `hit` (the def's `flash`) and runs the
// scene limiter after it, so this file never imports live.ts (plan § Deviations 5, 6).
import type { Value } from '../fx/types'
import { KNOBS } from '../vs3/chain'
import { createBloom2 } from './bloom'
import { fullscreenProgram } from './engine'
import { heatStep } from './post'
import type { NativeDef } from './scene'

const EXPOSURE = [0.25, 4] as const // knob: a gain, ±2 stops; above 0, so the ×/÷ slew never sticks at 0

// Exposure goes on before the guard, so an overflow to Inf is caught too (the same output as the step's order).
const FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc, uBloom;
uniform vec2 uRes;
uniform float uK, uExposure, uHot, uAber, uVig, uGrain, uGrainT, uContrast, uSat;
uniform vec4 uTint;
out vec4 outColor;
// Khronos PBR Neutral: PBR_Neutral/pbrNeutral.glsl of https://github.com/KhronosGroup/ToneMapping, Copyright 2024 The
// Khronos Group, Inc., SPDX-License-Identifier: Apache-2.0 (the repo's .reuse/dep5). Copied verbatim with its header:
// Input color is non-negative and resides in the Linear Rec. 709 color space.
// Output color is also Linear Rec. 709, but in the [0, 1] range.

vec3 PBRNeutralToneMapping( vec3 color ) {
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;

  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;

  float peak = max(color.r, max(color.g, color.b));
  if (peak < startCompression) return color;

  const float d = 1. - startCompression;
  float newPeak = 1. - d * d / (peak + d - startCompression);
  color *= newPeak / peak;

  float g = 1. - 1. / (desaturation * (peak - newPeak) + 1.);
  return mix(color, newPeak * vec3(1, 1, 1), g);
}
// End of the Khronos text.
// vs3: the friends' three.js engine, used with permission (2026-11-19); donor/vs3/visual_kit/src/engine/post-shaders.js,
// FinishShader (vs3/host.ts FINISH): the aberration's offset, the vignette, the film grain and its hash.
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uGrainT) * 43758.5453); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, d = uv - 0.5, off = d * uAber * 0.003; // vs3 FINISH: red out, blue in, at the edges
  vec3 src = vec3(texture(uSrc, uv + off).r, texture(uSrc, uv).g, texture(uSrc, uv - off).b), b = texture(uBloom, uv).rgb;
  vec3 c = (mix(src, b, uK) + b * uHot) * uExposure; // ⚡ hit: the bloom added on top, a glow around what is bright
  // The grade, before the curve, which then compresses what it pushes past 1. At its defaults (contrast 1, saturation
  // 1, tint white) each term is an exact 0 or × 1, so the defaults draw 2.3's output bit for bit (T-FIN6).
  c += (c - 0.5) * (uContrast - 1.0); // contrast about mid-grey
  c += (c - dot(c, vec3(0.2126, 0.7152, 0.0722))) * (uSat - 1.0); // saturation about the pixel's Rec. 709 luma
  c *= mix(vec3(1.0), uTint.rgb, uTint.a); // tint: a colour filter, its alpha the amount
  // The NaN / Inf guard of vs3/host.ts FINISH (N4); vs3: the friends' three.js engine, used with permission
  // (2026-11-19). A NaN or Inf pixel reads black; max(c, 0): the curve never gets a negative input (design L824).
  c = any(isnan(c)) || any(isinf(c)) ? vec3(0.0) : max(c, 0.0);
  c = PBRNeutralToneMapping(c);
  c *= 1.0 - uVig * dot(d, d) * 2.4; // vs3 FINISH: the vignette
  c += (hash(uv * vec2(1287.0, 718.0)) - 0.5) * 0.028 * uGrain; // vs3 FINISH: the film grain, ± .014 at 1, rolled per frame
  // The dither: ± half an 8-bit step of interleaved gradient noise (Jimenez, SIGGRAPH 2014). Static, so a frame repeats.
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  outColor = vec4(clamp(c + (n - 0.5) / 255.0, 0.0, 1.0), 1.0);
}`

/** The look as drawn: exposure and the bloom mix. */
export interface Look { exposure: number; bloom: number }
const within = (x: Value, lo: number, hi: number) => ((x as number) >= lo ? Math.min(x as number, hi) : lo) // NaN: lo

/** The drawn look one frame on, toward the node's values, with the vs3 look slew (vs3/chain.ts frame()), so a hand jump
 *  ramps: exposure, a gain, ×/÷ LIGHT_X per s as uGain; bloom, a 0..1 mix, its range in KNOB_S as react and lens.
 *  `s` null (the first frame): the values at once. dt: s, at most DT_MAX. Changes `s` in place. */
export function slew(s: Look | null, v: Readonly<Record<string, Value>>, dt: number): Look {
  const e = within(v.exposure, ...EXPOSURE), k = within(v.bloom, 0, 1)
  if (!s) return { exposure: e, bloom: k }
  const t = dt > 0 ? Math.min(dt, KNOBS.DT_MAX) : 0, x = KNOBS.LIGHT_X ** t, a = t / KNOBS.KNOB_S
  s.exposure = Math.min(s.exposure * x, Math.max(s.exposure / x, e))
  s.bloom += Math.min(a, Math.max(-a, k - s.bloom))
  return s
}

export const finish: NativeDef = {
  id: 'native/finish', name: 'Finish', kind: 'filter', credit: 'VeeJay Wizard; PBR Neutral: The Khronos Group (Apache-2.0); grade after vs3 (used with permission)', flash: ['hit'], inputs: [
    { name: 'exposure', type: 'float', min: EXPOSURE[0], max: EXPOSURE[1], default: 1, bindable: false }, // before the curve
    { name: 'bloom', type: 'float', min: 0, max: 1, default: 0.04, bindable: false }, // the mix toward bloom v2 (design §6)
    { name: 'radius', type: 'float', min: 0, max: 4, default: 1 }, // the tent's reach, in texels of each smaller level
    { name: 'aber', type: 'float', min: 0, max: 4, default: 0 }, // chromatic aberration (vs3 look's range)
    { name: 'vignette', type: 'float', min: 0, max: 0.8, default: 0 }, // vs3 look's range: .8 leaves the corners .04
    { name: 'grain', type: 'float', min: 0, max: 2, default: 0 }, // film grain: 1 = vs3's, ± .014 per pixel
    { name: 'contrast', type: 'float', min: 0.5, max: 2, default: 1 },
    { name: 'saturation', type: 'float', min: 0, max: 2, default: 1 }, // 0: black and white
    { name: 'tint', type: 'color', label: 'tint (alpha: amount)', default: [1, 1, 1, 0.5] }, // white: none
    { name: 'hit', type: 'float', min: 0, max: 1, default: 0 }, // ⚡ the kick's glow: the finish's one input that adds light on a hit
  ],
  create(gl) {
    const out = fullscreenProgram(FS)
    const bloom = createBloom2(gl)
    let s: Look | null = null
    let hot = 0 // ⚡ hit as drawn: gated by live.ts (flashGate, the scene's shared budget), its rise slewed (heatStep)
    return {
      draw(f, v, src) {
        s = slew(s, v, f.dt)
        hot = heatStep(hot, v.hit as number, f.dt)
        const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null // the caller's target
        const b = src && (s.bloom > 0 || hot > 0) ? bloom.apply(src, f.width, f.height, v.radius as number) : src // no bloom, no hit: no passes
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
        gl.viewport(0, 0, f.width, f.height)
        out({
          uSrc: src, uBloom: b, uRes: [f.width, f.height], uK: s.bloom, uExposure: s.exposure, uHot: hot, uAber: v.aber, uVig: v.vignette,
          uGrain: v.grain, uGrainT: f.time, uContrast: v.contrast, uSat: v.saturation, uTint: v.tint,
        })
      },
      dispose: bloom.dispose, // the program stays in the engine's cache
    }
  },
}
