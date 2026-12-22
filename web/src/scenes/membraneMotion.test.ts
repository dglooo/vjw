import { expect, test } from 'vitest'
import { create } from '../camera/points'
import { membraneMotion } from './membraneMotion'

test.each([30, 60])('a single front travels through a long groove and returns after the break at %i Hz', fps => {
  const move = membraneMotion(), dt = 1 / fps
  let travel = 0
  for (let i = 0; i <= 23 * fps; i++) {
    const now = i * dt, silent = now >= 8 && now < 8.4
    const play = !silent && (now < 19 || now >= 22)
    const bass = play ? .7 + .09 * Math.sin(11 * now) : .05
    const kick = play && i % (fps / 2) === 0 ? 1 : 0
    const music = { now, dt, kick, bass, energy: play ? .63 : .12, silent }
    const drop = i === fps ? .67 : 0
    const { open, phase } = move(music, dt, 120, drop, 3, 0, 1, bass, now)
    if (now < 1 || now >= 22) expect([open, phase]).toEqual([0, 0])
    if (i === fps) {
      expect(open).toBeGreaterThan(0)
      expect(phase).toBeLessThan(.1)
    }
    if (now >= 1 && now < 19) expect(phase).toBeGreaterThan(travel)
    if (now >= 2 && now < 19) expect(open).toBe(1)
    travel = phase
  }
})

test('camera follows yaw, pitch and roll with the effects clock frozen, then yields to idle motion on loss', () => {
  const points = create()
  const face = points.face
  face.on = 1
  face.last = 0
  face.pts.set([.46, .22, .03], 10 * 3)
  face.pts.set([.54, .72, -.03], 152 * 3)
  face.pts.set([.38, .50, -.08], 33 * 3)
  face.pts.set([.62, .44, .08], 263 * 3)
  const motion = membraneMotion()
  const step = (now: number, mirror = false, dt = 0) => motion(
    { now, dt: .05, kick: 0, bass: 0, energy: 0, silent: true }, dt, 120,
    0, 3, 0, 1, 0, now, { points, aspect: 16 / 9, mirror, follow: 1 },
  )
  const straight = step(0), reflected = step(.3, true)
  expect(straight.head[0]).toBeGreaterThan(.2)
  expect(straight.head[1]).toBeGreaterThan(.04)
  expect(straight.head[2]).toBeGreaterThan(.03)
  expect(reflected.head[0]).toBeCloseTo(-straight.head[0])
  expect(reflected.head[1]).toBeCloseTo(straight.head[1])
  expect(reflected.head[2]).toBeCloseTo(-straight.head[2])
  expect(step(2).head.every(x => Math.abs(x) < .001)).toBe(true)
  expect(step(3, false, 1).head[0]).toBeGreaterThan(.02)
})
