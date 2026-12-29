import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import type { Density } from './density'
import { exchangeMotion } from './exchangeMotion'

const rest = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: false }

function rig() {
  const move = exchangeMotion(), dt = .05
  let now = 0, owned = false
  return (sound: Partial<Density> = {}, action?: ManualDrop['action'], drop = +(action === 'start'), silent = false) => {
    if (!silent) now += dt
    const hand: ManualDrop = { action, owned, active: false, reversible: false, reset: sound.reset }
    const music = { now, dt, kick: sound.kick ?? 0, bass: 0, energy: 0, silent, manualDrop: hand }
    const pose = move(music, { ...rest, ...sound }, dt, 120, { drop, hold: 3, travel: 1, tail: 1, rate: 1, intensity: 1 })
    owned = hand.active
    return { ...pose, hand }
  }
}

test('sub leans both bases, kick closes the gap and hats shed grains without starting a swap', () => {
  const step = rig(), still = step(), bass = step({ sub: .85 })
  expect(bass.uRoll).toBeLessThan(still.uRoll)
  const strike = step({ kick: 1, hats: .9, density: .75 })
  expect(strike.uGap).toBeLessThan(bass.uGap)
  expect(strike.uGap).toBeGreaterThan(0)
  expect(strike.uSpray).toBeGreaterThan(.7)
  expect(strike.uVoices).toBe(.75)
  expect(strike.uTurn).toBe(0)
  expect(step().uGap).toBeGreaterThan(strike.uGap)
})

test('D hesitates, trades once, then parks while the wake catches up. A later drum accent repeats the swap', () => {
  const step = rig()
  expect(step({}, 'start').hand.active).toBe(true)
  for (let i = 0; i < 3; i++) expect(step().uTurn).toBe(0)
  for (let i = 0; i < 17; i++) step()
  const landing = step()
  expect(landing.uTurn).toBe(1)
  expect(landing.uLag).toBeGreaterThan(.1)
  step({ kick: 1 })
  for (let i = 0; i < 50; i++) {
    const parked = step({}, undefined, 0, true)
    expect(parked.hand.active).toBe(true)
    expect(parked.uTurn).toBe(1)
  }
  expect(step().uLag).toBeCloseTo(0, 3)
  step({ snare: 1 })
  for (let i = 0; i < 10; i++) step()
  expect(step().uTurn).toBeGreaterThan(1)
  for (let i = 0; i < 20; i++) step()
  expect(step().uTurn).toBe(0)
})

test('pressing D again during the crossing starts a smooth return and keeps busy through the last trailing grains', () => {
  const step = rig()
  step({}, 'start')
  for (let i = 0; i < 12; i++) step()
  const crossing = step().uTurn
  expect(crossing).toBeGreaterThan(.5)
  const release = step({}, 'release')
  expect(release.hand).toMatchObject({ active: false, busy: true })
  expect(release.uTurn).toBe(crossing)
  expect(step().uTurn).toBeLessThan(crossing)
  for (let i = 0; i < 16; i++) step()
  const landing = step()
  expect(landing.uTurn).toBe(0)
  expect(landing.hand.busy).toBe(true)
  for (let i = 0; i < 30; i++) step()
  expect(step().hand.busy).toBeFalsy()
})

test('D cannot claim an automatic swap, transport reset clears pose, wake and manual ownership', () => {
  const step = rig()
  expect(step({}, undefined, 1).hand.busy).toBe(true)
  expect(step({}, 'start').hand.active).toBe(false)
  expect(step({}, 'release').hand.busy).toBe(true)
  // Three weak beats to release, up to four more for the return and its wake.
  for (let i = 0; i < 70; i++) step()
  expect(step().hand.busy).toBeFalsy()
  expect(step({}, 'start').hand.active).toBe(true)
  for (let i = 0; i < 16; i++) step()
  const reset = step({ reset: true })
  expect(reset.uTurn).toBe(0)
  expect(reset.uLag).toBe(0)
  expect(reset.hand.active || reset.hand.busy).toBeFalsy()
})
