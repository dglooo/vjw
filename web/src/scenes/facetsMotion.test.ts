import { expect, test } from 'vitest'
import { facetCrop, facetsMotion } from './facetsMotion'

test('ФАСЕТЫ follows the eye axis smoothly and releases invalid tracking back to the manual crop', () => {
  const frame = facetCrop()
  const manual = [.5, .4, .18, 0], eyes = [.61, .3, .12, -.025]
  expect(frame(2, .016, manual)).toEqual(manual)
  const tracked = [...frame(2, .06, manual, eyes)]
  expect(tracked[0]).toBeGreaterThan(.5)
  expect(tracked[0]).toBeLessThan(.61)
  expect(tracked[3]).toBeLessThan(0)
  const released = frame(2, .06, manual, [NaN, .25, .1, 0])
  expect(released[0]).toBeLessThan(tracked[0])
  expect(released[0]).toBeGreaterThan(.5)
  expect(frame(3, 0, manual, [.6, .3, 0, 0])).toEqual(manual)
  expect(frame(4, 0, manual, eyes)).toEqual(eyes)
})

test('ФАСЕТЫ sends independent fronts through several rows, even when a kick is held', () => {
  const move = facetsMotion()
  const start = move(1 / 60, 1, 1, 0, 0)
  expect(start.origins[0]).toBe(8.5)
  expect(start.fronts[0]).toBe(0)
  for (let i = 0; i < 18; i++) move(1 / 60, 1, 1, 0, 0)
  expect(start.fronts[0]).toBeCloseTo(3.84)
  expect(start.fronts[1]).toBe(12)
  move(.02, 1, 0, 0, 0)
  const overlap = move(.02, 1, .85, 0, 0)
  expect(overlap.fronts[0]).toBeGreaterThan(4)
  expect(overlap.fronts[1]).toBe(0)
})

test.each([30, 60])('ФАСЕТЫ trades focus on a backbeat or sustained mids at %i Hz', hz => {
  const move = facetsMotion()
  const run = (seconds: number, snare: number, mid: number) => {
    let focus = 0
    for (let i = 0; i < hz * seconds; i++) focus = move(1 / hz, 1, 0, snare, mid).focus
    return focus
  }
  expect(run(2, 0, 0)).toBe(1)
  expect(Math.abs(run(.5, 1, 0))).toBeLessThan(.03)
  expect(run(1.5, 1, 0)).toBe(-1)
  expect(move(1 / hz, 1, 1, 0, 0).origins[0]).toBe(3.5)
  expect(run(1.9, 0, .65)).toBe(1)
})
