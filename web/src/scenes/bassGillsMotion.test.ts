import { expect, test } from 'vitest'
import { bassGillsMotion } from './bassGillsMotion'

const music = { now: 0, dt: 1/60, silent: false, energy: .76, bass: .69, kick: 0 }
const knobs = {
  kick: 0, hats: 0, bass: 1, sub: 1, subBody: 1, kickStroke: 1, bassDepth: 1,
  drop: 0, rate: 1, hold: 3, reveal: 0, gills: 1,
}

test.each([30, 60])('selection during a drop, short fill and three weak beats at %i Hz', fps => {
  const motion = bassGillsMotion()
  for (let i = 0; i <= 10*fps; i++) {
    const now = i/fps
    const weak = now >= 3 && now < 4 || now >= 7
    const kick = !weak && i % (fps / 2) === 0 ? 1 : 0
    const drop = now < .4 || now === 2 ? 1 : 0
    const frame = { ...music, now, dt: 1/fps, kick, bass: weak ? 0 : .75 + .12 * Math.sin(13 * now), energy: weak ? .1 : .7 }
    const pose = motion(now, 120, frame, { ...knobs, drop, kick })
    if (now < 2) expect(pose.uOpen).toBe(0)
    if (now >= 2.8 && now < 8.4) expect(pose.uOpen).toBe(1)
    if (now >= 10) expect(pose.uOpen).toBe(0)
    if (kick) expect(pose.uKick).toBeGreaterThan(.6)
  }
})

test('manual reveal is independent, tissue coasts after a stop and forgets pressure on seek', () => {
  const motion = bassGillsMotion()
  const frame = (time: number, now: number) =>
    motion(time, 120, { ...music, now }, { ...knobs, reveal: .76, hats: 1, kickStroke: 0, bassDepth: 0 })
  for (let i = 0; i < 60; i++) frame(i/60, i/60)
  const active = frame(1,1)
  expect(active.uPressure).toBeGreaterThan(.99)
  expect(active.uStroke).toBe(0)
  expect(active.uHats).toBe(1)
  for (let i = 1; i < 60; i++) frame(1+i/60,1)
  const stopped = frame(2,1)
  expect(stopped.uPressure).toBeLessThan(.02)
  expect(stopped.uHats).toBeLessThan(.001)
  frame(2.1,1.1)
  const seek = frame(2.2,.5)
  expect(seek.uOpen).toBe(.76)
  expect(seek.uPressure).toBe(0)
  expect(seek.uHats).toBe(0)
})
