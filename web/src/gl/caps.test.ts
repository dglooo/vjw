import { describe, expect, it, vi } from 'vitest'
import { caps, capsOf, sideLimit } from './caps'
import { splitToy } from '../fx/toy'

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

  it('T-CAPS3 a sized buffer side above the max texture size fails the node with a message; one at it plays', () => {
    const buffers = (a: string) => splitToy(`// @buffer A ${a}\nvoid mainImage(out vec4 o, in vec2 f) { o = vec4(1.0); }\n// @buffer B\nvoid mainImage(out vec4 o, in vec2 f) { o = vec4(1.0); }`, new Map()).passes
    expect(sideLimit(buffers('16385x1'), 16384)).toBe("buffer A is 16385x1: this GPU's textures are at most 16384 px a side")
    expect(sideLimit(buffers('16x16385'), 16384)).toMatch(/^buffer A is 16x16385/)
    expect(sideLimit(buffers('16384x16384'), 16384)).toBeUndefined()
    expect(sideLimit(buffers('64x64'))).toMatch(/at most 0 px/) // caps itself: a context that answers nothing (T-CAPS1)
  })
})
