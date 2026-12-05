import { describe, expect, it, vi } from 'vitest'
import { caps, capsOf } from './caps'

// engine.ts takes the page's canvas + WebGL at import. Here: a context where every enum is its own name and every
// method answers null (no extension), the one `caps` is read from at import.
vi.mock('./engine', () => ({ gl: new Proxy({}, { get: (_, k: string) => (/^[A-Z0-9_]+$/.test(k) ? k : () => null) }) }))

const NONE = { normal: false, add: false, max: false, multiply: false }

describe('gl/caps (GPU engine 2.1)', () => {
  it('T-CAPS1 no extension: every flag false, no throw (caps itself, read at import)', () => {
    expect(caps).toEqual({ half: false, f32: false, floatBlend: false, pointSize: [1, 1], maxTextureSize: 0, blend: NONE })
  })

  it('T-CAPS2 parameters pass through; the probe deletes what it creates; a blend that reads back zeros is false', () => {
    const calls: string[] = [] // every call but the three answered below
    const params: Record<string, unknown> = { ALIASED_POINT_SIZE_RANGE: new Float32Array([1, 511]), MAX_TEXTURE_SIZE: 16384 }
    const answers: Record<string, (...a: never[]) => unknown> = {
      getExtension: (name: string) => (name === 'EXT_color_buffer_float' || name === 'EXT_float_blend' ? {} : null),
      getParameter: (p: string) => params[p] ?? 0,
      getProgramParameter: () => true,
    }
    const gl = new Proxy({}, { get: (_, k: string) => answers[k] ?? (/^[A-Z0-9_]+$/.test(k) ? k : () => void calls.push(k)) }) as unknown as WebGL2RenderingContext
    expect(capsOf(gl)).toEqual({ half: true, f32: true, floatBlend: true, pointSize: [1, 511], maxTextureSize: 16384, blend: NONE })
    const kinds = (verb: string) => calls.filter((c) => c.startsWith(verb)).map((c) => c.slice(verb.length)).sort()
    expect(kinds('create')).toEqual(['Framebuffer', 'Program', 'Shader', 'Shader', 'Texture', 'VertexArray'])
    expect(kinds('delete')).toEqual(kinds('create'))
  })
})
