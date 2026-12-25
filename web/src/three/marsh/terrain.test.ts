import { expect, it } from 'vitest'
import { Vector3 } from 'three'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { ascent } from '../bison/gait'
import { bearing, portrait } from './terrain'

it.each([false,true])('keeps the crown visible and brings the eyelid and nose to the waterline (tile %s)', tile => {
  const head = portrait(tile)
  const uv = head.getAttribute('uv'), points = head.getAttribute('position')
  function landmark(x: number, y: number) {
    let nearest = 0, d = Infinity
    for (let i=0; i<uv.count; i++) {
      const error = Math.hypot(x-uv.getX(i),y-uv.getY(i))
      if (error < d) { nearest = i; d = error }
    }
    return new Vector3().fromBufferAttribute(points,nearest)
  }
  const p = { uClock: 0, uFlow: 0, uOpen: 0, uWake: 0, uWave: 0,
    uPressure: 0, uFlutter: 0, uStrokes: new Float32Array(4).fill(2) }
  const rest = bearing(p,0), up = bearing(p,1)
  const eye = landmark(1113,445), nose = landmark(895,531)
  expect(landmark(1475,43).applyMatrix4(rest).y).toBeGreaterThan(178)
  expect(eye.clone().applyMatrix4(rest).y).toBeLessThan(-105)
  expect(eye.z-nose.z).toBeGreaterThan(79)
  expect(eye.applyMatrix4(up).y).toBeGreaterThan(77)
  expect(nose.applyMatrix4(up).y).toBeGreaterThan(0)
  expect(landmark(901,553).applyMatrix4(up).y).toBeLessThan(0)
  head.dispose()
})

it.each([30,60])('reverses the physical rise on D without jumping, then reopens mid-return at %i Hz', hz => {
  const move = pelagiaMotion(), progress = ascent(), path: number[] = []
  const crown = new Vector3(630,505,-2390)
  let owned = false
  for (let i=0; i<=11*hz; i++) {
    const now = i/hz, start = i===hz || i===3.5*hz
    const action = start ? 'start' : i===2.8*hz || i===8*hz ? 'release' : undefined
    const manualDrop: ManualDrop = { action, owned, active: false, reversible: false }
    const music = { now, dt: 1/hz, kick: 0, bass: i%2 ? .54 : .64, energy: .8, silent: false, manualDrop }
    const p = move(now,174,music,{ rate: 1, hold: 6, reveal: 0, drop: Number(start),
      kick: 0, hats: 0, sub: .51, subBody: .39, bass: music.bass })
    owned = manualDrop.active
    const phase = progress(now,now,p.uOpen,3.6,0)
    path.push(crown.clone().applyMatrix4(bearing(p,phase)).y)
  }
  const at = (s: number) => path[Math.round(hz*s)]
  expect(at(2.8)).toBeGreaterThan(at(1)+96)
  expect(at(3.5)).toBeLessThan(at(2.8)-42)
  expect(at(7.3)).toBeGreaterThan(at(1)+217)
  expect(Math.abs(at(11)-at(1))).toBeLessThan(11)
  const deltas = path.slice(1).map((y,i) => Math.abs(y-path[i]))
  expect(Math.max(...deltas)).toBeLessThan(164/hz)
})
