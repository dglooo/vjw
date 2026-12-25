import { Vector3 } from 'three'
import { expect, test } from 'vitest'
import { ripple, solo, incline, stride } from './wave'

test.each([30,60])('body wave precedes the grove by two beats at %i Hz', hz => {
  const wave = ripple()
  wave(0,0,120,1)
  const at = (frame:number) => wave(frame/hz,1,120,1).amount
  for (let t=1; t<=hz*4; t++) {
    const a = at(t)
    if (t===Math.round(hz*.5)) {
      expect(a[0]).toBeGreaterThan(a[1])
      expect(a[1]).toBeGreaterThan(a[2])
      expect(a[3]).toBe(0)
    }
    if (t<=hz) expect(a[5]).toBeCloseTo(0,7)
    if (t===hz+1) expect(a[5]).toBeGreaterThan(0)
    if (t===hz*4) expect(a.every(x => x===1)).toBe(true)
  }
})

test('release and re-entry preserve individual partial bows and cancel unreached ones', () => {
  const wave = ripple()
  const at = (time:number, gate:number) => wave(time,gate,120,1).amount.slice()
  at(0,0)
  const cut = at(.66,.82)
  expect(wave(.68,.82,120,1,true).amount).toEqual(cut)
  const down = at(.72,.71)
  for (let i=0; i<cut.length; i++) expect(down[i]).toBeCloseTo(cut[i]*.71/.82)
  expect(down[4]).toBe(0)
  const catchUp = at(.75,.74)
  expect(catchUp[0]).toBeGreaterThan(down[0])
  expect(catchUp[1]).toBe(down[1])
  expect(at(1.2,0).every(x => x===0)).toBe(true)
})

test('the back extends through six linked vertebrae with anchored soles and separate knee and hand accents', () => {
  const { bones, update } = solo(0)
  const pose = { uOpen: 0, uWake: 0, uClock: 0, uFlow: 0, uPressure: 0,
    uStrokes: new Float32Array(4).fill(2), uFlutter: 0, uWave: 0 }
  const point = (j:number,h:number,x=0) => new Vector3(x,h,0).applyMatrix4(bones[j])
  update(pose,0,0,1,0)
  const upright = point(7,1.64)
  update(pose,0,1,1,0)
  for (let i=0; i<6; i++) {
    const pivot = .94+(i+1)*.09
    expect(point(i,pivot).distanceTo(point(i+1,pivot))).toBeLessThan(1e-6)
  }
  const head = point(7,1.64)
  expect(head.x).toBeLessThan(upright.x-.4)
  expect(head.y).toBeLessThan(upright.y-.24)
  const palm = point(13,.71), pelvis = point(0,.94)
  update({...pose,uFlutter:1},0,1,1,0)
  expect(point(13,.71).distanceTo(palm)).toBeGreaterThan(.02)
  update({...pose,uStrokes:new Float32Array([.06,2,2,2])},0,1,1,0)
  expect(point(0,.94).y).toBeLessThan(pelvis.y-.04)
  for (const foot of [-stride,stride]) {
    const h = .088+incline*foot
    expect(point(foot<0 ? 14:16,h,foot).distanceTo(point(18,h,foot))).toBeLessThan(1e-6)
  }
})
