import { expect, test } from 'vitest'
import { flare } from './emberspinMotion'

test.each([30, 60])('a flare circles a fixed palm, samples both heels, then returns to the groove at %i Hz', fps => {
  const dance = flare(), idle = flare()
  let left = Infinity, right = -Infinity, turns = 0, last = 0, maxStep = 0
  for (let i=0;i<=fps*6;i++) {
    const t = i/fps
    const beat = { uClock:t, uWave:[t%.35,.9], uBass:.67, uOpen:0 }
    const rest = idle(beat)
    const pose = dance({ ...beat, uOpen:Math.min(1,t*5,6-t) })
    const a = pose.uYaw, joints = pose.uJoints
    if (a < last-3) turns++
    maxStep = Math.max(maxStep, Math.abs(Math.sin((a-last)/2)))
    last = a
    expect(joints.slice(78,114)).toEqual(rest.uJoints.slice(78,114))
    for (const k of [33,51]) {
      const x = 836+(joints[k]-836)*Math.cos(a)-joints[k+2]*Math.sin(a)
      left = Math.min(left,x)
      right = Math.max(right,x)
    }
    if (i===fps*3) {
      expect(pose.uHistory).toBe(47)
      for (const j of [0,1]) {
        const k = j ? 48 : 30
        expect(pose.uHeels[4*j]).toBeCloseTo(joints[k]*.16+joints[k+3]*.84)
        expect(pose.uHeels[4*j+3]).toBeCloseTo(a)
        expect(pose.uHeels[47*8+4*j]).not.toBeCloseTo(pose.uHeels[4*j])
      }
    }
    if (i===fps*6) {
      expect(pose.uHistory).toBe(0)
      expect(joints).toEqual(rest.uJoints)
      expect(a).toBeCloseTo(rest.uYaw)
    }
  }
  expect(turns).toBeGreaterThanOrEqual(2)
  expect(maxStep).toBeLessThan(.2)
  expect(left).toBeGreaterThan(0)
  expect(right).toBeLessThan(1672)
})
