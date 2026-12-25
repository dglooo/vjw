import { MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three'
import { expect, test, vi } from 'vitest'
import { track } from './encounter'
import { strangers, turn } from './encounterGrove'

vi.mock('../gl/engine', () => ({}))

test('seven lowered profiles turn to the moving lens and back without moving their bodies', () => {
  const people = strangers(new MeshBasicMaterial())
  expect(people).toHaveLength(7)
  const eye = new Vector3()
  turn(people,eye,0)
  const profiles = people.map(({ body, head }) => {
    body.updateMatrix()
    expect(head.rotation.x).toBeGreaterThan(.3)
    expect(head.rotation.y).toBeCloseTo(body.rotation.y)
    return { pose: body.matrix.clone(), face: head.quaternion.clone(), pivot: head.position.clone() }
  })
  for (const x of [-.58,0,.58]) {
    eye.set(x,.037,.13)
    turn(people,eye,1)
    for (const { head } of people) {
      const toward = eye.clone().sub(head.position).normalize()
      expect(new Vector3(0,0,1).applyQuaternion(head.quaternion).dot(toward)).toBeCloseTo(1,6)
    }
  }
  turn(people,eye,0)
  for (const [i, { body, head }] of people.entries()) {
    body.updateMatrix()
    expect(body.matrix.equals(profiles[i].pose)).toBe(true)
    expect(head.position.equals(profiles[i].pivot)).toBe(true)
    expect(head.quaternion.equals(profiles[i].face)).toBe(true)
  }
})

test('the lens keeps all seven heads in frame even at maximum lateral travel', () => {
  const camera = new PerspectiveCamera()
  const people = strangers(new MeshBasicMaterial())
  for (const aspect of [4/3,16/9,21/9]) {
    let extent = 0
    for (let t = 0; t < 22; t += .25) {
      track(camera,900*aspect,900,t,1.58*t,1.6)
      camera.updateMatrixWorld()
      turn(people,camera.position,.5+.5*Math.cos(t))
      for (const { head } of people) {
        const p = head.localToWorld(new Vector3(0,.263,0)).project(camera)
        extent = Math.max(extent,Math.abs(p.x),Math.abs(p.y))
      }
    }
    expect(extent).toBeLessThan(.98)
  }
})
