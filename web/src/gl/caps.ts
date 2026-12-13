// GPU engine 2.1 (design L187, U4): what this GPU can do, read once at start. The fallbacks (half-float, RGBA32F, the
// point size, the texture size) and the AI contract ask `caps`.
import type { ToyPass } from '../fx/toy'
import { gl } from './engine'
import { glState, restore } from './glstate'

type GL = WebGL2RenderingContext
/** The layer blends (doc.ts `Blend`, gl/live.ts BLENDS) that U4 asks about on RGBA16F. */
type Probed = 'normal' | 'add' | 'max' | 'multiply'
export interface Caps {
  half: boolean // RGBA16F renderable: EXT_color_buffer_float (engine.ts HALF)
  f32: boolean // RGBA32F renderable: the same extension makes both renderable in WebGL2
  floatBlend: boolean // blending into RGBA32F: EXT_float_blend (RGBA16F blends without it)
  pointSize: [min: number, max: number] // ALIASED_POINT_SIZE_RANGE, px
  maxTextureSize: number // MAX_TEXTURE_SIZE, px
  blend: Record<Probed, boolean> // true: the blend gave its expected value in a 1×1 RGBA16F target, read back as FLOAT
}

// The probe's fragment colour over its clear colour. Values above 1: a clamp, a skipped draw or a skipped blend reads
// back wrong in every mode.
const SRC = [2, 0.5, 0.25, 0.25]
const DST = [1.5, 0.25, 0.5, 1]
const VS = `#version 300 es
void main() { gl_Position = vec4(float(gl_VertexID % 2) * 4.0 - 1.0, float(gl_VertexID / 2) * 4.0 - 1.0, 0.0, 1.0); }`
const FS = `#version 300 es
precision highp float;
out vec4 o;
void main() { o = vec4(${SRC.join(', ')}); }`

/** The caps of `gl`. Never throws: a lost context reads null (no flag, points [1, 1], texture size 0). */
export function capsOf(gl: GL): Caps {
  const half = !!gl.getExtension('EXT_color_buffer_float')
  const range: Float32Array | null = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)
  const blend = { normal: false, add: false, max: false, multiply: false }
  if (half) probe(gl, blend)
  return {
    half,
    f32: half,
    floatBlend: !!gl.getExtension('EXT_float_blend'),
    pointSize: range ? [range[0], range[1]] : [1, 1],
    maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) ?? 0,
    blend,
  }
}

/** U4: SRC drawn over a DST-cleared 1×1 RGBA16F target with each blend, read back as FLOAT into `out`. Leaves the GL
 *  state as it found it and deletes what it made. */
function probe(gl: GL, out: Record<Probed, boolean>) {
  const state = glState(gl)
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 1, 1)
  const fb = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  const vao = gl.createVertexArray() // no attributes: the triangle comes from gl_VertexID
  gl.bindVertexArray(vao)
  const prog = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
    const sh = gl.createShader(type)!
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    gl.attachShader(prog, sh)
    gl.deleteShader(sh) // freed with the program
  }
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.error('caps: the blend probe does not link', gl.getProgramInfoLog(prog))
  gl.useProgram(prog)
  gl.viewport(0, 0, 1, 1)
  gl.enable(gl.BLEND)
  const modes: [Probed, GLenum, GLenum, GLenum, (s: number, d: number) => number][] = [
    ['normal', gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.FUNC_ADD, (s, d) => s + d * (1 - SRC[3])],
    ['add', gl.ONE, gl.ONE, gl.FUNC_ADD, (s, d) => s + d],
    ['max', gl.ONE, gl.ONE, gl.MAX, Math.max],
    ['multiply', gl.DST_COLOR, gl.ZERO, gl.FUNC_ADD, (s, d) => s * d],
  ]
  const px = new Float32Array(4)
  for (const [name, sf, df, eq, want] of modes) {
    gl.clearBufferfv(gl.COLOR, 0, DST)
    gl.blendFunc(sf, df)
    gl.blendEquation(eq)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px)
    out[name] = SRC.every((s, i) => Math.abs(px[i] - want(s, DST[i])) < 1e-3)
  }
  restore(gl, state)
  gl.deleteProgram(prog)
  gl.deleteVertexArray(vao)
  gl.deleteFramebuffer(fb)
  gl.deleteTexture(tex)
}

/** The GPU's renderer string (spec R13, quality.ts profileOf): WEBGL_debug_renderer_info's unmasked one when it reads
 *  non-empty, else RENDERER, else ''. Never throws: a lost context reads null (camprobe.ts reads it the same way). */
export function rendererOf(gl: GL): string {
  const dbg = gl.getExtension('WEBGL_debug_renderer_info')
  return (dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || ''
}

export const caps = capsOf(gl)
/** Read once per start. Never a field of Caps: the contract sends `caps` to a remote AI, the GPU name stays on the page. */
export const renderer = rendererOf(gl)

/** A toy's sized buffer (`// @buffer A 4096x4096`) above `max` px a side (GPU engine 9.2): why its node fails, else
 *  undefined. A buffer without a size takes the node's. */
export function sideLimit(passes: readonly ToyPass[], max = caps.maxTextureSize) {
  const p = passes.find((x) => x.size && Math.max(...x.size) > max)
  return p && `buffer ${p.name} is ${p.size!.join('x')}: this GPU's textures are at most ${max} px a side`
}
