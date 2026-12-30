import { expect, test } from 'vitest'
import { crown } from './crown'

test.each([30, 60])('a falling bead keeps its launch velocity when the parent jet recoils at %i Hz', hz => {
  const c = crown()
  const start = c.roots.length
  let frame = 0
  const step = (open: number, hit: number) => {
    const time = frame++ / hz
    return c.update([time, 1.6 * time, open, .5], [hit, .6, .7, .4])
  }
  for (let i = 0; i < hz; i++) {
    if (step(1, .8) * 4 > start) break
  }
  const [x, y, z, radius] = c.drops.subarray(start, start + 4)
  const [vx, vy, vz, stretch] = c.velocity.subarray(start, start + 4)
  expect(radius).toBeGreaterThan(0)
  expect(stretch).toBeGreaterThan(0)
  for (let i = 0; i < hz / 2; i++) step(0, Number(i % 3 === 0))
  expect(c.drops[start]).toBeCloseTo(x + .5 * vx, 5)
  expect(c.drops[start+1]).toBeCloseTo(y + .5 * vy - .5 * 2.8 * .5 ** 2, 5)
  expect(c.drops[start+2]).toBeCloseTo(z + .5 * vz, 5)
  expect(c.drops[start+3]).toBe(radius)
  expect(c.velocity[start+1]).toBeCloseTo(vy - .5 * 2.8, 5)
  expect(c.velocity[start+3]).toBeLessThan(.01 * stretch)
})

test('the crown sheds groups at different times before the drop and keeps shedding throughout the hold', () => {
  const c = crown(), jets = c.roots.length / 4
  let tick = 0
  const before = new Float32Array(jets)
  for (const open of [0, 1, 1, 1, 0]) {
    let breaks = 0
    for (let frame = 0; frame < 60; frame++) {
      const t = tick++ / 60
      const count = c.update([t, t, open, .7], [1, .3, .8, 1])
      let released = false
      for (let j = 0; j < jets; j++) {
        const phase = c.bows[4*j+3]
        if (tick > 1 && before[j] < 1 && phase >= 1) released = true
        before[j] = phase
      }
      if (released) breaks++
      expect(count * 4).toBeLessThanOrEqual(c.drops.length)
    }
    expect(breaks).toBeGreaterThan(3)
  }
})
