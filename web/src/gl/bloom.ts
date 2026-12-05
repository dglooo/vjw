// Dual-filter bloom, after Bjørge, "Bandwidth-Efficient Rendering" (ARM, SIGGRAPH 2015); written from the technique,
// no copied code. A thresholded 5-tap downsample into a chain of half-size targets, an 8-tap upsample back up that adds
// each wider level onto the sharper one below it, then src + strength × glow. Half-float targets where the GPU renders
// to them, so bright overlaps don't clip before the scene's tone map.
import { bindFramebufferInfo } from 'twgl.js'
import { fullscreenProgram, renderTarget } from './engine'

const THRESHOLD = 0.5 // knob: brightness (max channel) where the glow starts; brighter pixels glow with (b − threshold)
const SPREAD = 1 // knob: tap offset in source texels; wider = softer, larger glow

const HEAD = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uTexel; // 1 / source size
uniform vec2 uRes;   // target size
out vec4 outColor;
vec3 tap(vec2 uv) { return texture(uSrc, uv).rgb; }
`
// Down: the centre ×4 plus 4 diagonal taps, each bilinear tap averaging a 2×2 block; /8. Level 0 also thresholds: the
// brightest channel past THRESHOLD, or with `luma` > 0 a hard luma cut (three's LuminosityHighPassShader: Rec. 601
// weights, smoothWidth .01), as the vs3 donor's UnrealBloom (vs3/host.ts).
const DOWN = `${HEAD}
uniform float uThreshold, uLuma;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, d = uTexel * ${SPREAD.toFixed(2)};
  vec3 c = (4.0 * tap(uv) + tap(uv + d) + tap(uv - d) + tap(uv + vec2(d.x, -d.y)) + tap(uv - vec2(d.x, -d.y))) / 8.0;
  float b = max(c.r, max(c.g, c.b));
  float k = uLuma > 0.0 ? smoothstep(uLuma, uLuma + 0.01, dot(c, vec3(0.299, 0.587, 0.114))) : max(b - uThreshold, 0.0) / max(b, 1e-4);
  outColor = vec4(c * k, 1.0);
}`
// Up: a tent over the smaller level, 4 edge taps ×1 plus 4 diagonal taps ×2; /12.
const UP = `${HEAD}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, d = uTexel * ${(SPREAD / 2).toFixed(2)};
  vec3 c = tap(uv + vec2(2.0 * d.x, 0.0)) + tap(uv - vec2(2.0 * d.x, 0.0)) + tap(uv + vec2(0.0, 2.0 * d.y)) + tap(uv - vec2(0.0, 2.0 * d.y));
  c += 2.0 * (tap(uv + d) + tap(uv - d) + tap(uv + vec2(d.x, -d.y)) + tap(uv - vec2(d.x, -d.y)));
  outColor = vec4(c / 12.0, 1.0);
}`
const COMBINE = `${HEAD}
uniform sampler2D uGlow;
uniform float uStrength;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  outColor = vec4(tap(uv) + uStrength * texture(uGlow, uv).rgb, 1.0);
}`

export function createBloom(gl: WebGL2RenderingContext, levels = 4, luma = 0) {
  const down = fullscreenProgram(DOWN)
  const up = fullscreenProgram(UP)
  const combine = fullscreenProgram(COMBINE)
  const chain = Array.from({ length: levels }, () => renderTarget(true)) // ½, ¼, ⅛ … of the source
  const out = renderTarget(true)
  return {
    /** Returns srcTex (w × h) plus strength × its glow. Leaves its own target bound: the caller re-binds its own. */
    apply(srcTex: WebGLTexture, w: number, h: number, strength: number): WebGLTexture {
      let tex = srcTex // the level being read
      let tw = w
      let th = h
      for (const [i, t] of chain.entries()) {
        t.fit(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)))
        bindFramebufferInfo(gl, t)
        down({ uSrc: tex, uTexel: [1 / tw, 1 / th], uRes: [t.width, t.height], uThreshold: i ? 0 : THRESHOLD, uLuma: i ? 0 : luma })
        tex = t.attachments[0]
        tw = t.width
        th = t.height
      }
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE) // add the wider glow onto each sharper level
      for (let i = levels - 2; i >= 0; i--) {
        const s = chain[i + 1]
        bindFramebufferInfo(gl, chain[i])
        up({ uSrc: s.attachments[0], uTexel: [1 / s.width, 1 / s.height], uRes: [chain[i].width, chain[i].height] })
      }
      gl.disable(gl.BLEND)
      out.fit(w, h)
      bindFramebufferInfo(gl, out)
      combine({ uSrc: srcTex, uGlow: chain[0].attachments[0], uRes: [w, h], uStrength: strength / levels })
      return out.attachments[0]
    },
    /** Deletes the targets; the programs stay in the engine's cache. */
    dispose() {
      for (const t of [...chain, out]) {
        gl.deleteFramebuffer(t.framebuffer)
        gl.deleteTexture(t.attachments[0])
      }
    },
  }
}

// Bloom v2, after Jimenez, "Next Generation Post Processing in Call of Duty: Advanced Warfare" (SIGGRAPH 2014), as
// LearnOpenGL's "Phys. Based Bloom" describes it; written from the description, no copied code. No threshold: a 13-tap
// downsample into createBloom's half-size chain (on level 0 a Karis average, so a lone bright texel cannot pulse), then a
// 3×3 tent upsample that averages the levels. A flat field keeps its value, so the caller's mix(scene, bloom, k) keeps
// the frame mean (design §6 "Why the bloom mixes").
const LEVELS = 4 // as createBloom's default: ½, ¼, ⅛, 1/16 of the source
/** The downsample's five 2×2 boxes, [x, y, weight]: the centre in source texels; each box is the 4 bilinear taps at its
 *  centre ± 1 texel. Four corner boxes of .125 and the centre box of .5; they overlap into 13 distinct taps. */
const BOXES = [[-1, 1, 0.125], [1, 1, 0.125], [-1, -1, 0.125], [1, -1, 0.125], [0, 0, 0.5]] as const
const corners = (x: number, y: number) => [[x - 1, y - 1], [x + 1, y - 1], [x - 1, y + 1], [x + 1, y + 1]]
const taps = new Map<string, number[]>()
for (const [x, y, w] of BOXES) for (const [a, b] of corners(x, y)) taps.set(`${a},${b}`, [a, b, (taps.get(`${a},${b}`)?.[2] ?? 0) + w / 4])
/** The 13 distinct taps, [x, y, weight]: each box's weight split over its 4 taps. Off level 0 the downsample is exactly
 *  Σ weight × tap. */
export const DOWN13 = [...taps.values()]
/** The upsample's 3×3 tent, [x, y, weight]: x and y in texels of the smaller level × radius; 1-2-1 per axis, ÷ 16. */
export const TENT = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => [x, y, ((2 - Math.abs(x)) * (2 - Math.abs(y))) / 16]))
/** Bloom v2's level sizes for a w × h source, px: halved per level from ½, at least 1 × 1 (createBloom's chain). */
export const bloomLevels = (w: number, h: number) => Array.from({ length: LEVELS }, (_, i) => [Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))])

const name = (x: number, y: number) => `t${x + 2}${y + 2}` // a tap's GLSL name: its offset + 2, so no minus sign
// Level 0 (uFirst 1) reads the caller's HDR image: a NaN or Inf box reads black so none spreads through the chain, and
// the Karis average weighs each box by 1 / (1 + its Rec. 709 luma), normalised by the weights' sum.
const DOWN2 = `${HEAD}
uniform float uFirst;
void box(vec3 four, float w, inout vec3 c, inout float sum) {
  vec3 b = four * 0.25;
  if (uFirst > 0.5) {
    b = any(isnan(b)) || any(isinf(b)) ? vec3(0.0) : max(b, 0.0);
    w /= 1.0 + dot(b, vec3(0.2126, 0.7152, 0.0722));
  }
  c += w * b;
  sum += w;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  ${DOWN13.map(([x, y]) => `vec3 ${name(x, y)} = tap(uv + uTexel * vec2(${x}, ${y}));`).join('\n  ')}
  vec3 c = vec3(0.0);
  float sum = 0.0;
  ${BOXES.map(([x, y, w]) => `box(${corners(x, y).map(([a, b]) => name(a, b)).join(' + ')}, ${w.toFixed(4)}, c, sum);`).join('\n  ')}
  outColor = vec4(c / sum, 1.0);
}`
// Up: the tent over the smaller level, premultiplied by uMix: blended (ONE, ONE_MINUS_SRC_ALPHA) over the level's own
// downsample, it gives uMix × wider + (1 − uMix) × own.
const UP2 = `${HEAD}
uniform float uRadius, uMix;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, d = uTexel * uRadius;
  vec3 c = ${TENT.map(([x, y, w]) => `${w.toFixed(4)} * tap(uv + d * vec2(${x}, ${y}))`).join('\n    + ')};
  outColor = vec4(uMix * c, uMix);
}`

export function createBloom2(gl: WebGL2RenderingContext) {
  const down = fullscreenProgram(DOWN2)
  const up = fullscreenProgram(UP2)
  const chain = Array.from({ length: LEVELS }, () => renderTarget(true)) // RGBA16F where the GPU renders to it
  return {
    /** The bloom of srcTex (w × h): the average of its levels, at ½ w × ½ h, linear. The caller mixes
     *  mix(scene, bloom, k). radius: the tent's reach in texels of each smaller level. Leaves its own target bound. */
    apply(srcTex: WebGLTexture, w: number, h: number, radius = 1): WebGLTexture {
      let tex = srcTex // the level being read
      let tw = w
      let th = h
      for (const [i, [lw, lh]] of bloomLevels(w, h).entries()) {
        chain[i].fit(lw, lh)
        bindFramebufferInfo(gl, chain[i])
        down({ uSrc: tex, uTexel: [1 / tw, 1 / th], uRes: [lw, lh], uFirst: i ? 0 : 1 })
        tex = chain[i].attachments[0]
        tw = lw
        th = lh
      }
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      for (let i = LEVELS - 2; i >= 0; i--) {
        const s = chain[i + 1]
        bindFramebufferInfo(gl, chain[i])
        // level i becomes the average of levels i … LEVELS − 1: its own downsample weighs 1 / (LEVELS − i)
        up({ uSrc: s.attachments[0], uTexel: [1 / s.width, 1 / s.height], uRes: [chain[i].width, chain[i].height], uRadius: radius, uMix: (LEVELS - 1 - i) / (LEVELS - i) })
      }
      gl.disable(gl.BLEND)
      return chain[0].attachments[0]
    },
    /** Deletes the targets; the programs stay in the engine's cache. */
    dispose() {
      for (const t of chain) {
        gl.deleteFramebuffer(t.framebuffer)
        gl.deleteTexture(t.attachments[0])
      }
    },
  }
}
