import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { uppourMotion } from './uppourMotion'

const v = { rate: 1, intensity: 1, reveal: 0, hold: 3, kick: 0, bass: .7, sub: .4, subBody: .5, hats: 0, drop: 0 }
const music = { silent: false, energy: .8, bass: .67, dt: 1/60, kick: 0 }

test.each([30, 60])('a fresh drop sustains reversed gravity until three weak beats at %i Hz', fps => {
  const motion = uppourMotion()
  let previous = 0
  for (let i = 0; i <= fps * 24; i++) {
    const now = i/fps
    const weak = now >= 21 || (now >= 9 && now < 10)
    const bass = weak ? .06 : .7 + .2*Math.sin(15*now)
    const f = { ...music, now, dt: 1/fps, bass, energy: weak ? .07 : .78 }
    const pose = motion(now, 120, f, { ...v, bass, drop: i < fps/2 || i === fps ? 1 : 0 })
    if (now < 1 && i > 0) {
      expect(pose.uOpen).toBe(0)
      expect(pose.uFall).toBeGreaterThan(previous)
    }
    if (now >= 1.5 && now < 22.4) {
      expect(pose.uOpen).toBe(1)
      expect(pose.uFall).toBeLessThan(previous)
    }
    if (now === 24) expect(pose.uOpen).toBe(0)
    previous = pose.uFall
  }
})

test('manual return and retrigger preserve the current pose, a rejected start cannot claim it', () => {
  const motion = uppourMotion()
  const run = (now: number, action?: ManualDrop['action'], owned = false, drop = 0) => {
    const manualDrop = { action, owned, reversible: false, active: false }
    const pose = motion(now, 120, { ...music, now, manualDrop }, { ...v, drop })
    return { ...pose, manualDrop }
  }
  run(0)
  expect(run(.02, 'start').manualDrop.active).toBe(false)
  expect(run(.1, 'start', false, 1).manualDrop.active).toBe(true)
  const half = run(.3, undefined, true).uOpen
  expect(half).toBeGreaterThan(0)
  expect(half).toBeLessThan(1)
  const off = run(.32, 'release', true)
  expect(off.uOpen).toBe(half)
  expect(off.manualDrop.active).toBe(false)
  const restart = run(.48, 'start', false, 1)
  expect(restart.manualDrop.active).toBe(true)
  expect(restart.uOpen).toBeLessThan(half)
  expect(restart.uOpen).toBeGreaterThan(0)
  expect(run(.96, undefined, true).uOpen).toBe(1)
  expect(run(.15, undefined, true, 1).uOpen).toBe(0)
})

test('kick, wind and spray move independently and the reveal knob can stop vertical travel', () => {
  const run = (values: Partial<typeof v>) => {
    const move = uppourMotion()
    move(0, 120, { ...music, now: 0 }, v)
    return move(.12, 120, { ...music, now: .12 }, { ...v, ...values })
  }
  const idle = run({})
  expect(run({ kick: 1 })).toMatchObject({ ...idle, uKick: 1, uAge: 0 })
  expect(run({ hats: 1 }).uSpray).toBeGreaterThan(idle.uSpray)
  expect(run({ bass: 1 }).uWind).toBeGreaterThan(idle.uWind)
  expect(run({ intensity: 0, kick: 1, hats: 1 })).toMatchObject({ uWind: 0, uKick: 0, uSpray: idle.uSpray })
  expect(run({ reveal: .5 })).toMatchObject({ uOpen: .5, uFall: 0 })
  expect(run({ reveal: 1 }).uFall).toBeLessThan(0)
})
