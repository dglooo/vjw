import { expect, test } from 'vitest'
import { shiftCityMotion } from './shiftCityMotion'

const knobs = { rate: 1, reveal: 0, hold: 3, pressure: 1, kick: 0, bass: 0, hats: 0, drop: 0 }
const music = { now: 0, dt: 1/60, energy: .75, silent: false, kick: 0, bass: .65 }

test.each([30, 60])('a live drop accelerates through a fill, then brakes after three weak beats at %i Hz', fps => {
  const move = shiftCityMotion()
  let resting = 0, flying = 0, landed = 0
  for (let i = 0; i <= 26*fps; i++) {
    const t = i/fps, weak = t >= 22 || (t >= 9 && t < 10)
    const bass = weak ? .07 : .67 + .22 * Math.sin(t * 10)
    const f = { ...music, dt: 1/fps, now: t, bass, energy: weak ? .1 : .75 }
    const p = move(t, 120, f, { ...knobs, bass, drop: t < .5 || (t >= 2 && t < 2.5) ? 1 : 0 })
    if (t < 2) {
      expect(p.uOpen).toBe(0)
      resting = p.uTravel
    }
    if (t >= 2.4 && t < 23.45) expect(p.uOpen).toBe(1)
    if (t === 20) flying = p.uTravel
    if (t === 24) {
      expect(p.uOpen).toBeGreaterThan(0)
      expect(p.uOpen).toBeLessThan(1)
    }
    if (t >= 25) expect(p.uOpen).toBe(0)
    landed = p.uTravel
  }
  expect(resting).toBeGreaterThan(0)
  expect(resting).toBeLessThan(.3)
  expect(flying).toBeGreaterThan(240)
  expect(landed).toBeGreaterThan(flying + 45)
})

test('seek cancels a dive and the travelling kick, stop releases despite a long hold', () => {
  const move = shiftCityMotion()
  const run = (time: number, now: number, drop = 0, kick = 0) =>
    move(time, 120, { ...music, now }, { ...knobs, drop, kick, hold: 16 })
  run(0, 0)
  run(.1, .1, 1)
  expect(run(.45, .45, 0, 1)).toMatchObject({ uOpen: 1, uKickAge: 0 })
  expect(run(.5, .1, 1)).toMatchObject({ uOpen: 0, uKickAge: 2 })
  run(.6, .2)
  run(.7, .3, 1)
  expect(run(1.1, .7).uOpen).toBe(1)
  for (let i = 1; i < 120; i++) run(1.1+i/60, .7)
  expect(run(3.1, .7).uOpen).toBe(0)
})

test('manual reveal and pressure alter the pose independently without a launch', () => {
  const move = shiftCityMotion()
  const manual = move(0, 120, music, { ...knobs, reveal: .6, pressure: 0 })
  expect(manual).toMatchObject({ uOpen: .6, uPressure: 0 })
  const rebound = move(.01, 120, music, { ...knobs, bass: .8, hats: .8 })
  expect(rebound.uOpen).toBe(0)
  expect(rebound.uPressure).toBeGreaterThan(.5)
  expect(rebound.uDust).toBeGreaterThan(manual.uDust)
})
