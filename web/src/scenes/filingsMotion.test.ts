import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { filingsMotion } from './filingsMotion'

const wet = { dt: .05, silent: false, energy: .72, bass: .65, kick: 0 }
const v = { kick: 0, snare: 0, bass: 0, hats: 0, subBody: 0, sub: 0, rate: 1, reveal: 0, hold: 3, drop: 0 }

test('the heap grooves without a drop: kicks overlap, sub lingers, hats and snares move on', () => {
  const move = filingsMotion()
  const at = (now: number, hit = {}) => ({ ...move(now, 120, { ...wet, now }, { ...v, ...hit }) })
  at(0)
  const idle = at(.05)
  expect(idle.uFlow).toBeGreaterThan(0)
  const hit = at(.1, { kick: 1, sub: 1, subBody: 1, hats: 1, snare: 1 })
  expect(hit.uStrokes).toContain(0)
  expect(hit.uSwell).toBeGreaterThan(.3)
  expect(hit.uGlint).toBe(1)
  expect(hit.uBand[1]).toBe(1)
  at(.2)
  const next = at(.35, { kick: 1, hats: 1, snare: 1 })
  expect(next.uStrokes).toContain(0)
  expect(next.uStrokes).toContain(.25)
  expect(next.uSwell).toBeGreaterThan(0)
  expect(next.uSwell).toBeLessThan(hit.uSwell)
  expect(next.uSpark).not.toBe(hit.uSpark)
  expect(next.uBand[0]).not.toBeCloseTo(hit.uBand[0])
  expect(next.uOpen + next.uPower + next.uClench).toBe(0)
})

test('D cuts the current mid-assembly, the grains fall from that pose and another D catches them', () => {
  const move = filingsMotion()
  let owned = false
  const at = (now: number, action?: ManualDrop['action'], drop = Number(action === 'start')) => {
    const manualDrop = { action, owned, reversible: false, active: false }
    const pose = move(now, 120, { ...wet, now, manualDrop }, { ...v, drop })
    expect(manualDrop.reversible).toBe(true)
    owned = manualDrop.active
    return pose
  }
  at(0, 'start', 0)
  expect(owned).toBe(false)
  at(.05, 'start')
  expect(owned).toBe(true)
  at(.35)
  const half = at(.575)
  expect(half.uOpen).toBeCloseTo(.5)
  expect(half.uPower).toBeGreaterThan(.95)
  expect(at(.58, 'release').uOpen).toBeCloseTo(half.uOpen, 1)
  expect(owned).toBe(false)
  const falling = at(.85)
  expect(falling.uOpen).toBeLessThan(half.uOpen)
  expect(falling.uPower).toBeLessThan(.1)
  expect(at(.851, 'start').uOpen).toBeCloseTo(falling.uOpen, 2)
  expect(owned).toBe(true)
  const caught = at(1.3)
  expect(caught.uOpen).toBeGreaterThan(falling.uOpen)
  expect(caught.uPower).toBeGreaterThan(.95)
})

test.each([30, 60])('the fist stands through the groove and falls in silence at %i Hz', hz => {
  const move = filingsMotion()
  const at = (i: number, drop = 0, silent = false) => {
    const kick = silent ? 0 : Number(i % (hz / 2) === 0)
    return move(i / hz, 120, { ...wet, now: i / hz, dt: 1 / hz, silent, kick }, { ...v, kick, drop })
  }
  at(0)
  at(1, 1)
  let now = 2
  for (; now < hz * 20; now++) {
    const pose = at(now)
    if (now > 1.2 * hz) expect(pose.uOpen).toBe(1)
  }
  let pose = at(now)
  for (; now < hz * 23; now++) pose = at(now, 0, true)
  expect(pose.uOpen).toBe(0)
  expect(pose.uPower).toBeLessThan(.01)
})

test('a high signal on entry or after a seek builds nothing, and paused audio drops the fist', () => {
  const move = filingsMotion()
  const at = (t: number, drop: number, now = t) => move(t, 120, { ...wet, now }, { ...v, drop })
  at(0, 1)
  expect(at(.2, 1).uOpen).toBe(0)
  at(.3, 0)
  at(.4, 1)
  expect(at(.85, 0).uOpen).toBeGreaterThan(.3)
  at(1, 1, 0)
  expect(at(1.2, 1, .2).uOpen).toBe(0)
  at(1.3, 0, .3)
  at(1.4, 1, .4)
  expect(at(1.85, 0, .85).uOpen).toBeGreaterThan(.3)
  for (let i = 1; i < 60; i++) at(1.85 + i * .05, 0, .85)
  expect(at(4.9, 0, .85).uOpen).toBe(0)
})
