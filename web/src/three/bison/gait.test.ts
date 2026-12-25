import { expect, it } from 'vitest'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { ascent, gait, type Pose } from './gait'
import { breath } from './vapor'

const idle: Pose = {
  uClock: 0, uFlow: 0, uOpen: 0, uWake: 0, uWave: 0,
  uPressure: 0, uFlutter: 0, uStrokes: new Float32Array(4).fill(2),
}
const standing = { ...idle, uOpen: 1, uWake: 1 }

it.each([30,60])('takes four seconds from an admitted drop at %i Hz regardless of ambient rate', hz => {
  const motion = pelagiaMotion(), progress = ascent()
  const dt = 1/hz, rate = hz===30 ? .35 : 2
  const levels: number[] = []
  for (let i=-1; i<=hz*5; i++) {
    const time = i*dt
    const music = { now: time, dt, kick: 0, bass: i%2 ? .57 : .69, energy: .8, silent: false }
    const p = motion(time,174,music,{ rate, reveal: 0, hold: 3, drop: Number(i===0),
      kick: 0, subBody: .4, sub: .6, bass: .6, hats: .8 })
    const uWake = progress(time,time,p.uOpen,4,0)
    levels[i] = gait({ ...p,uWake },1).rise
  }
  expect(levels[hz]).toBeCloseTo(.15625)
  expect(levels[2*hz]).toBeCloseTo(.5)
  expect(levels[3*hz]).toBeLessThan(.9)
  expect(levels[3.5*hz]).toBeGreaterThan(.9)
  expect(levels[Math.round(3.7*hz)]).toBeLessThan(.99)
  expect(levels[Math.round(3.8*hz)]).toBeGreaterThan(.99)
  expect(levels[4*hz]).toBeCloseTo(1)
  expect(levels[5*hz]).toBe(1)
})

it.each([1,7.5,12])('finishes at the selected %s seconds', seconds => {
  const progress = ascent()
  progress(0,0,0,seconds,0)
  for (let i=1; i<seconds*30; i++) {
    expect(progress(i/30,i/30,1,seconds,0)).toBeLessThan(1)
  }
  expect(progress(seconds,seconds,1,seconds,0)).toBeCloseTo(1,8)
})

it('brakes through both mid-rise reversals and settles when the drop ends', () => {
  const progress = ascent()
  const at = (i: number, open: number) => progress(i/60,i/60,open,4,0)
  at(0,0)
  for (let i=1; i<=120; i++) at(i,1)
  expect(at(121,.99)).toBeCloseTo(.5,1)
  for (let i=122; i<150; i++) at(i,0)
  const lower = at(150,0)
  expect(lower).toBeLessThan(.4)
  expect(at(151,.01)).toBeCloseTo(lower,1)
  for (let i=152; i<210; i++) at(i,1)
  expect(at(210,1)).toBeGreaterThan(lower+.1)
  for (let i=211; i<400; i++) at(i,0)
  expect(at(400,0)).toBe(0)
})

it('scrubs immediately both ways and clears the live rise across seeks and inactive gaps', () => {
  const progress = ascent()
  expect(progress(0,0,1,4,1)).toBe(1)
  expect(progress(.1,.1,.36,4,.36)).toBe(.36)
  expect(progress(.2,.2,0,4,0)).toBe(0)
  expect(progress(.3,.3,.51,4,0)).toBeGreaterThan(0)
  expect(progress(.4,0,0,4,0)).toBe(0)
  expect(progress(.5,.1,1,4,0)).toBeGreaterThan(0)
  expect(progress(1.1,.2,0,4,0)).toBe(0)
})

it('lifts the sleeping head before the mass of the wooded back', () => {
  const asleep = gait(idle,1)
  const alert = gait({ ...idle, uOpen: .78, uWake: .23 },1)
  const up = gait(standing,1)
  expect(asleep.muzzle.y).toBeLessThan(-255)
  expect(alert.muzzle.y).toBeGreaterThan(asleep.muzzle.y+54)
  expect(alert.body.elements[13]-asleep.body.elements[13]).toBeLessThan(29)
  expect(up.body.elements[13]-asleep.body.elements[13]).toBeGreaterThan(185)
  expect(up.muzzle.y).toBeGreaterThan(asleep.muzzle.y+225)
})

it('unfolds the foreleg, plants it before rising and carries the music on the shoulder', () => {
  const curled = gait(idle,1)
  const brace = gait({ ...standing, uWake: .42 },1)
  const up = gait(standing,1)
  const load = gait({ ...standing, uClock: 1.3, uPressure: .86 },1)
  expect(brace.hoof.x-curled.hoof.x).toBeGreaterThan(204)
  expect(brace.rise).toBeLessThan(.4)
  expect(load.muzzle.x).not.toBeCloseTo(up.muzzle.x)
  for (const { hoof } of [brace,load]) {
    expect(hoof.x).toBeCloseTo(up.hoof.x)
    expect(hoof.y).toBeCloseTo(up.hoof.y)
  }
})

it('retains earlier emission positions while a new puff leaves the rising muzzle', () => {
  const { emit, puffs } = breath(false)
  emit(idle,gait(idle,1))
  const origin = puffs.getAttribute('aOrigin')
  const y = origin.getY(0)
  const next = gait(standing,1)
  emit({ ...standing, uClock: .05 },next)
  expect(origin.getY(0)).toBe(y)
  expect(origin.getY(1)).toBeCloseTo(next.muzzle.y)
  puffs.dispose()
})
