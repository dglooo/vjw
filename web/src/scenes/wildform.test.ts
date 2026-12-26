import { expect, test, vi } from 'vitest'
import { ZERO_SYNC } from '../audio/sync'
import { SETS } from './animals'
import { procession } from './wildform'
import { bodies, wildPoints } from './wildformData'

vi.mock('../gl/engine', () => ({}))

test('Wildform keeps the first three animal pairs in order, with deterministic 3D mass quantiles', () => {
  expect(bodies.map(f => f.name)).toEqual(SETS.slice(0, 3).flatMap(set => set.ids))
  for (const body of bodies) {
    const points = wildPoints(body, 4096)
    expect(points.length).toBe(4 * 4096)
    expect(points.every(Number.isFinite)).toBe(true)
    expect(points).toEqual(wildPoints(body, 4096))
    const depth = points.filter((_, i) => i % 4 === 2)
    expect(Math.max(...depth) - Math.min(...depth)).toBeGreaterThan(0.3)
    expect(points.every((x, i) => i < 4 || i % 4 !== 0 || x >= points[i-4] - 1/128)).toBe(true)
  }
})

test('Wildform follows whole bars, allows one drop and holds the new shape through a second trigger', () => {
  const step = procession()
  const at = (dt: number, bar: number, drop = false) =>
    step(dt, { confidence: 1, bar, beat: 4 * bar, bpm: 120 }, drop, 2)
  expect(at(0, 13.5)).toEqual({ from: 0, to: 0, progress: 1 })
  expect(at(2, 14.5).to).toBe(0)
  expect(at(1, 15)).toEqual({ from: 0, to: 1, progress: 0 })
  expect(at(0.5, 15.25, true).to).toBe(1)
  expect(at(0.9, 15.7, true)).toEqual({ from: 0, to: 1, progress: 1 })
  expect(at(0.6, 16, true)).toEqual({ from: 1, to: 2, progress: 0 })
  expect(at(1, 16.5).progress).toBe(1)
  expect(at(1, 17).to).toBe(2)
})

test('Wildform cycles in silence, relocks without a jump and ignores stale bars after a seek', () => {
  const step = procession()
  for (let i = 0; i < bodies.length; i++) {
    expect(step(4.9, ZERO_SYNC, false, 2).to).toBe(i)
    expect(step(0.1, ZERO_SYNC, false, 2).to).toBe((i + 1) % bodies.length)
  }
  const grid = { confidence: 1, bar: 80, beat: 320, bpm: 120 }
  expect(step(2, grid, false, 2).to).toBe(0)
  expect(step(2, { ...grid, bar: 1 }, false, 2).to).toBe(0)
  expect(step(4, { ...grid, bar: 3 }, false, 2).to).toBe(1)
})

test('O7 the scheduled change stays independent and a drop is busy only until landing', () => {
  const step = procession()
  const hand = { action: undefined, owned: false, active: false, busy: false, reversible: false }
  expect(step(5, ZERO_SYNC, false, 2, hand).progress).toBe(0)
  expect(hand.busy).toBe(false)
  expect(step(2, ZERO_SYNC, true, 2, hand).progress).toBe(0)
  expect(hand.busy).toBe(true)
  hand.busy = false
  step(.94, ZERO_SYNC, false, 2, hand)
  expect(hand.busy).toBe(true)
  hand.busy = false
  step(.02, ZERO_SYNC, false, 2, hand)
  expect(hand).toMatchObject({ busy: false, active: false })
})
