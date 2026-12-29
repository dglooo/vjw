import { expect, test } from 'vitest'
import { filmMotion } from './thinfilmMotion'

const still = { kick: 0, snare: 0, hats: 0, sub: 0, mid: 0, reese: 0, density: 0, reset: false }

test('one swell per rising kick, including a soft attack, overlap and transport reset', () => {
  const frame = filmMotion()
  const step = (kick: number) => frame({ ...still, kick }, .05, 1).uWaves
  step(.33)
  step(.6)
  step(.91)
  expect(step(.35).filter(x => x < 2)).toHaveLength(1)
  step(.12)
  const waves = step(.9)
  expect(waves.filter(x => x < 2)).toHaveLength(2)
  expect(waves[0]).toBeGreaterThan(waves[1])
  expect(frame({ ...still, reset: true }, .05, 1).uWaves.every(x => x > 2)).toBe(true)
})

test('the flow eases after the tail, with a slow drift at zero intensity', () => {
  const frame = filmMotion()
  const hit = { ...still, hats: 1, snare: 1, sub: 1, density: 1 }
  const peak = frame(hit, .05, 1)
  const quiet = frame(still, .05, 1)
  expect(peak.uBass).toBeGreaterThan(quiet.uBass)
  expect(peak.uPush).toBeGreaterThan(quiet.uPush)
  expect(peak.uRim).toBeGreaterThan(quiet.uRim)
  const off = frame(hit, .05, 0)
  expect(off).toMatchObject({ uBass: 0, uPush: 0, uRim: 0 })
  expect(off.uT - quiet.uT).toBeCloseTo(.074 * .05)
})
