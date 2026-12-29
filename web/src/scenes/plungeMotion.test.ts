import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import type { Density } from './density'
import { plungeMotion } from './plungeMotion'

const rest = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: false }
function rig(inertia = 1) {
  const move = plungeMotion()
  let now = 0, owned = false
  return (sound: Partial<Density> = {}, action?: ManualDrop['action'], drop = +(action === 'start'), silent = false) => {
    if (!silent) now += .05
    const hand: ManualDrop = { action, owned, active: false, reversible: false, reset: sound.reset }
    const music = { now, dt: .05, kick: 0, bass: 0, energy: 0, silent, manualDrop: hand }
    const pose = move(music, { ...rest, ...sound }, .05, 120, { drop, hold: 3, rate: 1, travel: 1, intensity: 1, inertia })
    owned = hand.active
    return { ...pose, hand }
  }
}

test('audio moves the walls, not the parked viewpoint', () => {
  const step = rig()
  for (let i = 0; i < 40; i++) expect(step().uFlow).toBe(0)
  const strike = step({ sub: .9, snare: 1, kick: 1, hats: .6, density: .7 })
  expect(strike.position).toBe(0)
  expect(strike.uWave).toEqual([0, 1])
  expect(strike.uBass).toBeGreaterThan(0)
  expect(strike.uPush).toBeGreaterThan(0)
  expect(strike.uHats).toBeGreaterThan(0)
  expect(strike.uFlow).toBeGreaterThan(0)
  expect(strike.uVoices).toBe(.7)
  expect(step().uWave[0]).toBeGreaterThan(0)
})

test('D dives, holds through silence, takes one step per attack and coasts forward on release', () => {
  const step = rig(), start = step({}, 'start')
  expect(start.position).toBeGreaterThan(0)
  expect(start.position).toBeGreaterThan(rig(1.6)({}, 'start').position)
  for (let i = 0; i < 60; i++) {
    const quiet = step({}, undefined, 0, true)
    expect(quiet.hand.active).toBe(true)
    if (i >= 25) expect(quiet.position).toBe(1)
  }
  expect(step().uDive).toBe(1)
  for (let i = 0; i < 26; i++) step({ kick: .92 })
  expect(step().position).toBe(2)
  const next = step({ snare: .9 })
  expect(next.position).toBeGreaterThan(2)
  const release = step({}, 'release')
  expect(release.hand.active).toBe(false)
  expect(release.hand.busy).toBe(true)
  expect(release.uDive).toBeLessThan(1)
  let pose = release
  for (let i = 0; i < 24; i++) {
    const previous = pose
    pose = step()
    expect(pose.position).toBeGreaterThanOrEqual(previous.position)
  }
  expect(pose.position).toBe(3)
  expect(pose.uDive).toBe(0)
  expect(pose.hand.busy).toBeFalsy()
})

test('D cannot take over an automatic dive and reset clears the manual dive', () => {
  const step = rig()
  expect(step({}, undefined, 1).hand.busy).toBe(true)
  expect(step({}, 'start').hand.active).toBe(false)
  expect(step({}, 'release').hand.busy).toBe(true)
  for (let i = 0; i < 60; i++) step()
  expect(step().hand.busy).toBeFalsy()
  expect(step({}, 'start').hand.active).toBe(true)
  const reset = step({ reset: true })
  expect(reset.position).toBe(0)
  expect(reset.uDive).toBe(0)
  expect(reset.hand.active || reset.hand.busy).toBeFalsy()
})
