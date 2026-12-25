import { PerspectiveCamera, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { floor, gesture, jamb, skeleton, track } from './motion'

const pose = (time: number, open: number, pressure = 0) => ({
  uClock: time, uFlow: time*1.31, uOpen: open, uWake: open, uPressure: pressure,
  uWave: 0, uFlutter: 0, uStrokes: new Float32Array(4).fill(2),
})

test('the shadow leads the glance, the torso and the step even when the wind is loud', () => {
  const idle = gesture(pose(0,0,1),1.5,1)
  const early = gesture(pose(.15,.31,1),1.5,1)
  expect(idle.shadow).toBe(0)
  expect(idle.step).toBe(0)
  expect(early.step).toBe(0)
  expect(skeleton(early,true).glance).toBeLessThan(.6)
  expect(skeleton(early,false).glance).toBeGreaterThan(2.8)
  const turn = gesture(pose(.52,.75),1,0)
  expect(turn.glance).toBeGreaterThan(turn.step)
  expect(skeleton(turn,false).boot.y).toBeGreaterThan(floor+16)
  const after = skeleton(gesture(pose(4,1),1,0),false)
  expect(after.boot.y).toBeCloseTo(floor)
  expect(after.boot.z).toBeGreaterThan(70)
  expect(after.glance).toBeLessThan(.6)
})

test('the palm stays anchored to the hinge and both boots and head stay in frame', () => {
  const camera = new PerspectiveCamera(40,1,32,7500)
  let maxExtent = 0, drift = 0
  for (let t = 0; t < 24; t += .17) {
    for (const open of [0,.33,.69,1]) {
      const p = pose(t,open,1)
      p.uStrokes[0] = .054
      const g = gesture(p,1.5,1)
      const { hip, wrist, boot } = skeleton(g,false)
      const onDoor = wrist.clone().sub(new Vector3(jamb,floor,0))
        .applyAxisAngle(new Vector3(0,1,0),-g.angle)
      drift = Math.max(drift,onDoor.distanceTo(new Vector3(56,474,10)))
      const crown = hip.clone().add(new Vector3(20,689,24))
      for (const aspect of [4/3,16/9,21/9]) {
        track(camera,aspect,g,1.6)
        camera.updateMatrixWorld()
        for (const point of [boot,crown,wrist,new Vector3(81,floor,14)]) {
          const ndc = point.clone().project(camera)
          maxExtent = Math.max(maxExtent,Math.abs(ndc.x),Math.abs(ndc.y))
        }
      }
    }
  }
  expect(maxExtent).toBeLessThan(.98)
  expect(drift).toBeLessThan(1e-8)
})
