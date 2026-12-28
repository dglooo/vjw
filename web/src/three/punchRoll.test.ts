import { expect, test } from 'vitest'
import { punchRoll } from './punchRoll'

const quiet = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: false }

test('one strike cuts a wide kick, offset snare pairs and a short hat row just once', () => {
  const roll = punchRoll()
  const strike = { ...quiet, kick: 1, snare: 1, hats: 1 }
  roll.update(strike, 0, 1)
  const row = (i: number) => roll.slots.slice(i * 256, i * 256 + 256)
  expect(row(4).filter(Boolean)).toHaveLength(8)
  expect([...row(2).slice(-7, -4)]).toEqual([217, 217, 0])
  expect([...row(6).slice(-7, -3)]).toEqual([0, 0, 168, 168])
  expect(row(5).filter(Boolean)).toHaveLength(2)
  const cuts = roll.slots.slice()
  expect(roll.update(strike, .1, 1).travel).toBeGreaterThan(1)
  expect(roll.slots).toEqual(cuts)
  const dense = punchRoll()
  dense.update({ ...strike, density: 1 }, 0, 1)
  expect(dense.slots.filter(Boolean).length).toBeGreaterThan(cuts.filter(Boolean).length)
})

test('expired punches cannot come back around, and a seek clears both slots and airborne blanks', () => {
  const roll = punchRoll()
  roll.update({ ...quiet, kick: 1 }, .01, 1)
  for (let i = 0; i < 145; i++) roll.update(quiet, .1, 1)
  expect(roll.slots.some(Boolean)).toBe(false)
  roll.update({ ...quiet, hats: 1 }, .01, 1)
  expect(roll.slots.some(Boolean)).toBe(true)
  expect(roll.blanks.some(Boolean)).toBe(true)
  roll.update({ ...quiet, reset: true }, .01, 1)
  expect(roll.slots.some(Boolean)).toBe(false)
  expect(roll.blanks.some(Boolean)).toBe(false)
})
