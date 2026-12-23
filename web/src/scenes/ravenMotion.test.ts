import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { ravenMotion } from './ravenMotion'
import { ravenRig } from './ravenRig'

const controls = { kick: 0, hats: 0, bass: 0, sub: 0, subBody: 0, drop: 0, rate: 1, hold: 3, reveal: 0, stroke: 1 }
const music = { now: 0, dt: .05, silent: false, energy: .77, bass: .72, kick: 0 }

test('wing, wake, chest and trailing barbules respond before any reveal', () => {
  const move = ravenMotion()
  move(0, 120, music, controls)
  const idle = move(.05, 120, { ...music, now: .05 }, controls)
  const active = move(.1, 120, { ...music, now: .1 }, { ...controls, kick: .93, sub: .8, bass: 1, hats: .74 })
  expect(idle.uWing).toBeGreaterThan(0)
  expect(active.uWing).toBeGreaterThan(2 * idle.uWing)
  expect(active.uWind).toBeGreaterThan(2 * idle.uWind)
  expect(active.uSub).toBeGreaterThan(0)
  expect(active.uRecoil).toBe(1)
  expect(active.uHats).toBe(.74)
  expect(active.uOpen).toBe(0)
  expect(move(.15, 120, { ...music, now: .15 }, { ...controls, reveal: .5 }).uOpen).toBe(.5)
})

test('only an admitted D claims the spread, a pad can reverse while opening and D can restart', () => {
  const move = ravenMotion()
  let owned = false
  const at = (now: number, action?: ManualDrop['action'], drop = Number(action === 'start')) => {
    const manualDrop = { action, owned, active: false, reversible: false }
    const pose = move(now, 120, { ...music, now, manualDrop }, { ...controls, drop })
    owned = manualDrop.active
    return pose.uOpen
  }
  at(0, 'start', 0)
  expect(owned).toBe(false)
  at(.1, 'start')
  expect(owned).toBe(true)
  const opening = at(.4)
  expect(opening).toBeGreaterThan(.4)
  expect(at(.43, 'release')).toBeCloseTo(opening)
  expect(owned).toBe(false)
  const closing = at(.69)
  expect(closing).toBeLessThan(opening)
  expect(at(.7, 'start')).toBeCloseTo(closing, 2)
  expect(at(.95)).toBeGreaterThan(opening)
  expect(owned).toBe(true)
})

test.each([30, 60])('repeated kicks sustain, then three weak beats start release at %i Hz', fps => {
  const move = ravenMotion()
  const at = (i: number, drop = 0, kick = 0) =>
    move(i/fps, 120, { ...music, dt: 1/fps, now: i/fps, kick }, { ...controls, drop, kick })
  at(0, 1)
  expect(at(1, 1).uOpen).toBe(0)
  at(2)
  at(3, 1)
  for (let i = 4; i <= 10*fps; i++) {
    const pose = at(i, 0, Number(i % (fps/2) === 0))
    if (i >= fps) expect(pose.uOpen).toBe(1)
  }
  for (let i = 10*fps + 1; i <= 13*fps; i++) {
    const pose = at(i)
    if (i < 11.5*fps) expect(pose.uOpen).toBe(1)
    if (i === 13*fps) expect(pose.uOpen).toBe(0)
  }
  at(13*fps+1, 1)
  expect(at(13*fps+5).uOpen).toBeGreaterThan(0)
  expect(at(0, 1).uOpen).toBe(0)
})

test('a stopped stream releases its last loud values', () => {
  const move = ravenMotion()
  move(0, 120, music, controls)
  const stalled = { ...music, now: .05, kick: 1 }
  const loud = { ...controls, kick: 1, bass: 1, sub: 1, hats: 1 }
  move(.05, 120, stalled, { ...loud, drop: 1 })
  for (let i = 2; i <= 48; i++) move(i*.05, 120, stalled, loud)
  const end = move(2.45, 120, stalled, loud)
  expect(end.uOpen).toBe(0)
  expect(end.uHats).toBeLessThan(.001)
  expect(end.uBass).toBeLessThan(.001)
})

test.each([true, false])('the wing and body grids have finite vertices and complete faces, tile %s', tile => {
  const { vertices, indices } = ravenRig(tile)
  expect(vertices.every(Number.isFinite)).toBe(true)
  expect(indices.length % 3).toBe(0)
  expect(indices.every(i => i < vertices.length / 8)).toBe(true)
})
