import { expect, test } from 'vitest'
import { ZERO_SYNC } from '../audio/sync'
import { limb, stepBeat } from './escapeStride'

test('the stance foot rolls on a planted toe while both leg bones keep their lengths', () => {
  for (let i = 0; i < 200; i++) {
    const beat = i / 100
    const { hip, knee, ankle, toe } = limb(beat)
    expect(Math.hypot(knee[0] - hip[0], knee[1] - hip[1])).toBeCloseTo(371)
    expect(Math.hypot(ankle[0] - knee[0], ankle[1] - knee[1])).toBeCloseTo(343)
    if (beat <= .35) {
      expect(toe[0] - hip[0] + beat * 1240).toBeCloseTo(274)
      expect(toe[1]).toBeCloseTo(1328)
    }
    const repeat = limb(beat + 2)
    expect(repeat.toe[0]).toBeCloseTo(toe[0])
    expect(repeat.toe[1]).toBeCloseTo(toe[1])
  }
})

test('landing phase locks to the grid without skipping a stride on relock or stopping in silence', () => {
  let running = .42
  for (let i = 1; i <= 240; i++) {
    const beat = i * 174 / 3600
    const next = stepBeat(running, 1 / 60, { ...ZERO_SYNC, beat, bpm: 174, confidence: 1 })
    expect(next - running).toBeGreaterThan(0)
    expect(next - running).toBeLessThan(.08)
    running = next
  }
  expect(running).toBeCloseTo(4 * 174 / 60, 3)
  expect(stepBeat(running, 1 / 60, ZERO_SYNC)).toBeGreaterThan(running)
})
