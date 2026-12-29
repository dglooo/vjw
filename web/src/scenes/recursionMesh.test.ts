import { expect, it } from 'vitest'
import { recursionMesh } from './recursionMesh'

it('keeps the entire camera passage free of panels and recessed pocket walls', () => {
  const mesh = recursionMesh()
  let clearance = Infinity
  for (let i = 0; i < mesh.length; i += 10) {
    const nearest = (axis: number) => {
      const o = mesh[i + axis], u = mesh[i + axis + 3], v = mesh[i + axis + 6]
      return Math.abs(o + .5 * (u + v)) - .5 * (Math.abs(u) + Math.abs(v))
    }
    clearance = Math.min(clearance, Math.max(nearest(0), nearest(1)))
  }
  expect(clearance).toBeCloseTo(1)
})
