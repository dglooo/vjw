import { expect, test, vi } from 'vitest'
import { ZERO_SYNC } from '../audio/sync'
import { createDirector } from '../director'
import { cam, paired } from './camera'
import { sceneCamera, sceneTone, tonedPair } from './sceneTone'
import { treatments } from './tones'

const pass = vi.hoisted(() => ({
  draw: vi.fn(), bind: vi.fn(), fit: vi.fn(), make: vi.fn(), result: {}, frame: 0, maskReady: true,
}))
vi.mock('./camera', () => ({
  cam: { tex: {}, mask: {}, w: 320, h: 180, live: true, video: true }, paired: { tex: {}, w: 640, h: 360 },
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

test('K3: only the incoming RGB draw takes K2. Bursts keep the last request through light and flash refusal', () => {
  sceneCamera.clear()
  const gate = { last: 1 }, flashes: number[] = []
  const step = (t: number) => sceneCamera.step(t, gate, .5, flashes)
  const raw = cam.tex
  sceneCamera.stage({ from: 'a', to: 'b', mix: .1 }, true)
  sceneCamera.begin('a')
  sceneCamera.draw('a', 'native/camera', 1, () => cam.tex)
  sceneCamera.begin('b')
  expect(sceneCamera.cycle()).toBe(false) // mask only or Video off on b
  sceneCamera.draw('b', 'native/camera', 1, () => cam.tex)
  expect(sceneCamera.cycle()).toBe(true)
  step(1.49)
  expect(gate.last).toBe(1)
  expect(flashes).toEqual([])
  expect(sceneCamera.cycle()).toBe(true)
  flashes.push(.9, 1, 1.1)
  step(1.5)
  expect(gate.last).toBe(1)
  expect(sceneCamera.draw('b', 'native/camera', 1.5, () => cam.tex)).toBe(raw)
  step(2.2)
  expect(gate.last).toBe(2.2)
  expect(flashes).toEqual([2.2])
  expect(sceneCamera.draw('b', 'native/camera', 2.2, () => cam.tex)).not.toBe(raw)
  expect(pass.draw).toHaveBeenLastCalledWith(expect.objectContaining({ uTone: [2, 2.2] }))
  for (let k = 2; k < treatments.length; k++) sceneCamera.cycle()
  step(2.8)
  expect(sceneCamera.draw('b', 'native/camera', 2.8, () => cam.tex)).toBe(raw)
  expect(flashes).toEqual([2.2, 2.8])
  sceneCamera.clear()
})

test('K2 wraps the incoming camera treatment in both directions from the last pending turn', () => {
  sceneCamera.clear()
  const gate = { last: 1 }, flashes: number[] = []
  const raw = cam.tex
  const draw = (t: number) => sceneCamera.draw('a', 'native/camera', t, () => cam.tex)
  sceneCamera.stage({ from: 'a', to: null, mix: 0 })
  sceneCamera.begin('a')
  expect(sceneCamera.cycle(-1)).toBe(false)
  expect(draw(1)).toBe(raw)
  expect(sceneCamera.cycle(-1)).toBe(true)
  sceneCamera.step(1.2, gate, .5, flashes)
  expect(draw(1.2)).toBe(raw)
  sceneCamera.cycle(-1)
  sceneCamera.cycle()
  sceneCamera.step(1.5, gate, .5, flashes)
  expect(draw(1.5)).not.toBe(raw)
  expect(pass.draw).toHaveBeenLastCalledWith(expect.objectContaining({ uTone: [9, 0] }))
  sceneCamera.cycle()
  sceneCamera.step(2, gate, .5, flashes)
  expect(draw(2)).toBe(raw)
  sceneCamera.clear()
})

function cameraVisit(playlist: string[]) {
  sceneCamera.clear()
  const d = createDirector(playlist, {
    canTake: id => playlist.includes(id),
    onCut: shot => sceneCamera.stage(shot, true),
  })
  const gate = { last: -Infinity }, flashes: number[] = []
  let switched = 0
  function frame(t: number) {
    const shot = d.update(t, ZERO_SYNC)!
    sceneCamera.stage(shot, d.switches() !== switched)
    switched = d.switches()
    sceneCamera.step(t, gate, .5, flashes)
    pass.frame++
    const { from, to } = shot
    return (to ? [from, to] : [from]).map(id => {
      sceneCamera.begin(id)
      return sceneCamera.draw(id, 'native/camera', t, () => cam.tex)
    })
  }
  return { d, frame, gate }
}

test.each(['same cut', 'quick return', 'single scene drop'])('A1: %s forgets both mono and a pending fire', entry => {
  const { d, frame, gate } = cameraVisit(entry === 'single scene drop' ? ['a'] : ['a', 'b'])
  const raw = cam.tex
  expect(frame(0)[0]).toBe(raw)
  sceneCamera.cycle()
  expect(frame(1)[0]).not.toBe(raw)
  sceneCamera.cycle()
  sceneCamera.cycle()
  expect(d.cut('missing')).toBe(false)
  expect(frame(1.1)[0]).not.toBe(raw)
  if (entry === 'single scene drop') d.drop()
  else {
    if (entry === 'quick return') expect(d.cut('b')).toBe(true)
    expect(d.cut('a')).toBe(true)
  }
  expect(frame(1.2)[0]).toBe(raw)
  expect(frame(2)[0]).toBe(raw)
  expect(gate.last).toBe(1)
  expect(d.switches()).toBe(0)
  expect(sceneCamera.cycle()).toBe(true)
  expect(frame(3)[0]).not.toBe(raw)
  expect(pass.draw).toHaveBeenLastCalledWith(expect.objectContaining({ uTone: [1, 0] }))
})

test('A2: landing a recent fade by drop keeps the incoming visit', () => {
  const { d, frame } = cameraVisit(['a', 'b'])
  frame(0)
  sceneCamera.cycle()
  frame(1)
  d.next()
  const [outgoing, incoming] = frame(1.2)
  expect(outgoing).not.toBe(cam.tex)
  expect(incoming).toBe(cam.tex)
  sceneCamera.cycle()
  expect(frame(1.8)[1]).not.toBe(cam.tex)
  d.drop()
  expect(frame(1.9)[0]).not.toBe(cam.tex)
  expect(sceneCamera.draw('a', 'native/camera', 1.9, () => cam.tex)).toBe(cam.tex)
})

test('K3: keep only the outgoing applied tone. Replay, interrupted fades and cuts discard pending turns', () => {
  sceneCamera.clear()
  const gate = { last: -Infinity }, flashes: number[] = []
  const raw = cam.tex
  const render = (t: number, from: string, to: string | null = null, switched = false) => {
    sceneCamera.stage({ from, to, mix: 0 }, switched)
    sceneCamera.step(t, gate, .5, flashes)
    pass.frame++
    return (to ? [from, to] : [from]).map(id => {
      sceneCamera.begin(id)
      return sceneCamera.draw(id, 'native/camera', t, () => cam.tex) !== raw
    })
  }
  expect(render(0, 'a')).toEqual([false])
  sceneCamera.cycle()
  expect(render(1, 'a')).toEqual([true])
  sceneCamera.cycle() // pending solar, not the outgoing image
  expect(render(2, 'a', 'b', true)).toEqual([true, false])
  sceneCamera.cycle()
  expect(render(3, 'a', 'b')).toEqual([true, true])
  expect(pass.draw).toHaveBeenLastCalledWith(expect.objectContaining({ uTone: [1, 0] }))
  expect(render(4, 'b', 'a', true)).toEqual([true, false])
  sceneCamera.cycle()
  expect(render(5, 'a')).toEqual([true])
  expect(sceneCamera.draw('b', 'native/camera', 5, () => cam.tex)).toBe(raw)
  sceneCamera.cycle()
  expect(render(6, 'a', null, true)).toEqual([false])
  sceneCamera.cycle()
  expect(render(7, 'b')).toEqual([false])
  expect(gate.last).toBe(5)
  sceneCamera.clear()
})
