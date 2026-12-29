import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import type { Density } from './density'
import { torsionMotion } from './torsionMotion'

const rest = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: false }
function rig() {
  const move = torsionMotion()
  let now = 0, owned = false
  return (sound: Partial<Density> = {}, action?: ManualDrop['action'], drop = +(action === 'start'), silent = false) => {
    if (!silent) now += .05
    const hand: ManualDrop = { action, owned, active: false, reversible: false, reset: sound.reset }
    const music = { now, dt: .05, kick: 0, bass: 0, energy: 0, silent, manualDrop: hand }
    const pose = move(music, { ...rest, ...sound }, .05, 120, { drop, hold: 3, rate: 1, travel: 1, intensity: 1 })
    owned = hand.active
    return { ...pose, hand }
  }
}

test('the parked waist winds with bass, advances a ridge on kick and sheds grains on hats', () => {
  const step = rig(), base = step().uTurn
  for (let i = 0; i < 60; i++) expect(step().uTurn).toBe(base)
  const low = step({ sub: .9 })
  expect(low.uTurn).toBeGreaterThan(base)
  const strike = step({ sub: .9, kick: 1, hats: .8, snare: .72, density: .65 })
  expect(strike.uWave).toEqual([0, 1])
  expect(strike.uTurn).toBeGreaterThan(low.uTurn)
  expect(strike.uHats).toBe(.8)
  expect(strike.uSnap).toBeGreaterThan(0)
  expect(strike.uVoices).toBe(.65)
  expect(step().uWave[0]).toBeGreaterThan(0)
})

test('D unwinds, catches and parks in reverse through silence. An accent repeats it, D returns smoothly', () => {
  const step = rig(), base = step().uTurn
  expect(step({}, 'start').uTurn).toBe(base)
  const quiet = () => step({}, undefined, 0, true)
  for (let i = 0; i < 4; i++) quiet()
  expect(quiet().uTurn).toBe(0)
  expect(quiet().uTurn).toBe(0)
  for (let i = 0; i < 20; i++) quiet()
  const reverse = quiet().uTurn
  expect(reverse).toBeLessThan(-base)
  for (let i = 0; i < 55; i++) {
    const parked = quiet()
    expect(parked.hand.active).toBe(true)
    expect(parked.uTurn).toBe(reverse)
  }
  expect(step({ kick: 1 }).uTurn).toBe(reverse)
  for (let i = 0; i < 20; i++) step()
  const positive = step().uTurn
  expect(positive).toBeGreaterThan(base)
  const release = step({}, 'release')
  expect(release.hand.active).toBe(false)
  expect(release.hand.busy).toBe(true)
  expect(release.uTurn).toBe(positive)
  expect(step().uTurn).toBeLessThan(positive)
  for (let i = 0; i < 16; i++) step()
  expect(step().uTurn).toBeCloseTo(base)
  expect(step().hand.busy).toBeFalsy()
})

test('automatic winding cannot become manual and a reset clears a held D', () => {
  const step = rig(), base = step().uTurn
  expect(step({}, undefined, 1).hand.busy).toBe(true)
  expect(step({}, 'start').hand.active).toBe(false)
  expect(step({}, 'release').hand.busy).toBe(true)
  for (let i = 0; i < 60; i++) step()
  expect(step().hand.busy).toBeFalsy()
  expect(step({}, 'start').hand.active).toBe(true)
  for (let i = 0; i < 20; i++) step()
  const reset = step({ reset: true })
  expect(reset.uTurn).toBe(base)
  expect(reset.hand.active || reset.hand.busy).toBeFalsy()
})
