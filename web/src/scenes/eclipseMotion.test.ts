import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { eclipseMotion } from './eclipseMotion'

function rig() {
  const move = eclipseMotion(), dt = 1 / 60
  return (frame: number, drop = 0, action?: ManualDrop['action'], reset = false) => {
    const manualDrop: ManualDrop = { action, owned: action === 'release', reset, reversible: false, active: false }
    const now = frame * dt
    const music = { now, dt, kick: 0, bass: .65, energy: .74, silent: false, manualDrop }
    const v = { rate: 1, intensity: 1, hold: 3, reveal: 0, drop, bass: .6, sub: .4, subBody: .5, hats: 0, snare: 0, kick: 0 }
    return move(now, 150, music, v, dt)
  }
}

test('only an admitted automatic edge shatters the rim and a seek clears the blast', () => {
  const draw = rig()
  expect(draw(0, 1).uOpen).toBe(0)
  draw(1)
  expect(draw(2, 1)).toMatchObject({ uAge: 0, uHit: 1, uOpen: .78 })
  expect(draw(3, 1).uHit).toBeLessThan(1)
  expect(draw(4, 1, undefined, true)).toMatchObject({ uHit: 0, uOpen: 0 })
})

test('an early release leaves no impulse and a manual reversal fires on the same frame', () => {
  const draw = rig()
  expect(draw(0, 1, 'start').uHit).toBe(1)
  expect(draw(1, 0, 'release')).toMatchObject({ uHit: 0, uOpen: 0 })
  draw(2, 1, 'start')
  for (let i = 3; i <= 22; i++) draw(i)
  draw(23, 0, 'release')
  for (let i = 24; i < 28; i++) draw(i)
  const closing = draw(28)
  expect(closing.uOpen).toBeGreaterThan(0)
  expect(closing.uHit).toBeLessThan(.5)
  expect(draw(29, 1, 'start')).toMatchObject({ uAge: 0, uHit: 1 })
})
