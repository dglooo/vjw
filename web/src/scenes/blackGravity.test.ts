import { expect, test, vi } from 'vitest'
import { cam, camGate, clipStatus } from '../camera/camera'
import { count } from '../camera/users'
import { defaults } from '../doc'
import type { FrameInput } from '../frame'
import { blackGravity } from './blackGravity'
import { BUILTIN } from './builtin'

const art = {}, output = vi.fn()
vi.mock('../gl/engine', () => ({ program: () => ({}) }))
vi.mock('../gl/glstate', () => ({ PASS_LIST: [], glState() {}, restore() {} }))
vi.mock('twgl.js', () => ({ createTexture: () => art, setUniforms: (_: unknown, v: { uCamera?: object }) => {
  if (v.uCamera) output(v)
} }))
vi.mock('../camera/camera', () => ({
  cam: {
    live: true, video: true, w: 1280, h: 720, xf: [1], tex: {}, mask: {},
    stats: { area: .15, cx: .47, cy: .6, box: [.27, .12, .6, 1] },
  },
  camGate: { area: 0 },
  clipStatus: vi.fn(() => ({ videoReady: true })),
}))

test('stock gravity requests a matte before it exists and only casts a visible, current performer', () => {
  const gen = BUILTIN.find(d => d.id === 'builtin:black-gravity')!.layers[0].gen
  const stock = { ...defaults(blackGravity), ...gen.values }
  const gl = {
    bindVertexArray() {}, disable() {}, enable() {}, activeTexture() {}, useProgram() {},
    drawArraysInstanced() {}, blendFuncSeparate() {}, deleteTexture() {},
  } as unknown as WebGL2RenderingContext
  const f = { dt: .5, time: 1, width: 1280, height: 720, sync: { bpm: 120 },
    energy: { level: {}, att: { bass: 0 } } } as FrameInput
  vi.stubGlobal('Image', class { complete = true; naturalWidth = 1672 })
  const scene = blackGravity.create(gl)
  const draw = (values = stock) => {
    scene.draw(f, values)
    const { uCamera, uMask, uLive } = output.mock.lastCall![0]
    return [count(), uLive, uCamera === cam.tex, uMask === cam.mask]
  }
  try {
    expect(draw()).toEqual([1, 0, false, false]) // raw stats arrived, but the mask gate still holds black
    camGate.area = cam.stats.area
    expect(draw()).toEqual([1, 1, true, true])
    expect(draw({ ...stock, camera: 0 })).toEqual([0, 0, false, false])
    expect(draw()).toEqual([1, 1, true, true])
    cam.video = false
    expect(draw()).toEqual([0, 0, false, false])
    cam.video = true
    vi.mocked(clipStatus).mockReturnValueOnce({ ...clipStatus(), videoReady: false })
    expect(draw()).toEqual([1, 0, false, false])
    expect(draw()).toEqual([1, 1, true, true])
  } finally {
    scene.dispose?.()
    vi.unstubAllGlobals()
  }
  expect(count()).toBe(0)
})
