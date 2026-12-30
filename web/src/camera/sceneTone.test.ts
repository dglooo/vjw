import { expect, test, vi } from 'vitest'
import { cam, paired } from './camera'
import { sceneCamera, sceneTone, tonedPair } from './sceneTone'
import { treatments } from './tones'

const pass = vi.hoisted(() => ({
  draw: vi.fn(), bind: vi.fn(), fit: vi.fn(), make: vi.fn(), result: {}, frame: 0, maskReady: true,
}))
vi.mock('./camera', () => ({
  cam: { tex: {}, mask: {}, w: 320, h: 180 }, paired: { tex: {}, w: 640, h: 360 },
  clipStatus: () => ({ maskReady: pass.maskReady }),
}))
vi.mock('twgl.js', () => ({ bindFramebufferInfo: pass.bind }))
vi.mock('../gl/engine', () => ({
  gl: {}, fullscreenProgram: () => pass.draw, engineFrame: () => pass.frame,
  renderTarget: () => {
    pass.make()
    return { fit: pass.fit, attachments: [pass.make.mock.calls.length === 1 ? pass.result : {}] }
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

test('K2: Escape uses the matching RGB once, independent of the raw picture and of the other scene', () => {
  const raw = cam.tex, pinned = paired.tex
  pass.draw.mockClear()
  sceneCamera.begin('a')
  sceneCamera.set('a', 'mono')
  const draw = (id: string) => sceneCamera.draw(id, 'native/camera', 5, () => cam.tex)
  const first = draw('a')
  expect(first).not.toBe(raw)
  const pair = sceneCamera.draw('a', 'native/escape-cam', 5, () => {
    expect(paired.tex).toBe(pinned)
    return tonedPair!
  })
  expect(pair).toBeDefined()
  expect(pair).not.toBe(pinned)
  expect(pair).not.toBe(first)
  expect(tonedPair).toBeUndefined()
  expect(pass.draw).toHaveBeenLastCalledWith(expect.objectContaining({ uCam: pinned, uRes: [640,360] }))
  expect(draw('a')).toBe(first)
  sceneCamera.begin('b')
  sceneCamera.set('b', 'mono')
  expect(draw('b')).toBe(first)
  expect(pass.draw).toHaveBeenCalledTimes(2)
  expect(sceneCamera.used('a') && sceneCamera.used('b')).toBe(true)
  sceneCamera.set('b', 'negative')
  expect(draw('b')).not.toBe(first)
  expect(pass.draw).toHaveBeenCalledTimes(3)
  pass.frame++
  expect(sceneCamera.used('a') || sceneCamera.used('b')).toBe(false)
  sceneCamera.begin('a')
  pass.maskReady = false
  expect(sceneCamera.draw('a', 'native/escape-cam', 6, () => {
    expect(tonedPair).toBeUndefined()
    expect(cam.tex).not.toBe(raw)
    return null
  })).toBeNull()
  expect(pass.draw).toHaveBeenCalledTimes(4)
  expect(pass.draw).toHaveBeenLastCalledWith(expect.objectContaining({ uCam: raw, uRes: [320,180] }))
  expect(sceneCamera.used('a')).toBe(false)
  expect(cam.tex).toBe(raw)
  expect(paired.tex).toBe(pinned)
  sceneCamera.clear()
})
