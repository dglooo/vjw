import { expect, test } from 'vitest'
import { foldField } from './foldField'

const seed = Uint8Array.from({ length: 1024 }, (_, i) => i * 73)
const idle = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: false }
const loud = { kick: 1, snare: 1, hats: 1, sub: 1, reese: 1, mid: 1, density: 1, reset: false }

test('the coupled sheet stays welded and every face stays in front of the lens at full travel', () => {
  const { count, corners, update } = foldField(seed)
  const [a, b, c, d] = corners
  for (let i = 0; i < 30; i++) update(loud, .1, 1.5)
  for (const xyz of corners) {
    expect(xyz.length).toBe(count * 4)
    expect(xyz.every((v, j) => Number.isFinite(v) && (j % 4 !== 2 || v < -.1))).toBe(true)
  }
  // Adjacent rows use the very same two vertices along the hinge.
  expect(c.slice(0, 3)).toEqual(a.slice(4, 7))
  expect(d.slice(0, 3)).toEqual(b.slice(4, 7))
})

test('rest still travels, the snare opens the leaves and hats accelerate chips independently', () => {
  const { corners: [a, b, , d], update } = foldField(seed)
  update(idle, 0, 1)
  const start = a.slice()
  update(idle, .1, 1)
  expect(a[1]).not.toBe(start[1])
  const leaf = d.findIndex((x, i) => i % 4 === 3 && x === 1) - 3
  const chip = d.findIndex((x, i) => i % 4 === 3 && x === 2) - 3
  const root = a[leaf], extension = b[leaf], chipWidth = b[chip] - a[chip]
  const chipX = () => (a[chip] + b[chip]) / 2
  const startX = chipX()
  update({ ...idle, snare: 1 }, 0, 1)
  expect(a[leaf]).toBe(root)
  expect(b[leaf]).toBeGreaterThan(extension)
  expect(b[chip] - a[chip]).toBeGreaterThan(chipWidth)
  expect(chipX()).toBeCloseTo(startX)
  update({ ...idle, hats: 1 }, .05, 1)
  expect(chipX()).toBeGreaterThan(startX)
  update({ ...idle, reset: true }, 0, 1)
  expect(a).toEqual(start)
})
