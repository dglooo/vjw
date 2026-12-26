import { Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three'
import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { visibleReturn } from '../../scenes/musicTail'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { unproject } from '../coils/anatomy'
import { mirrored, rise, stranger } from './stranger'
import { river, terrain, track } from './valley'

test.each([30,60])('the traveller completes the automatic descent after the common pose at %i Hz', hz => {
  const motion = pelagiaMotion(), returning = visibleReturn(), body = new Mesh()
  rise(body,0,0)
  const rest = body.position.y
  let late = 0
  for (let i = -1; i < 6*hz; i++) {
    const now = i/hz
    const hand: ManualDrop = { action: undefined, owned: false, active: false, reversible: false }
    const music = { now, dt: 1/hz, bass: .72, energy: .7, kick: +(i%10===0 && now<2), silent: now>=2, manualDrop: hand }
    const p = motion(now,200,music,{ rate: 1, hold: 3, reveal: 0, drop: +(i===0),
      kick: music.kick, hats: 0, bass: .72, sub: 0, subBody: 0 })
    returning(hand,rise(body,p.uClock,p.uWake,0,0))
    if (i > 0 && !p.uOpen) {
      if (body.position.y>rest) late++
      expect(!!hand.busy).toBe(body.position.y>rest)
    }
  }
  expect(late).toBeGreaterThan(0)
  expect(body.position.y).toBe(rest)
})

test('the manual traveller pose is a floor, even after a long fall', () => {
  const body = new Mesh()
  expect(rise(body,0,.5,0,.5)).toBe(false)
  expect(rise(body,1,.5+Number.EPSILON,0,.5)).toBe(false)
  expect(rise(body,2,.6,0,.5)).toBe(true)
})

test('three inverted figures stand in the river throughout the camera sweep', () => {
  const camera = new PerspectiveCamera(44,16/9,22,9300)
  const cast = mirrored(new MeshBasicMaterial(),stranger(true))
  expect(cast).toHaveLength(3)
  const points = [unproject(822,329,3270),unproject(640,454,3200),unproject(1220,568,463)]
  for (const m of cast) {
    const head = m.localToWorld(new Vector3(0,1.91,0))
    expect(head.y).toBeLessThan(m.position.y)
    expect(m.position.y).toBeLessThan(river)
    points.push(head)
  }
  let extent = 0
  for (const aspect of [4/3,16/9,21/9]) {
    for (let t=0;t<48;t+=.25) {
      track(camera,aspect,t,1,1.6)
      camera.updateMatrixWorld()
      for (const point of points) {
        const p = point.clone().project(camera)
        extent = Math.max(extent,Math.abs(p.x),Math.abs(p.y))
      }
    }
  }
  expect(extent).toBeLessThan(.985)
})

test('the traveller clears the water on the left bank and goes completely under on reversal', () => {
  const body = new Mesh(stranger(false),new MeshBasicMaterial())
  body.geometry.computeBoundingBox()
  const crown = body.geometry.boundingBox.max.y
  const at = (wake: number) => {
    rise(body,3,wake)
    return body.localToWorld(new Vector3(0,crown,0)).y
  }
  const hidden = at(0)
  expect(hidden).toBeLessThan(river)
  expect(at(.5)).toBeGreaterThan(hidden)
  expect(at(1)).toBeGreaterThan(100)
  expect(body.position.x).toBeLessThan(-120)
  expect(body.position.y).toBe(river)
  expect(at(0)).toBe(hidden)
})

test('the two banks and arch join a level surface under the waves', () => {
  const g = terrain(true)
  const wet = g.getAttribute('water'), p = g.getAttribute('position')
  let count = 0
  for (let i=0;i<p.count;i++) {
    if (wet.getX(i)<1) continue
    ++count
    expect(p.getY(i)).toBeCloseTo(river)
  }
  expect(count).toBeGreaterThan(1000)
})
