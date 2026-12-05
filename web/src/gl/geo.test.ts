import type { ProgramInfo } from 'twgl.js'
import { expect, test } from 'vitest'
import { drawGeo } from './geo'
import { diff, glState } from './glstate'

/** A recording fake context (glstate.test.ts's, grown): every enum is its own name, every call is recorded, and the
 *  setters a geometry draw uses write the state glState reads. A call's entry: [name, ...args, BLEND enabled then]. */
function fakeGl() {
  const st: Record<string, unknown> = { ACTIVE_TEXTURE: 'TEXTURE00', VIEWPORT: [0, 0, 8, 8] }
  const calls: unknown[][] = []
  const unit = (pname: string) => `${st.ACTIVE_TEXTURE}:${pname}`
  const set = (...keys: string[]) => (...v: unknown[]) => keys.forEach((k, i) => (st[k] = v[i]))
  const impl: Record<string, (...a: never[]) => unknown> = {
    getParameter: (p: string) => (p.startsWith('TEXTURE_BINDING') || p === 'SAMPLER_BINDING' ? (st[unit(p)] ?? null) : (st[p] ?? 0)),
    getIndexedParameter: () => null,
    isEnabled: (c: string) => !!st[`en:${c}`],
    enable: (c: string) => (st[`en:${c}`] = true),
    disable: (c: string) => (st[`en:${c}`] = false),
    activeTexture: (u: string) => (st.ACTIVE_TEXTURE = u),
    bindTexture: (t: string, x: unknown) => (st[unit(`TEXTURE_BINDING_${t.replace('TEXTURE_', '')}`)] = x),
    bindSampler: (_: number, s: unknown) => (st[unit('SAMPLER_BINDING')] = s),
    blendFuncSeparate: set('BLEND_SRC_RGB', 'BLEND_DST_RGB', 'BLEND_SRC_ALPHA', 'BLEND_DST_ALPHA'),
    useProgram: set('CURRENT_PROGRAM'),
    bindVertexArray: set('VERTEX_ARRAY_BINDING'),
    createVertexArray: () => ({ vao: true }),
  }
  const gl = new Proxy({}, {
    get: (_, k: string) => (/^[A-Z0-9_]+$/.test(k) ? k : (...a: never[]) => (calls.push([k, ...a, !!st['en:BLEND']]), impl[k]?.(...a))),
  }) as unknown as WebGL2RenderingContext
  // the engine's state before a pass: its own program, blend off, a texture on units 0-1
  gl.useProgram({} as WebGLProgram)
  gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  for (const u of [0, 1]) {
    gl.activeTexture(gl.TEXTURE0 + u)
    gl.bindTexture(gl.TEXTURE_2D, {} as WebGLTexture)
  }
  calls.length = 0
  // a program whose vertex stage samples iChannel0-1 (twgl's sampler setter: units 0 and 1)
  const info = {
    program: {} as WebGLProgram,
    uniformSetters: Object.fromEntries([0, 1].map((u) => [`iChannel${u}`, (t: WebGLTexture) => (gl.activeTexture(gl.TEXTURE0 + u), gl.bindTexture(gl.TEXTURE_2D, t), gl.bindSampler(u, null))])),
  } as unknown as ProgramInfo
  return { gl, calls, info }
}

test('T-GEO1 geometry draws: 1000 points by vertex id, 500 segments as instanced quads, additive keeping alpha; the GL state diff is empty after each', () => {
  for (const [draw, want] of [
    [{ mode: 'points', count: 1000 }, ['drawArrays', 'POINTS', 0, 1000, true]],
    [{ mode: 'lines', count: 1000 }, ['drawArraysInstanced', 'TRIANGLE_STRIP', 0, 4, 500, true]],
  ] as const) {
    const { gl, calls, info } = fakeGl()
    const before = glState(gl)
    calls.length = 0
    drawGeo(gl, info, { iChannel0: {}, iChannel1: {}, iTime: 1 }, draw)
    const i = calls.findIndex(([k]) => String(k).startsWith('draw')), last = (k: string) => calls.slice(0, i).findLast((c) => c[0] === k)?.slice(1, -1)
    expect(calls.filter(([k]) => String(k).startsWith('draw'))).toEqual([want]) // one draw, BLEND on at it
    expect(last('blendFuncSeparate')).toEqual(['ONE', 'ONE', 'ZERO', 'ONE']) // colour added, the destination's alpha kept
    expect(last('useProgram')).toEqual([info.program])
    expect(last('bindVertexArray')).toEqual([{ vao: true }]) // no attributes: an empty VAO
    expect(last('bindTexture')).toEqual(['TEXTURE_2D', {}]) // the uniforms were set (iChannel1 on unit 1)
    expect(calls.filter(([k]) => k === 'bindBuffer' || k === 'vertexAttribPointer')).toEqual([]) // no buffer
    expect(diff(before, glState(gl))).toEqual({})
  }
})
