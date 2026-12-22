import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { tensionMotion } from './tensionMotion'

const controls = { rate: 1, intensity: 1, hold: 3, reveal: 0, drop: 0, kick: 0, bass: .54, sub: .5, subBody: .72, snare: 0, hats: 0 }

function rig(fps: number) {
  const move = tensionMotion()
  return (i: number, values: Partial<typeof controls> = {}, manualDrop?: ManualDrop, now = i / fps) => {
    const v = { ...controls, ...values }
    const music = { now, dt: 1 / fps, kick: v.kick, bass: v.bass, energy: .76, silent: false, manualDrop }
    return move(i / fps, 120, music, v, music.dt)
  }
}

test.each([30, 60])('a carried drop cannot split the chain on entry or seek at %i Hz', fps => {
  const draw = rig(fps)
  for (let i = 0; i < fps; i++) {
    const pose = draw(i, { drop: 1, kick: 1 })
    expect(pose.uOpen).toBe(0)
    expect(pose.uGap).toBe(0)
  }
  draw(fps)
  draw(fps + 1, { drop: 1 })
  expect(draw(fps + 2).uOpen).toBeGreaterThan(0)
  for (let i = 3; i < 8; i++) expect(draw(fps + i, { drop: 1 }, undefined, i / fps).uOpen).toBe(0)
  draw(fps + 8, {}, undefined, 8 / fps)
  draw(fps + 9, { drop: 1 }, undefined, 9 / fps)
  expect(draw(fps + 10, {}, undefined, 10 / fps).uOpen).toBeGreaterThan(0)
})

test('manual admission on the first frame, release mid-attack and immediate reversal keep the current pose', () => {
  const draw = rig(60)
  const start: ManualDrop = { action: 'start', owned: false, reversible: false, active: false }
  draw(0, { drop: 1 }, start)
  expect(start.active && start.reversible).toBe(true)
  const attack = draw(4).uOpen
  expect(attack).toBeGreaterThan(0)
  expect(attack).toBeLessThan(1)
  const stop: ManualDrop = { action: 'release', owned: true, reversible: false, active: false }
  expect(draw(5, {}, stop).uOpen).toBeCloseTo(attack)
  expect(stop.active).toBe(false)
  const returning = draw(15).uOpen
  expect(returning).toBeLessThan(attack)
  const restart = { ...start, active: false }
  expect(draw(16, { drop: 1 }, restart).uOpen).toBeLessThan(returning)
  expect(restart.active).toBe(true)
  expect(draw(22).uOpen).toBeGreaterThan(attack)
  const rejected = { ...start, active: false }
  const cold = rig(60)
  cold(0, {}, rejected)
  expect(rejected.active).toBe(false)
  expect(cold(15).uGap).toBe(0)
})

test('snare banks overlap, hats accelerate fine trails, kicks send a new wave before a drop', () => {
  const draw = rig(60)
  const first = draw(0, { kick: .95, snare: 1 })
  expect(first.uPunch).toBeGreaterThan(.8)
  expect(first.uWave).toEqual([0, .95])
  draw(1, { kick: .58 })
  const next = draw(2, { kick: .95, snare: 1, hats: 1 })
  expect(next.uWave[0]).toBe(0)
  expect(next.uSnares.filter(t => t < .1)).toHaveLength(2)
  expect(next.uFlow - first.uFlow).toBeGreaterThan(2 / 60)
  expect(next.uOpen).toBe(0)
  const seek = draw(3, { kick: 1, snare: 1 }, undefined, 18)
  expect(Math.min(...seek.uSnares)).toBeGreaterThan(1)
  expect(seek.uPunch).toBe(0)
})

test.each([30, 60])('both torn ends remain apart through a groove then reseal at %i Hz', fps => {
  const draw = rig(fps)
  let lo = 1, hi = 0
  for (let i = 0; i <= 24 * fps; i++) {
    const groove = i < 20 * fps
    const kick = groove && i % (fps / 2) === 0 ? 1 : 0
    const pose = draw(i, { drop: i === fps ? 1 : 0, kick, bass: groove ? .68 : .05 })
    if (i > 2 * fps && groove) {
      expect(pose.uOpen).toBe(1)
      lo = Math.min(lo, pose.uGap)
      hi = Math.max(hi, pose.uGap)
    }
    if (i === 24 * fps) expect(pose.uGap).toBe(0)
  }
  expect(lo).toBeGreaterThan(.15)
  expect(hi - lo).toBeGreaterThan(.12)
})
