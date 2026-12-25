import { PerspectiveCamera, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { dolly, eye, horizon, lens, track } from './track'

it.each([30,60])('slides on D, holds through the groove and returns on D at %i Hz', hz => {
  const motion = pelagiaMotion(), travel = dolly(), frames = []
  const dt = 1/hz
  for (let i=-1; i<=12*hz; i++) {
    const t = i/hz
    const manualDrop = { action: i===0 ? 'start' as const : i===9*hz ? 'release' as const : undefined,
      owned: i>0 && i<=9*hz, active: false, reversible: false }
    const music = { now: t, dt, kick: 0, bass: i%2 ? .71 : .54, energy: .8, silent: false, manualDrop }
    const p = motion(t,174,music,{ hold: 6, reveal: 0, rate: hz===30 ? .65 : 1.8,
      drop: Number(i===0), subBody: .57, sub: .82, kick: 0, bass: .6, hats: .5 })
    frames[i] = travel(t,t,p.uOpen,3.6,0,0)
    if (i===0 || i===9*hz) expect(manualDrop.active).toBe(i===0)
  }
  expect(frames[0]).toBe(0)
  expect(frames[1.8*hz]).toBeCloseTo(.5)
  expect(frames[3.6*hz]).toBeCloseTo(1)
  expect(frames[8*hz]).toBe(1)
  expect(frames[10.5*hz]).toBeLessThan(.5)
  expect(frames[12*hz]).toBe(0)
})

it('dwells, drifts, and allows a reversal at the current rail position', () => {
  const travel = dolly()
  const at = (frame: number, open = 1) => travel(frame/30,frame/30,open,2,10,0)
  at(0,0)
  const frames = []
  for (let i=1; i<=30*18; i++) frames[i] = at(i)
  expect(frames[5*30]).toBe(1)
  expect(frames[9*30]).toBeLessThan(.33)
  expect(frames[12*30]).toBeCloseTo(1)
  const pose = frames[18*30]
  expect(at(541,.9)).toBeLessThan(pose)
  expect(at(542,.8)).toBeGreaterThan(pose-.05)
  expect(at(543,.96)).toBeCloseTo(pose,1)
  expect(at(600,1)).toBe(0)
  expect(travel(20.1,20.1,.5,2,0,.5)).toBe(.5)
  expect(travel(20.2,20.2,0,2,0,0)).toBe(0)
})

it('places distant and near branches on one ray only at the design eye', () => {
  const camera = new PerspectiveCamera()
  const branches = [1440,3800].map(z => new Vector3((942-836)*z/lens,eye+(horizon-322)*z/lens,-z))
  const position = (align: number) => {
    const still = { uClock: 0, uFlow: 0, uOpen: 0, uWake: 0, uWave: 0,
      uPressure: 0, uFlutter: 0, uStrokes: new Float32Array(4) }
    track(camera,1672/940,align,0,still)
    camera.updateMatrixWorld()
    return branches.map(b => b.clone().project(camera))
  }
  const [near,far] = position(1)
  expect(near.x).toBeCloseTo(far.x)
  expect(near.y).toBeCloseTo(far.y)
  expect((near.x+1)*836).toBeCloseTo(942)
  const [left,right] = position(0)
  expect((right.x-left.x)*836).toBeGreaterThan(350)
})
