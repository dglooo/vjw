import { expect, test } from 'vitest'
import type { FrameInput, ManualDrop } from '../frame'
import { dischargeMotion } from './dischargeMotion'

function rig(fps: number, budget?: FrameInput['flashBudget']) {
  const motion = dischargeMotion(), dt = 1 / fps
  let time = 0, owned = false
  return (drop = 0, action?: ManualDrop['action'], reset = false, kick = 0, snare = 0) => {
    const hand: ManualDrop = { action, reset, owned, reversible: false, active: false }
    const music = { now: time, dt, kick, bass: 0, energy: 0, silent: !kick && !snare, manualDrop: hand }
    const v = { rate: 1, intensity: 1, reveal: 0, hold: 3, drop, kick, snare, bass: 0, sub: 0, subBody: 0, hats: 0 }
    const pose = motion(time, 174, music, v, dt, budget)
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

test('D is prepaid, the stage clock extinguishes it, a blocked snare does not retry and the next kick can fire', () => {
  let calls = 0
  const budget = { time: 0, admit: () => ++calls > 1 }
  const draw = rig(60, budget) // the layer moves at half the stage speed
  const hit = draw(1, 'start')
  expect(hit.stroke?.kind).toBe('drop')
  for (let i = 1; i <= 18; i++) {
    budget.time = i / 30
    const pose = draw()
    if (i < 10) expect(pose.stroke).toBe(hit.stroke)
    if (i >= 12) expect(pose.impact).toBe(0)
  }
  expect(calls).toBe(0)
  budget.time = 19 / 30
  expect(draw(0, undefined, false, 0, 1).stroke).toBeUndefined()
  expect(calls).toBe(1)
  for (let i = 20; i <= 37; i++) {
    budget.time = i / 30
    expect(draw().impact).toBe(0)
  }
  budget.time = 38 / 30
  const kick = draw(0, undefined, false, 1)
  expect(kick.stroke?.kind).toBe('kick')
  expect(kick.stroke?.seed).not.toBe(hit.stroke?.seed)
  expect(calls).toBe(2)
})

test.each([false, true])('idle and silent manual fallback each pay for discrete strokes, held=%s', active => {
  const starts: number[] = []
  const budget = { time: 0, admit() { starts.push(this.time); return true } }
  const draw = rig(30, budget)
  let dark = 0
  if (active) draw(1, 'start')
  for (let i = 1; i <= 300; i++) {
    budget.time = i / 30
    const pose = draw()
    if (!pose.stroke) dark++
    else if (!active) expect(pose.stroke.kind).toBe('leader')
    if (active && i > 9) expect(pose.hand.active && pose.uOpen === 1).toBe(true)
  }
  expect(starts.length).toBeGreaterThan(active ? 8 : 4)
  expect(starts.every((t, i) => !i || t - starts[i-1] > (active ? .5 : 1))).toBe(true)
  expect(dark).toBeGreaterThan(150)
})
