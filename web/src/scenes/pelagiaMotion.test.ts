import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { pelagiaMotion } from './pelagiaMotion'

const wet = { dt: .05, silent: false, energy: .72, bass: .65, kick: 0 }
const v = { kick: 0, bass: 0, hats: 0, subBody: 0, sub: 0, rate: 1, reveal: 0, hold: 3, drop: 0 }

test('the bell drifts before a drop and two contractions can travel in the train together', () => {
  const move = pelagiaMotion()
  move(0, 120, { ...wet, now: 0 }, v)
  const idle = move(.05, 120, { ...wet, now: .05 }, v)
  expect(idle.uClock).toBeGreaterThan(0)
  expect(idle.uFlow).toBeGreaterThan(0)
  const hit = move(.1, 120, { ...wet, now: .1 }, { ...v, kick: 1, sub: 1, bass: 1, hats: 1 })
  expect(hit.uFlow).toBeGreaterThan(2 * idle.uFlow)
  expect(hit.uPressure).toBeGreaterThan(0)
  expect(hit.uFlutter).toBe(1)
  expect(hit.uStrokes).toContain(0)
  move(.2, 120, { ...wet, now: .2 }, v)
  const next = move(.35, 120, { ...wet, now: .35 }, { ...v, kick: 1 })
  expect(next.uStrokes).toContain(0)
  expect(next.uStrokes).toContain(.25)
  expect(next.uFlutter).toBeLessThan(.1)
  expect(next.uPressure).toBeLessThan(hit.uPressure)
  expect(next.uOpen).toBe(0)
})

test('rejected D stays unowned, return cancels the attack and D can reopen mid-return', () => {
  const move = pelagiaMotion()
  let owned = false
  const at = (now: number, action?: ManualDrop['action'], drop = Number(action === 'start')) => {
    const manualDrop = { action, owned, reversible: false, active: false }
    const pose = move(now, 120, { ...wet, now, manualDrop }, { ...v, drop })
    expect(manualDrop.reversible).toBe(true)
    owned = manualDrop.active
    return pose.uOpen
  }
  at(0, 'start', 0)
  expect(owned).toBe(false)
  expect(at(.05, 'start')).toBe(0)
  expect(owned).toBe(true)
  const half = at(.39)
  expect(half).toBeCloseTo(.5)
  expect(at(.4, 'release')).toBeCloseTo(half)
  expect(owned).toBe(false)
  const closed = at(.7)
  expect(closed).toBeLessThan(half)
  expect(at(.701, 'start')).toBeCloseTo(closed, 2)
  expect(owned).toBe(true)
  expect(at(1.1)).toBeGreaterThan(half)
})

test.each([30, 60])('the light keeps travelling with the groove and recedes in silence at %i Hz', hz => {
  const move = pelagiaMotion()
  const at = (i: number, drop = 0, silent = false) => {
    const kick = silent ? 0 : Number(i % (hz / 2) === 0)
    return move(i / hz, 120, { ...wet, now: i / hz, dt: 1 / hz, silent, kick }, { ...v, kick, drop })
  }
  at(0)
  at(1, 1)
  let now = 2, pose = at(now)
  for (; now < hz * 20; now++) {
    const prior = pose
    pose = at(now)
    if (now > hz) {
      expect(pose.uOpen).toBe(1)
      expect(pose.uWave).toBeGreaterThan(prior.uWave)
    }
  }
  for (; now < hz * 23; now++) pose = at(now, 0, true)
  expect(pose.uOpen).toBe(0)
  expect(pose.uWake).toBeLessThan(.02)
  expect(pose.uWave).toBe(0)
})

test('a high signal on entry or seek cannot latch, and paused audio lets go even if loud', () => {
  const move = pelagiaMotion()
  const at = (t: number, drop: number, now = t) => move(t, 120, { ...wet, now }, { ...v, drop })
  at(0, 1)
  expect(at(.2, 1).uOpen).toBe(0)
  at(.3, 0)
  at(.4, 1)
  expect(at(.8, 0).uOpen).toBeGreaterThan(.5)
  at(1, 1, 0)
  expect(at(1.2, 1, .2).uOpen).toBe(0)
  at(1.3, 0, .3)
  at(1.4, 1, .4)
  expect(at(1.8, 0, .8).uOpen).toBeGreaterThan(.5)
  for (let i = 1; i < 48; i++) at(1.8 + i * .05, 0, .8)
  expect(at(4.2, 0, .8).uOpen).toBe(0)
})
