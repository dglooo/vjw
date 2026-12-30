import { expect, test } from 'vitest'
import type { P3 } from './letters'
import { bolts, far, room, SLOTS, STRIDE } from './tree'

const step = (d: Float32Array, i: number) => d.subarray(i * STRIDE, (i + 1) * STRIDE)
test('a bundle starts and ends on its contacts, and the same seed gives the same bundle', () => {
  const t = bolts(), route: P3[] = [[-1, 1, 0], [.4, 1.6, .2], [1.2, .7, .8]], { wrote: [from, count], spine } = t.bundle(0, 7, route, 6, 1), once = t.data.slice()
  expect(from).toBe(0)
  expect(count).toBeGreaterThan(800)
  expect(far(spine[0], route[0])).toBeLessThan(1e-6)
  expect(far(spine.at(-1)!, route[2])).toBeLessThan(1e-6)
  t.bundle(0, 8, route, 6, 1)
  t.bundle(0, 7, route, 6, 1)
  expect(t.data.subarray(0, count * STRIDE)).toEqual(once.subarray(0, count * STRIDE))
  expect(t.data.every(Number.isFinite)).toBe(true)
})
test('a slot keeps to its own steps, and what is left of an older arc has no power', () => {
  const t = bolts()
  t.arc(3, 1, [0, 0, 0], [1.4, 0, 0], .5)
  const [start, wrote] = t.arc(3, 2, [0, 0, 0], [.05, 0, 0], .5), [from, size] = room(3)
  expect(start).toBe(from)
  expect(wrote).toBeLessThanOrEqual(size)
  let alive = 0
  for (let i = from; i < from + size; i++) alive += +(step(t.data, i)[3] > 0)
  expect(alive).toBeLessThan(wrote)
  for (let s = 0; s < SLOTS; s++) if (s !== 3) expect(step(t.data, room(s)[0]).every(x => x === 0)).toBe(true)
})
