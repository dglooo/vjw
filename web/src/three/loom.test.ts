import { PerspectiveCamera, Vector3 } from 'three'
import { expect, test, vi } from 'vitest'
import { defaults } from '../doc'
import type { ManualDrop } from '../frame'
import { BUILTIN } from '../scenes/builtin'
import { loom } from '../scenes/loom'
import { pelagiaMotion } from '../scenes/pelagiaMotion'
import { frameLoom } from './loom'

vi.mock('../gl/engine', () => ({}))

test('СТАНОК starts woven and the built-in drives its gated input, drum and bass channels', () => {
  const gen = BUILTIN.find(d => d.id === 'builtin:loom')!.layers[0].gen
  expect(gen.ref).toBe(loom.id)
  expect(gen.bind).toEqual(loom.bind)
  for (const key of ['drop', 'kick', 'snare', 'hats', 'subBody', 'bass']) {
    expect(gen.bind?.[key].source).toBe(key)
  }
  expect(loom.flash).toEqual(['drop'])
  expect(defaults(loom)).toMatchObject({ hold: 3, reveal: 0, orbit: 1, tide: 1, stroke: 1 })
})

test('an interrupted flight reverses in place, reopens and holds through silence', () => {
  const camera = new PerspectiveCamera(), motion = pelagiaMotion(), v = defaults(loom)
  let owned = false
  function at(now: number, action?: ManualDrop['action'], silent = false) {
    const manualDrop = { action, owned, reversible: false, active: false }
    const pose = motion(now, 120, { now, dt: .05, silent, bass: .6, energy: .6, kick: 0, manualDrop },
      { ...v, drop: Number(action === 'start') })
    owned = manualDrop.active
    frameLoom(camera, 1920, 1080, pose, +v.orbit)
    return { ...pose, camera: camera.position.clone() }
  }
  at(0)
  at(.05, 'start')
  const mid = at(.39), turn = at(.391, 'release')
  expect(mid.uOpen).toBeCloseTo(.5)
  expect(turn.camera.distanceTo(mid.camera)).toBeLessThan(.002)
  expect(owned).toBe(false)
  const rewind = at(.7)
  expect(rewind.uOpen).toBeLessThan(mid.uOpen)
  expect(at(.701, 'start').camera.distanceTo(rewind.camera)).toBeLessThan(.002)
  expect(owned).toBe(true)
  expect(at(1.15).uOpen).toBeGreaterThan(mid.uOpen)
  for (let i = 0; i < 68; ++i) at(1.2 + .05*i, undefined, true)
  expect(at(4.6, undefined, true).uOpen).toBe(1)
  at(4.65, 'release', true)
  for (let i=0; i<30; i++) at(4.7 + .05*i, undefined, true)
  expect(at(6.2, undefined, true).uOpen).toBe(0)
})

test.each([4/3, 16/9, 21/9])('the flying camera keeps the middle pair of eyes at %f', aspect => {
  const camera = new PerspectiveCamera()
  let extent = 0
  for (const orbit of [0, 1, 1.6]) for (const open of [0, .5, 1]) for (let t = 0; t < 28; t += .5) {
    frameLoom(camera, aspect*900, 900, { uClock: t, uOpen: open, uWake: open }, orbit)
    camera.updateMatrixWorld()
    if (!orbit) expect(camera.position.length()).toBe(0)
    for (const sign of [-1, 1]) {
      const p = new Vector3(-1.42-.087*5.9, .084*5.9+sign*.53, -5.9).project(camera)
      extent = Math.max(extent, Math.abs(p.x), Math.abs(p.y))
    }
  }
  expect(extent).toBeLessThan(1)
})
