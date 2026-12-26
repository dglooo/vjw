import { expect, test, vi } from 'vitest'
import { defaults } from '../doc'
import type { FrameInput, ManualDrop } from '../frame'
import { ascent } from '../three/bison/gait'
import { dolly } from '../three/forestProfile/track'
import { djMantle } from './atletikaMotion'
import { bassGillsMotion } from './bassGillsMotion'
import { blackBoxLive } from './blackBoxLive'
import { gravityMotion } from './blackGravityMotion'
import { choirMotion } from './choirMotion'
import { splitVoltageMotion } from './liveMotion'
import { reverseOrbitMotion } from './reverseOrbitMotion'
import { shiftCityMotion } from './shiftCityMotion'
import { shortCircuit } from './shortCircuit'
import { silkWebMotion } from './silkWebMotion'
import { splitFlapMotion } from './splitFlapMotion'
import { stereoMotion } from './stereoLensesMotion'
import { unzipMotion } from './unzipMotion'
import { wallOfEyesMotion } from './wallOfEyesMotion'

const output = vi.fn()
vi.mock('../gl/engine', () => ({ program: () => ({}), fullscreenProgram: () => output }))
vi.mock('../gl/glstate', () => ({ PASS_LIST: [], glState: () => new Map(), restore() {} }))
vi.mock('../camera/camera', () => ({ cam: { stats: { box: [0, 0, 0, 0] }, xf: [1] } }))
vi.mock('twgl.js', () => ({
  createFramebufferInfo: () => ({ attachments: [] }),
  bindFramebufferInfo() {}, resizeFramebufferInfo() {}, createTexture() {}, setUniforms() {},
}))

test.each([30, 60])('O2 a slider sweep alone never owns the gesture at %i Hz', hz => {
  const wall = wallOfEyesMotion(), gravity = gravityMotion(), choir = choirMotion(), mantle = djMantle()
  for (let i = 0; i < 2 * hz; i++) {
    const dt = 1 / hz, now = i / hz, reveal = now < 1 ? .8 : 0
    const manualDrop: ManualDrop = { action: undefined, owned: false, active: false, reversible: false }
    const m = { now, dt, manualDrop, silent: true, kick: 0, bass: 0, energy: 0 }
    wall(m, dt, 120, 0, 3, reveal, 1, 0, 0, 0, 0)
    gravity(m, dt, 120, 0, 3, reveal, 1, 0)
    choir(m, dt, 120, 0, 3, reveal, 1, 0, 0, now)
    mantle(reveal, reveal, 1, m)
    expect(manualDrop.busy).toBeFalsy()
  }
})

test.each([30, 60])('O2 local returns can outlast the musical pose at %i Hz', hz => {
  const rise = ascent(), rail = dolly(), mantle = djMantle()
  for (let i = 0; i < 6 * hz; i++) {
    const dt = 1 / hz, now = i / hz, open = +(i > 0 && now < 2)
    const hand: ManualDrop = { action: undefined, owned: false, active: false, reversible: false, busy: !!open }
    const level = rise(now, now, open, 1, 0, hand)
    expect(!!hand.busy).toBe(level > 0)
    hand.busy = !!open
    const travel = rail(now, now, open, 1, 0, 0, hand)
    expect(!!hand.busy).toBe(travel > 0)
    hand.busy = !!open
    const front = mantle(open, 0, 1, { now, dt, manualDrop: hand, silent: true, kick: 0, bass: 0, energy: 0 })
    expect(!!hand.busy).toBe(front > 0)
  }
})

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
    expect(f.manualDrop?.busy).toBe(true)
    expect(step('start')).toBeGreaterThan(reversing)
    expect(owned).toBe(true)
  } finally {
    scene.dispose?.()
  }
})

test.each([30, 60])('O2 automatic returns report the visible portion until rest at %i Hz', hz => {
  const wall = wallOfEyesMotion(), gravity = gravityMotion(), choir = choirMotion(), lenses = stereoMotion()
  const silk = silkWebMotion(), flap = splitFlapMotion(), zip = unzipMotion()
  const dt = 1 / hz
  for (let i = -1; i <= hz * 3; i++) {
    const now = i / hz, drop = +(i === 0)
    const hand: ManualDrop = { action: undefined, owned: false, active: false, reversible: false }
    const m = { now, dt, manualDrop: hand, silent: true, kick: 0, bass: 0, energy: 0 }
    const v = { drop, reveal: 0, hold: 3, rate: 1, tension: 1, intensity: 1, legs: 1, hats: 0, kick: 0, bass: 0 }
    const check = (name: string, level: number) => {
      expect(!!hand.busy, name + ' at ' + now).toBe(drop === 1 || level > 0)
      if (i === hz) expect(level).toBeGreaterThan(0)
      if (i === hz * 3) expect(level).toBe(0)
      hand.busy = false
    }
    check('eyes', wall(m, dt, 120, drop, 3, 0, 1, 0, 0, 0, 0).open)
    check('gravity', gravity(m, dt, 120, drop, 3, 0, 1, 0).open)
    check('choir', choir(m, dt, 120, drop, 3, 0, 1, 0, 0, now).lift)
    check('lenses', lenses(m, dt, 120, drop, 3, 0, 1).open)
    check('silk', silk(now, 120, m, v).uOpen)
    check('flap', flap(m, dt, 120, v, 0).uOpen)
    check('zip', zip(m, dt, 120, v).uOpen)
  }
})

test.each([undefined, 'start'] as const)('O2 only an explicit press arms a high first frame (%s)', action => {
  const manualDrop: ManualDrop = { action, owned: false, active: false, reversible: false }
  const m = { now: 0, dt: .03, manualDrop, silent: true, kick: 0, bass: 0, energy: 0 }
  const v = { rate: 1, hold: 3, reveal: 0, drop: 1 }
  for (const run of [
    () => bassGillsMotion()(0, 120, m, v), () => shiftCityMotion()(0, 120, m, v),
    () => reverseOrbitMotion()(m, 0, .03, 120, 1, 3, 0, 1, 0, 0, 0),
    () => splitFlapMotion()(m, .03, 120, v, 0), () => unzipMotion()(m, .03, 120, v),
  ]) {
    manualDrop.active = manualDrop.busy = false
    run()
    expect(manualDrop.active).toBe(!!action)
    expect(manualDrop.busy).toBe(!!action)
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
