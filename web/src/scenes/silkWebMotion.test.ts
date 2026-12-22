import { expect, test } from 'vitest'
import { silkWebMotion } from './silkWebMotion'
import { lens, spiderRig } from './silkWebRig'

const knobs = { drop: 0, rate: 1, hold: 3, reveal: 0, legs: 1, kick: 0, bass: 0, snare: 0, hats: 0 }
const music = { now: 0, dt: 1/60, silent: false, energy: .72, bass: .71, kick: 0 }

test.each([30,60])('one lunge, rebound and live hold through a fill until the breakdown at %i Hz', fps => {
  const move = silkWebMotion()
  let peak = 0, bounce = 0, landed = 0
  for (let i = 0; i <= 25*fps; i++) {
    const now = i/fps, weak = now >= 21 || now >= 8 && now < 8.5
    const bass = weak ? .05 : .65+.17*Math.sin(now*9)
    const kick = !weak && i%(fps/2) === 0 ? 1 : 0
    const f = { ...music, now, dt: 1/fps, kick, bass, energy: weak ? .1 : .73 }
    const p = move(now,120,f,{ ...knobs, drop: now >= 1 && now < 2 ? 1 : 0, kick, bass })
    if (now < 1) expect(p.uOpen).toBe(0)
    if (now >= 1.2 && now < 22.15) expect(p.uOpen).toBe(1)
    if (now > 2) expect(p.uLeap).toBe(0)
    peak = Math.max(peak,p.uLeap)
    bounce = Math.min(bounce,p.uLeap)
    landed = p.uOpen
  }
  expect(peak).toBeGreaterThan(.6)
  expect(bounce).toBeLessThan(-.24)
  expect(landed).toBe(0)
})

test('manual framing never launches. A seek cancels the strike and a stopped source releases even at 16 weak beats', () => {
  const move = silkWebMotion()
  const run = (t: number, now: number, drop = 0, reveal = 0) =>
    move(t,120,{ ...music, now },{ ...knobs, hold: 16, drop, reveal })
  expect(run(0,0,0,.6)).toMatchObject({ uOpen: .6, uLeap: 0 })
  expect(run(.1,.1).uOpen).toBe(0)
  run(.2,.2,1)
  expect(run(.4,.4).uOpen).toBe(1)
  expect(run(.5,.1,1)).toMatchObject({ uOpen: 0, uLeap: 0 })
  run(.6,.2)
  run(.7,.3,1)
  for (let i = 1; i < 3*60; i++) run(.7+i/60,.3)
  expect(run(3.7,.3).uOpen).toBe(0)
})

test('a hat excites one contact. A fresh hat moves another before the previous tether settles', () => {
  const move = silkWebMotion()
  const parts = new Float32Array(128*10)
  const base = move(0,120,music,knobs)
  const { feet } = spiderRig(parts,base,1,1)
  const hit = move(0,120,music,{ ...knobs, hats: 1 })
  const after = spiderRig(parts,hit,1,1)
  const moved = Array.from({ length: 8 }, (_,i) => feet[i*3+2] !== after.feet[i*3+2])
  expect(moved.filter(Boolean)).toHaveLength(1)
  expect(moved[hit.uHat]).toBe(true)
  expect(hit.uPluck[hit.uHat]).toBeGreaterThan(.6)
  move(.04,120,{ ...music, now: .04 },{ ...knobs, hats: .52 })
  const next = move(.08,120,{ ...music, now: .08 },{ ...knobs, hats: 1, snare: 1, kick: 1, bass: .8 })
  expect(next.uHat).not.toBe(hit.uHat)
  expect(next.uPluck[hit.uHat]).not.toBe(0)
  expect(next).toMatchObject({ uShock: 0, uBass: .8, uOpen: 0 })
  expect(next.uKick).toBeGreaterThan(.6)
})

test('the lens stays outside the articulated rig through a maximum-range attack', () => {
  const parts = new Float32Array(128*10)
  const move = silkWebMotion()
  let near = 0
  for (let i = 0; i <= 90; i++) {
    const now = i/60
    const p = move(now,120,{ ...music, now },{ ...knobs, bass: 1, drop: i===1 ? 1 : 0,
      snare: i%10===0 ? 1 : 0, kick: i%9===0 ? 1 : 0, hats: i%3===0 ? 1 : 0, legs: 1.5 })
    const rig = spiderRig(parts,p,1.18,1.5)
    expect(parts.every(Number.isFinite)).toBe(true)
    expect(rig.feet.every(Number.isFinite)).toBe(true)
    for (let j=0; j<rig.count; j++) {
      const z = Math.max(parts[j*10+2],parts[j*10+6]) + Math.max(parts[j*10+3],parts[j*10+7])
      near = Math.max(near,z)
    }
  }
  expect(near).toBeLessThan(lens)
  expect(near).toBeGreaterThan(900)
})
