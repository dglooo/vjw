import { expect, test } from 'vitest'
import { ZERO_SYNC } from '../audio/sync'
import type { FrameInput } from '../frame'
import { createDensity } from './density'

const level = { bass: 1, mid: .5, treb: .5 }
const frame = (time: number, silent = false): FrameInput => ({
  dt: 1 / 60, time, audioNow: time, width: 640, height: 360,
  energy: { level: silent ? { bass: 0, mid: 0, treb: 0 } : level, att: level, bands: new Float32Array(32) },
  sync: ZERO_SYNC, onsets: [], lastOnset: null,
})
const quiet = { kick: 0, snare: 0, hats: 0, sub: 0, subBody: 0, reese: 0, mid: 0 }

test('overlapping quiet hits outpace a louder kick even when it leaks into all the low bands', () => {
  const sparse = createDensity(), busy = createDensity()
  for (let i = 0; i < 120; i++) {
    const f = frame(i / 60)
    const kick = Math.exp(-(i % 30) / 7)
    sparse(f, { ...quiet, kick, sub: kick, subBody: kick, reese: kick })
    busy(f, {
      kick: .65 * kick, snare: .63 * Math.exp(-((i + 15) % 30) / 7),
      hats: .55 * Math.exp(-(i % 5) / 4), sub: .3, subBody: .47, reese: .35, mid: .46,
    })
  }
  const tail = busy(frame(2), quiet)
  expect(tail.density).toBeGreaterThan(.48)
  expect(tail.density).toBeGreaterThan(1.6 * sparse(frame(2), quiet).density)
  expect(tail.kick + tail.snare + tail.hats).toBe(0)
  for (let i = 1; i < 180; i++) busy(frame(2 + i / 60), quiet)
  expect(busy(frame(5), quiet).density).toBeLessThan(.01)
})

test('a seek clears stale values, silence and a stalled clock ignore the last live frame', () => {
  const listen = createDensity(), values = { ...quiet, kick: 1, snare: .75, subBody: .83 }
  expect(listen(frame(2), values)).toMatchObject({ kick: 1, snare: .75, sub: .83, reset: false })
  expect(listen(frame(2.01, true), values).kick).toBe(0)
  for (let i = 0; i < 8; i++) listen(frame(2.01), values)
  expect(listen(frame(2.01), values).snare).toBe(0)
  for (const t of [0, 5]) {
    expect(listen(frame(t), values)).toMatchObject({ reset: true, density: 0, sub: 0, kick: 0 })
    expect(listen(frame(t + .02), values).kick).toBe(1)
  }
})
