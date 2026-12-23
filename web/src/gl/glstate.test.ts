import { describe, expect, it, vi } from 'vitest'
import { diff, glState, KEYS, label, PASS_LIST, restore } from './glstate'

/** A fake context: every enum is its own name, so `TEXTURE0 + 3` is the key 'TEXTURE03'. State is a flat record; the
 *  setters glState/restore need for the checked fields write it, every other method is a no-op. */
function fakeGl(binds: unknown[][] = []) {
  const st: Record<string, unknown> = { ACTIVE_TEXTURE: 'TEXTURE00', VIEWPORT: [0, 0, 8, 8] }
  const deleted = new Set<WebGLTexture>()
  const unitKey = (pname: string) => `${st.ACTIVE_TEXTURE}:${pname}`
  const impl: Record<string, (...a: never[]) => unknown> = {
    getParameter: (p: string) => (p.startsWith('TEXTURE_BINDING') || p === 'SAMPLER_BINDING' ? (st[unitKey(p)] ?? null) : (st[p] ?? 0)),
    getIndexedParameter: () => null,
    createTexture: () => ({}),
    deleteTexture: (x: WebGLTexture) => deleted.add(x),
    isTexture: vi.fn((x: WebGLTexture) => !deleted.has(x)),
    isEnabled: (c: string) => !!st[`en:${c}`],
    enable: (c: string) => (st[`en:${c}`] = true),
    disable: (c: string) => (st[`en:${c}`] = false),
    activeTexture: (u: string) => (st.ACTIVE_TEXTURE = u),
    bindTexture: (t: string, x: unknown) => {
      binds.push([st.ACTIVE_TEXTURE, t, x])
      st[unitKey(`TEXTURE_BINDING_${t.replace('TEXTURE_', '')}`)] = x
    },
    viewport: (...v: number[]) => (st.VIEWPORT = v),
    pixelStorei: (p: string, v: number) => (st[p] = v),
  }
  return new Proxy({}, { get: (_, k: string) => impl[k] ?? (/^[A-Z0-9_]+$/.test(k) ? k : () => {}) }) as unknown as WebGL2RenderingContext
}

describe('glstate (S1-T instrument 1)', () => {
  it('I-GL1 diff keys are exact: identical snapshots give {}; a changed CULL_FACE or pixel-store field reports exactly it', () => {
    const gl = fakeGl()
    const a = glState(gl)
    expect(diff(a, glState(gl))).toEqual({})
    gl.enable(gl.CULL_FACE)
    expect(Object.keys(diff(a, glState(gl)))).toEqual(['CULL_FACE'])
    gl.disable(gl.CULL_FACE)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    expect(Object.keys(diff(a, glState(gl)))).toEqual(['UNPACK_ALIGNMENT'])
  })

  it('reports a mutation (line 0: an enabled cap, a texture left on a unit) and restore() undoes it', () => {
    const gl = fakeGl()
    const a = glState(gl)
    gl.enable(gl.CULL_FACE)
    gl.activeTexture(gl.TEXTURE0 + 3)
    gl.bindTexture(gl.TEXTURE_2D, {} as WebGLTexture)
    gl.viewport(0, 0, 4, 4)
    const d = diff(a, glState(gl))
    expect(Object.keys(d).sort()).toEqual(['ACTIVE_TEXTURE', 'CULL_FACE', 'VIEWPORT', 'unit3.TEXTURE_2D'])
    restore(gl, a)
    expect(diff(a, glState(gl))).toEqual({})
  })

  it('reads the units without moving ACTIVE_TEXTURE; a partial restore keeps it too', () => {
    const gl = fakeGl()
    gl.activeTexture(gl.TEXTURE0 + 5)
    const a = glState(gl, ['unit2.TEXTURE_2D'])
    expect(gl.getParameter(gl.ACTIVE_TEXTURE)).toBe('TEXTURE05')
    restore(gl, a)
    expect(gl.getParameter(gl.ACTIVE_TEXTURE)).toBe('TEXTURE05')
  })

  it('T6 never rebinds a deleted history ring left in a Chrome array binding', () => {
    const gl = fakeGl()
    const key = 'unit1.TEXTURE_2D_ARRAY'
    const ring = gl.createTexture()
    const snapshot = new Map([[key, ring]])
    gl.deleteTexture(ring)
    restore(gl, snapshot)
    expect(glState(gl, [key]).get(key)).toBeNull()
  })

  it.each(['TEXTURE_2D', 'TEXTURE_CUBE_MAP', 'TEXTURE_3D', 'TEXTURE_2D_ARRAY'] as const)(
    'full restore clears a deleted %s binding and preserves live and empty units',
    (target) => {
      const binds: unknown[][] = []
      const gl = fakeGl(binds)
      const dead = gl.createTexture()
      const live = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0 + 3)
      gl.bindTexture(gl[target], dead)
      gl.activeTexture(gl.TEXTURE0 + 5)
      gl.bindTexture(gl[target], live)
      const before = glState(gl)

      gl.deleteTexture(dead)
      gl.bindTexture(gl[target], null)
      gl.activeTexture(gl.TEXTURE0 + 7)
      gl.bindTexture(gl[target], live)
      binds.length = 0
      restore(gl, before)

      expect(binds.map(([, , tex]) => tex)).not.toContain(dead)
      expect(binds).toContainEqual([gl.TEXTURE0 + 3, gl[target], null])
      expect(gl.isTexture).toHaveBeenCalledTimes(2)
      const after = glState(gl)
      expect(after.get(`unit5.${target}`)).toBe(live)
      expect(after.get(`unit7.${target}`)).toBeNull()
      expect(after.get('ACTIVE_TEXTURE')).toBe(gl.TEXTURE0 + 5)
    },
  )

  it('restores live PASS_LIST textures without querying isTexture on each draw', () => {
    const gl = fakeGl()
    const live = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, live)
    const before = glState(gl, PASS_LIST)
    gl.bindTexture(gl.TEXTURE_2D, null)
    restore(gl, before)
    expect(gl.getParameter(gl.TEXTURE_BINDING_2D)).toBe(live)
    expect(gl.isTexture).not.toHaveBeenCalled()
  })

  it('labels GL objects by identity, values as they are', () => {
    const t = new (class WebGLTexture {})()
    expect(label(t)).toBe(label(t))
    expect(label(t)).toMatch(/^WebGLTexture#\d+$/)
    expect(label([1, 2])).toEqual([1, 2])
    expect(label(null)).toBe(null)
  })

  it('I-GL2 PASS_LIST names instrument fields only (a misspelt key would restore nothing, silently)', () => {
    expect(PASS_LIST.filter((k) => !KEYS.includes(k))).toEqual([])
  })

  it('I-CL1 a lost context: glState() returns (getParameter reads null there) and restore() of it sets nothing', () => {
    const calls: string[] = [] // every call but the three getters
    const gl = new Proxy({}, {
      get: (_, k: string) =>
        k === 'isContextLost' ? () => true
        : k === 'getParameter' || k === 'getIndexedParameter' ? () => null
        : /^[A-Z0-9_]+$/.test(k) ? k
        : () => void calls.push(k),
    }) as unknown as WebGL2RenderingContext
    for (const keys of [KEYS, PASS_LIST]) restore(gl, glState(gl, keys)) // the particles / fluid / host.ts pattern
    expect(calls).toEqual([])
  })
})
