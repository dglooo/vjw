import { Matrix4, PerspectiveCamera } from 'three'
import { expect, test } from 'vitest'
import { surface, unproject } from './anatomy'
import { dew, frame, stalk, type Pose } from './motion'

const pose = (t: number, open: number): Pose => ({
  uClock: t, uOpen: open, uWake: open, uFlow: 2.15*t, uWave: 0,
  uPressure: 1, uFlutter: 0, uStrokes: new Float32Array(4).fill(2),
})

test('the rigid jaw descends to the pool and the eye remains framed on the full sweep', () => {
  const skull = new Matrix4(), camera = new PerspectiveCamera(44,16/9,22,8500)
  const chin = unproject(1074,463,1232), eye = unproject(1265,257,1135)
  let extent = 0, low = 0, high = -Infinity
  for (let t = 0; t < 24; t += .2) {
    for (const open of [0,.5,1]) {
      stalk(skull,pose(t,open),1.5)
      const p = chin.clone().applyMatrix4(skull), q = eye.clone().applyMatrix4(skull)
      low = Math.min(low,p.y)
      if (open === 1) high = Math.max(high,p.y)
      for (const aspect of [4/3,16/9,21/9]) {
        frame(camera,aspect,t,1.6)
        camera.updateMatrixWorld()
        const ndc = q.clone().project(camera)
        extent = Math.max(extent,Math.abs(ndc.x),Math.abs(ndc.y))
      }
    }
  }
  expect(extent).toBeLessThan(.89)
  expect(low).toBeGreaterThan(surface)
  expect(high).toBeLessThan(surface+94)
})

test('a falling bead stays on its trajectory when the jaw returns', () => {
  const skull = new Matrix4(), rain = dew()
  stalk(skull,pose(.4,1),1)
  rain.update(skull,pose(.4,1))
  const bead = rain.drops[0].clone()
  expect(bead.w).toBe(0)
  stalk(skull,pose(.5,0),1)
  rain.update(skull,pose(.5,0))
  bead.w = .5-.4
  expect(rain.drops[0].equals(bead)).toBe(true)
})
