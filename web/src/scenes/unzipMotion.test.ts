import { expect, test } from 'vitest'
import { unzipMotion } from './unzipMotion'

function rig(hz: number) {
  const move = unzipMotion(), dt = 1 / hz
  return (now: number, drop = 0, strong = true, silent = false, reveal = 0) => {
    const bass = strong ? .62 + .2*Math.sin(11*now) : .04
    const kick = strong && now % .5 < .08 ? .8 : 0
    const music = { now, dt, bass, kick, energy: strong ? .77 : .1, silent }
    return move(music, dt, 120, { drop, hold: 3, rate: 1, tension: 1, reveal, kick, bass })
  }
}

test.each([30, 60])('unzip at %i Hz waits for a new drop, holds a fill, releases on weak beats', hz => {
  const frame = rig(hz)
  let throwY = 0, low = Infinity, high = 0
  for (let i = 0; i <= 25*hz; i++) {
    const t = i/hz
    const pose = frame(t, +(t < .3 || i === hz), t < 20 && (t < 9 || t > 9.7))
    if (t < 1 || t >= 22.7) expect(pose.uOpen).toBe(0)
    if (t > 1.32 && t < 21.4) {
      expect(pose.uOpen).toBe(1)
      expect(pose.slider).toBeGreaterThan(770)
    }
    if (t < 1.6) throwY = Math.max(throwY, pose.slider)
    if (t > 2 && t < 5) {
      low = Math.min(low, pose.slider)
      high = Math.max(high, pose.slider)
    }
    expect(Number.isFinite(pose.pitch)).toBe(true)
  }
  expect(throwY).toBeGreaterThan(830)
  expect(high-low).toBeGreaterThan(48)
  expect(low).toBeLessThan(800)
})

test.each([30, 60])('unzip at %i Hz resets after silence, stop or seek and keeps manual poses distinct', hz => {
  for (const kind of ['silent', 'stop', 'seek']) {
    const frame = rig(hz)
    frame(0)
    for (let i = 1; i < hz; ++i) frame(i/hz, +(i === 1))
    expect(frame(1).uOpen).toBe(1)
    for (let i = 1; i < 2*hz; ++i) {
      const now = kind === 'stop' ? 1 : i/hz + (kind === 'seek' ? 5 : 1)
      frame(now, 0, true, kind === 'silent')
    }
    for (const reveal of [0, .5, 1]) expect(frame(7, 0, true, false, reveal).uOpen).toBe(reveal)
  }
})
