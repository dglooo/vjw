import { expect, test } from 'vitest'
import { advisoryFlip } from './advisoryMotion'

test('the lower word turns once, reverses immediately and stays down through a held drop', () => {
  const flip = advisoryFlip()
  const at = (beat: number, drop = 1) => flip(beat / 2, 120, drop, 1, 8, 0)
  expect(at(0)).toBe(0)
  expect(at(1)).toBeCloseTo(.5)
  expect(at(1.9)).toBeLessThan(1)
  expect(at(2)).toBe(1)
  expect(at(2.1)).toBeLessThan(1)
  expect(at(3)).toBeCloseTo(.5)
  expect(at(4)).toBe(0)
  at(5, 0)
  for (let b = 6; b <= 12; b++) expect(at(b)).toBe(0)
  at(13, .3)
  at(14)
  expect(at(15)).toBe(0)
  at(16, .1)
  at(17)
  expect(at(18)).toBeCloseTo(.5)
})

test('rate changes travel without moving the cooldown, and manual poses survive seeks', () => {
  const flip = advisoryFlip()
  const at = (time: number, drop = 0, reveal = 0) => flip(time, 120, drop, 2, 12, reveal)
  at(0, 1)
  expect(at(.5)).toBe(1)
  expect(at(1)).toBe(0)
  for (let t = 1.5; t <= 5.5; t += .5) expect(at(t, t === 5 ? 1 : 0)).toBe(0)
  at(6, 1)
  expect(at(6.25)).toBeCloseTo(.5)
  expect(at(0, 0, .25)).toBe(.25)
  expect(at(7, 0, 1)).toBe(1)
  expect(at(7.1)).toBe(0)
})

test('the two-sided sign rejects extra edges in flight and rearms immediately on return', () => {
  const swing = advisoryFlip()
  const at = (beat: number, drop: number, reveal = 0) => swing(beat / 2, 120, drop, 1, 0, reveal)
  expect(at(0, 1)).toBe(0)
  expect(at(1, 0)).toBeCloseTo(.5)
  expect(at(2, 1)).toBe(1)
  expect(at(3, 1)).toBeCloseTo(.5)
  expect(at(4, 1)).toBe(0)
  expect(at(5, 1)).toBe(0)
  expect(at(5.25, 0, .5)).toBe(.5)
  expect(at(5.5, 1)).toBe(0)
  expect(at(6.5, 1)).toBeCloseTo(.5)
})

test('O7 the timed sign reports just the moving stroke, excluding the reveal floor and cooldown', () => {
  const flip = advisoryFlip()
  const hand = { action: undefined, owned: false, active: false, busy: false, reversible: false }
  const at = (time: number, drop = 0) => {
    hand.busy = false
    flip(time, 120, drop, 1, 12, .25, hand)
    return hand.busy
  }
  expect(at(0)).toBe(false)
  expect(at(.5, 1)).toBe(true)
  expect([1, 1.5, 2, 2.49].every(t => at(t))).toBe(true)
  expect(at(2.5)).toBe(false)
  expect(at(3, 1)).toBe(false)
  expect(hand.active).toBe(false)
})
