import { expect, test } from 'vitest'
import { alterTurn } from './alterEgoMotion'

test('a held or chattering drop turns once, dwells in beats and releases', () => {
  const step = alterTurn()
  const at = (beat: number, drop = 1) => step(beat / 2, 120, drop, 1, 8, 0)
  expect(at(0)).toBe(0)
  expect(at(.36)).toBeCloseTo(.5)
  for (let b = 1; b <= 8; b++) expect(at(b)).toBe(1)
  expect(at(9, .3)).toBeLessThan(1)
  expect(at(10)).toBeCloseTo(.482, 2)
  at(11)
  expect(at(12)).toBe(0)
  at(13, 0)
  expect(at(14)).toBe(0)
  expect(at(15)).toBe(1)
})

test('rate changes whip speed, reveal survives seeking, automatic hold resets on a seek', () => {
  const step = alterTurn()
  step(0, 60, 1, 2, 16, 0)
  expect(step(.36, 60, 0, 2, 16, 0)).toBe(1)
  expect(step(.1, 60, 0, 2, 16, 0)).toBe(0)
  expect(step(12, 60, 0, 2, 16, .7)).toBe(.7)
})
