import { expect, test } from 'vitest'
import { acidWeaveMotion } from './acidWeaveMotion'
import { smooth } from './flight'
import { splitVoltageMotion } from './liveMotion'
import { chevronMotion } from './stageMask'
import { vectorRushMotion } from './vectorRushMotion'

test.each([30, 60])('Acid, Vector and Split hold through a groove and silent fill, then release once at %i Hz', fps => {
  const acid = acidWeaveMotion(), vector = vectorRushMotion(), voltage = splitVoltageMotion()
  const bpm = 174, dt = 1 / fps
  // Last kick at 17.5 s, then three weak beats before the two-beat return.
  const lastHeldFrame = Math.floor((17.5 + 3 * 60 / bpm) * fps)
  for (let i = 0; i <= 23 * fps; i++) {
    const now = i / fps, silent = now >= 12 && now < 12.5
    const groove = !silent && (now < 18 || now >= 21)
    const kick = +(groove && i % (fps / 2) === 0), bass = groove ? .64 : .08
    const music = { now, dt, silent, kick, bass, energy: groove ? .56 : .15 }
    const drop = +(i === fps || i === 10 * fps)
    const a = acid(dt, bpm, drop, kick, 0, bass, 0, dt, 1, music)
    const v = vector(dt, bpm, drop, kick, 0, bass, 0, 1, dt, 1, music)
    const bolt = voltage(drop, bpm, music)
    const reveal = [a.open, a.shutter, v.rush, v.wall, bolt]
    if (now >= 2 && now < 18) expect(reveal).toEqual([1, 1, 1, 1, 1])
    const returning = (i - lastHeldFrame) * dt * bpm / 60
    if (returning > 0 && returning < 2) {
      const expected = 1 - smooth(returning / 2)
      for (const amount of [a.open, v.rush, v.wall, bolt]) expect(amount).toBeCloseTo(expected, 8)
    }
    if (now < 1 || now >= 20) {
      // VECTOR's quiet cycle reveals the wall again on beat 10, with rush still zero.
      const idleBeat = returning - 2
      const wall = idleBeat <= 10 ? 0 : expect.closeTo(smooth((idleBeat - 10) / 1.5), 8)
      expect(reveal, `at ${now} s`).toEqual([0, 0, 0, wall, 0])
    }
  }
})

test('Chevron Auto keeps its independent 16-beat score', () => {
  const cycle = chevronMotion()
  const frames = Array.from({ length: 165 }, (_, i) => cycle(.05, 120, +(i === 0)))
  expect(frames[135].wall).toBe(1)
  expect(frames[150].wall).toBeCloseTo(.5)
  expect(frames[164].wall).toBe(0)
})
