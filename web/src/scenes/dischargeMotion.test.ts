import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { dischargeMotion } from './dischargeMotion'

function rig(fps: number) {
  const motion = dischargeMotion(), dt = 1 / fps
  let time = 0, owned = false
  return (drop = 0, action?: ManualDrop['action'], reset = false) => {
    const hand: ManualDrop = { action, reset, owned, reversible: false, active: false }
    const music = { now: time, dt, kick: 0, bass: 0, energy: 0, silent: true, manualDrop: hand }
    const pose = motion(time, 174, music, { rate: 1, intensity: 1, reveal: 0, hold: 3, drop }, dt)
    owned = hand.active
    time += dt
    return { ...pose, hand }
  }
}

test.each([30, 60])('a fresh automatic edge strikes immediately and silence releases it at %i Hz', fps => {
  const draw = rig(fps)
  expect(draw(1).uOpen).toBe(0) // carried into the scene
  draw()
  const hit = draw(1)
  expect(hit).toMatchObject({ uOpen: 1, impact: 1, hand: { busy: true, active: false } })
  expect(draw(1).impact).toBeLessThan(1)
  for (let i = 0; i < 2 * fps; i++) draw()
  expect(draw().uOpen).toBe(0)
  expect(draw().hand.busy).toBeFalsy()
})

test('only admitted D fires, including a reversal before the shared attack has advanced', () => {
  const draw = rig(60)
  expect(draw(0, 'start')).toMatchObject({ uOpen: 0, impact: 0, hand: { active: false } })
  expect(draw(1, 'start')).toMatchObject({ uOpen: 1, impact: 1, hand: { active: true } })
  expect(draw(0, 'release').hand).toMatchObject({ busy: true, active: false })
  const closing = draw()
  expect(closing.uOpen).toBeGreaterThan(0)
  expect(closing.uOpen).toBeLessThan(1)
  expect(draw(1, 'start')).toMatchObject({ uOpen: 1, impact: 1, hand: { active: true } })
  for (let i = 0; i < 360; i++) draw()
  expect(draw().uOpen).toBe(1)
  expect(draw().impact).toBeLessThan(.001)
  expect(draw(0, undefined, true)).toMatchObject({ uOpen: 0, impact: 0, hand: { active: false } })
})
