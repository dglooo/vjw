import { expect, test } from 'vitest'
import type { FrameInput } from '../frame'
import { alterTurn } from './alterEgoMotion'
import { choirMotion } from './choirMotion'
import { frameMusic, weakHold } from './musicTail'
import { pressureMotion } from './pressureMotion'

test.each([30, 60])('poses keep one entrance through a long groove, survive a silent fill and ease home without replay at %i Hz', fps => {
  const dt = 1 / fps, bpm = 174, hold = weakHold.default
  const turn = alterTurn(), choir = choirMotion(), pressure = pressureMotion()
  let waves = 0
  for (let i = 0; i <= 24 * fps; i++) {
    const now = i * dt
    const silent = now >= 12 && now < 12.5
    const groove = !silent && (now < 18 || now >= 22)
    const kick = groove && i % (fps / 2) === 0 ? 1 : 0
    const bass = groove ? .63 : .08
    const drop = i === fps ? .68 : 0
    const music = { now, dt, kick, bass, energy: groove ? .57 : .17, silent }
    // Performance FX slow the animations. The unscaled mask and audio clocks keep going.
    const pose = turn(now, bpm, drop, 1, hold, 0, music)
    const { eyes } = choir(music, dt/4, bpm, drop, hold, 0, 1, 0, bass, now)
    const tear = pressure(music, dt/4, bpm, drop, hold, 1, 0, 0, 0)
    if (tear.travel === 0) waves++
    if (now < 1 || now >= 21) expect([pose, eyes, tear.open]).toEqual([0, 0, 0])
    if (now >= 2 && now < 18) expect([pose, eyes, tear.open]).toEqual([1, 1, 1])
    if (i === 19 * fps) {
      expect(pose).toBeGreaterThan(0)
      expect(pose).toBeLessThan(1)
    }
  }
  expect(waves).toBe(1)
})

test('a seek cancels an entrance, manual reveal wins and a stopped audio clock cannot sustain a held drop', () => {
  const turn = alterTurn()
  const step = (time: number, now: number, drop = 1, reveal = 0) =>
    turn(time, 120, drop, 1, 16, reveal, { now, dt: .1, kick: 1, bass: .72, energy: .59, silent: false })
  expect(step(0, 3)).toBe(0)
  expect(step(.18, 3.18)).toBeCloseTo(.5)
  expect(step(.36, 3.36)).toBe(1)
  expect(step(.45, 1, 1, .41)).toBe(.41)
  expect(step(.55, 1.1)).toBe(0)
  step(.65, 1.2, 0)
  step(.75, 1.3)
  expect(step(1.2, 1.75)).toBe(1)
  for (let i = 1; i <= 20; i++) step(1.2 + .1*i, 1.75)
  expect(step(3.3, 1.85)).toBe(0)
  expect(step(3.4, 1.95, 1, .72)).toBe(.72)
})

test('the fourth draw argument supplies music without adding knob bindings to saved scenes', () => {
  const level = { bass: .8, mid: .6, treb: .3 }
  const f = {
    audioNow: 4, dt: .004, maskDt: .016,
    energy: { level, att: level, bands: new Float32Array(32) },
  } as FrameInput
  const sources = { kick: .89, bass: .67, energy: .53, drop: 1 }
  expect(frameMusic(f, sources)).toEqual({ now: 4, dt: .016, kick: .89, bass: .67, energy: .53, silent: false })
  expect(frameMusic({ ...f, audioNow: NaN, layerTime: 7 }, sources).now).toBe(7)
  level.bass = level.mid = level.treb = 0
  expect(frameMusic(f, sources).silent).toBe(true)
})
