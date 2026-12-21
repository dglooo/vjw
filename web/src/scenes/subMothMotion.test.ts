import { expect, test } from 'vitest'
import { mothStrokes } from './subMothMotion'

test('opening and a held kick share one stroke, later kicks leave the previous wave in flight', () => {
  const play = mothStrokes()
  expect([...play(0, 1, 0).ages].every(age => age >= 1)).toBe(true)
  play(.1, 1, .8)
  expect(play(.14, 1, 1).stroke).toBeGreaterThan(.9)
  expect(play(.23, .35, 1).stroke).toBeLessThan(0)
  expect(play(.24, 1, 1).ages.filter(age => age < 1)).toHaveLength(1)
  play(.3, 0, 1)
  const second = play(.4, 1, 1)
  expect(second.ages.filter(age => age < 1)).toHaveLength(2)
  expect(second.stroke).toBe(0)
  expect(play(.44, 1, 1).stroke).toBeGreaterThan(.9)
  expect([...play(.05, 0, 0).ages].every(age => age >= 1)).toBe(true)
})
