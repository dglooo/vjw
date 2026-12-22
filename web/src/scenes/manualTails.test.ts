import { expect, test, vi } from 'vitest'
import { defaults } from '../doc'
import type { FrameInput, ManualDrop } from '../frame'
import { blackBoxLive } from './blackBoxLive'
import { splitVoltageMotion } from './liveMotion'
import { shortCircuit } from './shortCircuit'

const output = vi.fn()
vi.mock('../gl/engine', () => ({ program: () => ({}), fullscreenProgram: () => output }))
vi.mock('../gl/glstate', () => ({ PASS_LIST: [], glState: () => new Map(), restore() {} }))
vi.mock('../camera/camera', () => ({ cam: { stats: { box: [0, 0, 0, 0] }, xf: [1] } }))
vi.mock('twgl.js', () => ({
  createFramebufferInfo: () => ({ attachments: [] }),
  bindFramebufferInfo() {}, resizeFramebufferInfo() {}, createTexture() {}, setUniforms() {},
}))

test.each([shortCircuit, blackBoxLive])('D4 $id releases a manual attack and immediately opens again', def => {
  const gl = new Proxy({}, { get: () => () => null }) as WebGL2RenderingContext
  const scene = def.create(gl)
  const f = { dt: .05, audioNow: 0, sync: { bpm: 120 }, energy: { level: { bass: .6, mid: 0, treb: 0 } } } as FrameInput
  let owned = false
  const step = (action: ManualDrop['action']) => {
    f.audioNow += f.dt
    f.manualDrop = { action, owned, reversible: false, active: false }
    scene.draw(f, { ...defaults(def), drop: +(action === 'start'), bass: .6, energy: .6 })
    owned = f.manualDrop.active
    const pose = output.mock.lastCall![0]
    return pose.uOpen ?? pose.uReveal
  }
  try {
    const opening = step('start')
    expect(owned).toBe(true)
    const reversing = step('release')
    expect(owned).toBe(false)
    expect(reversing).toBeLessThan(opening)
    expect(step('start')).toBeGreaterThan(reversing)
    expect(owned).toBe(true)
  } finally {
    scene.dispose?.()
  }
})

test('D4 a denied surge remains reversible before the first tail and a zero release rearms the edge', () => {
  const voltage = splitVoltageMotion()
  const music = { dt: .05, kick: 0, bass: .6, energy: .6, silent: false }
  let owned = false
  const step = (now: number, action: ManualDrop['action'], level: number) => {
    const manualDrop = { action, owned, reversible: false, active: false }
    const pose = voltage(level, 120, { ...music, now, manualDrop })
    expect(manualDrop.reversible).toBe(true)
    owned = manualDrop.active
    return [pose, owned]
  }
  expect(step(0, 'start', 0)).toEqual([0, false])
  expect(step(.05, 'start', 1)).toEqual([1, true])
  expect(step(.1, 'release', 0)).toEqual([expect.closeTo(.99275), false])
  expect(step(.15, 'start', 1)).toEqual([1, true])
})
