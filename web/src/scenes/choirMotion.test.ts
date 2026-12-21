import { expect, it } from 'vitest'
import { choirMotion } from './choirMotion'

it('lifts before opening, latches a drop edge for the selected beats and needs a new edge', () => {
  const frame = choirMotion()
  const step = (dt: number, drop = 1) => frame(dt, dt, 120, drop, 8, 0, 1, 0, 0, 0)
  const first = step(.05)
  expect(first.lift).toBeGreaterThan(0)
  expect(first.eyes).toBe(0)
  expect(step(.2)).toMatchObject({ lift: 1, eyes: 1 })
  expect(step(3.75).eyes).toBe(1)
  expect(step(.8).eyes).toBe(0)
  step(.1, 0)
  expect(step(.2).eyes).toBe(1)
})

it('slews manual reveal, respects motion rate and keeps dwell on the beat clock', () => {
  const frame = choirMotion()
  const step = (dt: number, reveal: number, drop = 0) => frame(dt, dt, 60, drop, 16, reveal, 0, 1, 1, 0)
  expect(step(.1, 1)).toMatchObject({ phase: 0, eyes: 0 })
  expect(step(1, 1).eyes).toBe(1)
  expect([...step(.1, 1).head]).toEqual([0, 0, 0])
  step(.01, 0, 1)
  expect(step(15, 0).eyes).toBe(1)
  expect(step(2, 0).lift).toBe(0)
})

// A 3D head at yaw .6, pitch .3 and clockwise roll .4 in a 16:9 frame.
function track(last: number, mirror = false, follow = 1) {
  const pts = new Float32Array(478 * 3)
  const { cos, sin } = Math
  const aspect = 16 / 9
  function point(i: number, x: number, y: number) {
    const u = x * cos(.6), v = y * cos(.3) + x * sin(.6) * sin(.3)
    pts.set([.55 + u * cos(.4) - v * sin(.4), .45 + (u * sin(.4) + v * cos(.4)) * aspect,
      x * sin(.6) * cos(.3) - y * sin(.3)], i*3)
  }
  point(33, -.1, 0)
  point(263, .1, 0)
  point(10, 0, -.12)
  point(152, 0, .18)
  return { face: { pts, on: 1, last }, mirror, follow, aspect }
}

it('keeps following through the drop with the wave frozen, mirroring yaw and roll only', () => {
  const frame = choirMotion()
  const pose = frame(.1, 0, 120, 0, 8, 0, 0, 1, 1, 1, track(1))
  const [yaw, pitch, roll] = pose.head
  expect(yaw).toBeCloseTo(.87)
  expect(pitch).toBeCloseTo(.354)
  expect(roll).toBeCloseTo(-.448)
  const open = frame(.2, 0, 120, 1, 8, 0, 0, 1, 1, 1.2, track(1.2))
  expect(open.eyes).toBe(1)
  expect(open.head[0]).toBeCloseTo(yaw)
  const held = frame(.4, 0, 120, 0, 8, 0, 0, 1, 1, 1.6, track(1.6, true, .5))
  expect(held.eyes).toBe(1)
  expect(held.head[0]).toBeCloseTo(-yaw / 2)
  expect(held.head[1]).toBeCloseTo(pitch / 2)
  expect(held.head[2]).toBeCloseTo(-roll / 2)
})

it('holds a brief miss, eases out on loss and reacquires without snapping', () => {
  const frame = choirMotion()
  const yaw = (now: number, camera?: ReturnType<typeof track>) =>
    frame(.016, .016, 120, 0, 8, 0, 1, 0, 0, now, camera).head[0]
  const waiting = track(0)
  waiting.face.on = 0
  expect(yaw(0, waiting)).toBe(0)
  const camera = track(1)
  expect(yaw(1, camera)).toBeCloseTo(.87)
  expect(yaw(1.1, camera)).toBeCloseTo(.87)
  expect(yaw(1.49, camera)).toBeCloseTo(.87)
  expect(yaw(1.51, camera)).toBeGreaterThan(.6)
  expect(yaw(2.3, camera)).toBeCloseTo(0)
  const next = yaw(2.316, track(2.316))
  expect(next).toBeGreaterThan(.1)
  expect(next).toBeLessThan(.5)
  expect(yaw(2.6, track(2.6))).toBeCloseTo(.87)
  expect(yaw(3.5)).toBeCloseTo(0)
  expect(yaw(4, track(4, false, 0))).toBeCloseTo(0)
})
