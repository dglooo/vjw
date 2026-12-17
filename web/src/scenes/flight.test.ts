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
