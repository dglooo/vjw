import { expect, test, vi } from 'vitest'
import type { MaskStats } from '../camera/smooth'
import { ridgeCrop, ridgeStorm } from './ridgelineMotion'

const values = { lightning: 1, interval: 10.5, duration: 1.6 }
const person: MaskStats = { area: .21, cx: .434, cy: .67, box: [.22,.18,.65,1] }

test('a single onset covers both channels, the face outlasts the wire and fades smoothly', () => {
  const storm = ridgeStorm(() => 0)
  const admit = vi.fn(() => true)
  const draw = (time: number) => storm({ time, admit }, values, 1)
  for (let t = 0; t < 3; t += .25) expect(draw(t).uBolt).toBe(0)
  expect(draw(3)).toMatchObject({ uBolt: 1, uReveal: 1, uChannels: 2 })
  expect(draw(3.35).uBolt).toBeGreaterThan(0)
  expect(draw(3.7)).toMatchObject({ uBolt: 0, uReveal: 1 })
  const fade = Array.from({ length: 10 }, (_, i) => draw(3.8+i*.1).uReveal)
  expect(fade).toEqual([...fade].sort((a,b) => b-a))
  expect(fade[4]).toBeGreaterThan(.4)
  expect(fade[4]).toBeLessThan(.6)
  expect(fade.at(-1)).toBe(0)
  for (let t = 5; t < 10; t += .5) draw(t)
  expect(admit).toHaveBeenCalledTimes(1)
  expect(draw(10).uBolt).toBe(1)
  expect(admit).toHaveBeenCalledTimes(2)
})

test('refusal, missing budget, light off, elapsed gap and clock rewind all fail closed', () => {
  const storm = ridgeStorm(() => .5)
  const admit = vi.fn(() => true).mockReturnValueOnce(false)
  const draw = (time: number, lightning = 1) => storm({ time, admit }, { ...values, lightning }, 3)
  for (let t = 0; t < 15; t += .25) expect(draw(t)).toMatchObject({ uBolt: 0, uReveal: 0 })
  expect(admit).toHaveBeenCalledTimes(1)
  expect(draw(15)).toMatchObject({ uBolt: 1, uChannels: 1 })
  expect(draw(15.04,0).uReveal).toBe(0)
  expect(draw(15.05).uReveal).toBe(0)
  for (let t = 15.3; t < 20; t += .25) draw(t)
  expect(draw(20).uReveal).toBe(1)
  expect(draw(20.6).uReveal).toBe(0)
  expect(draw(3).uReveal).toBe(0)
  expect(storm(undefined,values,3).uBolt).toBe(0)
  expect(admit).toHaveBeenCalledTimes(3)
})

test('the reveal cannot jump onto a new performer or reappear after camera loss', () => {
  for (const changed of [-1, 4]) {
    const storm = ridgeStorm(() => 0)
    const draw = (time: number, source: number) => storm({ time, admit: () => true },values,source)
    for (let t = 0; t < 3; t += .25) draw(t,3)
    expect(draw(3,3).uReveal).toBe(1)
    expect(draw(3.1,changed).uReveal).toBe(0)
    expect(draw(3.2,3).uReveal).toBe(0)
  }
})

test('the portrait follows a mirrored moving mask in the dark, rejects floods, stale masks and video loss', () => {
  const crop = ridgeCrop()
  const fit = (s: MaskStats, t: number, aspect = 16/9, generation = 1) =>
    crop(s,aspect,true,.033,generation,1,t)
  const first = fit(person,0)!
  expect(first[0]).toBeLessThan(0)
  expect(first[2]).toBe(person.cx)
  const moved: MaskStats = { ...person, cx: .65, box: [.41,.052,.84,1] }
  const next = fit(moved,.033)!
  expect(next[2]).toBeGreaterThan(first[2])
  expect(next[2]).toBeLessThan(moved.cx)
  expect((moved.box[1]-next[3])/next[1]).toBeGreaterThan(.018)
  expect(fit(moved,.51)).toBeNull()
  expect(fit({ ...moved, area: .95 },.55)).toBeNull()
  expect(fit({ ...moved, area: 0 },.57)).toBeNull()
  expect(fit(moved,.58,0)).toBeNull()
  expect(fit(person,.62,16/9,2)).toEqual(first)
})
