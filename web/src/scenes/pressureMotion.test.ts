import { expect, it } from 'vitest'
import { pressureMotion } from './pressureMotion'

it('catches a short stage pulse, stays open for eight beats and releases smoothly', () => {
  const run = pressureMotion()
  const frame = (drop = 0) => run(.05, .05, 120, drop, 8, 1, 0, 0).open
  frame(.39)
  expect(frame()).toBe(0)
  frame(.42)
  for (let i = 0; i < 8; ++i) frame()
  expect(frame()).toBe(1)
  for (let i = 0; i < 77; ++i) frame()
  expect(frame()).toBe(1)
  for (let i = 0; i < 10; ++i) frame()
  expect(frame()).toBeCloseTo(.60, 2)
  for (let i = 0; i < 20; ++i) frame()
  expect(frame()).toBe(0)
})

it('slews the manual tear and lets the operator vary the motion rate', () => {
  const run = pressureMotion()
  const frame = (rate: number, reveal: number) => run(.2, .2, 174, 0, 16, rate, reveal, 0)
  expect(frame(1, 1)).toEqual({ phase: .26, open: .5 })
  expect(frame(2, 1)).toEqual({ phase: .78, open: 1 })
  expect(frame(1, .6).open).toBe(.6)
})
