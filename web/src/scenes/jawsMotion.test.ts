import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import type { Density } from './density'
import { jawsMotion } from './jawsMotion'

const idle = { kick: 0, snare: 0, hats: 0, sub: 0, mid: 0, reese: 0, density: 0, reset: false }
const knobs = { drop: 0, rate: 1, intensity: 1, travel: 1, recoil: 1, hold: 3 }

function press() {
  const move = jawsMotion(), dt = .02
  let owned = false, now = 0
  return (hit: Partial<Density> = {}, action?: ManualDrop['action'], drop = +(action === 'start'), silence = false) => {
    if (!silence) now += dt
    const hand: ManualDrop = { action, owned, reversible: false, active: false, reset: hit.reset }
    const m = { now, dt, kick: hit.kick ?? 0, bass: .6, energy: .6, silent: silence, manualDrop: hand }
    const result = move({ ...idle, ...hit }, m, 120, { ...knobs, drop }, dt)
    owned = hand.active
    return { ...result, hand }
  }
}

test('each drum strikes only its own pair and the stroke settles without a second hit', () => {
  const frame = press()
  const [x, y] = frame().uGap
  const kick = frame({ kick: 1 })
  expect(kick.uGap[0]).toBeLessThan(x - .13)
  expect(kick.uGap[1]).toBe(y)
  const snare = frame({ snare: 1 })
  expect(snare.uGap[0]).toBeGreaterThan(kick.uGap[0])
  expect(snare.uGap[1]).toBeLessThan(y - .1)
  for (let i = 0; i < 60; ++i) frame()
  const rest = frame({ hats: 1, density: 1 })
  expect(rest.uGap[0]).toBeCloseTo(x, 4)
  expect(rest.uGap[1]).toBeCloseTo(y, 4)
  expect(rest.uDebris[0]).toBeGreaterThan(.7)
  expect(rest.hand.busy).toBeFalsy()
})

test('D pinches, later hits release alternating pairs and a second D eases out after a silent hold', () => {
  const frame = press()
  const rest = frame().uGap
  expect(frame({}, 'start').hand.active).toBe(true)
  for (let i = 0; i < 12; i++) frame()
  const closed = frame().uGap
  for (const gap of closed) {
    expect(gap).toBeGreaterThan(.03)
    expect(gap).toBeLessThan(.055)
  }
  expect(frame({ kick: 1 }).uGap[0]).toBeGreaterThan(.23)
  for (let i = 0; i < 13; i++) frame()
  const swap = frame({ kick: 1 }).uGap
  expect(swap[0]).toBeLessThan(.15)
  expect(swap[1]).toBeGreaterThan(.2)
  for (let i = 0; i < 100; i++) expect(frame({}, undefined, 0, true).hand.active).toBe(true)
  const release = frame({}, 'release', 0, true)
  expect(release.hand).toMatchObject({ active: false, busy: true })
  expect(release.uGap[0]).toBeGreaterThan(closed[0])
  expect(release.uGap[0]).toBeLessThan(rest[0])
  for (let i = 0; i < 20; ++i) frame()
  const settled = frame().uGap
  expect(settled[0]).toBeCloseTo(rest[0], 9)
  expect(settled[1]).toBeCloseTo(rest[1], 9)
  expect(frame().hand.busy).toBeFalsy()
})

test('D cannot claim an automatic pinch and a transport reset forgets the gesture', () => {
  const frame = press()
  const rest = frame().uGap
  expect(frame({}, undefined, 1).hand).toMatchObject({ active: false, busy: true })
  expect(frame({}, 'start').hand).toMatchObject({ active: false, busy: true })
  expect(frame({}, 'release').hand.busy).toBe(true)
  for (let i = 0; i < 40; ++i) frame({}, undefined, 0, true)
  expect(frame().hand.busy).toBeFalsy()
  expect(frame({}, 'start').hand.active).toBe(true)
  const reset = frame({ reset: true }, undefined, 1)
  expect(reset.hand.active).toBe(false)
  expect(reset.hand.busy).toBeFalsy()
  expect(reset.uGap).toEqual(rest)
})
