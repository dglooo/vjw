import { expect, test } from 'vitest'
import { focal, pendulumField } from './pendulumField'

const quiet = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: false }
const full = { kick: 1, snare: 1, hats: 1, sub: 1, reese: 1, mid: 1, density: 1, reset: false }
const aspect = 16 / 9

test('the second row swings into view on fixed suspensions and a seek clears the incoming waves', () => {
  const { bobs, pins, update } = pendulumField()
  const rod = (k: number) => Math.hypot(pins[k] - bobs[k], pins[k + 1] - bobs[k + 1], pins[k + 2] - bobs[k + 2])
  const front = bobs.length - 6
  const frontX = () => -focal * bobs[front] / bobs[front + 2]
  update(quiet, 0, 1, aspect)
  const start = bobs.slice(), anchors = pins.slice()
  const lengths = Array.from({ length: bobs.length / 3 }, (_, i) => rod(i * 3))
  expect(frontX()).toBeGreaterThan(aspect / 2 + .28)
  for (let i = 0; i < 30; i++) update(full, 1 / 60, 1.5, aspect)
  expect(frontX()).toBeLessThan(0)
  expect(pins).toEqual(anchors)
  for (let i = 0; i < lengths.length; i++) expect(rod(i * 3)).toBeCloseTo(lengths[i], 3)
  update({ ...quiet, reset: true }, 0, 1, aspect)
  expect(bobs).toEqual(start)
})

test('a single kick travels towards the lens and a snare sends a trough the other way', () => {
  const reference = pendulumField(), kick = pendulumField(), snare = pendulumField()
  function peak(row: typeof kick, direction: number) {
    let x = 0, high = 0
    for (let i = 0; i < 63 * 3; i += 3) {
      const a = row.bobs, b = reference.bobs
      const rise = direction * focal * (b[i + 1] / b[i + 2] - a[i + 1] / a[i + 2])
      if (rise > high) {
        x = -focal * a[i] / a[i + 2]
        high = rise
      }
    }
    expect(high).toBeGreaterThan(.06)
    return x
  }
  for (let i = 0; i < 34; i++) {
    reference.update(quiet, 1 / 60, 1, aspect)
    kick.update({ ...quiet, kick: i ? 0 : 1 }, 1 / 60, 1, aspect)
    snare.update({ ...quiet, snare: i ? 0 : 1 }, 1 / 60, 1, aspect)
    if (i === 10) {
      expect(peak(kick, 1)).toBeGreaterThan(.3)
      expect(peak(snare, -1)).toBeLessThan(-.3)
    }
  }
  expect(peak(kick, 1)).toBeLessThan(-.22)
  expect(peak(snare, -1)).toBeGreaterThan(.22)
})
