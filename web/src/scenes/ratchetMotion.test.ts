import { expect, test } from 'vitest'
import { ratchetMotion } from './ratchetMotion'

const controls = { rate: 1, intensity: 1, hold: 3, reveal: 0, drop: 0, kick: 0, snare: 0, hats: 0, bass: 0, sub: 0, subBody: 0 }

test.each([30, 60])('two overlapping strokes advance two teeth and a held snare cannot retrigger at %i Hz', fps => {
  const motion = ratchetMotion()
  let travel = 0
  for (let i = 0; i < fps; i++) {
    const music = { now: i / fps, dt: 1 / fps, silent: false, kick: 0, bass: 0, energy: .5 }
    const snare = i === 0 || i >= fps / 10 ? 1 : 0
    const pose = motion(music.now, 120, music, { ...controls, snare }, music.dt)
    expect(pose.uTravel).toBeGreaterThanOrEqual(travel)
    travel = pose.uTravel
  }
  expect(travel).toBeCloseTo(2, 5)
})

test('manual hold keeps running through silence and the return rests at the current tooth', () => {
  const motion = ratchetMotion()
  function draw(i: number) {
    const action = i === 1 ? 'start' : i === 150 ? 'release' : undefined
    const music = { now: 0, dt: 1 / 60, silent: true, kick: 0, bass: 0, energy: 0 }
    return motion(i / 60, 120, {
      ...music, manualDrop: { action, owned: i > 1 && i <= 150, active: false, reversible: false },
    }, { ...controls, drop: i === 1 ? 1 : 0 }, music.dt)
  }
  for (let i = 0; i <= 230; i++) {
    const pose = draw(i)
    if (i > 20 && i <= 150) expect(pose.uAdvance).toBeGreaterThan(0)
  }
  const settled = draw(231)
  expect(settled.uOpen).toBe(0)
  expect(settled.uAdvance).toBe(0)
  expect(draw(232).uTravel).toBe(settled.uTravel)
})
