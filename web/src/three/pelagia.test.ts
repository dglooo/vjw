import { PerspectiveCamera, Vector3 } from 'three'
import { expect, test, vi } from 'vitest'
import { defaults } from '../doc'
import { BUILTIN } from '../scenes/builtin'
import { pelagia } from '../scenes/pelagia'
import { pelagiaMotion } from '../scenes/pelagiaMotion'
import { pelagiaThree } from '../scenes/pelagiaThree'
import { frameBell } from './pelagia'

vi.mock('../gl/engine', () => ({}))

test('the two Pelagias remain separately addressable with the same score and drop gate', () => {
  const gen = (id: string) => BUILTIN.find(d => d.id === 'builtin:' + id)!.layers[0].gen
  const old = gen('pelagia'), next = gen('pelagia-three')
  expect(old.ref).toBe('native/pelagia')
  expect(next.ref).toBe(pelagiaThree.id)
  expect(next.bind).toEqual({ ...old.bind, snare: expect.objectContaining({ source: 'snare' }) })
  expect(pelagiaThree.flash).toEqual(['drop'])
  expect(defaults(pelagiaThree)).toEqual({ ...defaults(pelagia), orbit: 1, snare: 0 })
})

test('orbit zero locks the camera, the reveal sweeps under the bell and towards the train', () => {
  const camera = new PerspectiveCamera(32)
  function aim(t: number, open: number, orbit: number) {
    frameBell(camera, 1920, 1080, { uClock: t, uOpen: open, uWake: open }, orbit)
    camera.updateMatrixWorld()
    return camera.position.clone()
  }
  expect(aim(0, 0, 0).distanceTo(aim(4, 1, 0))).toBe(0)
  const rest = aim(1, 0, 1), drop = aim(1, 1, 1)
  expect(drop.y).toBeLessThan(rest.y - .8)
  expect(drop.x).toBeLessThan(rest.x - 1)
  expect(drop.length()).toBeLessThan(rest.length())
})

test('holding the layer clock stops the orbit and current even as the audio position advances', () => {
  const move = pelagiaMotion(), camera = new PerspectiveCamera(32)
  const v = defaults(pelagiaThree)
  const at = (time: number, now: number) => {
    const pose = move(time, 120, { now, dt: .1, silent: false, bass: .6, kick: 0, energy: .7 }, v)
    frameBell(camera, 1280, 720, pose, +v.orbit)
    camera.updateMatrixWorld()
    return [pose.uClock, pose.uFlow, ...camera.matrixWorld.elements]
  }
  const start = at(0, 0), held = at(.1, .1)
  expect(held).not.toEqual(start)
  expect(at(.1, .2)).toEqual(held)
  expect(at(.2, .3)).not.toEqual(held)
})

test.each([4/3, 16/9, 21/9])('the orbit keeps the crown, heart and lip in frame at aspect %f', aspect => {
  const camera = new PerspectiveCamera(32)
  const probes = [new Vector3(0, 1.08, 0), new Vector3(.1, .58, 0)]
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16
    probes.push(new Vector3(1.1*Math.cos(a), .034, 1.1*Math.sin(a)))
  }
  let extent = 0
  for (const orbit of [0, 1, 1.6]) for (const open of [0, .5, 1]) for (let t = 0; t < 32; t += .5) {
    frameBell(camera, 900*aspect, 900, { uClock: t, uOpen: open, uWake: open }, orbit)
    camera.updateMatrixWorld()
    for (const p of probes) {
      const v = p.clone().project(camera)
      extent = Math.max(extent, Math.abs(v.x), Math.abs(v.y))
    }
  }
  expect(extent).toBeLessThan(1)
})
