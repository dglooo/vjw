import { PerspectiveCamera, Vector3 } from 'three'
import { expect, test, vi } from 'vitest'
import { frameThicket } from './thicket'
import { knot, thicketWood } from './thicketWood'

vi.mock('../gl/engine', () => ({}))

test('the same arch spans several depths and converges only in the centre view', () => {
  const camera = new PerspectiveCamera()
  const pose = { uClock: 0, uOpen: 1, uWake: 1, uPressure: 0 }
  frameThicket(camera, 1920, 1080, pose, 0)
  camera.updateMatrixWorld()
  const points = [knot(.54,.13,8), knot(.54,.13,15)]
  for (const p of points) {
    const screen = p.clone().project(camera)
    expect(screen.x).toBeCloseTo(.08)
    expect(screen.y).toBeCloseTo(.74)
  }
  frameThicket(camera, 1920, 1080, pose, 1)
  camera.updateMatrixWorld()
  expect(points[0].project(camera).distanceTo(points[1].project(camera))).toBeGreaterThan(.005)
})

test('the bow and the flooded lane stay in view on the moving camera', () => {
  const camera = new PerspectiveCamera(), crown = knot(.541,.043,9.42)
  for (const aspect of [4/3,16/9,21/9]) for (const orbit of [0,1,1.6]) {
    for (let t = 0; t < 20; t += .31) {
      frameThicket(camera, 900*aspect, 900, { uClock: t, uOpen: 1, uWake: 1, uPressure: 1 }, orbit)
      camera.updateMatrixWorld()
      expect(crown.clone().project(camera).y).toBeLessThan(1)
      expect(new Vector3(0,0,-5).project(camera).y).toBeGreaterThan(-1)
    }
  }
})

test('both banks produce complete indexed sections at tile and stage resolution', () => {
  for (const tile of [true,false]) {
    const g = thicketWood(tile), attrs = g.attributes
    const count = attrs.position.count
    for (const name of ['position','normal','uv','sway']) {
      expect(attrs[name].count).toBe(count)
      expect(attrs[name].array.every(Number.isFinite)).toBe(true)
    }
    expect(g.index.array.every((i: number) => i < count)).toBe(true)
    expect(attrs.sway.array.some((v: number, i: number) => i%3 === 0 && v < 0)).toBe(true)
    expect(attrs.sway.array.some((v: number, i: number) => i%3 === 0 && v > 0)).toBe(true)
    g.dispose()
  }
})
