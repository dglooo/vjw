import { Mesh, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { twoStep } from './dance'
import { rise } from './stranger'

function rehearsal(bpm = 120) {
  const rig = twoStep(), bank = rig.uniforms(false), stream = rig.uniforms(true)
  const pose = { uOpen: 1, uWake: 1, uPressure: .52, uFlutter: .5 }
  const controls = { dance: 1, kick: 0, snare: 0 }
  function step(beat: number, silent = false) {
    const sync = { bpm, beat, bar: beat/4, confidence: 1 }
    const music = { now: beat*60/bpm, dt: 60/(bpm*24), silent, energy: .7, kick: controls.kick, bass: .6 }
    rig.update(sync,music,pose,controls)
  }
  const point = (joint: number, x: number, y: number, z = 0) =>
    new Vector3(x,y,z).applyMatrix4(bank.uBones.value[joint])
  for (let i=0;i<=96;i++) step(i/24)
  return { bank, stream, pose, controls, step, point, rig }
}

test('contact stays pinned to the wet ledge while the other boot leaves it', () => {
  const { rig, step } = rehearsal()
  const body = new Mesh()
  let start = 0
  for (let i=0;i<=12;i++) {
    step(4+i/24)
    rise(body,8+i*.02,1,1)
    body.updateMatrix()
    rig.contact(body.matrix)
    const [left,right] = rig.soles
    if (!i) start = right.x
    expect(right.x).toBeCloseTo(start,6)
    expect(right.z).toBe(1)
    expect(left.z).toBeLessThan(.1)
  }
})

test('only the traveller dances, through a sustained reveal and a smooth stop', () => {
  const { bank, stream, pose, controls, step } = rehearsal()
  expect(bank.uDance.value).toBeGreaterThan(.99)
  expect(stream.uDance.value).toBe(0)
  step(4+1/24,true)
  expect(bank.uDance.value).toBeGreaterThan(.7)
  for (let i=2;i<67;i++) step(4+i/24,true)
  expect(bank.uDance.value).toBe(0)
  for (let i=67;i<104;i++) step(4+i/24)
  expect(bank.uDance.value).toBeGreaterThan(.99)
  step(2) // seek
  expect(bank.uDance.value).toBe(0)
  pose.uOpen = 0
  for (let i=1;i<=48;i++) step(2+i/24)
  expect(bank.uDance.value).toBe(0)
  controls.dance = 0
  pose.uOpen = 1
  for (let i=1;i<=48;i++) step(4+i/24)
  expect(bank.uDance.value).toBe(0)
  expect(stream.uDance.value).toBe(0)
})

test('alternate steps keep a foot planted and elbows and wrists attached through both bars', () => {
  const { point, step } = rehearsal(174)
  let gap = 0, travel = 0, low = 1, high = 0
  for (let i=0;i<=192;i++) {
    step(4+i/24)
    const hip = point(0,0,.905)
    travel = Math.max(travel,Math.abs(hip.x))
    const left = point(8,-.098,0).y, right = point(14,.098,0).y
    gap = Math.max(gap,Math.abs(Math.min(left,right)))
    if (Math.abs(hip.x)>.15) {
      expect(Math.sign(right-left)).toBe(-Math.sign(hip.x))
    }
    for (const s of [-1,1]) {
      const upper = s<0 ? 3 : 9
      const elbow = point(upper,.287*s,1.11,.007)
      const wrist = point(upper+1,.269*s,.753,.133)
      const knee = point(upper+3,.098*s,.505)
      gap = Math.max(gap,elbow.distanceTo(point(upper+1,.287*s,1.11,.007)),
        wrist.distanceTo(point(upper+2,.269*s,.753,.133)),
        knee.distanceTo(point(upper+4,.098*s,.505)))
      low = Math.min(low,wrist.y)
      high = Math.max(high,wrist.y)
    }
  }
  expect(gap).toBeLessThan(1e-6)
  expect(travel).toBeGreaterThan(.16)
  expect(high-low).toBeGreaterThan(.52)
})

test('live beat sets the step cadence and the drums add independent accents', () => {
  const slow = rehearsal(116), fast = rehearsal(174), drums = rehearsal(174)
  for (let i=1;i<=24;i++) {
    const beat = 4+i/24
    drums.controls.kick = drums.controls.snare = i>20 ? 1 : 0
    slow.step(beat)
    fast.step(beat)
    drums.step(beat)
  }
  const hand = fast.point(11,.269,.67,.15)
  expect(hand.distanceTo(slow.point(11,.269,.67,.15))).toBeLessThan(.0001)
  expect(hand.distanceTo(drums.point(11,.269,.67,.15))).toBeGreaterThan(.04)
  expect(fast.point(0,0,.905).y-drums.point(0,0,.905).y).toBeGreaterThan(.019)
  for (let i=0;i<96;i++) drums.step(5) // frozen transport
  expect(drums.bank.uDance.value).toBe(0)
})
