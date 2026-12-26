import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { needleMotion } from './needleMotion'

const music = { now: 0, dt: .05, silent: false, energy: .82, bass: .78, kick: 0 }
const knobs = {
  kick: 0, hats: 0, bass: 0, sub: 0, subBody: 0, drop: 0, rate: 1, hold: 3, reveal: 0, rpm: 1, lift: 1,
}

test('the record plays before a drop, with independent kick wakes and controlled spin', () => {
  const move = needleMotion()
  move(0, 120, music, knobs)
  const idle = move(.05, 120, { ...music, now: .05 }, knobs)
  expect(idle.uSpin).toBeGreaterThan(0)
  const on = move(.1, 120, { ...music, now: .1 }, { ...knobs, kick: 1, sub: 1, bass: 1, hats: 1 })
  expect(on.uOpen).toBe(0)
  expect(on.uFlex).toBeGreaterThan(idle.uFlex)
  expect(on.uSub).toBeGreaterThan(0)
  expect(on.uHats).toBe(1)
  expect(on.uSpin).toBeGreaterThan(idle.uSpin * 2)
  move(.15, 120, { ...music, now: .15 }, knobs)
  const next = move(.2, 120, { ...music, now: .2 }, { ...knobs, kick: 1 })
  expect(next.uWakes[0]).toBe(0)
  expect(next.uWakes[1]).toBeCloseTo(.1)
})

test.each([30, 60])('the crest reverses from its visible height, restarts and holds through a lull at %i Hz', fps => {
  const move = needleMotion()
  let owned = false
  const at = (i: number, action?: ManualDrop['action'], drop = Number(action === 'start'), kick = 0) => {
    const manualDrop = { action, owned, reversible: false, active: false }
    const f = { ...music, now: i / fps, dt: 1 / fps, kick, manualDrop }
    const pose = move(i / fps, 120, f, { ...knobs, drop, kick })
    owned = manualDrop.active
    return pose.uOpen
  }
  at(0, 'start', 0)
  expect(owned).toBe(false)
  at(1, 'start')
  expect(owned).toBe(true)
  const half = at(fps / 3)
  expect(half).toBeGreaterThan(.3)
  expect(at(fps / 3 + 1, 'release')).toBeCloseTo(half)
  expect(owned).toBe(false)
  const falling = at(fps * 2 / 3)
  expect(falling).toBeLessThan(half)
  expect(at(fps * 2 / 3 + 1, 'start')).toBeCloseTo(falling, 1)
  for (let i = fps * 2 / 3 + 2; i <= fps * 20; i++) {
    const open = at(i, undefined, 0, Number(i % (fps / 2) === 0))
    if (i > fps * 2) expect(open).toBe(1)
  }
  expect(owned).toBe(true)
  for (let i = fps * 20 + 1; i < fps * 23; i++) at(i)
  expect(at(fps * 23)).toBe(1)
  at(fps * 23 + 1, 'release')
  expect(owned).toBe(false)
  for (let i = fps * 23 + 2; i < fps * 25; i++) at(i)
  expect(at(fps * 25)).toBe(0)
})

test('a running drop is ignored on entry and seek, and a paused source releases without losing the reveal setting', () => {
  const move = needleMotion()
  const at = (time: number, now: number, drop: number, reveal = 0) =>
    move(time, 120, { ...music, now }, { ...knobs, drop, reveal, hats: 1 })
  at(0, 0, 1)
  expect(at(.3, .3, 1).uOpen).toBe(0)
  at(.4, .4, 0)
  at(.5, .5, 1)
  expect(at(.8, .8, 0).uOpen).toBeGreaterThan(0)
  expect(at(.9, 2, 1).uOpen).toBe(0)
  at(1, 2.1, 0)
  at(1.1, 2.2, 1)
  expect(at(1.4, 2.5, 0).uOpen).toBeGreaterThan(0)
  for (let i = 1; i <= 45; i++) at(1.4 + i * .05, 2.5, 0)
  const idle = at(3.7, 2.5, 0)
  expect(idle.uOpen).toBe(0)
  expect(idle.uHats).toBeLessThan(.001)
  expect(at(3.75, 2.5, 0, .5).uOpen).toBe(.5)
})
