import { expect, test, vi } from 'vitest'
import { sceneTone } from './sceneTone'
import { treatments } from './tones'

const pass = vi.hoisted(() => ({
  draw: vi.fn(), bind: vi.fn(), fit: vi.fn(), make: vi.fn(), result: {},
}))
vi.mock('twgl.js', () => ({ bindFramebufferInfo: pass.bind }))
vi.mock('../gl/engine', () => ({
  gl: {}, fullscreenProgram: () => pass.draw,
  renderTarget: () => {
    pass.make()
    return { fit: pass.fit, attachments: [pass.result] }
  },
}))

test('K1: original is the source itself, one separate camera-sized target serves all other tones', () => {
  const source = { tex: {} as WebGLTexture, mask: {} as WebGLTexture, w: 320, h: 180 }
  const { tex, mask } = source
  expect(sceneTone(source, 'normal', 1)).toBe(tex)
  expect(sceneTone({ ...source, w: 0 }, 'fire', 1)).toBe(tex)
  expect(pass.make).not.toHaveBeenCalled()
  expect(pass.bind).not.toHaveBeenCalled()
  expect(pass.draw).not.toHaveBeenCalled()

  for (const [id, tone] of treatments.entries()) {
    if (!id) continue
    expect(sceneTone(source, tone, 2.5)).toBe(pass.result)
    expect(pass.draw).toHaveBeenLastCalledWith({
      uCam: tex, uMask: mask, uRes: [320, 180], uTone: [id, tone === 'solar' || tone === 'fire' ? 2.5 : 0],
    })
  }
  expect(sceneTone({ ...source, w: 127, h: 189 }, 'mono', 3)).toBe(pass.result)
  expect(pass.fit).toHaveBeenLastCalledWith(127, 189)
  expect(pass.draw).toHaveBeenCalledTimes(10)
  expect(pass.make).toHaveBeenCalledTimes(1)
  expect(sceneTone(source, 'normal', 4)).toBe(tex)
  expect(source.tex).toBe(tex)
  expect(source.mask).toBe(mask)
})
