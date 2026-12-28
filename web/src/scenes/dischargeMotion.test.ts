import { expect, test } from 'vitest'
import type { FrameInput, ManualDrop } from '../frame'
import { admitOnset } from '../gl/post'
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

test('D is prepaid, a blocked snare cannot brighten its tail and the next kick can fire', () => {
  let calls = 0
  const budget = { time: 0, admit: () => ++calls > 1 }
  const draw = rig(60, budget) // the layer moves at half the stage speed
  const hit = draw(1, 'start')
  expect(hit.stroke?.kind).toBe('drop')
  for (let i = 1; i <= 10; i++) {
    budget.time = i / 30
    const pose = draw()
    expect(pose.stroke).toBe(hit.stroke)
  }
  expect(calls).toBe(0)
  budget.time = 11 / 30
  const refused = draw(0, undefined, false, 0, 1)
  expect(refused.stroke).toBe(hit.stroke)
  expect(refused.afterglow).toBe(0)
  expect(calls).toBe(1)
  let light = refused.impact
  for (let i = 12; i <= 21; i++) {
    budget.time = i / 30
    const pose = draw()
    expect(pose.impact).toBeLessThan(light)
    light = pose.impact
  }
  expect(light).toBeLessThan(.01)
  budget.time = 22 / 30
  const kick = draw(0, undefined, false, 1)
  expect(kick.stroke?.kind).toBe('kick')
  expect(kick.stroke?.seed).not.toBe(hit.stroke?.seed)
  expect(calls).toBe(2)
})

test('leaders stay sparse and dim in the build', () => {
  const starts: number[] = []
  const budget = { time: 0, admit() { starts.push(this.time); return true } }
  const draw = rig(30, budget)
  let dark = 0
  for (let i = 1; i <= 300; i++) {
    budget.time = i / 30
    const pose = draw()
    if (!pose.stroke) dark++
    else expect(pose.stroke.kind).toBe('leader')
    expect(pose.impact).toBeLessThan(.5)
    expect(pose.afterglow).toBe(0)
  }
  expect(starts.length).toBeGreaterThan(4)
  expect(starts.every((t, i) => !i || t - starts[i-1] > 1.2)).toBe(true)
  expect(dark).toBeGreaterThan(240)
})

test.each([30, 60])('a sustained manual storm overlaps short waves inside the stage budget at %i Hz', fps => {
  const recent = [0] // paid by the bound D
  let starts = 1
  const budget = { time: 0, admit() {
    if (!admitOnset(recent, this.time)) return false
    starts++
    return true
  } }
  const draw = rig(fps, budget)
  let pose = draw(1, 'start'), dark = 0, overlaps = 0, waves = 1
  const frames = fps * 12
  for (let i = 1; i <= frames; i++) {
    budget.time = i / fps
    const prior = pose
    pose = draw()
    if (pose.stroke !== prior.stroke) {
      expect(pose.stroke?.seed).not.toBe(prior.stroke?.seed)
      expect(pose.afterglow).toBeGreaterThan(0)
      expect(pose.afterglow).toBeLessThan(prior.impact)
      waves++
    }
    if (pose.impact < .23) dark++
    if (pose.afterglow > .05) overlaps++
    expect(pose.hand.active).toBe(true)
    expect(recent.length).toBeLessThanOrEqual(3)
  }
  expect(waves).toBe(starts)
  expect(waves).toBeGreaterThan(25)
  expect(dark).toBeLessThan(.1 * frames)
  expect(overlaps).toBeGreaterThan(.25 * frames)
  budget.time += 1 / fps
  draw(0, 'release')
  budget.time += .25
  expect(draw()).toMatchObject({ impact: 0, afterglow: 0, hand: { active: false } })
  expect(starts).toBe(waves)
})
