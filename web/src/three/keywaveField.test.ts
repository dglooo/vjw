import { expect, test } from 'vitest'
import { keyboard } from './keywaveField'

const quiet = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: false }

test('one held strike depresses the centre and travels once along square rings until a seek', () => {
  const { pose, update } = keyboard()
  function height(x: number, z: number) {
    for (let i = 0; i < pose.length; i += 4) {
      if (pose[i] === x && pose[i + 2] === z) return pose[i + 1]
    }
    throw new Error('No such key')
  }
  const strike = { ...quiet, kick: 1 }
  update(quiet, 0, 1)
  const rest = height(0, 0), first = height(3, 0), second = height(5, 0)
  update(strike, 0, 1)
  expect(height(0, 0)).toBeLessThan(rest)
  update(strike, 1 / 6, 1)
  expect(height(3, 0)).toBeGreaterThan(first)
  expect(height(-3, 3)).toEqual(height(3, 0))
  expect(height(5, 0)).toEqual(second)
  update(strike, 1 / 6, 1)
  expect(height(3, 0)).toEqual(first)
  expect(height(5, 0)).toBeGreaterThan(second)
  update({ ...quiet, reset: true }, 0, 1)
  expect(height(0, 0)).toEqual(rest)
  expect(height(5, 0)).toEqual(second)
})
