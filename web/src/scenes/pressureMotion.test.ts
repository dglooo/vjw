import { expect, it } from 'vitest'
import { pressureMotion } from './pressureMotion'

const quiet = { kick: 0, bass: 0, energy: 0, silent: false }

it('catches a short stage pulse, stays open for eight beats and releases smoothly', () => {
  const run = pressureMotion()
  let now = 0
  const dt = 1 / 16
  const frame = (drop = 0) => run({ ...quiet, now: now += dt, dt }, dt, 120, drop, 8, 1, 0, 0, 0).open
  frame(.39)
  expect(frame()).toBe(0)
  frame(.42)
  for (let i = 0; i < 8; ++i) frame()
  expect(frame()).toBe(1)
  for (let i = 0; i < 54; ++i) frame()
  expect(frame()).toBe(1)
  for (let i = 0; i < 9; ++i) frame()
  expect(frame()).toBeCloseTo(.50, 5)
  for (let i = 0; i < 20; ++i) frame()
  expect(frame()).toBe(0)
})

it('slews the manual tear and lets the operator vary the motion rate', () => {
  const run = pressureMotion()
  let now = 0
  const frame = (rate: number, reveal: number) => run({ ...quiet, now: now += .2, dt: .2 }, .2, 174, 0, 16, rate, reveal, 0, 0)
  expect(frame(1, 1)).toMatchObject({ phase: .26, open: .5, travel: 0, impact: 1 })
  expect(frame(2, 1)).toMatchObject({ phase: .78, open: 1 })
  expect(frame(1, .6).open).toBe(.6)
})

it('launches a travelling wave on entry and each fresh kick, independently of the mask', () => {
  const run = pressureMotion()
  let now = 0
  const frame = (kick = 0, drop = 0) => run({ ...quiet, kick, now: now += .06, dt: .06 }, .06, 120, drop, 8, 1, 0, 0, kick)
  expect(frame(1)).toMatchObject({ open: 0, impact: 0 })
  frame(0, .8)
  frame()
  frame()
  expect(frame()).toMatchObject({ impact: 1, travel: 0 })
  for (let i = 0; i < 7; ++i) frame()
  expect(frame(.7)).toMatchObject({ open: 1, impact: .7, travel: 0 })
  expect(frame(.7).travel).toBeGreaterThan(0)
  for (let i = 0; i < 6; ++i) frame(.7)
  expect(frame(.7)).toMatchObject({ open: 1, impact: 0, travel: 1 })
})
