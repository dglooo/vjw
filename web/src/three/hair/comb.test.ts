import { expect, test } from 'vitest'
import { comb, LOCKS, NODES, SKULL, type Pull } from './comb'
import { scalp } from './seats'

const calm: Pull = { gravity: 34, drag: 1.2, lift: 0, whip: [0, 0, 0], swirl: 0, roam: 0, stiff: .05, jerk: [0, 0, 0] }
const crown: Pull = { ...calm, gravity: 0, drag: 6, lift: 60, stiff: .5 }
const node = (now: Float32Array, l: number, n: number) => now.subarray(3 * (NODES * l + n), 3 * (NODES * l + n) + 3)

test('the hair of the giant keeps its length, stays off the scalp and out of the water, hanging, lifted and whipped', () => {
  const seats = scalp(), hair = comb(), [cx, cy, cz, ax, ay, az] = SKULL
  expect(seats.length).toBeGreaterThan(LOCKS - 20)
  expect(seats.length).toBeLessThanOrEqual(LOCKS)
  hair.seat(seats, true)
  const tip = () => seats.reduce((a, _, l) => a + node(hair.now, l, NODES - 1)[1], 0) / seats.length
  const check = () => seats.forEach((s, l) => {
    for (let n = 1; n < NODES; n++) {
      const a = node(hair.now, l, n - 1), b = node(hair.now, l, n)
      expect(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])).toBeCloseTo(s.long / (NODES - 1), 3)
      expect(Math.hypot((b[0] - cx) / ax, (b[1] - cy) / ay, (b[2] - cz) / az)).toBeGreaterThan(.93)
      expect(b[1]).toBeGreaterThan(-.8)
    }
  })
  for (let i = 0; i < 40; i++) hair.move(.2, calm)
  check()
  const low = tip()
  expect(low).toBeLessThan(4)
  for (let i = 0; i < 12; i++) hair.move(.2, crown)
  check()
  const high = tip()
  expect(high).toBeGreaterThan(40) // it opens far above the head
  for (let i = 0; i < 4; i++) hair.move(.1, { ...crown, lift: 9, whip: [200, -50, 0] })
  check()
  expect(seats.reduce((a, _, l) => a + node(hair.now, l, NODES - 1)[0], 0) / seats.length).toBeGreaterThan(20)
})

test('30 and 60 frames a second comb the same, and a stopped clock holds every hair', () => {
  const seat = { x: 0, y: 9, z: 0, out: [0, -1, 0], long: 8, r: .1, seed: .3, layer: 0 } as const
  const [slow, fast] = [30, 60].map(hz => {
    const hair = comb(), out = new Float32Array(4 * NODES * LOCKS)
    hair.seat([seat], false)
    for (let i = 0; i < 2 * hz; i++) hair.move(1 / hz, { ...calm, whip: [i < hz ? 8 : 0, 0, 0] })
    hair.write(out)
    return { hair, out }
  })
  for (let i = 0; i < 4 * NODES; i++) expect(slow.out[i]).toBeCloseTo(fast.out[i], 3)
  expect(Math.abs(fast.out[4 * (NODES - 1)])).toBeGreaterThan(.1)
  const held = fast.hair.now.slice()
  for (let i = 0; i < 30; i++) fast.hair.move(0, calm)
  expect(fast.hair.now).toEqual(held)
})
