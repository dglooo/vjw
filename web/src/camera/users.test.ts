// plan_camera S1.2b (matrix U1): the mask-user counter, pure (K-3, K-11). Item 5: camera.ts imports in node.
// plan_camera_tracking S2.1: the points claim + the switch gate (T-PT-SW, P-US1).
import { expect, test, vi } from 'vitest'
import { splitToy } from '../fx/toy'
import { cameraRGB, count, FACE, HANDS, need, setPoints, use, usePoints } from './users'

vi.mock('../gl/engine', () => ({})) // takes the page's canvas + WebGL at import, as in the scene tests

test('K2: only camera channels and resolved RGB modes accept a scene tone', () => {
  const toy = (channel: string) => cameraRGB({ def: { id: 'toy/saved' }, u: {},
    toy: splitToy(`// @channel0 ${channel}\nvoid mainImage() {}`, new Map()).passes })
  expect(['camera','mask','hands','face'].map(toy)).toEqual([true,false,false,false])
  const native = (id: string, u = {}) => cameraRGB({ def: { id: 'native/' + id }, u })
  for (const id of ['outline','iris-core','wall-of-eyes']) expect(native(id)).toBe(false)
  expect(native('escape-cam')).toBe(true)
  for (const id of ['cinder','atletika-volt']) {
    expect(native(id,{ camera: .5 })).toBe(false)
    expect(native(id,{ camera: .6 })).toBe(true)
  }
  expect(native('slit-vision',{ gaze: true })).toBe(false)
  expect(native('slit-vision',{ gaze: false })).toBe(true)
})

test('camera.ts imports in node: gl/live.ts (S1.6) and scenes/camera.ts (S1.3) import cam', async () => {
  const { cam } = await import('./camera')
  expect(cam.live).toBe(false)
  expect(cam.error).toBe(null)
})

test('U1: take, take, release(h1) twice → 1; release(h2) → 0; use(false) claims nothing', () => {
  const h1 = use(true)
  const h2 = use(true)
  h1()
  h1() // idempotent
  expect(count()).toBe(1)
  h2()
  expect(count()).toBe(0)
  use(false)
  expect(count()).toBe(0)
})

test("T-PT-SW: switch off + a live claim → 0; on → the claim's bits; off again → 0", () => {
  const r = usePoints(FACE) // taken while off: still counted
  expect(need()).toBe(0)
  setPoints(true)
  expect(need()).toBe(FACE)
  setPoints(false)
  expect(need()).toBe(0)
  r()
})

test('P-US1: two claims OR; a second release counts nothing; usePoints(0) claims nothing', () => {
  setPoints(true)
  const h1 = usePoints(HANDS)
  const f = usePoints(FACE)
  const h2 = usePoints(HANDS)
  expect(need()).toBe(HANDS | FACE)
  h1()
  h1() // idempotent: h2 still holds HANDS
  expect(need()).toBe(HANDS | FACE)
  f()
  expect(need()).toBe(HANDS)
  h2()
  expect(need()).toBe(0)
  usePoints(0)
  expect(need()).toBe(0)
  expect(count()).toBe(0) // the mask counter is apart
  setPoints(false)
})
