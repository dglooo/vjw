import { expect, test, vi } from 'vitest'
import { ZERO_SYNC } from '../audio/sync'
import { flight } from './wildform2'
import { bodies, wildPoints } from './wildformData'

vi.mock('../gl/engine', () => ({}))

test('surface frames follow the sorted wild points while preserving all v1 positions and pigments', () => {
  for (const body of bodies) {
    const base = wildPoints(body, 1024)
    const data = wildPoints(body, 1024, true)
    expect(data.filter((_, i) => i % 7 < 4)).toEqual(base)
    expect(data.every((x, i) => i % 7 !== 4 || Math.abs(Math.hypot(x, data[i + 1], data[i + 2]) - 1) < 1e-6)).toBe(true)
  }
})

test('a build pushes in, one drop flies for 3.5 beats, and held or overlapping drops cannot restart it', () => {
  const step = flight()
  const at = (dt: number, bar: number, drop = false) =>
    step(dt, { confidence: 1, bar, beat: 4 * bar, bpm: 120 }, drop, 2)
  expect(at(0, 0).windup).toBe(0)
  expect(at(3.5, 1.75).windup).toBe(.5)
  expect(at(.1, 1.8, true)).toEqual({ from: 0, to: 1, progress: 0, windup: 0 })
  expect(at(.875, 2.2375).progress).toBe(.5)
  expect(at(.875, 2.675, true).progress).toBe(1)
  expect(at(.875, 2.95, true).to).toBe(1)
  expect(at(.1, 3).to).toBe(2)
})

test('silent playback cycles and seeking backwards resets the bar reference without a cut', () => {
  const step = flight()
  for (let i = 0; i < bodies.length; i++) {
    expect(step(4.75, ZERO_SYNC, false, 2).to).toBe(i)
    expect(step(.25, ZERO_SYNC, false, 2).to).toBe((i + 1) % bodies.length)
  }
  const grid = { confidence: 1, bar: 70, beat: 280, bpm: 120 }
  expect(step(3, grid, false, 2).to).toBe(0)
  expect(step(2, { ...grid, bar: 1 }, false, 2).to).toBe(0)
  expect(step(4, { ...grid, bar: 3 }, false, 2).to).toBe(1)
})

test('a real drop preempts the resting hold just after a scheduled landing at 174 BPM', () => {
  const step = flight()
  const at = (dt: number, bar: number, drop = false) =>
    step(dt, { confidence: .98, bar, beat: 4 * bar, bpm: 174 }, drop, 2)
  at(0, 18)
  expect(at(2.76, 20.01)).toMatchObject({ from: 0, to: 1, progress: 0 })
  expect(at(1.23, 20.7).progress).toBe(1)
  // The app's 174 BPM fixture realigns its beat grid at the drop, 1.76 scene seconds after takeoff.
  expect(at(.53, 20.227, true)).toMatchObject({ from: 1, to: 2, progress: 0 })
})

test('an airborne scheduled change lands before acting once on a brief drop', () => {
  const step = flight()
  const at = (dt: number, drop = false) => step(dt, ZERO_SYNC, drop, 2)
  expect(at(5)).toMatchObject({ to: 1, progress: 0 })
  expect(at(.875, true)).toMatchObject({ to: 1, progress: .5 })
  expect(at(.875)).toMatchObject({ from: 1, to: 2, progress: 0 })
  expect(at(2.5)).toMatchObject({ to: 2, progress: 1 })
})
