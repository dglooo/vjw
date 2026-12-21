import { expect, it } from 'vitest'
import { choirMotion } from './choirMotion'

it('turns before opening, latches a drop edge for the selected beats and needs a new edge', () => {
  const frame = choirMotion()
  const step = (dt: number, drop = 1) => frame(dt, dt, 120, drop, 8, 0, 1, 0, 0)
  const first = step(.05)
  expect(first.turn).toBeGreaterThan(0)
  expect(first.eyes).toBe(0)
  expect(step(.2)).toMatchObject({ turn: 1, eyes: 1 })
  expect(step(3.75).eyes).toBe(1)
  expect(step(.8).eyes).toBe(0)
  step(.1, 0)
  expect(step(.2).eyes).toBe(1)
})

it('slews manual reveal, respects motion rate and keeps dwell on the beat clock', () => {
  const frame = choirMotion()
  const step = (dt: number, reveal: number, drop = 0) => frame(dt, dt, 60, drop, 16, reveal, 0, 1, 1)
  expect(step(.1, 1)).toMatchObject({ phase: 0, eyes: 0 })
  expect(step(1, 1).eyes).toBe(1)
  step(.01, 0, 1)
  expect(step(15, 0).eyes).toBe(1)
  expect(step(2, 0).turn).toBe(0)
})
