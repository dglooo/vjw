// plan_camera S1.2b (matrix U1): the mask-user counter, pure (K-3, K-11). Item 5: camera.ts imports in node.
// plan_camera_tracking S2.1: the points claim + the switch gate (T-PT-SW, P-US1).
import { expect, test, vi } from 'vitest'
import { count, FACE, HANDS, need, setPoints, use, usePoints } from './users'

vi.mock('../gl/engine', () => ({})) // takes the page's canvas + WebGL at import, as in the scene tests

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
