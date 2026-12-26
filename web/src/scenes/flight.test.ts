import { expect, test } from 'vitest'
import { flight } from './flight'

test('First Light flies through a grid correction and a drop without rewinding into the last arch', () => {
  const step = flight()
  const frame = (at: number, drop = 0) => step(1 / 58, 174, at, drop, 0, .58)
  frame(3)
  expect(frame(3.06).beat).toBeCloseTo(.11)
  expect(frame(1, 1)).toMatchObject({ age: 0, fold: .58 })
  frame(1.05)
  expect(frame(1.1, 1).age).toBeCloseTo(.1)
  expect(frame(1.15, 1).beat).toBeCloseTo(.31)
})

test('First Light also climbs every six bars without a detector or grid', () => {
  const step = flight()
  const frame = () => step(1 / 58, 0, 0, 0, 0, 0)
  for (let i = 0; i < 240; i++) frame()
  const lift = frame()
  expect(lift.age).toBeCloseTo(.05)
  expect(lift.fold).toBeGreaterThan(.99)
  for (let i = 0; i < 479; i++) frame()
  expect(frame().age).toBeCloseTo(lift.age)
})

test('O7 scheduled flight remains independent, an admitted soar is busy until touchdown', () => {
  const step = flight()
  const hand = { action: undefined, owned: false, active: false, busy: false, reversible: false }
  const at = (seconds: number, drop = 0) => {
    hand.busy = false
    return step(seconds, 120, 0, drop, 0, 0, hand)
  }
  expect(at(6).age).toBe(0)
  expect(hand.busy).toBe(false)
  expect(at(6, 1).age).toBe(0)
  expect(at(5.95).age).toBeCloseTo(11.9)
  expect(hand).toMatchObject({ active: false, busy: true })
  expect(at(.05).age).toBe(12)
  expect(hand.busy).toBe(false)
})
