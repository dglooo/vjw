import { PerspectiveCamera, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { fixing, forest, frame } from './forest'

test('the camera keeps six crosses above the entire figure through the drop', () => {
  const camera = new PerspectiveCamera()
  const g = forest(true)
  const { position, surface } = g.attributes
  let lowest = Infinity, highest = -Infinity
  for (let i = 0; i < position.count; i++) {
    if (surface.getX(i) !== 4) continue
    lowest = Math.min(lowest, position.getY(i))
    highest = Math.max(highest, position.getY(i))
  }
  g.dispose()
  expect(highest - lowest).toBeGreaterThan(1.7)
  for (const aspect of [4/3, 16/9, 21/9]) {
    for (const open of [0, 1]) {
      for (let t = 0; t < 16; t += 1) {
        frame(camera, aspect, t, open)
        camera.updateMatrixWorld()
        const foot = new Vector3(0, lowest, -10.64).project(camera)
        const head = new Vector3(0, highest, -10.64).project(camera)
        expect(foot.y).toBeGreaterThan(-1)
        for (const side of [-1, 1]) {
          let previous = fixing(side, 0).project(camera)
          expect(previous.y).toBeGreaterThan(head.y + .04)
          for (let level = 1; level <= 6; level++) {
            const next = fixing(side, level).project(camera)
            expect(next.x * side).toBeGreaterThan(.12)
            expect(next.y).toBeGreaterThan(previous.y)
            expect((next.y + previous.y) / 2).toBeLessThan(1)
            previous = next
          }
        }
      }
    }
  }
})
