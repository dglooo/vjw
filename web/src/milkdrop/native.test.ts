import { expect, test, vi } from 'vitest'
import { gl } from '../gl/engine'
import { milkdrop } from './native'

const resize = vi.hoisted(() => vi.fn())
vi.mock('../gl/engine', () => ({ gl: {}, fullscreenProgram: vi.fn(), shotSize: () => [864, 486] }))
vi.mock('twgl.js', () => ({ createTexture: vi.fn() }))
vi.mock('../audio/input', () => ({ analyser: { fftSize: 1024 }, ctx: {} }))
vi.mock('../bind', () => ({}))
vi.mock('./presets', () => ({ PRESETS: [{ slug: 'sample', preset: {} }] }))
vi.mock('butterchurn', () => ({ default: { createVisualizer: () => ({
  internalCanvas: { width: 16, height: 16, addEventListener: vi.fn() },
  renderer: { audioLevels: { updateAudioLevels: vi.fn() } },
  loadPreset: async () => {}, render: vi.fn(), setRendererSize: resize,
}) } }))

test('prepare sizes a cold stage visualizer before its first draw, leaving compile-only and tile loads small', async () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: vi.fn() }) })
  try {
    const preset = milkdrop[0]
    await preset.warm!()
    const tile = preset.create(gl, [128, 72])
    await Promise.resolve()
    expect(resize).not.toHaveBeenCalled()
    const stage = preset.create(gl)
    await Promise.resolve()
    expect(resize).toHaveBeenCalledExactlyOnceWith(864, 486, { pixelRatio: 1, textureRatio: 1 })
    stage.dispose?.()
    tile.dispose?.()
  } finally {
    vi.unstubAllGlobals()
  }
})
