import { expect, test } from 'vitest'
import { reverseOrbitMotion } from './reverseOrbitMotion'

test.each([30, 60])('the street keeps moving and rolls through vertical during the groove at %i Hz', fps => {
  const fly = reverseOrbitMotion()
  const dt = 1 / fps
  let upright = 1, last = 0
  for (let i = 0; i < 23 * fps; i++) {
    const now = i * dt, groove = now < 18
    const kick = groove && i % (fps / 2) === 0 ? 1 : 0
    const drop = now < .25 || i === fps ? .76 : 0
    const bass = groove ? .7 : .1
    const music = { now, dt, kick, bass, energy: groove ? .6 : .13, silent: false }
    const pose = fly(music, now, dt, 150, 1, 3, 0, drop, bass, kick, 0)
    if (now <= 1 || now >= 21) expect(pose.uOpen).toBe(0)
    if (now >= 2 && now < 18) {
      expect(pose.uOpen).toBe(1)
      expect(pose.uTravel - last).toBeGreaterThan(.3 * dt)
      upright = Math.min(upright, Math.cos(pose.uBank))
    }
    last = pose.uTravel
  }
  expect(upright).toBeLessThan(-.99)
})

test('seeking away from a dive respects the manual pose and does not replay the drop', () => {
  const fly = reverseOrbitMotion()
  const step = (t: number, now: number, drop: number, reveal = 0) =>
    fly({ now, dt: .1, kick: 1, bass: .7, energy: .6, silent: false },
      t, .1, 150, 1, 3, reveal, drop, .7, 1, 0).uOpen
  step(0, 7, 0)
  step(.1, 7.1, 1)
  step(.5, 7.5, 1)
  expect(step(1, 8, 1)).toBe(1)
  expect(step(1.1, 4, 1, .5)).toBe(.5)
  expect(step(1.2, 4.1, 1)).toBe(0)
})
