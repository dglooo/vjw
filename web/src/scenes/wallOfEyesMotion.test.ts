import { expect, test } from 'vitest'
import { create } from '../camera/points'
import { wall, wallOfEyesMotion } from './wallOfEyesMotion'

test.each([30, 60])('eyes sweep towards one face and stay there through a fill at %i Hz', fps => {
  const dt = 1 / fps, move = wallOfEyesMotion()
  const { face } = create()
  face.on = 1
  face.pts.set([.39, .50], 33*3)
  face.pts.set([.61, .50], 263*3)
  const xf = new Float32Array([1,1,0,0])
  const blinked = new Set<number>()
  for (let frame = 0; frame < 23*fps; frame++) {
    const now = frame*dt, silent = now > 6 && now < 6.4
    const play = !silent && now < 19
    const kick = play && frame % (fps/2) === 0 ? 1 : 0
    const bass = play ? .71 + .12*Math.sin(11*now) : .02
    const music = { now, dt, kick, bass, energy: play ? .65 : .08, silent }
    face.last = now
    const { open, pose } = move(music, dt, 120, frame === fps ? 1 : 0, 3, 0, 1, 1, bass, kick, 0,
      { face, xf, now, follow: 1 })
    if (now < 1 || now >= 22) expect(open).toBe(0)
    if (now >= 1.3 && now < 19) expect(open).toBe(1)
    if (now === 2) {
      expect(pose).toHaveLength(4*20)
      for (let k = 0; k < pose.length; k += 4) {
        // A point in the centre draws the left and right flanks inwards.
        if (Math.abs(wall.uEye[k] - 836) > 100) expect(pose[k]*(836 - wall.uEye[k])).toBeGreaterThan(0)
        expect(pose[k+1]*(470.5 - wall.uEye[k+1])).toBeGreaterThan(0)
      }
    }
    if (open === 1) {
      for (let k = 0; k < pose.length; k += 4) {
        if (pose[k+2] > .9) blinked.add(k)
      }
    }
  }
  expect(blinked.size).toBe(20)
})

test('mirrored camera crop, stale landmarks, moving fallback and manual gaze lock', () => {
  const { face } = create(), move = wallOfEyesMotion()
  face.on = 1
  face.last = 0
  face.pts.set([.61,.31], 33*3)
  face.pts.set([.69,.31], 263*3)
  const step = (now: number, mirror: boolean, gaze = 1) => {
    const xf = new Float32Array(mirror ? [-.5,1,.75,0] : [.5,1,.25,0])
    const music = { now, dt: .05, bass: 0, kick: 0, energy: 0, silent: true }
    return move(music, .05, 120, 0, 3, 1, 1, gaze, 0, 0, 0, { face, xf, now, follow: 1 })
  }
  for (let frame = 0; frame < 24; frame++) {
    face.last = frame*.05
    step(face.last, false)
  }
  const direct = step(1.2, false)
  expect(direct.targetX).toBeCloseTo(.6)
  expect(direct.targetY).toBeCloseTo(-.38)
  for (let frame = 25; frame < 45; frame++) {
    face.last = frame*.05
    step(face.last, true)
  }
  expect(step(2.25, true).targetX).toBeCloseTo(-.6)
  for (let frame = 46; frame < 82; frame++) step(frame*.05, true)
  const afterLoss = step(4.1, true)
  expect(afterLoss.targetX).toBeGreaterThan(.7)
  const { pose } = step(4.15, true, 0)
  for (let k = 0; k < pose.length; k += 4) expect(Math.hypot(pose[k], pose[k+1])).toBe(0)
})
