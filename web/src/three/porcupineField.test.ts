import { expect, test } from 'vitest'
import { porcupineField } from './porcupineField'

const idle = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: false }
const peak = { kick: 1, snare: 1, hats: 1, sub: 1, reese: 1, mid: 1, density: 1, reset: false }

test('kick telescopes a primary cut, hats deflect its point, snare launches a separate group', () => {
  const { root, tip, update } = porcupineField()
  const length = () => Math.hypot(tip[0] / tip[2] - root[0] / root[2], tip[1] / tip[2] - root[1] / root[2])
  update(idle, 0, 1)
  const first = tip.slice(), short = length()
  update({ ...idle, kick: 1 }, 0, 1)
  expect(length()).toBeGreaterThan(1.4 * short)
  update({ ...idle, reset: true }, 0, 1)
  update({ ...idle, hats: 1 }, 0, 1)
  expect(tip[1]).not.toBe(first[1])
  expect(length()).toBeCloseTo(short)
  update({ ...idle, snare: 1 }, 0, 1)
  expect(tip.slice(0, 4)).toEqual(first.slice(0, 4))
  expect(tip).not.toEqual(first)
  update({ ...idle, reset: true }, .1, 1)
  expect(tip).toEqual(first)
})

test('density advances the mass and all cut frames stay nondegenerate at full travel', () => {
  const { root, tip, update } = porcupineField()
  update(idle, 0, 1)
  const z = root[2]
  update({ ...idle, density: 1 }, 0, 1)
  expect(root[2]).toBeGreaterThan(z)
  for (let i = 0; i < 20; i++) update(peak, .1, 1.5)
  expect(root.every(Number.isFinite) && tip.every(Number.isFinite)).toBe(true)
  for (let i = 0; i < root.length; i += 4) {
    const dx = tip[i] / tip[i + 2] - root[i] / root[i + 2]
    const dy = tip[i + 1] / tip[i + 2] - root[i + 1] / root[i + 2]
    expect(Math.hypot(dx, dy)).toBeGreaterThan(0)
    expect(root[i + 3]).toBeGreaterThan(0)
    expect(Math.max(root[i + 2], tip[i + 2]) + root[i + 3]).toBeLessThan(-100)
  }
})
