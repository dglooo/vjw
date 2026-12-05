// A toy's geometry pass (design_gpu_engine_2026-12-04 L184, §2.3; plan step 3.2): its program (fx/glsl.ts wrapGeo) into
// the bound target, no buffers. Points: `count` vertices by gl_VertexID. Lines: `count / 2` instanced quads, a strip of 4
// per segment. Colour is added, the destination's alpha kept (C6 a). Takes `gl` so it runs on a recording fake (T-GEO1).
import { setUniforms, type ProgramInfo } from 'twgl.js'
import { glState, restore } from './glstate'

/** What a draw changes, put back after it (gl/glstate.ts): the blend, the program, the VAO, the units iChannel0-3 land
 *  on (twgl numbers the samplers from 0). ponytail: a code's own extra sampler takes unit 4 and up, unrestored; add its
 *  unit here when a code needs one. */
const KEEP = ['BLEND', 'blendFunc', 'CURRENT_PROGRAM', 'VERTEX_ARRAY_BINDING', 'unit0.TEXTURE_2D', 'unit1.TEXTURE_2D', 'unit2.TEXTURE_2D', 'unit3.TEXTURE_2D', 'ACTIVE_TEXTURE']
// No attributes: an empty VAO (caps.ts's probe does the same), so the default VAO's triangle stays out of it. Made once,
// lives as long as the page (as engine.ts's triangle).
let vao: WebGLVertexArrayObject | null = null

/** One geometry pass with `info` and its uniforms `u` into the bound framebuffer; the GL state as it found it. */
export function drawGeo(gl: WebGL2RenderingContext, info: ProgramInfo, u: Record<string, unknown>, { mode, count }: { mode: 'points' | 'lines'; count: number }) {
  const keep = glState(gl, KEEP)
  gl.useProgram(info.program)
  gl.bindVertexArray((vao ??= gl.createVertexArray()))
  setUniforms(info, u)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE)
  if (mode === 'points') gl.drawArrays(gl.POINTS, 0, count)
  else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count / 2)
  restore(gl, keep)
}
